# Figures in award papers

Use these readings when choosing the comparison for a first figure, explaining a mechanism or laying out result panels. Start with [what the reader should see](REFERENCE.md#从研究问题到画面). A provisional caption can expose a missing comparison before drawing. Name the input, baseline, changing condition and visual evidence the reader would need. If the same evidence would support two explanations, identify the region, scale or intermediate quantity that would separate them.

## First figure

### What the first figure shows in 44 papers

| Type | What it shows | Two-col | One-col | Examples |
|---|---|---|---|---|
| `showcase` | inputs → outputs, or a gallery of what the method can do | 9 | 2 | DreamBooth, VGGT, OmniMotion, FlowEdit, Imagen |
| `contrast-schematic` | prior mechanism next to ours, drawn as diagrams | 6 | 2 | Mip-NeRF (ray vs. cone), Swin vs. ViT, OpenGAN, DPO (RLHF vs. DPO), MAC |
| `contrast-results` / `diagnosis` | prior work failing on a real input, ours fixing it, often with the mechanism of the failure | 2 | 0 | DynIBaR, Mip-Splatting |
| `concept` | the idea or phenomenon itself, abstracted | 3 | 5 | EPro-PnP, Pixel-Perfect SfM, superposition, memorization regimes |
| `plot` | the headline result or the motivating phenomenon as a chart | 2 | 7 | scaling laws, emergence curves, depth scaling in RL |
| `system` | task, model and data (or applications) in two or three panels | 2 | 2 | Segment Anything, Navigation World Models, MineDojo |
| `resource` | the dataset itself, with its scale | 2 | 0 | CO3D, PixMo |

### Choosing by the contribution

| [Contribution](../writing/introduction.md#what-drives-the-introduction) | Figure 1 | Why |
|---|---|---|
| `failure` | `diagnosis` or `contrast-results`: the baseline failing under the condition, ours fixing it, the mechanism drawn next to it | the reader sees the gap before reading it |
| `cost` | `contrast-schematic` (old mechanism vs. ours, with the cost written on it), optionally plus a cost/accuracy plot | the cost is a property of the mechanism, so draw the mechanism |
| `capability-gap`, `trend` | `showcase`: real inputs on the left, all outputs on the right | the capability is the claim |
| `insight` | `contrast-schematic` or `concept`: the pipeline that disappears | DPO removes a reward model; draw it disappearing |
| L3 scaling, L4 re-examination | `plot` with annotations on the curve | the regularity or the reversal is the claim |
| L5 mechanism, L6 theory | `concept`, then a plot | the phenomenon has to be seen to be puzzling |
| L7 resource | `resource` gallery with one scale number, or `system` | scale and diversity are the claim |
| L8 measurement | `showcase` of the measured phenomenon | the new signal is the claim |

In the two-column sample, 21 of 26 papers put the first figure on page one and 16 used the full width. Common locations include a strip above the abstract or the top of the right column. In single-column papers the figure often comes at the top of page two. Check the venue template before choosing.

A reader encountering the figure before the method should be able to identify the methods on the panels, see the crucial contrast and decode the symbols. A longer first caption often explains how to read the panels. Refer back to the figure at the sentence in the introduction where the reader first needs to see the idea.

## Method overview

Present in 15 / 26 two-column papers, most often as Figure 2 at the top of the method section, usually full width.
- **Data flows left to right** (or top to bottom for stacked blocks). Real input examples on the left and real outputs on the right (VGGT, Segment Anything, MAC, OmniMotion) make the diagram concrete.
- **Boxes are named exactly as the method subsections and use the same symbols as the equations** (OmniMotion's canonical volume and bijections, FlowEdit's latents). Define each symbol where it first becomes necessary.
- **Colour encodes role, consistently across all figures**: e.g., one colour for what is learned, grey for frozen or given components, one accent for our new component, one for data/queries. Swin, DDT-LLaMA and Gated Attention colour modules by type, and DDT-LLaMA marks the trained encoder with an icon.
- **Show the delta**: highlight the new component; draw reused parts in grey.
- **Sub-panels** separate representation from computation, or training from inference ((a)/(b) in OmniMotion, FlowEdit).
- Repetition as `× L`; grouping with dashed boxes; no layer counts or hyperparameters unless they are the contribution.

## Result figures

### Qualitative comparisons
- A grid: **rows = inputs/scenes, columns = methods** with the method name above each column; order is input, baselines, ours, ground truth (MegaSaM, BrickGPT, Mip-Splatting, 3D Student Splatting).
- Same crop, viewpoint, colour map and point size for every method; compare the same frame across methods.
- **Zoom-in insets** with a coloured box on the full image and the crop beside it; often one or two per image.
- Put the per-image metric in a corner of the image when it helps (DynIBaR LPIPS, 3D Student Splatting PSNR), or a status label under each result (BrickGPT stable/unstable).
- Pick inputs that stress the claim (fast motion, large zoom, long video) and say so in the caption.

### Plots
- **One colour per method across every plot in the paper**; ours in the saturated accent colour and drawn on top, baselines in muted colours. Use `templates/bestpaper.mplstyle` and `templates/plot_style.py`.
- **Label curves directly** at their ends, or with one shared legend above the panels; no legend boxes covering data.
- Log axes for scaling studies; mark the regime, frontier or slope on the plot itself (data-constrained scaling marks regions; superposition draws the slope triangle).
- No plot titles inside the figure when the caption carries them; axis labels with units; tick labels at least 6 pt in print.
- Vector PDF keeps lines and labels sharp as plots change size.

### Ablation and analysis figures
One question per figure, matching an ablation in the text; the caption states the answer.

## Captions

Template (two-column vision papers):

```latex
\caption{\textbf{<Takeaway in 3 to 10 words>.}
<What is shown, panel by panel: (a) …, (b) …>.
<How to read it: colours, symbols, insets>.
<Why it happens, or a pointer: “see Sec. 4.3”>.}
```

A short opening can identify the finding a reader should look for. “3D Gaussian Splatting aliases when zooming out” gives the reader a condition and a visible failure to locate. For a new representation, naming the operation may be enough. Then explain the comparison, panel labels and how to read the colors, symbols or insets. A method caption can end by directing the reader to the reasoning in the text.

- Bold title in about half of two-column papers and a third of NeurIPS papers; either is fine, but be consistent across the paper.

- **Name the colours** used in the figure and write the key words in those colours if the template allows (Mip-Splatting colours its key terms in the caption to match the figure).
- Name sub-panels with (a), (b) or left/right when there is more than one.

## Layout and typography

These are design choices for the illustrated layouts. Use the final paper size, printing conditions and venue rules to judge them.

| Item | Examples |
|---|---|
| Widths | `\linewidth` inside `figure` (one column, 3.25 in in CVPR) or inside `figure*`/`strip` (6.875 in). Prefer relative to absolute widths wider than the column. |
| Placement | `[t]`, after or on the page of the first reference; teaser via `strip` (CVPR kit) |
| Text in figures | sans-serif, 6–8 pt at print size, never larger than the caption (9 pt); one font family for all figures |
| Maths in figures | the same symbols as the paper, set in LaTeX (TikZ) or with matplotlib mathtext |
| Lines | 0.5–1 pt; arrows with the same head everywhere |
| Colour | 2–3 accent colours plus greys; colour-blind safe; one fixed colour for “ours”; light fills (20–30 % tint) for boxes, saturated colour only for what matters |
| Sub-panel labels | “(a) short name” centred below each panel, same size everywhere |
| Avoid | 3D effects, shadows, gradients, clip art, rainbow colour maps for ordered data (use viridis), screenshots of tables |
| Resolution | vector PDF for diagrams and plots; images at ≥ 300 dpi at print size |

## Observed layouts

| Observation | Two-column (CVPR/ICCV) | One-column (NeurIPS) |
|---|---|---|
| Figures in the main paper | median 7 (p10–p90: 3–9) | median 5 (3–6) |
| Tables in the main paper | median 3 (0–5) | median 0 (0–2) |
| Floats per main page | median 1.1 (0.5–1.6) | median 0.7 (0.5–0.9) |
| Figure 1 on page 1 | 21 / 26; above the abstract in 13 | on page 2 in 13 / 18 |
| Figure 1 full width | 16 / 26 | 17 / 18 |
| Method overview figure (caption says overview, pipeline, architecture, framework) | 15 / 26, usually Figure 2 | 6 / 18 |
| Figure caption length (words) | median 42 (10–91) | median 46 (14–102) |
| Figure 1 caption length (words) | median 65 (32–100) | median 66 (21–153) |
| First caption sentence (words) | median 7 (2–20) | median 10 (4–21) |
| Caption opens with a bold title | 48 % | 30 % |
| Caption names sub-panels ((a), left, top) | 27 % | 39 % |

## Templates

Load the shared preamble after the venue's packages. The two-column teaser uses the `strip` environment from `cuted` and the `\captionsetup` and `\captionof` commands from `caption`. The comparison grid uses `graphicx` for image files. If the venue supplies its own caption or full-width commands, use those around the panels. Keep the Matplotlib helper beside its style file.

| File | Use |
|---|---|
| [figures_preamble.tex](templates/figures_preamble.tex) | colours, TikZ styles (`module`, `frozen`, `ours`, `data`, `flow`), `\figplaceholder{w}{h}`, `\FigPlan{…}` |
| [teaser_strip.tex](templates/teaser_strip.tex) | two-column teaser with three panels (CVPR `strip`) |
| [overview_tikz.tex](templates/overview_tikz.tex) | left-to-right overview skeleton: inputs, encoder, representation, new module, outputs |
| [qualitative_grid.tex](templates/qualitative_grid.tex) | rows × methods grid with column labels and zoom insets; falls back to placeholders when images are missing |
| [bestpaper.mplstyle](templates/bestpaper.mplstyle), [plot_style.py](templates/plot_style.py) | matplotlib style, fixed method colours (ours highlighted), column/full-width sizes, direct curve labels |
