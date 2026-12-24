/**
 * A drug's journey: the shape of a hand-written data file such as
 * data/codeine.json (CC BY 4.0), typed for the app.
 *
 * Nothing here reads a file. The one journey the atlas holds so far is in
 * codeine.ts, and every view is handed the journey it shows.
 *
 * The rule from the file itself holds here too: the app shows a claim only
 * if it carries a source. journey.test.ts runs validateJourney() over the
 * file, so a claim without a source, an unknown source key or a body part
 * the hero body does not have fails CI. The build runs it as well
 * (tools/journeyCheck.ts), so such a file cannot be deployed either.
 */

/** A key into `sources`. */
export type SourceKey = string;

export interface Source {
  title: string;
  url: string;
  /** Date the source was read, YYYY-MM-DD. */
  read: string;
  publisher?: string;
  /** What to call it on screen, where the publisher is a journal and volume. */
  short?: string;
  authors?: string;
  /** What this source supports, in our words. */
  supports: string;
}

export interface RouteStep {
  step: number;
  id: string;
  title: string;
  /** What the moving dose stands for during the step: a key of the journey's `agents`. */
  agent: string;
  /** Hero-body node ids (pipeline/anatomy_parts.json) lit during the step, in travel order. */
  parts: string[];
  caption: string;
  src: SourceKey[];
  /** Why these parts light up, where the caption deliberately says less than the picture shows. */
  part_note?: string;
  /** A caveat about the agent itself, e.g. that morphine goes everywhere and only its target is lit. */
  agent_note?: string;
  /** The step where the dose splits; its parts hold the fork organ. */
  fork?: true;
  role?: 'site_of_action' | 'site_of_clearance';
}

/** Share of an oral dose in percent: one value, a [low, high] range, or null when no source gives one. */
export type Share = number | [number, number] | null;

export interface ForkBranch {
  id: string;
  product: string;
  enzyme: string | null;
  reaction?: string;
  share_pct: Share;
  share_qualifier?: string;
  active: boolean;
  matters: boolean;
  why: string;
  why_src: SourceKey[];
  share_src: SourceKey | null;
  enzyme_src?: SourceKey;
  /** highlight: the branch that matters; grey: sourced but minor; grey_unaccounted: the rest, with no number. */
  display: 'highlight' | 'grey' | 'grey_unaccounted';
}

export interface ClearanceSite {
  organ: string;
  /** "Hepatic clearance" or "Renal clearance": the two are not the same thing. */
  label: string;
  how: string;
  src: SourceKey[];
  display_colour: 'teal';
}

/**
 * Sex differences, for the planned "Does sex matter?" panel. Drafted in Step 2
 * and not shown yet: `status` says what it still needs. Optional, because a
 * drug with nothing sourced to say must not get an invented entry.
 */
export interface SexDifferences {
  status: string;
  headline: string;
  findings: {
    claim: string;
    bears_on: string[];
    /**
     * measured: this drug's own enzymes or pathway were measured.
     * inferred: a general pharmacokinetic finding we reason from.
     * context: about a related drug, shown as background only.
     */
    strength: 'measured' | 'inferred' | 'context';
    /** What this finding cannot show, in one sentence. */
    limit: string;
    src: SourceKey[];
  }[];
  caveat: string;
  caveat_src: SourceKey[];
  model_note: string;
}

/** The aside shown beside the fork: how a person's variants of one gene move the fork's shares. */
export interface Variation {
  gene: string;
  /** What the aside is about, in a few words: its name for a reader who cannot see where it stands. */
  label: string;
  headline: string;
  /** Which phenotype is the commonest, so the two extremes below don't read as the norm. */
  typical: string;
  phenotypes: { name: string; effect: string }[];
  src: SourceKey[];
}

/** A molecule the app draws, as ChEBI publishes it. */
export interface Molecule {
  id: string;
  name: string;
  chebi: string;
  smiles: string;
  formula: string;
  /** Average mass, as ChEBI gives it. */
  mass: number;
  inchikey: string;
  src: SourceKey;
}

/** One molecule becoming another: what changes, and what does it. */
export interface Reaction {
  id: string;
  from: string;
  to: string;
  enzyme: string;
  organ: string;
  name: string;
  change_in_words: string;
  src: SourceKey | SourceKey[];
  /** The one reaction the app draws before and after. */
  is_hero_reaction?: boolean;
}

/**
 * The enzyme close-up: a crystal structure of the enzyme at the fork, shown
 * in Mol*. No crystal has caught the journey's own drug in the pocket, so the
 * structure holds a different one, and `honesty_label` says so on screen.
 * pipeline/enzyme_closeup.py holds every figure here to the crystal entry.
 */
export interface EnzymeCloseup {
  enzyme: string;
  title: string;
  pdb_id: string;
  pdb_doi: string;
  resolution_angstrom: number;
  /** The drug in the crystal, by name. */
  ligand: string;
  ligand_is_the_drug_in_this_journey: boolean;
  /** What must be said wherever the picture is shown: which drug this is, and that it is not the journey's. */
  honesty_label: string;
  honesty_label_required_in_ui: boolean;
  honesty_label_src: SourceKey[];
  caption: string;
  caption_src: SourceKey[];
  /** The atoms the app loads: one chain of the entry, cut by the pipeline. */
  structure: { url: string; chain: string };
  /**
   * The MolViewSpec scene the pipeline writes: what is drawn, in which colour, seen from where.
   * `span_angstrom` is how much its opening view takes in across the shorter side of the picture.
   */
  scene: { url: string; heme_label: string; span_angstrom: number };
  /** Each copy of the drug bound to the chain, with the name it wears in the picture. */
  ligands: { id: string; label: string; paired_with: string }[];
}

