# Attribution

Drug Metabolism Atlas is built from open data and open-source software. This file lists every source, its licence, and what the atlas uses it for. Licences were checked on 11 December 2026.

| Folder | Licence | Covers |
| --- | --- | --- |
| `/` (root) | [MIT](LICENSE) | The app's code |
| `public/anatomy/` | [CC BY 4.0](public/anatomy/LICENSE) | 3D anatomy geometry |
| `data/` | [CC BY 4.0](data/LICENSE) | Drug, enzyme and expression data |
| `public/structures/` | [CC BY 4.0 for the drawings, CC0 1.0 for the enzyme structure](public/structures/LICENSE) | The 2D drawings of codeine and morphine, the part of PDB entry 3TBG the close-up loads, and the scene that says how it is drawn |

## Anatomy

| Source | Licence | Used for |
| --- | --- | --- |
| [BodyParts3D 4.0](https://dbarchive.biosciencedbc.jp/en/bodyparts3d/download.html), The Database Center for Life Science | [CC BY 4.0](https://dbarchive.biosciencedbc.jp/en/bodyparts3d/lic.html) | The hero body's organs, vessels, skin and skeleton (`public/anatomy/hero-body.*.glb`) |
| [Human Atlas](https://github.com/ashemag/human-atlas) by ashemag, commit `1c38bf3` | MIT (code); its packaged geometry is BodyParts3D 4.0 under CC BY 4.0 | Browser-ready, simplified BodyParts3D geometry, downloaded at build time. No code is copied. |

Required credit: **BodyParts3D, © The Database Center for Life Science licensed under CC Attribution 4.0 International.** The source OBJ files still carry an older CC BY-SA 2.1 Japan notice in their comments; the current licence page (updated 2025-02-27) supersedes it.

Where the credit appears: on screen under the 3D view ("Anatomy: BodyParts3D, © DBCLS, CC BY 4.0 · adapted", each part linked), in the GLB's `asset.copyright` field, and in full in [`public/anatomy/LICENSE`](public/anatomy/LICENSE), which also lists every change made to the meshes: the 648 meshes kept (by FJ id, in [`pipeline/anatomy_parts.json`](pipeline/anatomy_parts.json)), the five left out, the merge into 19 parts, the inner walls removed from the liver, brain and heart, and gltfpack's quantisation and compression.

Cite: Mitsuhashi N, Fujieda K, Tamura T, Kawamoto S, Takagi T, Okubo K. BodyParts3D: 3D structure database for anatomical concepts. *Nucleic Acids Res.* 2009;37(Database issue):D782–D785. [doi:10.1093/nar/gkn613](https://doi.org/10.1093/nar/gkn613)

## Data

| Source | Licence | Used for |
| --- | --- | --- |
| [Human Protein Atlas](https://www.proteinatlas.org) | [CC BY 4.0](https://www.proteinatlas.org/about/licence) for its own data | Tissue RNA expression of the CYP enzymes (Step 4); CYP2D6 tissue class in `data/codeine.json` |
| [CPIC](https://www.clinpgx.org/cpic/pairs) Genes-Drugs table, via ClinPGx | [CC0 1.0](https://www.clinpgx.org/page/dataUsagePolicy), attribution requested | Gene–drug pairs and CPIC levels: codeine–CYP2D6 in `data/codeine.json`, the rest in Step 4 |
| [ClinPGx](https://www.clinpgx.org) (formerly PharmGKB) annotations | CC BY-SA 4.0, plus site terms: research use, and the data not to be offered for sale as a commercial item | Not used so far. Prefer CPIC's CC0 content where it covers the same ground. |
| [ChEBI](https://www.ebi.ac.uk/chebi), EMBL-EBI: [codeine CHEBI:16714](https://www.ebi.ac.uk/chebi/CHEBI:16714), [morphine CHEBI:17303](https://www.ebi.ac.uk/chebi/CHEBI:17303) | [CC BY 4.0](https://www.ebi.ac.uk/chebi/about) | The SMILES, formula, mass and InChIKey of codeine and morphine in `data/codeine.json`, from which `public/structures/*.svg` are drawn |
| [PubChem](https://pubchem.ncbi.nlm.nih.gov), NCBI | [No NCBI restrictions](https://www.ncbi.nlm.nih.gov/home/about/policies/); some depositor records carry their own rights | Not used. PubChem is unreachable from the build container, so structures come from ChEBI. |
| [RCSB PDB](https://www.rcsb.org) / wwPDB | [CC0 1.0](https://www.wwpdb.org/about/usage-policies) | Enzyme structures for the Mol* close-ups. 3TBG now: one of its four chains, with its heme and both thioridazine molecules, cut by `pipeline/enzyme_closeup.py` into `public/structures/cyp2d6-3tbg.cif`, with the scene that draws it beside it (`cyp2d6-3tbg.mvsj`). 5TE8 and 1OG5 in Step 5 |
| [WikiPathways WP1604](https://wikipathways.org/pathways/WP1604), Codeine and morphine metabolism | [CC0](https://classic.wikipathways.org/index.php/WikiPathways:Copyrights) | Enzyme for each codeine branch in `data/codeine.json` |
| [Medical Genetics Summaries: Codeine Therapy and CYP2D6 Genotype](https://www.ncbi.nlm.nih.gov/books/NBK100662/), NCBI Bookshelf | [CC BY 4.0](https://www.ncbi.nlm.nih.gov/books/n/gtrbook/mgs_policy/) | Shares of the codeine dose, morphine's target and the CYP2D6 phenotypes in `data/codeine.json` |
| [Codeine Sulfate Oral Solution prescribing information](https://www.accessdata.fda.gov/drugsatfda_docs/label/2019/202245s008lbl.pdf) (West-Ward, October 2019), Drugs@FDA | Written by the manufacturer, approved and published by the FDA. Cited for facts only, nothing reproduced | Absorption, time to peak, half-life, the label's own share for codeine-6-glucuronide, renal excretion, and the limits on use in children and while breastfeeding, in `data/codeine.json` |
| Vaja R, Rana M. [Drugs and the liver](https://pmc.ncbi.nlm.nih.gov/articles/PMC7508170/). *Anaesth Intensive Care Med.* 2020;21(10):517–523 | © Elsevier; cited only, nothing reproduced | First-pass metabolism and the liver's blood supply in `data/codeine.json` |
| [SEER Training Modules](https://training.seer.cancer.gov/anatomy/), U.S. National Institutes of Health, National Cancer Institute: [Pharynx & Esophagus](https://training.seer.cancer.gov/anatomy/digestive/regions/pharynx.html), [Small & Large Intestine](https://training.seer.cancer.gov/anatomy/digestive/regions/intestine.html), [Circulatory Pathways](https://training.seer.cancer.gov/anatomy/cardiovascular/blood/pathways.html) | Work of the US government, no copyright | The route's anatomy in `data/codeine.json`: the swallow, the small intestine, the pulmonary circuit, and the arteries to the brain and kidneys |
| Court MH, et al. [Evaluation of AZT, morphine, and codeine as probe substrates for UGT2B7](https://pubmed.ncbi.nlm.nih.gov/12920168/). *Drug Metab Dispos.* 2003;31(9):1125–1133 | © ASPET; cited only, nothing reproduced | That codeine is glucuronidated by both UGT2B4 and UGT2B7, in `data/codeine.json` |
| Caraco Y, et al. [Microsomal codeine N-demethylation: cosegregation with cytochrome P4503A4 activity](https://pubmed.ncbi.nlm.nih.gov/8818573/). *Drug Metab Dispos.* 1996;24(7):761–764 | © ASPET; cited only, nothing reproduced | That CYP3A4 makes norcodeine, and that blocking it sends more of the dose to CYP2D6, in `data/codeine.json` |
| Two journal articles on thioridazine and CYP2D6, read through PubMed (Wang 2015 in full in PubMed Central, Wójcikowski 2006 as an abstract; cited only, nothing reproduced): Wang 2015 [doi:10.1074/jbc.M114.627661](https://doi.org/10.1074/jbc.M114.627661), Wójcikowski 2006 [doi:10.1124/dmd.105.006445](https://doi.org/10.1124/dmd.105.006445) | © their publishers | What the enzyme close-up says about the drug in the pocket (`enzyme_closeup` in `data/codeine.json`) |
| Four journal articles on variation between people, read through PubMed (Liu 2021 in full in PubMed Central, the others as abstracts; cited only, nothing reproduced): Park 2021 [doi:10.1111/jcpt.13507](https://doi.org/10.1111/jcpt.13507), Liu 2021 [doi:10.1080/00498254.2020.1867929](https://doi.org/10.1080/00498254.2020.1867929), Trenaman 2021 [doi:10.1002/prp2.775](https://doi.org/10.1002/prp2.775), Niesters 2010 [doi:10.1016/j.pain.2010.06.012](https://doi.org/10.1016/j.pain.2010.06.012) | © their publishers | The draft `sex_differences` block in `data/codeine.json` |

Licence notes:

- **Human Protein Atlas** asks that its data never be shown without a citation and a link to proteinatlas.org, with the atlas version. Older releases were CC BY-SA 3.0 (for example [v22](https://v22.proteinatlas.org/about/licence)); the current release is CC BY 4.0.
- **ClinPGx and CPIC are two licences on one website**, read from the live [Data Usage Policy](https://www.clinpgx.org/page/dataUsagePolicy) on 11 December 2026 (page last modified 6 November 2026). ClinPGx/PharmGKB's own annotations are CC BY-SA 4.0, and the site's terms of use add that the data are for research purposes and are not to be offered for sale as a commercial item. CPIC's curated content, which includes the Genes-Drugs table, is released separately under CC0 1.0, "freely available for use by anyone" and "free of restriction", with attribution requested: cite CPIC®, the URL and the date accessed, note that the content is updated, and do not reproduce the CPIC logo or acronym in advertising without NIH's permission. The atlas therefore takes its gene–drug pairs from CPIC. Anything taken from ClinPGx's own annotations would bring the share-alike and research-use terms with it.
- **PDB** data needs no attribution under CC0, but each structure shown credits its entry and primary paper. 3TBG: Wang A, Stout CD, Zhang Q, Johnson EF. *J Biol Chem.* 2015;290:5092–5104. [doi:10.1074/jbc.M114.627661](https://doi.org/10.1074/jbc.M114.627661)
- **`data/` changed from CC BY-SA 4.0 to CC BY 4.0 on 11 December 2026.** Share-alike was there because ClinPGx's annotations are CC BY-SA. Taking the gene–drug pairs from CPIC instead leaves every source in that folder CC0, CC BY 4.0 or a work of the US government, none of which require it. Anyone who took a copy under CC BY-SA 4.0 may keep using it under those terms.
- **OpenStax Anatomy and Physiology 2e was dropped** on the same day, in favour of the NCI's SEER Training Modules, which state the same anatomy and carry no copyright. OpenStax is CC BY-NC-SA, and although citing it for facts was never a licence problem, every source here is now free for any purpose, which makes the question moot. The **Vaja and Rana** review stays, cited for facts only: no text, figure or table from it is copied, so its terms do not reach `data/`. The same holds for the four journal articles behind the sex-differences note.
- **Drugs@FDA** labels are written by a drug's manufacturer and approved and published by the FDA. The atlas cites facts from one and reproduces none of its text, so nothing here depends on the label's copyright status. The label used is for an oral solution, so its figures describe an oral dose.

Cite:

- Uhlén M, Fagerberg L, Hallström BM, et al. Tissue-based map of the human proteome. *Science.* 2015;347(6220):1260419. [doi:10.1126/science.1260419](https://doi.org/10.1126/science.1260419)
- Kim S, Chen J, Cheng T, et al. PubChem 2027 update. *Nucleic Acids Res.* 2026 (online 14 Nov). [doi:10.1093/nar/gkag1164](https://doi.org/10.1093/nar/gkag1164)
- Berman HM, Westbrook J, Feng Z, et al. The Protein Data Bank. *Nucleic Acids Res.* 2000;28(1):235–242. [doi:10.1093/nar/28.1.235](https://doi.org/10.1093/nar/28.1.235)

**Never used:** DrugBank.

## Software

| Library | Licence | Used for |
| --- | --- | --- |
| [three.js](https://threejs.org) r186, with its add-ons GLTFLoader and OrbitControls | MIT | 3D body, scene and camera |
| [meshoptimizer](https://github.com/zeux/meshoptimizer)'s decoder (shipped with three.js) | MIT | Decompressing the hero body in the browser |
| [SolidJS](https://www.solidjs.com) | MIT | App UI |
| [Mol*](https://molstar.org) (`molstar` 5.14.0) | MIT | Draws the enzyme close-up. Downloaded only when the close-up is opened. It brings six libraries to the browser with it: Immutable, io-ts, fp-ts and Mutative (MIT), RxJS (Apache-2.0) and tslib (0BSD). |
| [MolViewSpec](https://molstar.org/mol-view-spec/) | MIT | The format of the close-up's scene, `public/structures/cyp2d6-3tbg.mvsj`: what is drawn, in which colour, seen from where. `pipeline/enzyme_closeup.py` writes it and Mol* reads it. |
| [RDKit](https://www.rdkit.org) 2026.9.3 (Python, build time only) | BSD-3-Clause | Draws the 2D before-and-after structures into `public/structures/` (`pipeline/structures.py`). Nothing of RDKit ships to the browser. |

Cite:

- Malik A, Hastings J, Muthukrishnan V, et al. ChEBI: re-engineered for a sustainable future. *Nucleic Acids Res.* 2025. (ChEBI asks to be cited; the entries used are CHEBI:16714 and CHEBI:17303.)
- Sehnal D, Bittrich S, Deshpande M, et al. Mol* Viewer: modern web app for 3D visualization and analysis of large biomolecular structures. *Nucleic Acids Res.* 2021;49(W1):W431–W437. [doi:10.1093/nar/gkab314](https://doi.org/10.1093/nar/gkab314)
- Midlik A, Bittrich S, Fleming JR, et al. MolViewSpec: a Mol* extension for describing and sharing molecular visualizations. *Nucleic Acids Res.* 2025;53(W1):W408–W414. [doi:10.1093/nar/gkaf370](https://doi.org/10.1093/nar/gkaf370)

Fonts: [Space Grotesk](https://fonts.google.com/specimen/Space+Grotesk) and [Space Mono](https://fonts.google.com/specimen/Space+Mono), SIL Open Font License 1.1, served by Google Fonts and not bundled.

Build and test tools, never shipped:

| Tool | Licence | Used for |
| --- | --- | --- |
| [gltfpack](https://github.com/zeux/meshoptimizer/tree/master/gltf) 1.3 (meshoptimizer) | MIT | Quantising and compressing the hero body GLB |
| [NumPy](https://numpy.org) | BSD-3-Clause | Merging meshes and finding inner walls in `pipeline/build_anatomy.py` |
| [Playwright](https://playwright.dev) | Apache-2.0 | The first-visit budget check (`npm run e2e`) |
| `caniuse-lite`, through Vite's Babel toolchain | CC BY 4.0 | Browser support data at build time |

Every other npm package is under a permissive licence: MIT, MIT-0, 0BSD, ISC, Apache-2.0, BSD-2-Clause, BSD-3-Clause, BlueOak-1.0.0, CC0-1.0 or Python-2.0 (checked 11 December 2026, and again on 12 December when Mol* brought 198 packages with it; the one under Python-2.0 is `argparse`, a command-line helper that never reaches the browser).
