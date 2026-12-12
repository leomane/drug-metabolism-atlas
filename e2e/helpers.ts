/** What both specs do before they look at anything: listen for errors, open the app, wait for the body. */

import { expect, type Page } from '@playwright/test';

/** The errors the page throws or logs from now on. Each spec ends by expecting none. */
export function collectErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  return errors;
}

/** Open the app and wait until the hero body is in the scene. Software rendering is slow, so the wait is long. */
export async function openApp(page: Page): Promise<void> {
  await page.goto('/');
  await expect(page.locator('.stage')).toHaveAttribute('data-body', 'ready', { timeout: 60_000 });
}
