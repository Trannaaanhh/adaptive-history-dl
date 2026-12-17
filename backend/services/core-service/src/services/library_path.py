"""Sequential learning: trusted grading and bounded, server-timed playback evidence."""
from uuid import UUID
from pydantic import BaseModel,Field,ConfigDict,field_validator
from sqlalchemy import select,and_,or_
from sqlalchemy.orm import selectinload
from fastapi import HTTPException
from src.services.publication import available_question
from src.models.question import Question
from src.models.workflows import QuestionProvenance,TeachingDocument

class PathLesson(BaseModel):
    model_config=ConfigDict(extra='forbid')
    id:str=Field(pattern=r'^[a-zA-Z0-9_-]{1,60}$')
    title:str=Field(min_length=1,max_length=200)
    page_from:int=Field(ge=1)
    page_to:int=Field(ge=1)
    printed_from:str=Field(default='',max_length=20)
    printed_to:str=Field(default='',max_length=20)
    steps:list[str]=Field(default_factory=list,max_length=50)

class PathGroup(BaseModel):
    model_config=ConfigDict(extra='forbid')
    id:str=Field(pattern=r'^[a-zA-Z0-9_-]{1,60}$')
    title:str=Field(min_length=1,max_length=200)
    steps:list[str]=Field(default_factory=list,max_length=50)
    lessons:list[PathLesson]=Field(default_factory=list,max_length=100)
class CustomQuestion(BaseModel):
    """Câu ôn tập do giáo viên tự nhập trong thiết kế học liệu (không lấy từ ngân hàng câu hỏi)."""
    model_config=ConfigDict(extra='forbid',str_strip_whitespace=True)
    id:str=Field(pattern=r'^[a-zA-Z0-9_-]{1,60}$')
    content:str=Field(min_length=1,max_length=1000)
    options:list[str]=Field(min_length=4,max_length=4)
    correct_index:int=Field(ge=0,le=3)
    explanation:str=Field(default='',max_length=1000)
    @field_validator('options')
    @classmethod
    def valid_options(cls,v):
        v=[x.strip() for x in v]
        if any(not x or len(x)>500 for x in v):raise ValueError('Mỗi phương án cần nội dung (tối đa 500 ký tự)')
        if len({x.casefold() for x in v})!=4:raise ValueError('Bốn phương án không được trùng nhau')
        return v

class LearningPath(BaseModel):
    model_config=ConfigDict(extra='forbid')
    enabled:bool=False
    description:str=Field(default='',max_length=4000)
    objectives:str=Field(default='',max_length=4000)
    groups:list[PathGroup]=Field(default_factory=list,max_length=25)

def group_steps(group):
    return [id for lesson in group.get('lessons',[]) for id in lesson['steps']] if group.get('lessons') else group.get('steps',[])

def validate_outline(path,page_count=None):
    group_ids=set();lesson_ids=set();steps=set()
    for group in path.get('groups',[]):
        if not group['title'].strip() or group['id'] in group_ids:raise HTTPException(422,'Chủ đề cần tên và mã riêng')
        group_ids.add(group['id'])
        if group.get('lessons') and group.get('steps'):raise HTTPException(422,'Chuyển bước học cũ vào bài trước khi thêm bài học')
        for lesson in group.get('lessons',[]):
            if not lesson['title'].strip() or lesson['id'] in lesson_ids:raise HTTPException(422,'Bài học cần tên và mã riêng trong tài liệu')
            lesson_ids.add(lesson['id'])
            if lesson['page_from']>lesson['page_to'] or (page_count is not None and lesson['page_to']>page_count):
                raise HTTPException(422,'Phạm vi trang bài học không hợp lệ hoặc vượt số trang tài liệu')
        for id in group_steps(group):
            if id in steps:raise HTTPException(422,'Một bước học chỉ được gắn vào một bài hoặc chủ đề')
            steps.add(id)

