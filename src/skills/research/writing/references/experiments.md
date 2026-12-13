# Experiments Writing Guide

## Goal

Convince reviewers with complete evidence on effectiveness, causality, and practical value.

## Three Core Questions

1. Is the method better than strong baselines?
   - Run comparison experiments against strong and recent baselines.
   - Report standard metrics on the main benchmark(s).
   - Include SOTA or strongest public methods, not only weak baselines.
   - Keep protocol fair (same data split, preprocessing, and evaluation settings).
   - For a new task without direct baselines, construct justified method variants and explain their adaptation and comparison conditions.
2. Which modules/design choices make the gain?
   - Run ablation studies for each key module/design choice.
   - Use remove/replace/disable variants and report delta to full model.
   - Include component interaction ablations when modules are coupled.
   - For module-level design choices, consider sensitivity to hyperparameters and input quality, and the effect of omitting an important design. Choose the analysis that addresses the actual claim.
3. How far can the method generalize under harder settings?
   - Run demos/evaluations on harder or out-of-distribution settings.
   - Add stress-test scenarios (more complex scenes, rarer cases, noisier inputs, or stricter constraints).
   - Report both gains and failure modes to show realistic boundaries.

## Experiment Planning

```mermaid
flowchart TB
    A["Key Paper Claims"] --> B["What Contributions Are Claimed?"]
    B --> C1["Contribution 1"]
    B --> C2["Contribution 2"]
    B --> C3["Contribution 3"]
    C1 --> D1["Validation Experiment 1"]
    C2 --> D2["Validation Experiment 2"]
    C3 --> D3["Validation Experiment 3"]

    E["Method Pipeline Figure"] --> F["What Modules and Parameters Matter?"]
    F --> G1["Technical Module 1"]
    F --> G2["Technical Module 2"]
    F --> G3["Key Parameter 1"]
    F --> G4["Key Parameter 2"]
    G1 --> H1["Ablation Study 1"]
    G2 --> H2["Ablation Study 2"]
    G3 --> H3["Ablation Study 3"]
    G4 --> H4["Ablation Study 4"]
```

## Experiment Section Decomposition

```mermaid
flowchart TB
    S1["Experimental Setup"] --> S2["Validation Experiment 1"]
    S2 --> S3["Validation Experiment 2"]
    S3 --> S4["Ablation Studies"]
```

## Result Analysis

Begin with the question being tested, the compared methods or variants, and the relevant setting. Identify the important quantitative change and, when available, the corresponding qualitative behavior. Explain its technical meaning and which claim it supports, separating observed results from explanations that still need validation.

Useful patterns from the user's examples include a strong result followed by key values and technical meaning; an ablation followed by quantitative change, qualitative behavior, and technical explanation; or a result below the best baseline followed by differences in assumptions, remaining practical value, and cost or scope boundaries. Use the pattern that fits the actual evidence. See [experimental examples](examples/实验.md) for complete passages.

## Figure/Table Writing Rules

`Good tables are part of experiment communication quality, not decoration.`

1. Figure captions and table captions are equally important in the writing quality of Experiments.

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

## Recommended Ablation Package

1. One core ablation table for all major contributions.
2. Several focused mini-ablations for module-level design choices.
3. Matching qualitative visual results for each important ablation.

## Experimental Rigor Checklist

1. Are baselines recent and relevant?
2. Are metrics sufficient and standard for this task?
3. Is ablation tied to every key design claim?
4. Are claims in Abstract/Introduction supported by reported numbers?
5. Are limitations of evaluation scope explicitly stated?
