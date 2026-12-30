import { expect, test } from '@playwright/test';

test('unchecking terms keeps a guest contact draft out of previews after reload', async ({ page }) => {
  const previews: string[] = [];
  page.on('request', (request) => {
    if (request.method() === 'POST' && request.url().includes('/api/v1/qr?preview=1')) {
      previews.push(request.postDataJSON().payload.email);
    }
  });
  await page.clock.install();
  await page.goto('/');
  const terms = page.locator('#terms-accept');
  const email = page.locator('#vcard-email');
  const image = page.locator('img[alt="QR Code"]');
  await page.locator('#content-type').selectOption('vcard');
  await page.locator('#vcard-first').fill('Example');
  await email.fill('first@example.test');
  await terms.check();
  await page.clock.runFor(500);
  await expect(image).toBeVisible();
  expect(previews).toEqual(['first@example.test']);

  await terms.uncheck();
  await email.fill('edited@example.test');
  await page.clock.runFor(500);
  await expect(image).toHaveCount(0);
  await page.reload();
  await expect(email).toHaveValue('edited@example.test');
  await page.clock.runFor(500);
  await expect(terms).not.toBeChecked();
  await expect(page.getByRole('button', { name: 'Generate QR code' })).toBeDisabled();
  expect(previews).toEqual(['first@example.test']);

  await terms.check();
  await page.clock.runFor(500);
  await expect(image).toBeVisible();
  expect(previews).toEqual(['first@example.test', 'edited@example.test']);
});

test('Wi-Fi data stays out of drafts and live previews across mode changes', async ({ page }) => {
  const requests: { url: string; body: string }[] = [];
  page.on('request', (request) => {
    if (request.method() === 'POST' && request.url().includes('/api/v1/qr')) {
      requests.push({ url: request.url(), body: request.postData() || '' });
    }
  });
  await page.addInitScript(() => {
    localStorage.setItem('open-qr-draft', JSON.stringify({
      kind: 'wifi',
      targetUrl: 'https://legacy.example.test/',
      payload: {
        wifi: { ssid: 'legacy-network', password: 'legacy-password' },
        vcard: { email: 'legacy@example.test' }
      }
    }));
  });
  await page.clock.install();
  await page.goto('/');
  const draft = () => page.evaluate(() => localStorage.getItem('open-qr-draft') || '');
  const mode = page.locator('#content-type');
  const ssid = page.locator('#wifi-ssid');
  const password = page.locator('#wifi-password');
  const generate = page.getByRole('button', { name: 'Generate QR code' });
  await expect(mode).toHaveValue('wifi');
  await expect(ssid).toHaveValue('');
  await expect(password).toHaveValue('');
  expect(await draft()).not.toContain('legacy');

  await page.locator('#terms-accept').check();
  await ssid.fill('demo-network');
  await password.fill('demo-password');
  await page.clock.runFor(500); // Advance past the live preview debounce.
  expect(requests).toHaveLength(0);
  expect(await draft()).not.toContain('demo-');

  await generate.click();
  await expect(page.locator('img[alt="QR Code"]')).toBeVisible();
  expect(requests).toHaveLength(1);
  expect(requests[0]!.url).toMatch(/\/api\/v1\/qr$/);
  expect(JSON.parse(requests[0]!.body).payload.password).toBe('demo-password');
  await page.locator('#wifi-encryption').selectOption('nopass');
  await expect(page.locator('img[alt="QR Code"]')).toHaveCount(0);
  await generate.click();
  await expect(page.locator('img[alt="QR Code"]')).toBeVisible();
  expect(JSON.parse(requests[1]!.body).payload).not.toHaveProperty('password');

  await page.locator('#wifi-encryption').selectOption('WPA');
  await expect(password).toHaveValue('');
  await password.fill('demo-new-password');
  await mode.selectOption('url');
  await page.locator('#target-url').fill('https://example.test/');
  await page.clock.runFor(500);
  await expect(page.locator('img[alt="QR Code"]')).toBeVisible();
  expect(requests[2]!.body).not.toContain('demo-');
  expect(await draft()).not.toContain('demo-');
  await mode.selectOption('wifi');
  await expect(ssid).toHaveValue('');
  await expect(password).toHaveValue('');
  expect(await draft()).not.toContain('example.test');
});
