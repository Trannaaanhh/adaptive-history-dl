import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import ts from 'typescript';

async function loadUtility(name) {
  const source = await readFile(new URL(`../frontend/apps/mfe-portal/src/${name}.ts`, import.meta.url), 'utf8');
  const { outputText } = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext } });
  return import(`data:text/javascript;base64,${Buffer.from(outputText).toString('base64')}`);
}

const { parseMarkdownSections, buildTimelineSlides } = await loadUtility('lessonTimeline');
const { normalizeMapTopics, normalizeMapEdges } = await loadUtility('knowledgeGraph');
const topics = JSON.parse(await readFile(new URL('../backend/data/seed/03_historical_topics.json', import.meta.url), 'utf8'));

test('seeded campaigns produce slides in author order, including all three Dien Bien Phu phases', () => {
  for (const topic of topics) {
    const { campaign } = parseMarkdownSections(topic.content_markdown);
    const slides = buildTimelineSlides(campaign, topic.summary);
    assert.ok(slides.length > 0, topic.title);
    assert.ok(slides.every(slide => slide.title && slide.content), topic.title);
  }
  const topic = topics.find(topic => topic.code === 'TOPIC_FR_07');
  const slides = buildTimelineSlides(parseMarkdownSections(topic.content_markdown).campaign);
  assert.equal(slides.length, 4);
  assert.deepEqual(slides.slice(1).map(slide => slide.title.match(/Đợt \d/)[0]), ['Đợt 1', 'Đợt 2', 'Đợt 3']);
  assert.match(slides[3].content, /07\/05\/1954/);
});

test('nested points and Markdown subheadings remain with their milestone', () => {
  const campaign = '- Ngày 1: Tiến công\n  - Hướng đông\n  - Hướng tây\n- Ngày 2: Kết thúc';
  const slides = buildTimelineSlides(campaign);
  assert.equal(slides.length, 2);
  assert.match(slides[0].content, /Hướng đông[\s\S]*Hướng tây/);
  const sections = parseMarkdownSections('## Diễn biến\r\n### Đợt 1\r\nNội dung 1\r\n### Đợt 2\r\nNội dung 2\r\n## Kết quả\r\nHoàn thành');
  assert.deepEqual(buildTimelineSlides(sections.campaign).map(slide => slide.title), ['Đợt 1', 'Đợt 2']);
  assert.equal(sections.outcomes, 'Hoàn thành');
});

test('missing content gives summary or empty state without invented milestones', () => {
  assert.deepEqual(buildTimelineSlides(''), []);
  assert.deepEqual(buildTimelineSlides('', 'Tóm tắt'), [{ title: 'Tổng quan sự kiện', content: 'Tóm tắt' }]);
  assert.equal(buildTimelineSlides('Đoạn đầu.\n\nĐoạn sau.').length, 2);
});

test('coordinates and zero mastery survive conversion from both graph API formats', () => {
  const nodes = normalizeMapTopics([
    { id: 'a', title: 'A', code: 'A', coordinate_x: -50, coordinate_y: 0, mastery_score: 0 },
    { id: 'b', title: 'B', code: 'B', pos_x: 20, pos_y: 800, mastery_score: .72 },
    { id: 'c', title: 'C', code: 'C', coordinate_x: 0, coordinate_y: 0 },
  ]);
  assert.deepEqual(nodes.map(({ x, y }) => [x, y]), [[-50, 0], [20, 800], [590, 50]]);
  assert.deepEqual(nodes.map(node => node.mastery), [0, 72, null]);
  const edges = normalizeMapEdges([
    { id: 'ab', source: 'a', target: 'b' },
    { source_topic_id: 'b', target_topic_id: 'c' },
    { source: 'c', target: 'missing' },
  ], nodes);
  assert.deepEqual(edges.map(({ source, target }) => [source, target]), [['a', 'b'], ['b', 'c']]);
  assert.deepEqual(normalizeMapEdges([], nodes), []);
});
