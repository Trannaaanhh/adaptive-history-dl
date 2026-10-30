"""Deterministic learning paths over the historical-topic prerequisite graph."""
from collections import defaultdict
import heapq
import math

from sqlalchemy import select
from src.models.knowledge import HistoricalTopic, TopicRelation
from src.models.assessment import StudentTopicMastery
from src.models.question import Question
from src.models.workflows import TeachingDocument
from src.services.publication import available_question


def learning_path(topics, edges, scores):
    by_id = {str(t['id']): t for t in topics}
    parents, children = defaultdict(list), defaultdict(list)
    indegree = {tid: 0 for tid in by_id}
    for edge in edges:
        source, target = str(edge['source']), str(edge['target'])
        if edge['relation_type'] != 'PREREQUISITE' or source not in by_id or target not in by_id:
            continue
        threshold = float(edge.get('min_mastery_required', .6))
        parents[target].append((source, threshold))
        children[source].append(target)
        indegree[target] += 1
    queue = [(by_id[tid]['code'], tid) for tid, n in indegree.items() if n == 0]
    heapq.heapify(queue)
    order, depth = [], {tid: 0 for tid in by_id}
    while queue:
        _, tid = heapq.heappop(queue)
        order.append(tid)
        for child in children[tid]:
            depth[child] = max(depth[child], depth[tid] + 1)
            indegree[child] -= 1
            if indegree[child] == 0:
                heapq.heappush(queue, (by_id[child]['code'], child))
    if len(order) != len(by_id):
        raise ValueError('Đồ thị tiên quyết có chu trình; chưa thể tạo lộ trình.')

    states = {}
    for tid in order:
        score = scores.get(tid)
        if score is not None and (not math.isfinite(score) or not 0 <= score <= 1):
            raise ValueError('Điểm mastery không hợp lệ.')
        blocked = sorted({parent for parent, threshold in parents[tid]
                          if scores.get(parent) is None or scores[parent] < threshold
                          or states[parent]['locked_by']})
        state = ('LOCKED' if blocked else 'UNASSESSED' if score is None else
                 'MASTERED' if score >= .8 else 'REVIEW' if score >= .6 else 'GAP')
        states[tid] = {'learning_state': state, 'locked_by': blocked,
                       'color_status': {'LOCKED': 'GRAY', 'UNASSESSED': 'UNASSESSED',
                                        'MASTERED': 'GREEN', 'REVIEW': 'YELLOW', 'GAP': 'RED'}[state]}

    candidates = [tid for tid in order if not states[tid]['locked_by']
                  and (by_id[tid].get('has_content') or by_id[tid].get('has_questions',True))
                  and (scores.get(tid) is None or scores[tid] < .8)]
    candidates.sort(key=lambda tid: (depth[tid], scores.get(tid) if scores.get(tid) is not None else -1,
                                     -float(by_id[tid].get('importance_weight') or 1), by_id[tid]['code']))
    items = []
    for tid in candidates[:3]:
        topic, score = by_id[tid], scores.get(tid)
        action = 'CAT' if score is None else 'REVIEW' if topic.get('has_content') else 'CAT'
        items.append({'topic_id': tid, 'title': topic['title'], 'mastery_score': score,
                      'learning_state': states[tid]['learning_state'], 'action': action,
                      'reason': ('Chưa đánh giá. Làm CAT để xác định mức độ thành thạo.' if score is None else
                                 'Cần ôn lại kiến thức nền trước khi học chủ đề phụ thuộc.' if score < .6 else
                                 'Củng cố chủ đề để đạt mức vững từ 80%.'),
                      'has_content': bool(topic.get('has_content'))})
    return states, items


async def load_learning_data(db, student_id):
    topics = (await db.execute(select(HistoricalTopic).order_by(HistoricalTopic.code))).scalars().all()
    relations = (await db.execute(select(TopicRelation))).scalars().all()
    rows = (await db.execute(select(StudentTopicMastery).where(
        StudentTopicMastery.student_id == student_id))).scalars().all()
    published_topics=set((await db.execute(select(TeachingDocument.topic_id).where(
        TeachingDocument.status=='PUBLISHED',TeachingDocument.source_url.is_not(None),
        TeachingDocument.usage_rights.is_not(None)))).scalars())
    question_topics=set((await db.execute(select(Question.topic_id).where(available_question()))).scalars())
    topic_data = [{'id': str(t.id), 'code': t.code, 'title': t.title,
                   'importance_weight': t.importance_weight,
                   'has_content': t.id in published_topics,'has_questions':t.id in question_topics} for t in topics]
    edges = [{'source': str(e.source_topic_id), 'target': str(e.target_topic_id),
              'relation_type': e.relation_type, 'min_mastery_required': e.min_mastery_required}
             for e in relations]
    scores = {str(row.topic_id): float(row.mastery_score) for row in rows}
    return topic_data, edges, scores, {str(row.topic_id): row for row in rows}