def ordered(cfg):
    path=cfg.get('metadata',{}).get('learning_path',{})
    if not path.get('enabled'):return []
    by_id={a['id']:a for a in cfg['activities']}
    return [by_id[id] for g in path['groups'] for id in group_steps(g) if id in by_id]

def question_query(doc,authoring=False):
    # Private questions stay within their author's material. Public scope still needs reviewed provenance.
    eligible=available_question(doc.owner_id)
    if authoring:
        # The current source will be reviewed atomically with these owner-authored questions.
        eligible=or_(eligible,and_(Question.created_by==doc.owner_id,QuestionProvenance.document_id==doc.id,
                                  Question.review_status.in_(['APPROVED','TEACHER_APPROVED'])))
    from src.services.quiz_assignments import valid_question_options
    eligible=eligible & valid_question_options()
    return select(Question).join(QuestionProvenance,QuestionProvenance.question_id==Question.id).join(TeachingDocument,TeachingDocument.id==QuestionProvenance.document_id).where(
        QuestionProvenance.grade==doc.grade,QuestionProvenance.textbook==doc.textbook,
        or_(TeachingDocument.status=='PUBLISHED',and_(authoring,TeachingDocument.id==doc.id)),
        TeachingDocument.source_url.is_not(None),eligible).options(selectinload(Question.options))

def custom_snapshots(items):
    # Cùng định dạng với câu từ ngân hàng để luồng làm bài/chấm điểm của học sinh không đổi.
    return [{'id':c['id'],'content':c['content'],'options':[{'id':f"{c['id']}-{i}",'content':o} for i,o in enumerate(c['options'])],
             'correct_option_id':f"{c['id']}-{c['correct_index']}",'explanation':c.get('explanation','')} for c in items]

async def snapshots(db,doc,ids,authoring=False):
    if not ids:return []
    try:uuids=[UUID(x) for x in ids]
    except (ValueError,TypeError):raise HTTPException(422,'Mã câu hỏi không hợp lệ')
    found=(await db.scalars(question_query(doc,authoring).where(Question.id.in_(uuids)).with_for_update(read=True,of=Question))).all()
    by_id={str(q.id):q for q in found}
    if len(by_id)!=len(ids):raise HTTPException(409,'Có câu hỏi chưa được duyệt, bị thu hồi hoặc ngoài phạm vi tài liệu')
    result=[]
    for id in ids:
        q=by_id[id];options=sorted(q.options,key=lambda o:(o.order_index,str(o.id)))
        if len(options)!=4 or sum(bool(o.is_correct) for o in options)!=1:raise HTTPException(422,'Ôn tập cần bốn phương án và một đáp án đúng')
        result.append({'id':id,'content':q.content,'options':[{'id':str(o.id),'content':o.content} for o in options],
                       'correct_option_id':str(next(o.id for o in options if o.is_correct)),'explanation':q.explanation or ''})
    return result

