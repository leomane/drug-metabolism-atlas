import { createSignal, For, Show, untrack } from 'solid-js';
import type { Journey } from '../journey/journey';
import { HATCH_NOTE, barLabel, forkBands, heroChange, structureUrl } from '../journey/fork';
import { wayDownOf, wayLeads } from '../waydown/waydown';

/**
 * The fork: the bar that carries the whole argument.
 *
 * Codeine is a prodrug, and the branch that relieves pain is the small one.
 * The only way to say that honestly is to draw the shares to scale and let
 * the reader see that morphine's sliver sits beside a band six times its
 * width. Three rules hold the drawing to its sources:
 *
 * - Widths come from the journey's data file and nothing here computes a
 *   share.
 * - A range is drawn to its larger figure, with the tail above the smaller
 *   one hatched, so "5 to 10%" never passes for 10%.
 * - The dose the sources do not account for gets a band with no number on
 *   it, because the alternative is to invent one.
 *
 * Below the bar, the same dose is drawn as a molecule: the drug and what the
 * branch that matters makes of it (codeine and morphine), in one
 * orientation, with the one group that changes marked in both. The
 * drawings are made at build time and checked against ChEBI's own InChIKey,
 * so a mistyped structure stops the build rather than reaching the page.
 *
 * The aside about the gene (CYP2D6, for codeine) sits under the bar, as the
 * data file asks: a person's genotype moves the band that matters, but it is
 * not a branch of its own. The sources for all of it are cited once, by the
 * panel around this view.
 *
 * The branch that matters also carries the way down to the enzyme that makes
 * it (src/waydown), where the page around this view can take the reader
 * there: a button that names the way and its stops, in the data file's
 * words.
 *
 * Every word and every width is the journey's that the view is handed. It is
 * read once, when the view is made: another journey is another view.
 */
export default function ForkView(props: { journey: Journey; onWayDown?: () => void }) {
  const journey = untrack(() => props.journey);
  const bands = forkBands(journey);
  const change = heroChange(journey);
  const way = wayDownOf(journey);
  const { variation } = journey;
  /** The band whose row in the key is under the pointer; the others step back, in the bar and in the key. */
  const [lit, setLit] = createSignal<string | null>(null);
  const dim = (id: string) => (lit() !== null && lit() !== id ? '' : undefined);

  return (
    <div class="fork">
      <figure class="fork-figure">
        <div class="fork-bar" role="img" aria-label={barLabel(journey)}>
          <For each={bands}>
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
          {journey.fork.applies_to} {HATCH_NOTE}
        </p>
        <div class="fork-change">
          <For each={[change.before, change.after]}>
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
          {change.reaction.enzyme} · {change.reaction.name}
        </p>
        <p class="fork-change-words">{change.reaction.change_in_words}</p>
        <ul class="fork-keys">
          <For each={bands}>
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
                <Show when={band.id === way.fromBranch && props.onWayDown}>
                  {(go) => (
                    <button type="button" class="fork-way" onClick={() => go()()}>
                      <span class="fork-way-title">{way.title}</span>
                      <span class="fork-way-stops">{wayLeads(way)}</span>
                    </button>
                  )}
                </Show>
              </li>
            )}
          </For>
        </ul>
        <p class="fork-after">{journey.fork.after}</p>
        <figcaption class="journey-note">{journey.fork.note}</figcaption>
      </figure>
      <aside class="fork-variation" aria-label={variation.label}>
        <h3>{variation.gene}</h3>
        <p>{variation.headline}</p>
        <p class="fork-typical">{variation.typical}</p>
        <dl>
          <For each={variation.phenotypes}>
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
