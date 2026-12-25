import { expect, test } from '@playwright/test';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

test.beforeEach(async ({ page }) => {
  await page.route('**/*', route => {
    const url = new URL(route.request().url());
    return url.origin === 'http://127.0.0.1:4173' ? route.continue() : route.abort();
  });
});

test('a manipulated broadcast manifest is discarded without rendering its contents', async ({ page }) => {
  await page.goto('/tests/e2e/blank.html');
  await page.evaluate(() => {
    localStorage.setItem('slzb_broadcast_synthetic', JSON.stringify({
      mode: 'result',
      result: { title: '<img src=x onerror="window.__privacyXss=1">' }
    }));
  });
  await page.goto('/slzb-v3/sports-broadcast.html?mode=manifest&manifestId=slzb_broadcast_synthetic');
  await expect(page.locator('body')).toContainText('Öffentliche Broadcast-Ausgaben bleiben gesperrt');
  expect(await page.evaluate(() => localStorage.getItem('slzb_broadcast_synthetic'))).toBeNull();
  expect(await page.evaluate(() => window.__privacyXss)).toBeUndefined();
  await expect(page.locator('img[onerror]')).toHaveCount(0);
});

test('participant data cannot escape the editorial privacy button', async ({ page }) => {
  await page.goto('/tests/e2e/blank.html');
  await page.addScriptTag({ path: path.join(root, 'slzb-v3/app.js') });
  await page.addScriptTag({ path: path.join(root, 'slzb-v3/features/editorial/achievement-detail.js') });
  const payload = '<img src=x onerror=window.__privacyXss=1>" onclick="window.__privacyXss=1';
  await page.evaluate(name => {
    window.Auth = { canDo: () => true };
    window.SLZB_DB = { getSchueler: () => ({ anzeigename: name }) };
    window.renderBeteiligteTabelle = () => '';
    window.zeigeDatenschutzRedaktionsklaerungAusButton = button => {
      window.__privacyNames = JSON.parse(button.dataset.athleteNames);
    };
    document.body.innerHTML = renderDatenschutzTab({
      id: 'synthetic-result',
      beteiligte: [{ schuelerId: 'synthetic-person', anzeigename: name }]
    });
  }, payload);
  const button = page.locator('button[data-athlete-names]');
  await button.click();
  expect(await page.evaluate(() => window.__privacyNames)).toEqual([payload]);
  expect(await page.evaluate(() => window.__privacyXss)).toBeUndefined();
  await expect(page.locator('img[onerror]')).toHaveCount(0);
});