async def validate_path(db,doc,metadata,activities,refresh=True,page_count=None):
    path=metadata.get('learning_path',{})
    validate_outline(path,page_count)
    if not path.get('enabled'):return
    groups=path.get('groups',[]);by_id={a['id']:a for a in activities};seen=set();group_ids=set()
    if not groups:raise HTTPException(422,'Thêm ít nhất một chủ đề')
    for group in groups:
        if not group['title'].strip() or group['id'] in group_ids:raise HTTPException(422,'Chủ đề cần tên và mã riêng')
        group_ids.add(group['id']);steps=group_steps(group)
        if len(steps)%2:raise HTTPException(422,'Mỗi chủ đề cần cặp video và ôn tập')
        if any(len(lesson['steps'])%2 for lesson in group.get('lessons',[])):raise HTTPException(422,'Video và ôn tập phải nằm cùng bài học')
        for i,id in enumerate(steps):
            if id in seen or id not in by_id:raise HTTPException(422,'Bước học bị trùng hoặc không tồn tại')
            seen.add(id);a=by_id[id];a['required']=False
            if a['kind']!=('video' if i%2==0 else 'quiz'):raise HTTPException(422,'Thứ tự phải là Video → Ôn tập')
            if not a['title'].strip():raise HTTPException(422,'Nhập tên bước học')
            if a['kind']=='video':
                import re
                if not re.fullmatch(r'[A-Za-z0-9_-]{11}',a.get('youtube_id','')) or not 1<=a.get('duration_seconds',0)<=21600 or not a.get('channel','').strip():raise HTTPException(422,'Video cần link YouTube, tên kênh và thời lượng đã kiểm tra (tối đa 6 giờ)')
            else:
                ids=a.get('question_ids',[]);custom=a.get('custom_questions',[]);all_ids=[*ids,*(c['id'] for c in custom)]
                if not 5<=len(all_ids)<=40 or len(set(all_ids))!=len(all_ids):raise HTTPException(422,'Mỗi ôn tập cần 5–40 câu khác nhau')
                checked=[*await snapshots(db,doc,ids,authoring=doc.status!='PUBLISHED'),*custom_snapshots(custom)]
                if refresh:a['questions']=checked
                elif not a.get('questions') or [q['id'] for q in a['questions']]!=all_ids:raise HTTPException(409,'Cần lưu lại thiết kế câu hỏi trước khi xuất bản')
    if seen!={a['id'] for a in activities if a['kind'] in ('video','quiz')}:raise HTTPException(422,'Có video hoặc ôn tập chưa được xếp vào chủ đề')

def public_questions(items):return [{k:v for k,v in q.items() if k not in ('correct_option_id','explanation')} for q in items]

def grade(questions,answers):
    if any(k not in {q['id'] for q in questions} for k in answers):raise HTTPException(422,'Đáp án không thuộc bài ôn tập')
    correct=0
    for q in questions:
        answer=answers.get(q['id'])
        if answer is not None and answer not in {o['id'] for o in q['options']}:raise HTTPException(422,'Phương án không thuộc câu hỏi')
        correct+=answer==q['correct_option_id']
    total=len(questions)
    return {'correct':correct,'total':total,'percent':round(100*correct/total,2),'passed':correct*5>=total*4}

def accessible(steps,state,id):
    done=set(state.get('completed',[]))
    for step in steps:
        if step['id']==id:return step
        if step['id'] not in done:raise HTTPException(403,'Hoàn thành bước trước để tiếp tục')
    raise HTTPException(404,'Bước học không tồn tại')

def merge_intervals(intervals,start,end):
    if end<=start:return intervals
    merged=[]
    for a,b in sorted([*intervals,[start,end]]):
        if merged and a<=merged[-1][1]+.15:merged[-1][1]=max(merged[-1][1],b)
        else:merged.append([a,b])
    return merged

def record_watch(state,payload,now,duration):
    session=state.get('session',{})
    if session.get('id')!=payload.session_id:raise HTTPException(409,'Video đang được mở ở phiên khác. Bấm tiếp tục tại đây.')
    if payload.sequence<=session.get('sequence',0):return state
    if payload.sequence!=session.get('sequence',0)+1:raise HTTPException(409,'Tiến độ chưa đồng bộ. Hãy mở lại video.')
    elapsed=now-session['at'];previous=session['position'];delta=payload.position-previous
    intervals=state.get('intervals',[])
    if session.get('playing') and session.get('visible') and payload.visible and 0<elapsed<=15 and 0<=delta<=elapsed*session.get('rate',1)+1:
        intervals=merge_intervals(intervals,max(0,previous),min(duration,payload.position))
    if len(intervals)>500:raise HTTPException(409,'Quá nhiều đoạn rời. Hãy xem lại liên tục các đoạn chưa xem.')
    watched=sum(b-a for a,b in intervals)
    complete=bool(state.get('complete')) or (payload.ended and watched>=duration-min(2,duration*.02) and payload.position>=duration-2)
    return {**state,'intervals':intervals,'position':min(duration,payload.position),'complete':complete,
            'session':{'id':payload.session_id,'sequence':payload.sequence,'at':now,'position':payload.position,'playing':payload.playing,'visible':payload.visible,'rate':payload.rate}}