/** What every stop but the last says beside its picture. */
interface StopWords {
  title: string;
  /** What kind of picture the stop is, in a word or two: a model, a drawing, a crystal structure. */
  picture_label: string;
  caption: string;
  caption_src: SourceKey[];
}

/** What a drawing adds: the line that says what in it is drawn to its real size. Shown with the drawing. */
interface DrawingWords extends StopWords {
  picture: 'drawing';
  to_scale: string;
  to_scale_src: SourceKey[];
  labels_src: SourceKey[];
}

/**
 * The way down: four stops from the organ at the fork to the pocket of the
 * enzyme that makes the branch that matters. The first is the body model and
 * the last is the enzyme close-up. The two between them are drawings, and
 * every size they are drawn to is in the file with its source.
 */
export interface WayDown {
  title: string;
  /** The route step it leaves from, and the fork branch whose enzyme it ends in. */
  from_step: string;
  from_branch: string;
  stops: [
    StopWords & { id: 'liver'; picture: 'body_model'; /** The hero-body part the stop looks at. */ part: string },
    DrawingWords & {
      id: 'cell';
      /** How wide the cell is, as the source gives it, and the width the drawing uses, in micrometres. */
      width_um: [number, number];
      width_src: SourceKey;
      drawn_width_um: number;
      labels: { nucleus: string; reticulum: string };
    },
    DrawingWords & {
      id: 'membrane';
      /** The membrane's thickness, phosphate to phosphate, in nanometres. */
      bilayer_nm: number;
      bilayer_src: SourceKey;
      /** The largest distance between two atoms of the crystallised enzyme. pipeline/enzyme_closeup.py measures it. */
      enzyme_widest_nm: number;
      enzyme_widest_angstrom: number;
      enzyme_widest_src: SourceKey;
      labels: { enzyme: string; cytosol: string; lumen: string };
    },
    /** The enzyme close-up, whose title, label and caption are `enzyme_closeup`'s own. */
    { id: 'pocket'; picture: 'crystal_structure'; picture_label: string; title_from: 'enzyme_closeup' },
  ];
}

export interface Journey {
  drug: { id: string; name: string; class: string; role: string; role_src: SourceKey[] };
  /** The journey's point in one sentence. It heads the journey's panel, so it is a claim like any other and carries its sources. */
  thesis: { headline: string; src: SourceKey[] };
  route: RouteStep[];
  /** What the moving dose stands for, as the panel names it: each route step's `agent` is a key here. */
  agents: Record<string, string>;
  site_of_action: {
    organ: string;
    agent: string;
    target: string;
    target_src: SourceKey | SourceKey[];
    display_colour: 'coral';
    display_label: string;
  };
  site_of_clearance: ClearanceSite[];
  /** Metabolism changes the molecule; excretion removes it. Both are clearance. */
  clearance_note: string;
  molecules: Molecule[];
  reactions: Reaction[];
  fork: {
    organ: string;
    parent: string;
    /** The bar in words, for a reader who cannot see it. The view adds each branch and its share. */
    bar_label: string;
    bar_label_src: SourceKey[];
    note: string;
    /** Whose dose the shares describe: a bar drawn once looks like a rule, and this is not one. */
    applies_to: string;
    applies_to_src: SourceKey[];
    /** What happens to the branches after the fork, so the figure doesn't read as the end. */
    after: string;
    after_src: SourceKey[];
    branches: ForkBranch[];
  };
  variation: Variation;
  enzyme_closeup: EnzymeCloseup;
  way_down: WayDown;
  sex_differences?: SexDifferences;
  sources: Record<SourceKey, Source>;
}

/** The source a key names. A key with no source is a claim with nothing behind it, so this throws. */
export function sourceOf(journey: Journey, key: SourceKey, citedBy: string): Source {
  const source = journey.sources[key];
  if (!source) throw new Error(`${citedBy} cites "${key}", which is not in the sources`);
  return source;
}

/** A cited source as the panel shows it: a name to click and where it leads. */
export interface Citation {
  title: string;
  url: string;
}

/** A source ready to put on screen, under its short name, else its publisher, else its title. */
export function citationOf(source: Source): Citation {
  return { title: source.short ?? source.publisher ?? source.title, url: source.url };
}

/** The sources a run of keys names, ready to put on screen: each source once, however many of the keys lead to it. */
export function citationsOf(journey: Journey, keys: readonly SourceKey[], citedBy: string): Citation[] {
  const cited: Citation[] = [];
  for (const key of keys) {
    const citation = citationOf(sourceOf(journey, key, citedBy));
    if (!cited.some((seen) => seen.url === citation.url)) cited.push(citation);
  }
  return cited;
}

/** A journey's point as its panel shows it: the one sentence, and what it leans on. */
export function thesisOf(journey: Journey): { headline: string; sources: Citation[] } {
  return { headline: journey.thesis.headline, sources: citationsOf(journey, journey.thesis.src, 'the thesis') };
}

/** The [low, high] bounds of a share, or null when it has none. */
export function shareRange(share: Share): [number, number] | null {
  if (share === null) return null;
  return typeof share === 'number' ? [share, share] : share;
}
