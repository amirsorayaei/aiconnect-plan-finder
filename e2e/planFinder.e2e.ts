import { expect, test } from '@playwright/test';
import { useScriptedModel } from './scriptedModel.ts';

test('changing the volume changes the cheapest plan, by keyboard and by dragging the chart', async ({ page }) => {
  await page.goto('/');
  const headline = page.getByRole('heading', { level: 1 });
  await expect(headline).toHaveText('Growth is cheapest at 40,000 deliveries a month');

  await page.getByLabel('Deliveries a month', { exact: true }).fill('95000');
  await expect(headline).toHaveText('Growth and Scale cost the same at 95,000 deliveries a month');

  const slider = page.getByRole('slider');
  const box = (await slider.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + 100);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width * 0.05, box.y + 100, { steps: 5 });
  await page.mouse.up();
  await expect(headline).toHaveText('Starter is cheapest at 10,000 deliveries a month');
  await page.keyboard.press('ArrowRight');
  await expect(headline).toContainText('10,500');
});

test('text that is no volume is refused, and is never turned into another number', async ({ page }) => {
  await page.goto('/');
  const field = page.getByLabel('Deliveries a month', { exact: true });
  for (const text of ['40,000.00', '-500', '10000001']) {
    await field.fill(text);
    await expect(page.getByText('Enter a whole number up to 10,000,000')).toBeVisible();
    await expect(page.getByRole('heading', { level: 1 })).toContainText('40,000');
    await page.getByRole('button', { name: 'Ask my AI about this volume' }).click();
    await expect(field).toBeFocused();
    await expect(page.getByRole('dialog')).toHaveCount(0);
  }
  await field.fill('41,000');
  await expect(field).toHaveAttribute('aria-invalid', 'false');
});

test('the slider says the value it holds, on the chart and past its end', async ({ page }) => {
  await page.goto('/');
  const field = page.getByLabel('Deliveries a month', { exact: true });
  const slider = page.getByRole('slider');
  await field.fill('95003');
  await expect(slider).toHaveValue('95000');
  await expect(slider).toHaveAttribute('aria-valuetext', '95,000 deliveries');
  await field.fill('1000000');
  await expect(slider).toHaveAttribute('aria-valuetext', '200,000 deliveries, the end of the chart');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Scale is cheapest at 1,000,000 deliveries a month');
});

test('the chat calls the site\'s MCP tools and shows their bills under the answer', async ({ page }) => {
  let sent = '';
  await useScriptedModel(page, ({ model, messages }) => {
    expect(model).toBe('openrouter/free');
    if (messages.at(-1)?.role !== 'tool') {
      sent = JSON.stringify(messages.at(-1)?.content);
      return [
        { tool: 'compare_plans', args: { monthly_deliveries: 40_000 } },
        { tool: 'find_upgrade_point', args: { plan: 'growth' } },
      ];
    }
    return 'Take Growth at $59.00 a month. Scale becomes cheaper at 95,003 deliveries.';
  });
  await page.goto('/');
  await page.getByRole('button', { name: 'Ask my AI about this volume' }).click();
  const panel = page.getByRole('dialog', { name: 'Plan assistant' });
  await expect(panel).toContainText('Take Growth at $59.00 a month.');
  expect(sent).toContain('I send 40,000 webhook deliveries a month.');
  const receipt = panel.getByRole('list', { name: 'Bills worked out by this site' });
  await expect(receipt.getByRole('listitem')).toHaveCount(5);
  await expect(receipt).toContainText('Growth at 40,000');
  await expect(receipt).toContainText('Growth at 95,003');
});

test('a visitor with no AI account is offered a way to connect one', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Open the plan assistant' }).click();
  await expect(page.getByRole('dialog', { name: 'Plan assistant' })
    .getByRole('button', { name: 'Sign in with OpenRouter' })).toBeVisible();
});

test('the page fits a phone with no sideways scroll', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto('/');
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(375);
});
