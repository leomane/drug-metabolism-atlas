/**
 * Step 2's promises about the journey, checked in a real browser against the
 * production build, on the real model:
 *
 * - it plays by itself from the moment the body is in, leaves every step up
 *   long enough to be read and shows that step's time running on its bar,
 *   stops at the fork until someone presses Play, and can be played again
 *   from the end;
 * - every step can be reached by button, by the rail and from the keyboard,
 *   and says what data/codeine.json says, with its sources linked;
 * - the journey's point, the one sentence the data file gives it, stands
 *   over the first step's words on every screen, long enough to be read; in
 *   a window with the height it stays there, and where it does not stay it
 *   costs no later step a line and the model nothing;
 * - the fork is drawn to scale, with both molecules, and its controls stay
 *   in reach however long the figure is;
 * - under reduced motion nothing moves by itself;
 * - on a phone the model keeps its own half of the screen, clear of the
 *   sheet that carries the step; the notes and the fork's figure are one
 *   tap away, and the figure waits for the dose to reach the liver; the
 *   organ list waits behind a button in the title's row;
 * - on the narrowest phone nothing a step says is cut, and on a phone held
 *   sideways the step stands beside the model instead of under it;
 * - a finger is not a mouse: a tap may wobble, a swipe turns the body as far
 *   as the same swipe does on a laptop, and no button stays lit once tapped;
 * - and the picture agrees with the words: the organ a step is about is the
 *   one that lights up, and the line grows as the dose travels.
 *
 * CI draws in software at a few frames a second, so nothing here asserts
 * that something happens quickly, only that it does not happen too soon.
 */

import { readFileSync } from 'node:fs';
import { expect, type Locator, type Page } from '@playwright/test';
import type { RouteStep } from '../src/journey/journey';
import { MARKS } from '../src/scene/timing';
import { MIN_TARGET_PX, PHONES, type Point, SIDEWAYS, TABLET, type Tint, box, collectErrors, creditWords, differing, frameHold, openApp, pageFits, painted, test, touchScreen, twoFrames } from './helpers';

const { route: ROUTE, thesis: THESIS } = JSON.parse(readFileSync(new URL('../data/codeine.json', import.meta.url), 'utf8')) as {
  route: RouteStep[];
  thesis: { headline: string; src: string[] };
};
const FORK = ROUTE.find((step) => step.fork)!;
const LAST = ROUTE[ROUTE.length - 1];
const ACTION = ROUTE.find((step) => step.role === 'site_of_action')!;

/** The pace the journey promises a reader: 200 words a minute. */
const WORDS_PER_SECOND = 200 / 60;
/** How long a step's words take to read at that pace, in seconds. The journey's point stands over the first step, and is read in its time. */
function readingSeconds(step: RouteStep): number {
  const over = step === ROUTE[0] ? THESIS.headline : undefined;
  const words = [over, step.title, step.caption, step.part_note, step.agent_note].filter(Boolean).join(' ').split(/\s+/).length;
  return words / WORDS_PER_SECOND;
}
/** --coral, --teal and --ink in src/index.css, as a browser reports them. */
const CORAL = 'rgb(255, 122, 107)';
const TEAL = 'rgb(45, 212, 191)';
const INK = 'rgb(232, 236, 241)';
/**
 * What the first step lights: the warm near-white line the dose draws behind it, and the pale gold of the gullet
 * it runs down. Brighter than any part the step is not about, which is drawn at a third of its strength.
 */
const FIRST_LIT: Tint = { hue: [25, 65], saturation: 0.08, value: 0.6 };
/** Software rendering is slow: how long to wait for something the journey does by itself. */
const SLOW = { timeout: 45_000 };
/** The least time the dose takes over a step's stretch of path, in seconds (TRAVEL_SECONDS in src/journey/steps.ts is 3.2). */
const TRAVEL_AT_LEAST = 3;

interface StepSeen {
  step: string;
  /** performance.now() in the page when the step came up. */
  at: number;
}

/** Load the app and wait for the journey panel. Returns the errors the page logs from then on. */
async function openJourney(page: Page): Promise<string[]> {
  const errors = collectErrors(page);
  // Note, inside the page, the moment each step comes up: the test's own clock is too far away to time it.
  // Likewise the moment the sheet opens, by itself or by hand. And count the frames the page draws:
  // the journey only moves on a frame, so a check that finds it standing still can say whether the
  // page had stopped drawing.
  await page.addInitScript(() => {
    const seen: { step: string; at: number }[] = [];
    const opened: { step: string; at: number }[] = [];
    const frames = { drawn: 0 };
    let open = false;
    Object.assign(window, { __stepsSeen: seen, __sheetOpened: opened, __frames: frames });
    const count = () => {
      frames.drawn += 1;
      requestAnimationFrame(count);
    };
    requestAnimationFrame(count);
    new MutationObserver(() => {
      const step = document.querySelector('.journey-rail [aria-current="step"]')?.getAttribute('data-step');
      if (!step) return;
      if (seen[seen.length - 1]?.step !== step) seen.push({ step, at: performance.now() });
      const now = document.querySelector('.journey')?.hasAttribute('data-open') ?? false;
      if (now && !open) opened.push({ step, at: performance.now() });
      open = now;
    }).observe(document, { subtree: true, childList: true, attributes: true, attributeFilter: ['aria-current', 'data-open'] });
  });
  await openApp(page);
  await expect(page.locator('.journey')).toBeVisible();
  return errors;
}

/** The parts of the panel the checks read and press. */
function panel(page: Page) {
  const controls = page.locator('.journey-controls');
  return {
    current: page.locator('.journey-rail [aria-current="step"]'),
    rail: (step: number) => page.locator(`.journey-rail [data-step="${step}"]`),
    title: page.locator('.journey h2'),
    caption: page.locator('.journey-caption'),
    body: page.locator('.journey-body'),
    /** The journey's point, over the step's words. */
    thesis: page.locator('.journey-thesis'),
    /** The step's own sources. The journey's point, over them, has a row of its own. */
    sources: page.locator('.journey-body .journey-sources a'),
    controls,
    play: page.locator('.journey-play'),
    back: controls.getByRole('button', { name: 'Back' }),
    next: controls.getByRole('button', { name: 'Next' }),
    /** What a screen reader is told. */
    spoken: page.locator('p.sr-only[aria-live]'),
  };
}

/** The step on show and how much of its bar on the rail is filled, from 0 to 1, as the browser draws it. */
const cue = (page: Page) =>
  page.evaluate(() => {
    const bar = document.querySelector<HTMLElement>('.journey-rail [aria-current="step"]')!;
    return { step: bar.dataset.step, fill: parseFloat(getComputedStyle(bar, '::after').width) / bar.getBoundingClientRect().width };
  });
/** The bar of the step on show is full: no timer is running. */
const cueIsFull = (page: Page) => expect.poll(async () => (await cue(page)).fill, SLOW).toBeCloseTo(1, 2);

const onStep = (current: Locator, step: number, options?: { timeout: number }) =>
  expect(current).toHaveAttribute('data-step', String(step), options);

/** How many frames the page has drawn since it opened, as openJourney's script counts them. */
const framesDrawn = (page: Page) => page.evaluate(() => (window as unknown as { __frames: { drawn: number } }).__frames.drawn);
/** Wait until the page has drawn this many more frames: the scene moves its camera on a frame, not on the event. */
async function afterFrames(page: Page, frames: number): Promise<void> {
  const least = (await framesDrawn(page)) + frames;
  await page.waitForFunction((count) => (window as unknown as { __frames: { drawn: number } }).__frames.drawn >= count, least, SLOW);
}

