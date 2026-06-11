import { expect, test, chromium } from '@playwright/test';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const extensionPath = repoRoot;

test('ChatGPT fixture injects the snap UI and copies Markdown offline', async () => {
  const userDataDir = test.info().outputPath('chromium-profile');
  const context = await chromium.launchPersistentContext(userDataDir, {
    channel: 'chromium',
    headless: true,
    args: [
      `--disable-extensions-except=${extensionPath}`,
      `--load-extension=${extensionPath}`,
    ],
  });

  try {
    await context.grantPermissions(['clipboard-read', 'clipboard-write'], {
      origin: 'https://chatgpt.com',
    });

    await context.route('https://chatgpt.com/c/offline-fixture', async (route) => {
      await route.fulfill({
        path: path.join(repoRoot, 'tests/fixtures/chatgpt/page.html'),
        contentType: 'text/html',
      });
    });

    const page = await context.newPage();
    await page.goto('https://chatgpt.com/c/offline-fixture');

    const snapButton = page.locator('.ai-snapper-btn');
    await expect(snapButton).toBeVisible();
    await expect(snapButton).toHaveAttribute('title', /ChatGPT/);

    await snapButton.click();
    await page.locator('.ai-snapper-menu button[data-act="copy"]').click();

    await expect(page.locator('.ai-snapper-toast')).toContainText('Copied 2 message');

    const clipboardText = await page.evaluate(() => navigator.clipboard.readText());
    expect(clipboardText).toContain('# Offline ChatGPT Fixture - ChatGPT');
    expect(clipboardText).toContain('## 👤 User');
    expect(clipboardText).toContain('How do I test a Chrome extension?');
    expect(clipboardText).toContain('## 🤖 Assistant');
    expect(clipboardText).toContain('Use fast DOM unit tests and a browser integration layer.');
  } finally {
    await context.close();
  }
});
