import { test, expect } from '../fixtures/base';
import { seedServerDocument, uniqueStageId } from '../fixtures/server-seed';
import guide from '../../public/guide-course/zh.json';

test('toggles two-line captions over the playing slide and remembers the choice', async ({
  page,
}) => {
  const id = uniqueStageId('slide-captions');
  const slide = guide.scenes.find((scene) => scene.type === 'slide')!;
  const first = '先看第一句话。';
  const second = '再看这段字幕怎样随着讲解切换。';
  const text = first + second + '这是一段用来检查课堂字幕位置和换行的讲解。'.repeat(8);
  await page.goto('/');
  await seedServerDocument(page, {
    stage: { ...guide.stage, id },
    scenes: [{ ...slide, stageId: id, actions: [{ type: 'speech', id: 'caption', text }] }],
  });
  await page.goto(`/classroom/${id}`);
  const toggle = page.getByRole('switch', { name: /字幕|caption/i });
  await expect(toggle).toBeChecked();
  await page.locator('[data-canvas-page-number]').locator('..').click();
  const caption = page.getByTestId('classroom-caption');
  await expect(caption).toHaveText(first);
  await expect(caption).toHaveText(second, { timeout: 12000 });
  expect(
    await caption.evaluate((el) => {
      const span = el.firstElementChild!;
      const height = span.getBoundingClientRect().height;
      const line = parseFloat(getComputedStyle(span).lineHeight);
      const viewport = el.parentElement!.getBoundingClientRect();
      const gap = viewport.bottom - el.getBoundingClientRect().bottom;
      return height <= line * 2 + 1 && gap > viewport.height * 0.11 && gap < viewport.height * 0.13;
    }),
  ).toBe(true);
  await toggle.click();
  await expect(caption).toBeHidden();
  await toggle.click();
  await expect(caption).toBeVisible();
  await toggle.click();
  await page.reload();
  await expect(toggle).not.toBeChecked();
});

test('holds the final cue for one second after narration ends', async ({ page }) => {
  const id = uniqueStageId('caption-end');
  const slide = guide.scenes.find((scene) => scene.type === 'slide')!;
  const first = '第一句。';
  const last = '最后一句。';
  await page.goto('/');
  await seedServerDocument(page, {
    stage: { ...guide.stage, id },
    scenes: [
      { ...slide, stageId: id, actions: [{ type: 'speech', id: 'ending', text: first + last }] },
    ],
  });
  await page.goto(`/classroom/${id}`);
  const viewport = page.locator('[data-canvas-page-number]').locator('..');
  await expect(viewport).toBeVisible();
  await page.clock.install();
  await page.clock.pauseAt(new Date(Date.now() + 1000));
  await viewport.click();
  const caption = page.getByTestId('classroom-caption');
  await expect(caption).toHaveText(first);
  // Without a recorded clip the playback engine dwells for two seconds.
  await page.clock.runFor(2000);
  await expect(caption).toHaveText(last);
  await page.clock.runFor(999);
  await expect(caption).toHaveText(last);
  await page.clock.runFor(1);
  await expect(caption).toBeHidden();
});