test('plays by itself at a pace that can be read, stops at the fork, and plays again from the end', async ({ page }) => {
  test.setTimeout(300_000);
  const errors = await openJourney(page);
  const { current, rail, title, play, spoken } = panel(page);

  await onStep(current, 1);
  await expect(play).toHaveText('Pause');
  await expect(spoken).toHaveText('The journey is playing.');

  // A step at rest shows that it is counting: two looks at one step's bar, and the second is fuller.
  await expect
    .poll(async () => {
      const before = await cue(page);
      await page.waitForTimeout(800);
      const after = await cue(page);
      return before.step === after.step && before.fill < after.fill && after.fill < 1;
    }, { ...SLOW, message: "the bar of the step on show fills while the step is read" })
    .toBe(true);

  // Nobody touches anything: it reaches the fork, and stops there.
  await onStep(current, FORK.step, { timeout: 200_000 });
  await expect(title).toHaveText(FORK.title);
  await expect(play).toHaveText('Play', SLOW);
  await expect(page.locator('.fork-bar')).toBeVisible();
  // Nothing is counting at the fork, so its bar is full, and the steps behind the dose stay lit.
  await cueIsFull(page);
  await expect(page.locator('.journey-rail [data-passed]')).toHaveCount(FORK.step - 1);
  // Quiet while it played; now the step it stopped on is read out.
  await expect(spoken).toContainText(`Step ${FORK.step} of ${ROUTE.length}. ${FORK.title}.`);

  // Every step on the way stayed up for as long as its words take to read.
  const seen = await page.evaluate(() => (window as unknown as { __stepsSeen: StepSeen[] }).__stepsSeen);
  expect(seen.map((entry) => Number(entry.step))).toEqual(ROUTE.slice(0, FORK.step).map((step) => step.step));
  for (let i = 0; i + 1 < seen.length; i += 1) {
    const shown = (seen[i + 1].at - seen[i].at) / 1000;
    expect(shown, `step ${seen[i].step} was up for ${shown.toFixed(1)} s`).toBeGreaterThanOrEqual(readingSeconds(ROUTE[i]));
  }

  // The fork waits. Its figure is not something to read on a timer.
  await page.waitForTimeout(5_000);
  await onStep(current, FORK.step);
  await expect(play).toHaveText('Play');

  // Play goes straight on to the next step.
  await play.click();
  await onStep(current, FORK.step + 1);
  await expect(play).toHaveText('Pause');

  // The end, reached by hand to save a minute: nothing is left to play but the whole thing again.
  await rail(LAST.step).click();
  await expect(play).toHaveText('Play again', SLOW);
  await expect(spoken).toContainText('End of the journey.');
  await play.click();
  await onStep(current, 1);
  await expect(play).toHaveText('Pause');

  expect(errors).toEqual([]);
});

