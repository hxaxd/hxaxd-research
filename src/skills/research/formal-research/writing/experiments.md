# Experiments

Organize the section around the claims that need evidence. Give the reader the comparison, the change that matters, and the limits of the inference. For choosing interventions and controls, see [formal experiments](../experiments/REFERENCE.md).

## Choosing what to show

- **Practical value.** Explain why the strongest relevant comparison fits the task. State differences in training data, evaluation conditions or cost that change how the result should be read. For a new task, explain how the alternatives were adapted.
- **Mechanism.** Identify precisely what changed between variants and what stayed available. Put a change in the intermediate behavior next to the corresponding outcome. State which explanations the comparison still permits.
- **Scope.** Where a claim predicts a change across conditions, show the contrast directly. Include the settings where the benefit disappears or the cost changes the practical choice.

The [experiment plan](images/实验规划与内容拆解.png) separates the main comparison from the choices inside each component. Trace the result to the change the reader has just learned about. If several explanations still fit, the next comparison has a clear purpose. For [a series of ablations](examples/experiments.md#ablation-tables), a broad table can show the joint design while smaller ones isolate an internal choice, a hyperparameter or sensitivity to input quality.

## Introducing the comparison

For a comparison that spans several tables, start at the strongest assertion in the abstract. Trace it to the row, panel or comparison that supports it. Identify which result establishes a gain and which changes the explanation. The main text needs both when the explanation is the contribution. Auxiliary runs that leave the interpretation unchanged may be easier to consult in the appendix.

A roadmap is useful for a sequence of tasks. If several tests address different explanations for the same effect, opening with the questions often makes the sequence easier to follow.

> “We first present the implementation details of Mip-Splatting. We then assess its performance on the Blender dataset and the challenging Mip-NeRF 360 dataset. Finally, we discuss the limitations of our approach.” (Mip-Splatting)
> “… we ask: how efficiently does DPO trade off maximizing reward and minimizing KL-divergence with the reference policy …?” (DPO)

In the setup, give the reason for choosing the dataset, its size and split, what each metric measures, whether higher is better, and how the baselines were run. State the common backbone, shared training data and evaluation protocol once. Put any exception that changes the interpretation next to the comparison it affects. Use past tense for what was done and present tense for what the results show.

> “We build our method upon the popular open-source 3DGS code base. Following [18], we train our models for 30K iterations across all scenes and use the same loss function …” (Mip-Splatting)
> “We compare our results with Textual Inversion, the recent concurrent work of Gal et al., using the hyperparameters provided in their work.” (DreamBooth)

## Transfer and adaptation

Report what the target baseline could do, what direct reuse of the original mechanism changed, and how the adapted version differed from direct reuse. Where direct reuse is impossible, describe the smallest interface change necessary to make the comparison meaningful. If selecting the best variant required more tuning, show how the conclusion depends on that budget. Additional training, inference or annotation cost may change which alternative a reader would choose.

## Result Analysis

Begin with the question being tested, the compared methods or variants, and the relevant setting. Identify the important quantitative change and, when available, the corresponding qualitative behavior. Explain its technical meaning and which claim it supports, separating observed results from explanations that still need validation.

Useful patterns in the annotated passages include a strong result followed by key values and technical meaning; an ablation followed by quantitative change, qualitative behavior, and technical explanation; or a result below the best baseline followed by differences in assumptions, remaining practical value, and cost or scope boundaries. Use the pattern that fits the actual evidence. See [experimental examples](examples/experiments.md) for complete passages.

Once the reader knows the question, the finding can lead. Give the margin over the relevant comparison and identify what the corresponding figure makes visible. Cite the table beside the claim. A reader can recover secondary numbers from it.

> “We report quantitative results in Table 1. Our method outperforms the baselines on all metrics, with especially significant improvements in perceptual distance (LPIPS). … Compared to the baselines, our method is better at capturing fine details and correctly inferring 3D structure …” (pixelSplat)

### Writing about an ablation

Name the variant by the operation that was changed. A sequence that adds one component at a time gives the marginal effect on the preceding combination. If the conclusion depends on an interaction, describe the combinations that reveal it. A replacement may preserve capacity or access to an input that removing the whole component would also remove.

> “We perform ablations on RealEstate10k to answer the following questions: Is our epipolar encoder responsible for our model’s ability to handle scale ambiguity? …” (pixelSplat)
> “No invertible is a model variant that replaces our invertible mapping network … with separate forward and backward mapping networks …” (OmniMotion)

For an unexpected or negative result, explain which observation changed your interpretation. A loss on average can coexist with an improvement under the condition the method targets. Show both when readers need them to understand the effect. [Discussion](discussion.md) develops the mechanism, remaining explanations and practical consequences.

## How strong is the evidence

Matching the verb to the strength of the evidence is the most practical calibration
habit.

**Strong (solid design and data)**
- show, demonstrate, establish, reveal, identify

**Medium (reasonable but not certain)**
- suggest, indicate, support the view that, be consistent with, point to

**Weak (beyond direct observation, speculative)**
- may reflect, could arise from, appears to, seems likely, might be
  explained by

Describing the evidence itself:
- weak: limited, scant, insufficient
- accumulating: growing, emerging, accumulating
- strong: robust, reliable, convincing, considerable

| Evidence | A possible formulation |
|---|---|
| Derivation under stated assumptions | We prove that … |
| Consistent comparison across settings | X outperforms Y on A, B and C by … |
| Controlled intervention | Removing X reduces Y by Z under … |
| A single observation or correlation | We observe that … |
| A plausible explanation still shared with alternatives | This may reflect … |

A controlled intervention can establish the effect of changing X even when it does not distinguish the mechanism responsible for the change. Keep that distinction in the verbs. See the [passage index](corpus/README.md) for `exp.questions`, `exp.fair-comparison`, `exp.highlight`, `exp.interpret`, `exp.hedged-cause`, `exp.bounded-claim` and `exp.toy-vs-real`.

### Making a description informative

| Word | Condition |
|---|---|
| novel / new | prefer stating *what* is new; never “novel and effective” |
| efficient / fast | give time, FLOPs or memory |
| robust / general / scalable | state the tested range |
| significantly | only with a statistical test; otherwise give Δ |
| state-of-the-art | name the baselines/benchmarks |
| notably / remarkably / interestingly | follow with a number or contrast |
| the first | scope it; prefer the specific difference |
| plays a … role | follow with the mechanism (“as it determines …”) |

## Figure/Table Writing Rules

Captions should identify the comparison and the conditions needed to interpret it.

### Table layout practices

Follow the submission template and the existing manuscript's layout. Captions explain settings and notation; meaningful grouping, alignment, and consistent precision make comparisons readable.

1. Place the caption above the table when the template permits that convention.
2. Prefer few, meaningful rules to separate groups; a layout without vertical separators or dense double rules is often clearer.
3. Where compatible, use `booktabs` style (`\toprule`, `\midrule`, `\bottomrule`) for clean structure.
4. Highlight key numbers (best/second-best or target rows) with restrained emphasis when useful. Preserve the comparison in monochrome output as well.

### Readability rules from review practice

1. Label metric direction in column headers (for example `PSNR ↑`, `LPIPS ↓`).
2. Add units when needed so values are interpretable without guessing.
3. Align text columns left; keep numeric columns consistently aligned.
4. Keep numeric precision consistent (same decimal places within a metric column).
5. Group multi-dataset or multi-setting results using `\multicolumn` + `\cmidrule`, not vertical separators.
6. One table, one message: do not mix unrelated results in a single table.
7. If rows represent different attributes/ablations, encode that explicitly in row names or attribute columns.
8. Keep caption focused on setting/protocol/notation, not long discussion.
9. If there is little detail to explain, use one concise sentence to summarize the main result.
10. For single-column figures/tables in two-column papers, prefer placing them in the right column when layout allows, so readers can enter the page from the left-top text without breaking reading flow.

### Minimal LaTeX checklist

1. Check template compatibility before adding packages. For a suitable layout, `\usepackage{booktabs}`, `\usepackage{colortbl,xcolor}`, or `\usepackage{siunitx}` can support rules, emphasis, and decimal alignment; add only what is used.
2. Use `\toprule/\midrule/\bottomrule` where appropriate to clarify grouping rather than separating every row.
3. Put `\label{...}` after the corresponding `\caption{...}` so numbering resolves correctly; place the caption as the template requires.
4. Check that emphasis is restrained and the comparison remains readable in monochrome.

[Table revisions](examples/tables.md) show how grouping and emphasis change the first comparison a reader sees. For qualitative evidence, compare the [same input and crop](../research-figures/figures.md#result-figures) across methods and point to the region the explanation depends on.

### A compact table with two metric directions

```latex
\begin{table}[t]
\centering
\caption{<Takeaway first>. <Setting>.}
\label{tab:main}
\small
\begin{tabular}{lccc}
\toprule
Method & Metric A $\uparrow$ & Metric B $\downarrow$ & Time (s) $\downarrow$ \\
\midrule
Baseline 1 \cite{key} & ... & ... & ... \\
Ours & ... & ... & ... \\
\bottomrule
\end{tabular}
\end{table}
```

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

The [sample](corpus/profile.md) includes method papers where each benchmark has its own section. When several benchmarks test one prediction, reporting them together can reveal where the prediction stops holding.
