/** What the specs share: listening for errors, opening the app, the phones it is checked on, and a few measurements. */

import { expect, type Locator, type Page } from '@playwright/test';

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

/**
 * A phone held upright, as its browser shows the page: the address bar and the toolbar take the rest.
 * `model` is the least share of the screen's height the model keeps. The narrowest phone gives up a
 * little of it, because its captions wrap onto more lines and the sheet is a line taller for them.
 */
export const PHONES = [
  { name: 'an iPhone', width: 390, height: 664, model: 0.5 },
  { name: 'a small Android phone', width: 360, height: 640, model: 0.5 },
  { name: 'the narrowest phone', width: 320, height: 568, model: 0.45 },
];
/** A phone on its side: too short to stack the model and the step, so they stand side by side. */
export const SIDEWAYS = [
  { name: 'a phone', width: 844, height: 390 },
  { name: 'a small phone', width: 568, height: 320 },
];

export const box = async (locator: Locator) => (await locator.boundingBox())!;
/** Whether the page fits the screen both ways, so that nothing scrolls but the step's own words. */
export const pageFits = (page: Page) =>
  page.evaluate(() => {
    const root = document.documentElement;
    return root.scrollWidth <= root.clientWidth && root.scrollHeight <= root.clientHeight;
  });

/** Where the credit's words are drawn: the text itself, which may be narrower than its box or run out of it. */
export const creditWords = (page: Page) =>
  page.evaluate(() => {
    const words = document.createRange();
    words.selectNodeContents(document.querySelector('.stage-credit')!);
    const { left, top, right, bottom } = words.getBoundingClientRect();
    return { left, top, right, bottom, height: bottom - top };
  });