test('steps by button, rail and keyboard, and says what the data file says', async ({ page }) => {
  const errors = await openJourney(page);
  const { current, rail, title, caption, sources, controls, play, back, next, spoken } = panel(page);

  // A step by hand stops the journey playing, and with no timer running its bar is full.
  await next.click();
  await onStep(current, 2);
  await expect(play).toHaveText('Play');
  await cueIsFull(page);
  await expect(spoken).toContainText(`Step 2 of ${ROUTE.length}. ${ROUTE[1].title}.`);
  await back.click();
  await onStep(current, 1);
  await expect(back).toBeDisabled();

  // The keyboard, with no button holding the focus.
  await page.locator('h1').click();
  await page.keyboard.press('ArrowRight');
  await onStep(current, 2);
  await page.keyboard.press('ArrowLeft');
  await onStep(current, 1);
  await page.keyboard.press('Space');
  await expect(play).toHaveText('Pause');
  await page.keyboard.press('Space');
  await expect(play).toHaveText('Play');

  // Looking at one organ stops the journey too, and Escape gives the view back.
  await play.click();
  await expect(play).toHaveText('Pause');
  await page.locator('.parts [data-part="liver"]').click();
  await expect(play).toHaveText('Play');
  await expect(page.locator('.stage')).toHaveAttribute('data-selected', 'liver');
  await page.keyboard.press('Escape');
  await expect(page.locator('.stage')).not.toHaveAttribute('data-selected');

  // Every step, from the rail: its own title and caption, its notes, and sources that can be followed.
  const controlsAt: number[] = [];
  for (const step of ROUTE) {
    await rail(step.step).click();
    await onStep(current, step.step);
    await expect(title).toHaveText(step.title);
    // The title wears coral where the drug acts and teal where it is excreted, as the organ does.
    await expect(title).toHaveCSS('color', step.role === 'site_of_action' ? CORAL : step.role === 'site_of_clearance' ? TEAL : INK);
    await expect(caption).toHaveText(step.caption);
    if (!step.fork) controlsAt.push(Math.round((await box(controls)).y));
    await expect(page.locator('.journey-count')).toContainText(`Step ${step.step} of ${ROUTE.length}`);
    for (const note of [step.part_note, step.agent_note]) {
      if (note) await expect(page.locator('.journey-note', { hasText: note })).toHaveCount(1);
    }
    const links = await sources.evaluateAll((anchors) => anchors.map((a) => ({ text: a.textContent ?? '', href: a.getAttribute('href') ?? '' })));
    expect(links.length, `step ${step.step} cites something`).toBeGreaterThan(0);
    for (const link of links) {
      expect(link.href, `step ${step.step}`).toMatch(/^https:\/\//);
      expect(link.text.trim(), `step ${step.step}`).not.toBe('');
    }
    // Two links that read the same but go to different places are no use to a screen reader.
    expect(new Set(links.map((link) => link.text)).size, `step ${step.step} link names`).toBe(links.length);
  }
  await expect(next).toBeDisabled();
  // The controls sat in one place for every step but the fork, so Next can be pressed again without looking.
  expect(new Set(controlsAt).size, `the controls sat at ${controlsAt.join(', ')}`).toBe(1);

  // Each bar of the rail is big enough to hit, though the bar drawn in it is 3px.
  for (const box of await page.locator('.journey-rail button').evaluateAll((buttons) => buttons.map((b) => b.getBoundingClientRect()))) {
    expect(box.width).toBeGreaterThanOrEqual(MIN_TARGET_PX);
    expect(box.height).toBeGreaterThanOrEqual(MIN_TARGET_PX);
  }

  // In a short window the panel gives up height from its words, not its buttons: the controls stay
  // on screen and in one place, between the step with the most to say and one with the least.
  await page.setViewportSize({ width: 1280, height: 620 });
  await expect(controls).toBeInViewport({ ratio: 1 });
  const longest = Math.round((await box(controls)).y);
  await rail(2).click();
  await onStep(current, 2);
  expect(Math.round((await box(controls)).y)).toBe(longest);
  // And the organ list, always out in a window this wide (its phone button is not shown), stops
  // above the hint line under it, instead of running over it.
  await expect(page.locator('.parts-toggle')).toBeHidden();
  const [list, hint] = [await box(page.locator('.parts')), await box(page.locator('.stage-hint'))];
  expect(list.y + list.height, 'the organ list ends above the hint').toBeLessThanOrEqual(hint.y);

  expect(errors).toEqual([]);
});

test('heads the journey with its point: on the first screen, and at every step where the window has the height', async ({ page }) => {
  // Without motion nothing plays, so the first screen stays up while it is read here.
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const errors = await openJourney(page);
  const { current, rail, body, thesis, sources, controls } = panel(page);
  const bars = page.locator('.journey-rail');
  const scrolls = () => body.evaluate((element) => element.scrollHeight > element.clientHeight);
  const top = async (part: Locator) => Math.round((await box(part)).y);

  // The first screen, in the window the other checks use: 720 px high, too short for the sentence and the longest step together.
  await onStep(current, 1);
  await expect(thesis).toBeVisible();
  await expect(thesis.locator('p').first()).toHaveText(THESIS.headline);
  // It is set in the title's face, larger than a caption, so that it is not read as the first step's own words.
  const [sentence, words] = [thesis.locator('p').first(), page.locator('.journey-caption')];
  await expect(sentence).toHaveCSS('font-family', /Space Grotesk/);
  await expect(words).toHaveCSS('font-family', /Space Mono/);
  const size = (part: Locator) => part.evaluate((element) => parseFloat(getComputedStyle(element).fontSize));
  expect(await size(sentence)).toBeGreaterThan(await size(words));
  // What it leans on is linked under it by name, each in a tab of its own, and the step keeps its own row of sources.
  const cited = await thesis
    .locator('a')
    .evaluateAll((anchors) => anchors.map((a) => ({ text: (a.textContent ?? '').trim(), href: a.getAttribute('href') ?? '', inTab: (a as HTMLAnchorElement).target === '_blank' })));
  expect(cited).toHaveLength(THESIS.src.length);
  for (const link of cited) {
    expect(link.href).toMatch(/^https:\/\//);
    expect(link.text).not.toBe('');
    expect(link.inTab).toBe(true);
  }
  expect(new Set(cited.map((link) => link.text)).size).toBe(cited.length);
  for (const link of await thesis.locator('a').all()) await expect(link).toBeInViewport({ ratio: 1 });
  expect(await sources.count(), 'the first step cites its own sources').toBeGreaterThan(0);
  // It stands under the rail and over the step's words, and the first step is read whole under it.
  const first = { rail: await box(bars), thesis: await box(thesis), words: await box(body), controls: await top(controls) };
  expect(first.thesis.y).toBeGreaterThanOrEqual(first.rail.y + first.rail.height);
  expect(first.thesis.y + first.thesis.height).toBeLessThanOrEqual(first.words.y);
  expect(await scrolls(), 'the first step is read without scrolling').toBe(false);

  // The next step takes the sentence's lines: it is gone, the rail and the buttons are where they were, and the
  // longest step has the room it had before there was a sentence.
  await rail(2).click();
  await onStep(current, 2);
  await expect(thesis).toBeHidden();
  expect(await top(bars), 'the rail has not moved').toBe(Math.round(first.rail.y));
  expect(await top(controls), 'the buttons have not moved').toBe(first.controls);
  await rail(ACTION.step).click();
  await onStep(current, ACTION.step);
  await expect(thesis).toBeHidden();
  expect(await scrolls(), 'the longest step is read without scrolling').toBe(false);
  // Back on the first screen it is there again.
  await rail(1).click();
  await onStep(current, 1);
  await expect(thesis).toBeVisible();

  // A window with the height, at the least height that counts: the sentence stays, in one place, and no step's
  // words are pushed out of view by it. The fork's figure scrolls under it, as it scrolls anywhere.
  await page.setViewportSize({ width: 1280, height: 800 });
  const stays = new Set<string>();
  const controlsAt = new Set<number>();
  for (const step of ROUTE) {
    await rail(step.step).click();
    await onStep(current, step.step);
    await expect(thesis, `step ${step.step}`).toBeVisible();
    await expect(controls).toBeInViewport({ ratio: 1 });
    if (step.fork) {
      expect(await scrolls()).toBe(true);
      await expect(page.locator('.fork-bar')).toBeInViewport();
      continue;
    }
    expect(await scrolls(), `step ${step.step} is read without scrolling`).toBe(false);
    const at = await box(thesis);
    stays.add(`${Math.round(at.y)} ${Math.round(at.height)}`);
    controlsAt.add(await top(controls));
  }
  expect([...stays], 'the sentence is in one place on every step').toHaveLength(1);
  expect([...controlsAt], 'and so are the buttons').toHaveLength(1);
  // One pixel shorter, and it is the first screen's again.
  await page.setViewportSize({ width: 1280, height: 799 });
  await expect(thesis).toBeHidden();
  await rail(1).click();
  await onStep(current, 1);
  await expect(thesis).toBeVisible();

  // A tablet upright has the height and the width, so the sentence stays there too.
  await page.setViewportSize({ width: TABLET.width, height: TABLET.height });
  await rail(ACTION.step).click();
  await onStep(current, ACTION.step);
  await expect(thesis).toBeVisible();
  expect(await scrolls(), 'the longest step is read without scrolling on a tablet').toBe(false);
  // A tall phone has the height and not the width. Its sheet is a few lines high however tall the screen is, so
  // there the sentence is the first screen's, as on any phone.
  await page.setViewportSize({ width: 430, height: 932 });
  await expect(thesis).toBeHidden();
  await rail(1).click();
  await onStep(current, 1);
  await expect(thesis).toBeVisible();
  await rail(2).click();
  await onStep(current, 2);
  await expect(thesis).toBeHidden();

  expect(errors).toEqual([]);
});

test('draws the fork to scale, with both molecules, and keeps the controls in reach', async ({ page }) => {
  const errors = await openJourney(page);
  const { current, rail, body, controls } = panel(page);

  await rail(FORK.step).click();
  await onStep(current, FORK.step);

  // The bands are as wide as their shares: 10, 60, 10 and the 20 nobody has assigned.
  const bands = page.locator('.fork-band');
  await expect(bands).toHaveCount(4);
  const widths = await bands.evaluateAll((elements) => elements.map((element) => element.getBoundingClientRect().width));
  const whole = widths.reduce((sum, width) => sum + width, 0);
  const shares = widths.map((width) => width / whole);
  [0.1, 0.6, 0.1, 0.2].forEach((share, index) => expect(shares[index]).toBeCloseTo(share, 2));
  // Only the branch that matters is coral.
  await expect(bands.nth(0)).toHaveCSS('background-color', CORAL);
  for (const index of [1, 2, 3]) await expect(bands.nth(index)).not.toHaveCSS('background-color', CORAL);
  // In the key too: its swatch and its name, and no other row's.
  const rows = page.locator('.fork-keys li');
  await expect(rows.nth(0).locator('.fork-swatch')).toHaveCSS('background-color', CORAL);
  await expect(rows.nth(0).locator('.fork-product')).toHaveCSS('color', CORAL);
  for (const index of [1, 2, 3]) await expect(rows.nth(index).locator('.fork-product')).toHaveCSS('color', INK);

  // Both drawings arrive, and only once someone gets this far.
  for (const image of await page.locator('.fork-change img').all()) {
    await image.scrollIntoViewIfNeeded();
    await expect.poll(() => image.evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth > 0)).toBe(true);
  }
  await expect(page.locator('.fork-change img')).toHaveCount(2);

  // The figure is longer than the panel, so it scrolls, and the controls stay where they were.
  const before = await box(controls);
  expect(await body.evaluate((element) => element.scrollHeight > element.clientHeight)).toBe(true);
  await body.evaluate((element) => element.scrollTo(0, element.scrollHeight));
  await expect(page.locator('.fork-variation')).toBeInViewport();
  await expect(page.locator('.journey-body .journey-sources a').last()).toBeInViewport();
  await expect(controls).toBeInViewport({ ratio: 1 });
  expect(await box(controls)).toEqual(before);

  expect(errors).toEqual([]);
});

test('moves nothing by itself under reduced motion', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const errors = await openJourney(page);
  const { current, rail, play, back, next } = panel(page);

  await onStep(current, 1);
  await expect(play).toHaveCount(0);
  await expect(page.locator('.journey-pace')).toContainText('reduced motion');
  await cueIsFull(page);
  // Longer than the first step takes to play: it has not moved on.
  await page.waitForTimeout((readingSeconds(ROUTE[0]) + 4) * 1000);
  await onStep(current, 1);

  await next.click();
  await onStep(current, 2);
  await back.click();
  await onStep(current, 1);
  await rail(LAST.step).click();
  await onStep(current, LAST.step);
  await expect(next).toBeDisabled();
  await expect(play).toHaveCount(0);

  expect(errors).toEqual([]);
});

const [IPHONE, , NARROWEST] = PHONES;
const NOTED = ROUTE.find((step) => !step.fork && (step.part_note || step.agent_note))!;

