# Benchmark Paper Template

Which differences can the new evaluation reveal that existing benchmarks cannot? Use the sections relevant to the task, from defining that gap to designing the comparison or drafting the paper.

## References

- [`references/gap-analysis.md`](references/gap-analysis.md): systematic identification of the evaluation blind spot.
- [`references/benchmark-design.md`](references/benchmark-design.md): design goals, task scope, taxonomy patterns, evaluation framework.
- [`references/construction-pipeline.md`](references/construction-pipeline.md): the three construction paradigms, pipeline stages, quality control.
- [`references/experiments.md`](references/experiments.md): baseline selection, RQ-driven analysis, *Finding X* pattern, case studies.
- [`references/paper-structure.md`](references/paper-structure.md): section-by-section writing with page budgets and figure placement.
- [`references/checklist.md`](references/checklist.md): four-category pre-submission checklist with severity classification.
- [`references/instantiation-template.md`](references/instantiation-template.md): fillable template for instantiating this thinking model on your paper.

## Benchmark paper vs technical paper

| Dimension | Technical paper | Benchmark paper |
|---|---|---|
| Main contribution | Novel algorithm or method | Novel evaluation dimension or dataset |
| Introduction axis | Key Idea or Mechanism | Evaluation Gap and Benchmark Design Rationale |
| Problem definition | One-sentence goal | The problem definition IS the contribution |
| Heaviest chapter | Method | Construction Pipeline + Evaluation Framework |
| Experiments purpose | Prove "my method beats baselines" | Reveal "where model capability boundaries sit" |
| Canonical Figure 1 | Method framework diagram | Running example + pipeline diagram |

For technical and position papers, see the [paper writing notes](../../writing/references/writing-methods.md). For an Introduction outline, see the [Introduction guide](../../writing/references/introduction.md).

## The five pillars

1. **Research Gap**. What dimension of evaluation does existing work miss? Ground the gap in a concrete failure case and cite the closest prior benchmarks that share the limitation. Exemplars: StatQA highlights missing statistical-method appropriateness; nvBench 2.0 highlights query-ambiguity blindness; VisJudge-Bench highlights the fidelity-expressiveness-aesthetics trinity in visualization evaluation.
2. **Construction Pipeline**. How do you build high-quality, scalable, reproducible data? Three common paradigms: Reverse Synthesis (seed knowledge then instantiate), Controlled Injection (seed queries then inject targeted ambiguity or error), Adaptive Generation with Expert Validation. Specify source selection, generation, annotation, quality control, split strategy, and statistical profile. Deep dive: `references/construction-pipeline.md`.
3. **Evaluation Framework**. Beyond a single overall score: difficulty tiers, error taxonomy, per-dimension rubrics. Explain why this taxonomy diagnoses what the gap pointed at. Deep dive: `references/benchmark-design.md`.
4. **Empirical Findings**. Multi-angle comparisons (Human vs LLM, architecture families, error distributions) condensed into bolded *Finding X:* sentences that read like lemmas. Each Finding must be actionable for future research. Deep dive: `references/experiments.md`.
5. **Companion Method (optional)**. A specialized model tuned for this benchmark signals that the community can act on the findings. Examples: Step-Text2Vis, VisJudge. Not mandatory, but strongly recommended for benchmarks targeting mature tasks.

## Introduction six-part flowchart

1. **Research Background + Running Example (Figure 1)**. Establish the task, why it matters, and one concrete example that threads through the entire paper.
2. **Existing-Benchmark Limitations**. At most three, each specific and traceable to an evaluation blind spot. Avoid vague "is limited" phrasing.
3. **Research Questions**. Two or three RQs covering construction quality, capability boundaries, and the human-AI gap.
4. **Design Considerations**. What should a good benchmark for this dimension have? Quality, scale, coverage, reproducibility, contamination resistance.
5. **Our Proposal**. One paragraph: the benchmark plus the companion method if any.
6. **Contributions**. Typically four items: benchmark + pipeline innovation + systematic evaluation + findings or companion method.

## Section skeleton

- **§2 Task + Design Goals**: problem formulation, goals (G1 coverage, G2 fine-grained diagnostics, G3 reproducibility, G4 contamination resistance). See `references/benchmark-design.md`.
- **§3 Construction Pipeline**: sources, generation, annotation protocol, QC, statistical profile. Figure 2 is the canonical pipeline diagram. See `references/construction-pipeline.md`.
- **§4 Companion Method (optional)**: a specialized model whose training set is this benchmark.
- **§5 Experiments**: organized by RQ. Include the Overall Performance table (typically the largest table in the paper), fine-grained analysis, a human baseline when available, and bolded *Finding X:* summaries. See `references/experiments.md`.
- **§6 Discussion + Research Opportunities**: what the findings reveal and what comes next.
- **§7 Related Work**: a benchmark comparison table (often labelled Table 1) is essential, either here or at the end of §1.

The full section-by-section writing guide with page budgets and figure placement is in `references/paper-structure.md`.

## Reference exemplars

- **StatQA (NeurIPS 2024)**: gap is evaluation of statistical-method appropriateness; pipeline is reverse synthesis from textbooks; finding is that LLMs often pick the statistically wrong test even when the numeric answer is computed correctly.
- **nvBench 2.0 (NeurIPS 2025)**: gap is query-ambiguity blindness in Text-to-Visualization; pipeline is controlled ambiguity injection; finding is that LLM output quality swings dramatically with minor wording changes, while humans navigate via clarification dialogue.
- **VisJudge-Bench (ICLR 2026)**: gap is the fidelity-expressiveness-aesthetics trinity in visualization quality; pipeline is expert-curated with adaptive generation; companion method is VisJudge, a specialized judge model trained on this benchmark.
