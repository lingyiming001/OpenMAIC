import { test, expect } from '../fixtures/base';
import { seedServerDocument, uniqueStageId } from '../fixtures/server-seed';
import guide from '../../public/guide-course/zh.json';

test('loops through two slides then finishes in sequential mode', async ({ page }) => {
  const id = uniqueStageId('auto-advance');
  const slide = guide.scenes.find((scene) => scene.type === 'slide')!;
  await page.goto('/');
  await seedServerDocument(page, {
    stage: { ...guide.stage, id },
    scenes: ['page-one', 'page-two'].map((sceneId, order) => ({
      ...slide,
      id: sceneId,
      stageId: id,
      order,
      actions: [{ type: 'speech', id: sceneId, text: sceneId }],
    })),
    outline: {
      outlines: [],
      generationComplete: true,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    },
  });
  await page.goto(`/classroom/${id}`);
  const advance = page.getByRole('switch', { name: /auto-advance|自动翻页/i });
  await expect(advance).not.toBeChecked();
  await advance.click();
  const mode = page.getByRole('combobox', { name: /playback mode|播放模式/i });
  await expect(mode).toHaveValue('sequential');
  await mode.selectOption('loop');
  const number = page.locator('[data-canvas-page-number]');
  await number.locator('..').click();
  await expect(number).toHaveText('02', { timeout: 15000 });
  await expect(number).toHaveText('01', { timeout: 15000 });
  await mode.selectOption('sequential');
  await expect(number).toHaveText('02', { timeout: 15000 });
  await expect(page.getByTestId('course-end')).toBeVisible({ timeout: 15000 });
});