for (const phone of PHONES) {
  test(`on ${phone.name}, keeps the model clear of the sheet at every step`, async ({ page }) => {
    await page.setViewportSize(phone);
    const errors = await openJourney(page);
    const { current, rail, controls } = panel(page);

    // The title is one line, not a quarter of the screen, and nothing pushes the page sideways.
    expect((await box(page.locator('.masthead'))).height).toBeLessThanOrEqual(44);
    expect(await pageFits(page)).toBe(true);
    // Under the sheet there is the credit and nothing else: one line, clear of the sheet, all of it on screen.
    const [credit, foot] = [await creditWords(page), await box(page.locator('.journey'))];
    expect(credit.top, 'the credit starts below the sheet').toBeGreaterThanOrEqual(foot.y + foot.height);
    expect(credit.height, 'the credit is one line').toBeLessThan(24);
    expect(credit.left).toBeGreaterThanOrEqual(0);
    expect(credit.right, 'the credit ends on the screen').toBeLessThanOrEqual(phone.width);
    expect(credit.bottom).toBeLessThanOrEqual(phone.height);

    // Every step but the fork: the sheet starts where the model's own area ends, at one height,
    // so the organ a step lights is never behind its caption and the buttons never move.
    // The first screen is the one exception, and a bounded one. The journey's point stands over the
    // first step's words there, and the sheet rises over the foot of the model's area by as much as
    // the two need, 3rem at most. The model's area keeps its size, so nothing in the picture moves
    // when the next step takes the sentence's place.
    const controlsAt = new Set<number>();
    const sheetTops = new Set<number>();
    const modelHeights = new Set<number>();
    for (const step of ROUTE.filter((entry) => !entry.fork)) {
      const opening = step === ROUTE[0];
      await rail(step.step).click();
      await onStep(current, step.step);
      // One look at the page per step: each question asked of the browser costs a frame here.
      const seen = await page.evaluate(() => {
        const rect = (selector: string) => document.querySelector(selector)!.getBoundingClientRect();
        const [canvas, sheet, words] = [rect('.stage-canvas'), rect('.journey'), rect('.journey-body')];
        // "Step 6 of 9", without the name beside it: several pieces of text, on however many lines.
        const count = document.createRange();
        count.setStart(document.querySelector('.journey-count')!, 0);
        count.setEndBefore(document.querySelector('.journey-count span')!);
        return {
          countLines: new Set(Array.from(count.getClientRects(), (piece) => Math.round(piece.top))).size,
          canvasBottom: canvas.bottom,
          canvasHeight: canvas.height,
          sheet: { top: sheet.top, left: sheet.left, right: sheet.right },
          controlsY: Math.round(rect('.journey-controls').top),
          // How far the caption and the step's sources run past the foot of the words' own box.
          cut: Math.max(rect('.journey-caption').bottom, rect('.journey-body .journey-sources').bottom) - words.bottom,
          notes: Array.from(document.querySelectorAll<HTMLElement>('.journey-note'), (note) => note.offsetHeight),
          toggles: document.querySelectorAll('.journey-toggle').length,
          // The journey's point: its words, where they are drawn (nowhere, when it is not shown), and the rail over it.
          thesis: { words: document.querySelector('.journey-thesis p')!.textContent, top: rect('.journey-thesis').top, bottom: rect('.journey-thesis').bottom },
          railBottom: rect('.journey-rail').bottom,
          wordsTop: words.top,
          rem: parseFloat(getComputedStyle(document.documentElement).fontSize),
        };
      });
      if (opening) {
        expect(seen.thesis.words).toBe(THESIS.headline);
        expect(seen.thesis.top, 'the sentence stands under the rail').toBeGreaterThanOrEqual(seen.railBottom);
        expect(seen.thesis.bottom, 'and over the first step').toBeLessThanOrEqual(seen.wordsTop);
        expect(seen.thesis.bottom - seen.thesis.top, 'in a few lines').toBeGreaterThan(30);
        const rise = seen.canvasBottom - seen.sheet.top;
        expect(rise, `the first screen's sheet rises ${rise} px over the foot of the model's area`).toBeGreaterThan(0);
        expect(rise).toBeLessThanOrEqual(3 * seen.rem + 1);
        // What the first step lights, and the line the dose has drawn by its end, are clear of the sheet all the same.
        await expect(page.locator('.stage')).toHaveAttribute('data-dose', 'arrived', SLOW);
        const lit = await painted(page, page.locator('.stage-canvas'), FIRST_LIT);
        expect(lit.count, 'the dose has drawn its line down to the stomach').toBeGreaterThan(60);
        const canvasTop = seen.canvasBottom - seen.canvasHeight;
        expect(canvasTop + lit.bottom, `what is lit ends at ${Math.round(canvasTop + lit.bottom)}, above the sheet at ${Math.round(seen.sheet.top)}`).toBeLessThan(seen.sheet.top);
      } else {
        expect(seen.thesis.bottom - seen.thesis.top, `step ${step.step}: the sentence has given its lines back`).toBe(0);
        expect(seen.canvasBottom, `step ${step.step}: the model's area ends above the sheet`).toBeLessThanOrEqual(seen.sheet.top + 1);
        sheetTops.add(Math.round(seen.sheet.top));
      }
      expect(seen.canvasHeight, `step ${step.step}: the model keeps its share of the screen`).toBeGreaterThanOrEqual(phone.height * phone.model);
      modelHeights.add(Math.round(seen.canvasHeight));
      expect(seen.sheet.left).toBeGreaterThanOrEqual(0);
      expect(seen.sheet.right).toBeLessThanOrEqual(phone.width);
      controlsAt.add(seen.controlsY);
      // However narrow the sheet, the count is not broken in two; the name beside it gives way.
      expect(seen.countLines, `step ${step.step}: its number is on one line`).toBe(1);
      // The caption and its sources are read without scrolling; the notes are there, and wait to be asked for.
      expect(seen.cut, `step ${step.step}: caption and sources in view`).toBeLessThanOrEqual(1);
      const noted = [step.part_note, step.agent_note].filter(Boolean).length;
      expect(seen.notes, `step ${step.step}: its notes, not shown`).toEqual(Array(noted).fill(0));
      expect(seen.toggles).toBe(noted > 0 ? 1 : 0);
    }
    expect([...controlsAt], 'Back and Next sit at one height on every step, the first screen included').toHaveLength(1);
    expect([...sheetTops], 'the sheet is the same size on every step after the first screen, long caption or short').toHaveLength(1);
    expect([...modelHeights], "the model's area is one size on every step, the first screen included").toHaveLength(1);
    await expect(controls).toBeInViewport({ ratio: 1 });

    expect(errors).toEqual([]);
  });
}

test('on a phone, puts the notes and the figure one tap away, and gives the screen back', async ({ page }) => {
  await page.setViewportSize(IPHONE);
  const errors = await openJourney(page);
  const { current, rail, body, thesis, controls, back, next } = panel(page);
  const sheet = page.locator('.journey');
  const toggle = page.locator('.journey-toggle');
  const notes = page.locator('.journey-note');

  // A step with notes: one tap opens them over the model, another puts them away, and a new step starts closed.
  await rail(NOTED.step).click();
  await onStep(current, NOTED.step);
  const closed = await box(sheet);
  await expect(toggle).toHaveText('Notes');
  await expect(toggle).toHaveAttribute('aria-expanded', 'false');
  expect((await box(toggle)).height).toBeGreaterThanOrEqual(MIN_TARGET_PX);
  // Closed, the sheet has no line to spare for the journey's point; opened, it has the stage's height, and the
  // sentence heads it, over the step and its notes.
  await expect(thesis).toBeHidden();
  await toggle.click();
  await expect(toggle).toHaveAttribute('aria-expanded', 'true');
  await expect(notes.first()).toBeInViewport();
  await expect(thesis).toBeInViewport({ ratio: 1 });
  expect((await box(thesis)).y + (await box(thesis)).height, 'the sentence is over the step').toBeLessThanOrEqual((await box(body)).y);
  const opened = await box(sheet);
  expect(opened.y).toBeLessThan(closed.y); // it grows upward,
  expect(Math.round(opened.y + opened.height)).toBe(Math.round(closed.y + closed.height)); // from where it stood
  await toggle.click();
  await expect(notes.first()).toBeHidden();
  await expect(thesis).toBeHidden();
  await toggle.click();
  await next.click();
  await onStep(current, NOTED.step + 1);
  expect((await box(sheet)).height).toBeCloseTo(closed.height, 0);

  // The fork opens by itself, because its figure is the step, but not before the dose has reached
  // the liver: the arrival is seen on the model first. Both moments are timed inside the page.
  await rail(FORK.step).click();
  await onStep(current, FORK.step);
  await expect(toggle).toHaveAttribute('aria-expanded', 'true', SLOW);
  const waited = await page.evaluate((fork) => {
    const { __stepsSeen: steps, __sheetOpened: opened } = window as unknown as { __stepsSeen: StepSeen[]; __sheetOpened: StepSeen[] };
    const cameUp = steps.filter((entry) => entry.step === fork).pop()!.at;
    return opened.filter((entry) => entry.step === fork).map((entry) => (entry.at - cameUp) / 1000);
  }, String(FORK.step));
  expect(waited, "the figure opened once, by itself").toHaveLength(1);
  expect(waited[0], `the figure waited ${waited[0].toFixed(1)} s for the dose`).toBeGreaterThanOrEqual(TRAVEL_AT_LEAST);
  // Open, the journey's point heads the figure that shows it. The bar has its key in view, the rest scrolls,
  // and the buttons can be reached and hit.
  await expect(thesis).toBeInViewport({ ratio: 1 });
  await expect(page.locator('.fork-bar')).toBeInViewport();
  expect(await body.evaluate((element) => element.scrollHeight > element.clientHeight)).toBe(true);
  await expect(controls).toBeInViewport({ ratio: 1 });
  for (const button of [back, next]) expect((await box(button)).height).toBeGreaterThanOrEqual(MIN_TARGET_PX);
  // Scrolled to the end of the figure, the way back to the body is still in reach.
  await body.evaluate((element) => element.scrollTo(0, element.scrollHeight));
  await expect(toggle).toBeInViewport({ ratio: 1 });
  // Put away, the figure gives the screen back to the body, with the liver lit on it
  // (about 250 teal pixels at this size, and none on a step that lights no organ of clearance).
  await toggle.click();
  await expect(page.locator('.fork-bar')).toBeHidden();
  await expect(thesis).toBeHidden();
  await expect(toggle).toHaveText('Figure');
  // The fork's words are the longest of any step, so its closed sheet is a line taller than the others, and no more.
  // (That they are then read whole is held in descent.spec.ts, on three phones.)
  const taller = (await box(sheet)).height - closed.height;
  expect(taller >= 0 && taller <= 16, `the sheet is closed again, at most a line taller than on another step: ${taller} px`).toBe(true);
  await expect.poll(async () => (await colours(page)).cool, { ...SLOW, message: 'the liver, lit, above the sheet' }).toBeGreaterThan(150);

  expect(errors).toEqual([]);
});

