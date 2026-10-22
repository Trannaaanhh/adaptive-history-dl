// Run after: npm run build -w @adaptive-history/mfe-portal
// Uses mocked API responses; does not require or change the database.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { chromium, expect } from '@playwright/test';
import { preview } from 'vite';

const topics = JSON.parse(await readFile(new URL('../backend/data/seed/03_historical_topics.json', import.meta.url), 'utf8'));
const root = fileURLToPath(new URL('../frontend/apps/mfe-portal', import.meta.url));
const server = await preview({ configFile: false, root, preview: { host: '127.0.0.1', port: 4175, strictPort: true } });
let browser;
try {
  browser = await chromium.launch({ headless: true, ...(process.platform === 'win32' ? { channel: 'msedge' } : {}) });
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  let graphMode = 'normal';
  await page.route('**/api/v1/topics/**', async route => {
    const path = new URL(route.request().url()).pathname;
    if (path.endsWith('/periods')) return route.fulfill({ json: [
      { id: topics[0].period_id, start_year: 1945, end_year: 1954 },
      { id: topics.find(topic => topic.period_id !== topics[0].period_id).period_id, start_year: 1954, end_year: 1975 },
    ] });
    if (path.endsWith('/graph')) {
      return route.fulfill({ json: {
        nodes: graphMode === 'empty' ? [] : topics.map((topic, index) => ({
          ...topic, coordinate_x: 50 + (index % 3) * 270, coordinate_y: 50 + Math.floor(index / 3) * 180,
        })),
        edges: graphMode === 'normal' ? [{ id: 'edge-1', source: topics[0].id, target: topics[1].id }] : [],
      } });
    }
    const topic = topics.find(topic => path.endsWith(`/${topic.id}`));
    return route.fulfill({ status: topic ? 200 : 404, json: topic ? {
      ...topic,
      prerequisites: topic.code === 'TOPIC_FR_07' ? [{ ...topics[0], relation_type: 'PREREQUISITE' }] : [],
    } : {} });
  });

  await page.goto('http://127.0.0.1:4175');
  const canvas = page.locator('.knowledge-map-canvas');
  await expect(page.locator('.react-flow__node')).toHaveCount(topics.filter(topic => topic.period_id === topics[0].period_id).length);
  await expect(page.locator('.react-flow__edge')).toHaveCount(1);
  await canvas.scrollIntoViewIfNeeded();
  const viewport = page.locator('.react-flow__viewport');
  const originalTransform = await viewport.getAttribute('style');
  const bounds = await canvas.boundingBox();
  await page.mouse.move(bounds.x + 15, bounds.y + 15);
  await page.mouse.down();
  await page.mouse.move(bounds.x + 75, bounds.y + 55, { steps: 8 });
  await page.mouse.up();
  assert.notEqual(await viewport.getAttribute('style'), originalTransform, 'Canvas must pan');
  await page.locator('.react-flow__controls-fitview').click();
  const node = page.locator(`.react-flow__node[data-id="${topics[0].id}"]`);
  await node.scrollIntoViewIfNeeded();
  const beforeDrag = await node.evaluate(element => element.style.transform);
  const nodeBox = await node.boundingBox();
  await page.mouse.move(nodeBox.x + 50, nodeBox.y + 30);
  await page.mouse.down();
  await page.mouse.move(nodeBox.x + 100, nodeBox.y + 60, { steps: 8 });
  await page.mouse.up();
  const afterDrag = await node.evaluate(element => element.style.transform);
  assert.notEqual(afterDrag, beforeDrag, 'Node must move');
  await page.locator(`.react-flow__node[data-id="${topics[1].id}"]`).click();
  assert.equal(await node.evaluate(element => element.style.transform), afterDrag, 'Selection must preserve dragged position');
  await expect(page.locator('.knowledge-sidebar h4')).toHaveText(topics[1].title);
  const beforeZoom = await viewport.getAttribute('style');
  await page.locator('.react-flow__controls-zoomin').click();
  await expect(viewport).not.toHaveAttribute('style', beforeZoom);

  await page.getByRole('button', { name: '1954–1975 (Kháng chiến chống Mỹ)' }).click();
  await expect(page.locator('.react-flow__node')).toHaveCount(topics.filter(topic => topic.period_id !== topics[0].period_id).length);
  await expect(page.locator(`.react-flow__node[data-id="${topics[0].id}"]`)).toHaveCount(0);
  await expect(page.locator('.react-flow__edge')).toHaveCount(0);

  graphMode = 'no-edges';
  await page.reload();
  await expect(page.locator('.react-flow__node')).not.toHaveCount(0);
  await expect(page.locator('.react-flow__edge')).toHaveCount(0);
  graphMode = 'empty';
  await page.reload();
  await expect(page.getByText('Chưa có chủ đề trong giai đoạn này.', { exact: true })).toBeVisible();
  graphMode = 'normal';

  const campaign = topics.find(topic => topic.code === 'TOPIC_FR_07');
  await page.goto(`http://127.0.0.1:4175/?topicId=${campaign.id}`);
  const slideshow = page.getByRole('region', { name: 'Slide tóm tắt sự kiện' });
  const next = slideshow.getByRole('button', { name: 'Tiếp →' });
  const previous = slideshow.getByRole('button', { name: '← Trước' });
  await expect(previous).toBeDisabled();
  await expect(slideshow.locator('h4')).toContainText('Quyết định lịch sử');
  await next.click();
  await expect(slideshow.locator('h4')).toContainText('Đợt 1');
  await next.click();
  await expect(slideshow.locator('h4')).toContainText('Đợt 2');
  await previous.click();
  await expect(slideshow.locator('h4')).toContainText('Đợt 1');
  await slideshow.press('End');
  await expect(slideshow.locator('h4')).toContainText('Đợt 3');
  await expect(next).toBeDisabled();
  await slideshow.press('ArrowLeft');
  await expect(slideshow.locator('h4')).toContainText('Đợt 2');
  await slideshow.getByRole('button', { name: /^Mốc 2:/ }).click();
  await expect(slideshow.locator('h4')).toContainText('Đợt 1');
  await page.setViewportSize({ width: 390, height: 844 });
  await slideshow.scrollIntoViewIfNeeded();
  const mobileBounds = await slideshow.boundingBox();
  assert.ok(mobileBounds.x >= 0 && mobileBounds.x + mobileBounds.width <= 390, 'Slideshow fits mobile viewport');
  await page.getByRole('button', { name: new RegExp(topics[0].code) }).click();
  await expect(slideshow.locator('[aria-current="step"]')).toHaveText('1');
  await expect(slideshow.locator('h4')).not.toContainText('Đợt 1');
  assert.deepEqual(errors, [], 'No browser runtime errors');
  console.log('PASS: map pan, node drag/selection, zoom, empty edges/graph, slideshow navigation/reset and mobile layout');
} finally {
  await browser?.close();
  await new Promise(resolve => server.httpServer.close(resolve));
}
