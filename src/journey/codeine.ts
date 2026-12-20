/**
 * Codeine: the one journey the atlas holds so far. Its hand-written data
 * (data/codeine.json, CC BY 4.0) and the path the pipeline drew for it
 * through the hero body (codeine-path.json), typed for the app.
 *
 * Only the app's shell reads this module, and the tests. Every view is
 * handed the journey it shows, so a second drug is a second module like this
 * one and not a change to the views. tools/journeyCheck.ts lists the data
 * files the build checks: a second drug's file goes there too.
 */

import codeine from '../../data/codeine.json';
import type { Journey } from './journey';
import type { JourneyPath } from './path';
import pathFile from './codeine-path.json';

// JSON imports are typed loosely (a [low, high] pair reads as number[]), so the
// file is asserted to the journey's shape. validateJourney() checks it in the tests.
export const CODEINE: Journey = codeine as unknown as Journey;

export const CODEINE_PATH: JourneyPath = pathFile;