test('on a phone, keeps the organ list behind a button in the title row, and names the part picked', async ({ page }) => {
  await page.setViewportSize(NARROWEST); // where the title and the button have least room
  // Without motion nothing plays, so the only things that change are the ones pressed here.
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const errors = await openJourney(page);
  const stage = page.locator('.stage');
  const toggle = page.locator('.parts-toggle');
  const list = page.locator('.parts');
  const entries = list.locator('li button');
  const sheet = page.locator('.journey');
  /** Where the title's words end and the button begins: the button must not sit on the title. */
  const gap = () =>
    page.evaluate(() => {
      const words = document.createRange();
      words.selectNodeContents(document.querySelector('.masthead h1')!);
      return document.querySelector('.parts-toggle')!.getBoundingClientRect().left - words.getBoundingClientRect().right;
    });

  // Put away: the list is not on screen, and its button sits in the title's row, big enough to hit.
  await expect(list).toBeHidden();
  await expect(toggle).toHaveText('Organs');
  await expect(toggle).toHaveAttribute('aria-expanded', 'false');
  const [button, masthead] = [await box(toggle), await box(page.locator('.masthead'))];
  expect(button.y).toBeGreaterThanOrEqual(masthead.y);
  expect(button.y + button.height).toBeLessThanOrEqual(masthead.y + masthead.height);
  expect(button.height).toBeGreaterThanOrEqual(MIN_TARGET_PX);
  expect(await gap()).toBeGreaterThan(0);

  // Out: every organ and vessel, each big enough to hit, in a box that stays inside the model's
  // area and scrolls there, so the step's words and buttons are never under it.
  await toggle.click();
  await expect(toggle).toHaveAttribute('aria-expanded', 'true');
  await expect(list).toBeVisible();
  const heights = await entries.evaluateAll((buttons) => buttons.map((entry) => entry.getBoundingClientRect().height));
  expect(heights.length).toBeGreaterThan(20);
  expect(Math.min(...heights)).toBeGreaterThanOrEqual(MIN_TARGET_PX);
  const [out, below] = [await box(list), await box(sheet)];
  expect(out.y + out.height, 'the list ends above the sheet').toBeLessThanOrEqual(below.y);
  expect(out.x).toBeGreaterThanOrEqual(0);
  expect(out.x + out.width).toBeLessThanOrEqual(NARROWEST.width);
  await entries.last().scrollIntoViewIfNeeded();
  await expect(entries.last()).toBeInViewport({ ratio: 1 });

  // Picking a part puts the list away, frames the part, and the button now says which part it is.
  await list.locator('[data-part="liver"]').click();
  await expect(stage).toHaveAttribute('data-selected', 'liver');
  await expect(list).toBeHidden();
  await expect(toggle).toHaveText('Liver');
  await expect(toggle).toHaveAccessibleName('Organs and vessels. Liver selected.');
  await expect(toggle).toBeFocused();

  // The longest name there is still leaves the title alone.
  const longest = await entries.evaluateAll((buttons) =>
    buttons.map((entry) => ({ id: entry.getAttribute('data-part')!, name: entry.textContent!.trim() })).sort((a, b) => b.name.length - a.name.length)[0],
  );
  await toggle.click();
  await list.locator(`[data-part="${longest.id}"]`).click();
  await expect(stage).toHaveAttribute('data-selected', longest.id);
  await expect(toggle).toHaveAccessibleName(`Organs and vessels. ${longest.name} selected.`);
  expect(await gap(), `"${longest.name}" on the button`).toBeGreaterThan(0);
  expect(await pageFits(page)).toBe(true);

  // Escape puts the list away and leaves the selection; so does a press anywhere else.
  await toggle.click();
  await page.keyboard.press('Escape');
  await expect(list).toBeHidden();
  await expect(stage).toHaveAttribute('data-selected', longest.id);
  await expect(toggle).toBeFocused();
  await toggle.click();
  await expect(list).toBeVisible();
  await sheet.locator('.journey-caption').click();
  await expect(list).toBeHidden();
  await expect(stage).toHaveAttribute('data-selected', longest.id);

  // And the list is where the way back to the whole body is.
  await toggle.click();
  await list.getByRole('button', { name: 'Reset view' }).click();
  await expect(stage).not.toHaveAttribute('data-selected');
  await expect(list).toBeHidden();
  await expect(toggle).toHaveText('Organs');

  expect(errors).toEqual([]);
});

