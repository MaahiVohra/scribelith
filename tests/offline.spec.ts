import { expect, test } from '@playwright/test';

test('the app starts offline after the first visit', async ({ page, context }) => {
  await page.goto('/');
  await page.evaluate(async () => navigator.serviceWorker.ready);
  await context.setOffline(true);
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Scribelith' })).toBeVisible();
});
