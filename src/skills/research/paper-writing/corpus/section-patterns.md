# Section patterns in the award-paper sample

For scope and sample sizes see the [corpus profile](profile.md). Run the retrieval commands from the paper-writing directory.

## How published abstracts vary

| Fact | Value |
|---|---|
| Length | median 174 words (p10–p90: 132–219); median 7 sentences (6–9); one paragraph |
| First sentence | setting/background 32, our method directly 13, the gap 7 |
| Most common arc | **Setting → Gap → Method → Result**, with variants that drop the setting or open with the method |
| Last sentence | a result 21, release of code/data 18, a secondary result 8, a stance 5 |
| Insight sentence | 14/55 (when the method follows from one observation) |
| Stance sentence | 10/55 |
| Numbers | median 1; 90% have ≤ 5–6 |
| Connectors (however/thus/…) | median 0.6 per 100 words, 90% ≤ 1.6 — about one per abstract |

## Evidence from published introductions

Each sentence in the introductions of 55 award-winning papers was labelled by function. Presence = number of papers in which the function occurs; position = where it first appears (0 = first sentence, 1 = last).

| Function | Papers | First appears at |
|---|---|---|
| Credit to prior work (specific achievements) | **55** | 0.03 |
| Gap (limitation, its reason, the tension) | 54 | 0.10 |
| Method | 54 | 0.41 |
| Results | 51 | 0.67 |
| Setting / task / concrete scene | 47 | 0.00 |
| Insight or goal (usually just before the method) | 43 | 0.38 |
| Contributions (list 16, prose 17, none 22) | 33 | 0.83 |
| Contrast with specific prior work | 32 | 0.58 |
| Stance | 28–35 | 0.88 |

The opening tensions included tradeoffs (21), missing capabilities (13), expensive fixes (8), unexplained phenomena (6), open questions (4) and overturned beliefs (2). A concrete example appeared in 36, usually in the first two paragraphs.

Only four of the 55 papers used “our key insight is”. Twenty-seven named the idea separately from the method. Comparisons with specific prior work most often distinguished mechanisms. The [examples](../examples/introduction-solutions.md) show the surrounding argument.

Shape:
- 6 prose paragraphs (p10–p90: 3–8), ~610 words (430–900), 26 sentences (17–38).
- The gap appears by paragraph 2 (median); the last paragraph is contributions (18), results (15) or a stance (7).

To see the actual passages, run `python corpus/find_exemplars.py intro.gap` for ways to introduce a limitation or `python corpus/find_exemplars.py --para credit` to see how prior work earned its place. The [retrieval guide](README.md) explains how to narrow a search by contribution or motivation.

| Move id | Purpose |
|---|---|
| `intro.task` | define task / importance concretely |
| `intro.gap.assumption` | prior methods assume X; X breaks when … |
| `intro.gap.failure` | credit + observable failure under a condition |
| `intro.gap.mechanism` | why the failure happens (what changes, what stays fixed) |
| `intro.gap.reason` | “The main reason is …” |
| `intro.gap.cost` | the method/fix is too expensive, quantified |
| `intro.gap.capability` | models lack the ability to … |
| `intro.gap.unknown` | origin/why remains unclear |
| `intro.question` | “This raises the question …” / “we ask whether …” |
| `intro.insight` | the observation the method follows from (state it directly) |
| `intro.borrowed-principle` | principle from another field that solves the cost |
| `intro.goal` | goal phrased as a mechanism |
| `intro.remaining-problem` / `intro.second-technique` | problem left by contribution 1 → contribution 2 |
| `intro.contrast-mechanism` | “While existing methods use X to …, we …” |
| `intro.claim-exception` | strong claim with its exception in parentheses |
| `intro.evidence` | calibrated result sentence with scope |
| `intro.ours` | “In this work, we present …” |
| `intro.scope` | “Our focus is on A, rather than on B.” |
| `intro.contribution` | contribution sentence(s) |

## Different section shapes in published papers

Derived from the section structure of 55 award papers (42 with a cleanly parsed method and experiments section) and a close reading of the method sections of 14 of them (DreamBooth, pixelSplat, Mip-Splatting, VGGT, Mip-NeRF, Swin, OmniMotion, DPO, IPG, NWM, DynIBaR, Imagen, MegaSaM, EPro-PnP). Quotes are verbatim and shown for structure only.

| Observation | Value |
|---|---|
| Length | median ~1,700 words, about as long as the experiments (~1,500) |
| Preliminaries / background section before the method | 12 / 42 papers (when the method modifies a known model: 3DGS, NeRF, RLHF, diffusion) |
| Method section title | named after the method or idea in 23 / 42 (“Mip Gaussian Splatting”, “Image-conditioned 3D Gaussian Inference”); generic “Method/Approach” in 12 / 42 |
| Number of method sections | usually one, with 2–4 subsections; some split representation and optimization (OmniMotion) or formulation and algorithm |
| Implementation details | in the experiments setup (13 / 42) or the appendix; almost never inside the method (2 / 42) |
| Analysis section between method and experiments | when the method has a theoretical reading (DPO “Theoretical Analysis”, Mip-Splatting “Sensitivity to Sampling Rate” before the method) |

## Variation across published experiments

| Observation | Value |
|---|---|
| Length | median ~1,500 words (main paper; more in the appendix) |
| Opener | a roadmap sentence (“In this section, we …” appears in 18 / 55 papers) or the questions the experiments answer (DPO, pixelSplat; 12 / 55 frame experiments as questions somewhere) |
| Setup (datasets, metrics, baselines, implementation) | usually first; 13 / 42 have a subsection titled “Setup / Implementation details / Settings”, others use run-in paragraphs |
| Main results | one subsection per benchmark or task (Swin: ImageNet, COCO, ADE20K; Mip-Splatting: Blender, Mip-NeRF 360) |
| Ablations | 28 / 55 papers report ablations; usually the last numbered subsection before analysis |
| Qualitative results | 30 / 55 |
| Limitations | discussed in 43 / 55, as a subsection at the end of experiments (DreamBooth, Mip-Splatting) or as its own section |
| Supplementary material referenced | 44 / 55 (details that do not change the story go there) |

The [sample](profile.md) includes method papers where each benchmark has its own section. When several benchmarks test one prediction, reporting them together can reveal where the prediction stops holding.