for (const phone of SIDEWAYS) {
  test(`on ${phone.name} held sideways, stands the step beside the model`, async ({ page }) => {
    await page.setViewportSize(phone);
    // Without motion nothing plays, so the only things that change are the ones pressed here.
    await page.emulateMedia({ reducedMotion: 'reduce' });
    const errors = await openJourney(page);
    const { current, rail, body, controls } = panel(page);
    const stage = page.locator('.stage');
    const toggle = page.locator('.parts-toggle');
    const list = page.locator('.parts');

    // The title is the phone's slim one, and the page fits the screen both ways: nothing scrolls but the step's words.
    const masthead = await box(page.locator('.masthead'));
    expect(masthead.height).toBeLessThanOrEqual(44);
    expect(await pageFits(page)).toBe(true);
    // The credit lies at the foot of the model's area and never runs on under the sheet. How wide
    // a line of text comes out is the browser's business (one that draws every letter a whole number
    // of pixels wide makes this line 7% longer than one that does not), so it is read twice: as this
    // browser draws it, and with every letter a pixel wider, when it has to take a second line.
    const model = await box(page.locator('.stage-canvas'));
    const wider = await page.addStyleTag({ content: '.stage-credit { letter-spacing: 1px; }' });
    const drawnWide = await creditWords(page);
    await wider.evaluate((style) => (style as Element).remove());
    for (const [how, credit] of [['as drawn', await creditWords(page)], ['with wider letters', drawnWide]] as const) {
      expect(credit.left, `the credit ${how}`).toBeGreaterThanOrEqual(model.x);
      expect(credit.right, `the credit ${how} ends inside the model's area`).toBeLessThanOrEqual(model.x + model.width);
      expect(credit.top, `the credit ${how}`).toBeGreaterThanOrEqual(model.y);
      expect(credit.bottom, `the credit ${how} is on the screen`).toBeLessThanOrEqual(phone.height);
      expect(credit.height, `the credit ${how} is two lines at most`).toBeLessThan(40);
    }

    // Every step, the fork too: the sheet stands to the right of the model's own area, in one place
    // and at one size, with its notes and the fork's figure in it and nothing to tap to get them.
    const sheets = new Set<string>();
    const controlsAt = new Set<string>();
    for (const step of ROUTE) {
      await rail(step.step).click();
      await onStep(current, step.step);
      const seen = await page.evaluate(() => {
        const rect = (selector: string) => document.querySelector(selector)!.getBoundingClientRect();
        const edges = (r: DOMRect) => [r.left, r.top, r.right, r.bottom].map(Math.round);
        const canvas = rect('.stage-canvas');
        return {
          canvas: { right: canvas.right, area: canvas.width * canvas.height },
          sheet: edges(rect('.journey')),
          controls: edges(rect('.journey-controls')),
          notes: Array.from(document.querySelectorAll<HTMLElement>('.journey-note'), (note) => note.offsetHeight > 0),
          toggleHeight: document.querySelector<HTMLElement>('.journey-toggle')?.offsetHeight ?? 0,
          figure: document.querySelector('.fork-bar')?.getBoundingClientRect().toJSON() as DOMRect | undefined,
          thesis: edges(rect('.journey-thesis')),
        };
      });
      const [left, top, right, bottom] = seen.sheet;
      // The journey's point is on the first screen, inside the sheet, and gives its lines back to every step after.
      const [pointLeft, pointTop, pointRight, pointBottom] = seen.thesis;
      if (step === ROUTE[0]) {
        expect(pointBottom - pointTop, 'the sentence, on the first screen').toBeGreaterThan(30);
        expect(pointLeft).toBeGreaterThanOrEqual(left);
        expect(pointRight).toBeLessThanOrEqual(right);
        expect(pointTop).toBeGreaterThanOrEqual(top);
      } else {
        expect(pointBottom - pointTop, `step ${step.step}: the sentence is put away`).toBe(0);
      }
      expect(seen.canvas.right, `step ${step.step}: the model's area ends where the sheet begins`).toBeLessThanOrEqual(left + 1);
      expect(seen.canvas.area, `step ${step.step}: the model keeps its share of the screen`).toBeGreaterThanOrEqual(phone.width * phone.height * 0.45);
      expect(top).toBeGreaterThanOrEqual(masthead.y + masthead.height);
      expect(right).toBeLessThanOrEqual(phone.width);
      expect(bottom).toBeLessThanOrEqual(phone.height);
      expect(seen.controls[3], `step ${step.step}: Back and Next are on the sheet`).toBeLessThanOrEqual(bottom);
      sheets.add(seen.sheet.join(' '));
      controlsAt.add(seen.controls.join(' '));
      const noted = [step.part_note, step.agent_note].filter(Boolean).length;
      // (The fork's figure carries a note of its own, so there may be more than the step's.)
      expect(seen.notes.length, `step ${step.step}: its notes`).toBeGreaterThanOrEqual(noted);
      expect(seen.notes, `step ${step.step}: every note is shown`).not.toContain(false);
      expect(seen.toggleHeight, `step ${step.step}: no button to ask for them`).toBe(0);
      if (step.fork) {
        expect(seen.figure, 'the fork has its figure').toBeDefined();
        expect(seen.figure!.height).toBeGreaterThan(0);
        expect(seen.figure!.left, 'the figure is inside the sheet').toBeGreaterThanOrEqual(left);
        expect(seen.figure!.right).toBeLessThanOrEqual(right);
      }
    }
    expect([...sheets], 'the sheet is in one place, at one size, on every step').toHaveLength(1);
    expect([...controlsAt], 'Back and Next are in one place on every step').toHaveLength(1);

    // The fork's figure is longer than the sheet, so it scrolls there, and the buttons stay put.
    await rail(FORK.step).click();
    await onStep(current, FORK.step);
    await body.evaluate((element) => element.scrollTo(0, element.scrollHeight));
    await expect(page.locator('.journey-body .journey-sources a').last()).toBeInViewport();
    await expect(controls).toBeInViewport({ ratio: 1 });
    expect(await pageFits(page)).toBe(true);

    // The organ list is behind its button here too, and out it stays on the screen with every entry in reach.
    await expect(toggle).toBeVisible();
    await expect(list).toBeHidden();
    await toggle.click();
    await expect(list).toBeVisible();
    const out = await box(list);
    expect(out.x).toBeGreaterThanOrEqual(0);
    expect(out.x + out.width).toBeLessThanOrEqual(phone.width);
    expect(out.y).toBeGreaterThanOrEqual(masthead.y + masthead.height);
    expect(out.y + out.height, 'the list ends on the screen').toBeLessThanOrEqual(phone.height);
    const entries = list.locator('li button');
    const heights = await entries.evaluateAll((buttons) => buttons.map((entry) => entry.getBoundingClientRect().height));
    expect(Math.min(...heights)).toBeGreaterThanOrEqual(MIN_TARGET_PX);
    await entries.last().scrollIntoViewIfNeeded();
    await expect(entries.last()).toBeInViewport({ ratio: 1 });
    await list.locator('[data-part="liver"]').click();
    await expect(stage).toHaveAttribute('data-selected', 'liver');
    await expect(list).toBeHidden();
    await expect(toggle).toHaveText('Liver');

    expect(errors).toEqual([]);
  });
}

test.describe('with a finger', () => {
  // A phone's own browser: it has touch and no hover, and lays the page out at the phone's width.
  test.use({ viewport: { width: IPHONE.width, height: IPHONE.height }, hasTouch: true, isMobile: true });

  test('takes a tap that wobbles for a tap and a swipe for a turn, and leaves no button lit', async ({ page }) => {
    // Without motion the body stands still, and a turn shows on the next frame instead of easing in.
    await page.emulateMedia({ reducedMotion: 'reduce' });
    // The kind of pointer behind each press, as the page saw it.
    await page.addInitScript(() => {
      const presses: string[] = [];
      Object.assign(window, { __presses: presses });
      addEventListener('pointerdown', (event) => presses.push(event.pointerType), true);
    });
    const hold = await frameHold(page);
    const errors = await openJourney(page);
    const { current, next } = panel(page);
    const stage = page.locator('.stage');
    const fingers = await touchScreen(page);

    // The page behaves as an app under a finger: a second tap does not zoom it, a pull at its edge
    // does not drag it or reload it, and on the model every gesture belongs to the scene.
    const ways = await page.evaluate(() => {
      const [root, model] = [getComputedStyle(document.documentElement), getComputedStyle(document.querySelector('.stage-canvas canvas')!)];
      return { hover: matchMedia('(hover: hover)').matches, page: root.touchAction, edge: root.overscrollBehaviorY, model: model.touchAction };
    });
    expect(ways).toEqual({ hover: false, page: 'manipulation', edge: 'none', model: 'none' });

    // A point on the liver as the body first stands. Seen from behind, the stomach is at that point.
    const canvas = await box(page.locator('.stage-canvas'));
    const liver: Point = [Math.round(canvas.x + canvas.width * 0.45), Math.round(canvas.y + canvas.height * 0.58)];
    /** More than a mouse may move and still click (5 px), less than a finger may and still tap (10 px). */
    const WOBBLE = 8;

    // A finger rolls as it lifts: a press that ends 8 px from where it began is still a tap. It is a tap on what
    // is under it even when the roll and the lift come between two frames, as they do on a slow phone. The roll
    // has turned the camera a little by then, and the frame that would draw it turned has not come. So the body
    // is drawn as it first stands, and the page's frames are held back until the finger has lifted.
    await page.waitForFunction((name) => performance.getEntriesByName(name).length > 0, MARKS.firstBodyFrame, SLOW);
    await hold(true);
    await fingers('touchStart', [liver]);
    await fingers('touchMove', [[liver[0] + WOBBLE, liver[1]]]);
    await fingers('touchEnd', []);
    await expect(stage, 'a tap between two frames finds the liver under it').toHaveAttribute('data-selected', 'liver');
    await hold(false);
    await page.keyboard.press('Escape');
    await expect(stage).not.toHaveAttribute('data-selected');
    await afterFrames(page, 2);

    // A swipe turns the body and does nothing else: it selects nothing and the page stays where it is.
    // It turns it as far as the same swipe does in a laptop's window, where 560 px is one whole turn,
    // though the model's area here is two thirds as tall. So four swipes of 140 px bring the front
    // round again, and a tap where the liver was finds it. (Turning by the area's own height, as the
    // controls do untold, these four would leave the body's back to the reader.)
    const beside = canvas.y + 40; // level with the head, and to one side of it
    for (let swipe = 0; swipe < 4; swipe += 1) {
      await fingers('touchStart', [[100, beside]]);
      for (let x = 120; x <= 240; x += 20) await fingers('touchMove', [[x, beside]]);
      await fingers('touchEnd', []);
    }
    await afterFrames(page, 2);
    await expect(stage).not.toHaveAttribute('data-selected');
    expect(await page.evaluate(() => window.scrollX + window.scrollY)).toBe(0);
    await page.touchscreen.tap(liver[0], liver[1]);
    await expect(stage, 'after one whole turn the liver is where it was').toHaveAttribute('data-selected', 'liver');
    await page.keyboard.press('Escape');
    await expect(stage).not.toHaveAttribute('data-selected');
    await afterFrames(page, 2);

    // A mouse is steadier than a finger, so the same 8 px under a mouse is a drag, and selects nothing.
    await page.mouse.move(liver[0], liver[1]);
    await page.mouse.down();
    await page.mouse.move(liver[0] + WOBBLE, liver[1]);
    await page.mouse.up();
    expect(await page.evaluate(() => (window as unknown as { __presses: string[] }).__presses)).toEqual([...Array<string>(6).fill('touch'), 'mouse']);
    await expect(stage).not.toHaveAttribute('data-selected');

    // A phone goes on "hovering" over the last thing tapped, so a look that hovering gives would stay
    // on the button as if it were switched on. The app gives that look only where the device can hover,
    // and this one has said it cannot. What this browser counts as hovered after a tap is no ground
    // to stand on, though: besides the finger it has a mouse pointer nobody sees, and any change of
    // layout hands the hover back to whatever lies under that pointer (in CI, at times before the
    // check could look). So the pointer is rested on the button, which is then hovered for certain.
    const button = () =>
      next.evaluate((element) => {
        const style = getComputedStyle(element);
        return { hovered: element.matches(':hover'), look: [style.color, style.backgroundColor, style.borderTopColor].join(' ') };
      });
    const atRest = (await button()).look;
    const target = await box(next);
    const middle: Point = [target.x + target.width / 2, target.y + target.height / 2];
    await page.mouse.move(...middle);
    await expect
      .poll(button, { message: 'Next, hovered where nothing can hover, looks as it did at rest' })
      .toEqual({ hovered: true, look: atRest });
    // And a tap leaves it as it was: lit while the finger is on it and not after.
    await page.touchscreen.tap(...middle);
    await onStep(current, 2);
    await expect.poll(async () => (await button()).look, { message: 'Next, tapped, looks as it did at rest' }).toBe(atRest);

    expect(errors).toEqual([]);
  });
});

