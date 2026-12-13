import { createSignal, For, Show } from 'solid-js';
import { CODEINE } from '../journey/journey';
import { HATCH_NOTE, forkBands, heroChange, structureUrl } from '../journey/fork';
import { WAY_DOWN } from '../waydown/waydown';

const BANDS = forkBands();
const VARIATION = CODEINE.variation;
const { note: NOTE, applies_to: APPLIES_TO, after: AFTER } = CODEINE.fork;
const CHANGE = heroChange();

/** The bar in one sentence, for anyone who cannot see it. */
const BAR_LABEL = `What one oral dose of codeine becomes in the liver, drawn to scale: ${BANDS.map(
  (band) => `${band.product}, ${band.share}`,
).join('; ')}.`;

/**
 * The fork: the bar that carries the whole argument.
 *
 * Codeine is a prodrug, and the branch that relieves pain is the small one.
 * The only way to say that honestly is to draw the shares to scale and let
 * the reader see that morphine's sliver sits beside a band six times its
 * width. Three rules hold the drawing to its sources:
 *
 * - Widths come from data/codeine.json and nothing here computes a share.
 * - A range is drawn to its larger figure, with the tail above the smaller
 *   one hatched, so "5 to 10%" never passes for 10%.
 * - The dose the sources do not account for gets a band with no number on
 *   it, because the alternative is to invent one.
 *
 * Below the bar, the same dose is drawn as a molecule: codeine and morphine
 * in one orientation, with the one group that changes marked in both. The
 * drawings are made at build time and checked against ChEBI's own InChIKey,
 * so a mistyped structure stops the build rather than reaching the page.
 *
 * The CYP2D6 aside sits under the bar, as the data file asks: a person's
 * genotype moves the morphine band, but it is not a branch of its own. The
 * sources for all of it are cited once, by the panel around this view.
 *
 * The branch that makes morphine also carries the way down to the enzyme
 * that makes it (src/waydown), where the page around this view can take the
 * reader there: a button that names the way and its stops, in the data
 * file's words.
 */
export default function ForkView(props: { onWayDown?: () => void }) {
  /** The band whose row in the key is under the pointer; the others step back, in the bar and in the key. */
  const [lit, setLit] = createSignal<string | null>(null);
  const dim = (id: string) => (lit() !== null && lit() !== id ? '' : undefined);

  return (
    <div class="fork">
      <figure class="fork-figure">
        <div class="fork-bar" role="img" aria-label={BAR_LABEL}>
          <For each={BANDS}>
            {(band) => (
              <div
                class="fork-band"
                data-band={band.id}
                data-display={band.display}
                data-dim={dim(band.id)}
                style={{ 'flex-grow': band.to - band.from }}
              >
                {/* The share above a range's smaller figure: drawn, but hatched. */}
                <Show when={band.uncertainFrom < band.to}>
                  <span
                    class="fork-unsure"
                    style={{ left: `${((band.uncertainFrom - band.from) / (band.to - band.from)) * 100}%` }}
                  />
                </Show>
              </div>
            )}
          </For>
        </div>
        <p class="fork-legend">
          {APPLIES_TO} {HATCH_NOTE}
        </p>
        <div class="fork-change">
          <For each={[CHANGE.before, CHANGE.after]}>
            {(molecule, at) => (
              <>
                <Show when={at() > 0}>
                  <p class="fork-arrow" aria-hidden="true">
                    →
                  </p>
                </Show>
                <figure>
                  {/* Drawn at build time, checked against ChEBI's InChIKey: see pipeline/structures.py. */}
                  <img
                    src={structureUrl(molecule)}
                    width="280"
                    height="190"
                    loading="lazy"
                    alt={`${molecule.name}, ${molecule.formula}. The group that changes is marked.`}
                  />
                  <figcaption>
                    {molecule.name} <span class="fork-formula">{molecule.formula}</span>
                  </figcaption>
                </figure>
              </>
            )}
          </For>
        </div>
        <p class="fork-reaction">
          {CHANGE.reaction.enzyme} · {CHANGE.reaction.name}
        </p>
        <p class="fork-change-words">{CHANGE.reaction.change_in_words}</p>
        <ul class="fork-keys">
          <For each={BANDS}>
            {(band) => (
              <li
                data-display={band.display}
                data-dim={dim(band.id)}
                onPointerEnter={() => setLit(band.id)}
                onPointerLeave={() => setLit(null)}
              >
                <span class="fork-swatch" aria-hidden="true" />
                <span class="fork-product">{band.product}</span>
                <span class="fork-share">{band.share}</span>
                <Show when={band.enzyme}>
                  {(enzyme) => (
                    <span class="fork-enzyme">
                      {enzyme()}
                      <Show when={band.reaction}>{(reaction) => <> · {reaction()}</>}</Show>
                    </span>
                  )}
                </Show>
                <span class="fork-why">{band.why}</span>
                <Show when={band.id === WAY_DOWN.fromBranch && props.onWayDown}>
                  {(go) => (
                    <button type="button" class="fork-way" onClick={() => go()()}>
                      <span class="fork-way-title">{WAY_DOWN.title}</span>
                      <span class="fork-way-stops">{WAY_DOWN.stops.map((stop) => stop.title).join(' › ')}</span>
                    </button>
                  )}
                </Show>
              </li>
            )}
          </For>
        </ul>
        <p class="fork-after">{AFTER}</p>
        <figcaption class="journey-note">{NOTE}</figcaption>
      </figure>
      <aside class="fork-variation" aria-label={`${VARIATION.gene} and how much morphine a person makes`}>
        <h3>{VARIATION.gene}</h3>
        <p>{VARIATION.headline}</p>
        <p class="fork-typical">{VARIATION.typical}</p>
        <dl>
          <For each={VARIATION.phenotypes}>
            {(phenotype) => (
              <>
                <dt>{phenotype.name}</dt>
                <dd>{phenotype.effect}</dd>
              </>
            )}
          </For>
        </dl>
      </aside>
    </div>
  );
}