interface Colours {
  /** Coral pixels in the top third of the view, where the head is. */
  coralAtHead: number;
  /** Teal to blue pixels anywhere: an organ wearing the clearance accent. */
  cool: number;
  /** Teal pixels too dim to be an organ's own glass, and too many to be its edge: the soft glow round a lit one. */
  glow: number;
  /** Warm white pixels: the lit line and the dose. */
  line: number;
}

/**
 * Count the journey's colours in the middle of the canvas, where the body
 * stands. The panel and the organ list are left out, since they wear the
 * same coral and teal.
 */
async function colours(page: Page): Promise<Colours> {
  const canvas = await box(page.locator('.stage-canvas'));
  const clip = { x: canvas.x + canvas.width * 0.3, y: canvas.y, width: canvas.width * 0.4, height: canvas.height };
  const png = (await page.screenshot({ clip })).toString('base64');
  return page.evaluate(async (base64) => {
    const blob = await (await fetch(`data:image/png;base64,${base64}`)).blob();
    const bitmap = await createImageBitmap(blob);
    // A canvas kept in memory: see painted() in the helpers.
    const context = new OffscreenCanvas(bitmap.width, bitmap.height).getContext('2d', { willReadFrequently: true })!;
    context.drawImage(bitmap, 0, 0);
    const { data, width, height } = context.getImageData(0, 0, bitmap.width, bitmap.height);
    const count = { coralAtHead: 0, cool: 0, glow: 0, line: 0 };
    for (let y = 0; y < height; y += 1) {
      for (let x = 0; x < width; x += 1) {
        const at = 4 * (y * width + x);
        const [r, g, b] = [data[at], data[at + 1], data[at + 2]];
        const max = Math.max(r, g, b);
        const spread = max - Math.min(r, g, b);
        const value = max / 255;
        const saturation = max === 0 ? 0 : spread / max;
        let hue = 0;
        if (spread > 0) {
          if (max === r) hue = ((g - b) / spread) * 60;
          else if (max === g) hue = (2 + (b - r) / spread) * 60;
          else hue = (4 + (r - g) / spread) * 60;
          if (hue < 0) hue += 360;
        }
        if (value > 0.55 && saturation > 0.35 && (hue < 20 || hue > 340) && y < height / 3) count.coralAtHead += 1;
        if (value > 0.35 && saturation > 0.3 && hue >= 150 && hue < 240) count.cool += 1;
        if (value >= 0.1 && value < 0.2 && saturation > 0.3 && hue >= 150 && hue < 200) count.glow += 1;
        if (r > 235 && g > 215 && b > 170 && b < 240 && r - b > 20) count.line += 1;
      }
    }
    return count;
  }, png);
}

test('lights the organ each step is about, and grows the line as the dose travels', async ({ page }) => {
  // Reading the picture is the slow part: in CI one reading takes several seconds, and this check
  // takes a dozen. It has run there in 84 to 108 s, too close to the usual 120 s to leave it at that.
  test.setTimeout(300_000);
  // Without motion a step shows its end at once, so the picture can be read without waiting on it.
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const errors = await openJourney(page);
  const { current, rail } = panel(page);
  /** Show a step, wait until the picture shows more than `least` of one colour, and read it. */
  const at = async (step: number, colour: keyof Colours, least: number): Promise<Colours> => {
    await rail(step).click();
    await onStep(current, step);
    let seen!: Colours;
    await expect.poll(async () => (seen = await colours(page))[colour], { ...SLOW, message: `${colour} at step ${step}` }).toBeGreaterThan(least);
    return seen;
  };

  // The stomach step: nothing coral, nothing teal, and a first stretch of line.
  const first = await at(2, 'line', 40);
  expect(first.coralAtHead).toBeLessThan(20);
  expect(first.cool).toBeLessThan(20);

  // The fork: the liver wears teal, the colour of clearance, and a soft glow of it stands round the organ.
  // (About 370 dim teal pixels at this size. Without the glow there is one: the liver's own edge is bright.)
  const fork = await at(FORK.step, 'cool', 150);
  expect(fork.coralAtHead).toBeLessThan(20);
  expect(first.glow, 'no organ wears teal at the stomach, so nothing glows teal').toBeLessThan(20);
  expect(fork.glow, 'the lit liver has a soft glow round it').toBeGreaterThan(150);

  // Site of action: the brain wears coral, and nothing wears teal. The liver's glow has gone with its light.
  const action = await at(ACTION.step, 'coralAtHead', 400);
  expect(action.cool).toBeLessThan(20);
  expect(action.glow, "the liver's glow went out with the liver").toBeLessThan(20);

  // Excretion: the kidneys wear teal, the brain has let go of its coral, and the whole route is lit.
  const last = await at(LAST.step, 'cool', 80);
  expect(last.coralAtHead).toBeLessThan(20);
  expect(last.line).toBeGreaterThan(first.line * 3);

  // With motion back on, a step by hand moves the dose, and the line grows behind it. The growth is
  // measured from where the step before ends, read while nothing moves. A reading taken once the dose
  // has set off races it: the dose travels for 3.2 s, and one reading in CI can take longer than that.
  await rail(3).click();
  await onStep(current, 3);
  let rest!: Colours;
  await expect
    .poll(async () => (rest = await colours(page)).line, { ...SLOW, message: 'the line at the end of step 3' })
    .toBeLessThan(last.line / 2); // the frame that showed the whole route has gone
  expect(rest.line).toBeGreaterThan(first.line);
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  const [framesBefore, setOff] = [await framesDrawn(page), Date.now()];
  await rail(4).click();
  await onStep(current, 4);
  // Nothing reads the picture while the dose travels. One CI run read it over and over for 45 s and
  // found the dose still at the start of the stretch every time (run 49004027595, 12 Dec 2026), and
  // the log could not say whether the page had stopped drawing or the journey had stopped moving.
  // So the page says when the dose has arrived, and if it never does, this says how much was drawn.
  const arrived = await page
    .locator('.stage[data-dose="arrived"]')
    .waitFor({ state: 'attached', ...SLOW })
    .then(() => true, () => false);
  const drawn = `${(await framesDrawn(page)) - framesBefore} frames drawn in ${((Date.now() - setOff) / 1000).toFixed(0)} s, page errors: ${JSON.stringify(errors)}`;
  expect(arrived, `the dose reaches the end of step 4 (${drawn})`).toBe(true);
  // The stretch to the liver adds about 115 warm-white pixels by its end, and none if the dose stays put.
  await expect
    .poll(async () => (await colours(page)).line, { ...SLOW, message: `the line once the dose has travelled step 4 (${drawn})` })
    .toBeGreaterThan(rest.line + 60);

  expect(errors).toEqual([]);
});

test('draws the body when its picture changes and not while it rests, and again when its box changes size', async ({ page }) => {
  // Without motion nothing moves by itself, so a body that is still being drawn has no excuse.
  await page.emulateMedia({ reducedMotion: 'reduce' });
  // With ?stats the page says twice a second in how many of the last half second's frames the body was drawn.
  // Each new saying is noted in the page, since one that lasts half a second is easily missed from here.
  await page.addInitScript(() => {
    const drawn: number[] = [];
    Object.assign(window, { __drawn: drawn });
    let last = '';
    new MutationObserver(() => {
      const said = document.querySelector('.stage-stats')?.textContent ?? '';
      if (said === last) return;
      last = said;
      const frames = /(\d+) drawn/.exec(said);
      if (frames) drawn.push(Number(frames[1]));
    }).observe(document, { subtree: true, childList: true, characterData: true });
  });
  const errors = collectErrors(page);
  await page.goto('/?stats');
  await expect(page.locator('.stage')).toHaveAttribute('data-body', 'ready', SLOW);
  const { current, rail } = panel(page);
  const stats = page.locator('.stage-stats');
  const said = () => page.evaluate(() => (window as unknown as { __drawn: number[] }).__drawn.splice(0));
  /** Frames have been drawn since the sayings were last read, and now none are: the overlay's last word is that the body rests. */
  const drawnAndAtRest = async (after: string) => {
    await page.waitForFunction(() => (window as unknown as { __drawn: number[] }).__drawn.some((frames) => frames > 0), undefined, SLOW);
    await expect(stats, `${after}, the body comes to rest`).toContainText(' 0 drawn', SLOW);
    await said();
  };
  /** Nothing is being drawn, and nothing that was is still to be reported: the overlay reports twice in the wait. */
  const atRest = async () => {
    await page.waitForTimeout(1_200);
    await expect(stats, 'the body is at rest').toContainText(' 0 drawn', SLOW);
    await said();
  };
  /** The liver in the fork's teal, in the body's picture as it is now. */
  const litLiver = async (least: number): Promise<number> => {
    let seen = 0;
    await expect.poll(async () => (seen = (await colours(page)).cool), { ...SLOW, message: 'the lit liver is in the picture' }).toBeGreaterThan(least);
    return seen;
  };

  // The body arrives and is drawn. Then nothing changes, and nothing is drawn.
  await drawnAndAtRest('once it has arrived');
  await page.waitForTimeout(2_000);
  expect((await said()).filter((frames) => frames > 0), 'for two seconds at rest, no frame of the body is drawn').toEqual([]);

  // A step changes the lights and the line: that is drawn, it shows, and the body rests again.
  await rail(FORK.step).click();
  await onStep(current, FORK.step);
  const whole = await litLiver(150);
  await drawnAndAtRest('after a step');

  // A light changes and nothing else does: the brain's entry in the organ list is pointed at, which lights the
  // brain. The camera, the line and the dose stay where they are. That is drawn too, and undone when the pointer leaves.
  const model = page.locator('.stage > .stage-canvas');
  const head = async () => {
    const canvas = await box(model);
    return page.screenshot({ clip: { x: canvas.x + canvas.width * 0.3, y: canvas.y, width: canvas.width * 0.4, height: canvas.height / 3 } });
  };
  const unlit = await head();
  // The overlay also says how many draws the frame last drawn took. The glow round a lit part is a draw for each
  // of the part's meshes, made only while the part is lit: the brain's light adds its glow to the frame, and the
  // frame is rid of it when the light goes. A glow left on round every part would cost every frame, unseen.
  const draws = async (): Promise<number> => Number(/(\d+) draw calls/.exec((await stats.textContent()) ?? '')?.[1]);
  const drawsUnlit = await draws();
  expect(drawsUnlit, 'the overlay says how many draws the frame took').toBeGreaterThan(0);
  await page.locator('.parts [data-part="brain"]').hover();
  await expect.poll(async () => differing(page, unlit, await head()), { ...SLOW, message: 'pixels of the head that change when the brain is lit' }).toBeGreaterThan(300);
  await drawnAndAtRest('with the brain lit');
  expect(await draws(), 'the lit brain’s glow is drawn with it').toBeGreaterThan(drawsUnlit);
  await rail(FORK.step).hover();
  await expect.poll(async () => differing(page, unlit, await head()), { ...SLOW, message: 'pixels of the head that differ once the light is off again' }).toBe(0);
  await drawnAndAtRest('with the light off again');
  expect(await draws(), 'and no longer drawn once its light has gone').toBe(drawsUnlit);

  // The page comes back into view, as the browser tells it when a tab is shown again. Nothing has changed, and it
  // is drawn once all the same: see the note where GlassScene listens for it.
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  await drawnAndAtRest('back in view');

  // The body's box takes another shape. The camera fits it again, so there is a new picture to draw.
  const fit = async (width: number) => {
    await page.addStyleTag({ content: `.stage > .stage-canvas { inset: 0 auto auto 0; width: ${width}px; height: ${width / 2}px; }` });
    await expect.poll(async () => (await box(model)).width).toBe(width);
  };
  await fit(800);
  const wide = await litLiver(150);
  await drawnAndAtRest('in a box of another shape');
  // Then it is made smaller and keeps its shape. Nothing the picture is drawn from has changed: the camera, the
  // lights and the line are where they were. But a canvas that is given a new size is cleared, so the body is
  // drawn again all the same, and stands in the smaller box with its liver lit.
  await fit(600);
  const small = await litLiver(60);
  await drawnAndAtRest('in a smaller box of the same shape');
  const told = JSON.stringify({ whole, wide, small });
  expect(small, `the liver is smaller in the smaller box: ${told}`).toBeLessThan(wide * 0.75);
  expect(small, `and is all there: ${told}`).toBeGreaterThan(wide * 0.4);

  // The dose moves and nothing else does. With motion allowed, step 4 carries the dose to the liver, and is then
  // shown a second time: every light is where it was and the camera stays, while the dose goes back to the start
  // of that stretch and travels it once more. The picture ends as it began, so what is asked is whether frames
  // were drawn on the way.
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await rail(4).click();
  await onStep(current, 4);
  await drawnAndAtRest('after the dose has travelled to the liver');
  await expect(page.locator('.stage')).toHaveAttribute('data-dose', 'arrived');
  await rail(4).click();
  await drawnAndAtRest('after the dose has travelled the same stretch again');
  await expect(page.locator('.stage')).toHaveAttribute('data-dose', 'arrived');
  await page.emulateMedia({ reducedMotion: 'reduce' });

  // The camera moves and nothing else does: a drag turns the body. It starts on the canvas beside the body, where
  // no part is under the pointer to light up, and without motion the turn does not glide on after it.
  const canvas = await box(model);
  const body = () => page.screenshot({ clip: canvas });
  const beside: Point = [Math.round(canvas.x + canvas.width * 0.8), Math.round(canvas.y + canvas.height / 2)];
  expect(await page.evaluate(([x, y]) => document.elementFromPoint(x, y)?.tagName, beside), 'nothing lies over the canvas where the drag starts').toBe('CANVAS');
  await page.mouse.move(...beside);
  await twoFrames(page);
  await expect(page.locator('.stage-tip'), 'and no part is under the pointer there').toHaveCount(0);
  await expect(model).toHaveAttribute('data-view', 'home');
  await atRest();
  const unturned = await body();
  await page.mouse.down();
  await page.mouse.move(beside[0] + 60, beside[1], { steps: 3 });
  await expect(model, 'the drag has reached the body, which is now as the reader turned it').toHaveAttribute('data-view', 'free', SLOW);
  // (19,655 of them where this was written, in a box of 600 by 300.)
  await expect.poll(async () => differing(page, unturned, await body()), { ...SLOW, message: 'pixels of the body that change when it is turned' }).toBeGreaterThan(5_000);
  await drawnAndAtRest('turned by a drag');
  await page.mouse.up();

  expect(errors).toEqual([]);
});
