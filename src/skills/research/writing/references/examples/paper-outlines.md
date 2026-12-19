# From a technical contribution to an introduction

These paired readings follow the same paper from its argument to its opening paragraphs. The tables and outlines reconstruct the authors’ reasoning. Paragraph numbers refer to the individual readings.

## Alpha-SQL

[Full paper analysis](cases/alpha-sql.md)

### Paper-type positioning

Technique Paper. Text-to-SQL is well-established; contribution is a
new inference-time mechanism (MCTS search).

### Filled template

| Stage | Content |
|---|---|
| Research background | Text-to-SQL for enterprise analytics. Production use by analysts who do not know SQL. Recent work: OpenAI Codex, DIN-SQL, DailySQL |
| Limitation 1 | Single-pass prompting fails on complex multi-table JOIN queries |
| Limitation 2 | Fine-tuning on each schema is expensive and does not generalise |
| Key Idea | Use Monte Carlo Tree Search at inference time to explore SQL candidates and score them via execution feedback |
| Challenge 1 | SQL candidate space is combinatorial; naive search is intractable |
| Challenge 2 | No trained critic is available for inference-time reward |
| Methodology topic sentence | Alpha-SQL combines structured MCTS search over SQL parse trees with self-supervised reward from execution feedback |
| Module A (Challenge 1) | MCTS-guided SQL generation with learned expansion priors |
| Module B (Challenge 2) | Self-supervised reward via execution-based validation |
| Contribution 1 | MCTS-based Text-to-SQL inference framework (Section 3) |
| Contribution 2 | Self-supervised reward design (Section 4) |
| Contribution 3 | Experiments on BIRD and Spider with N-point gains (Section 5) |

### Consistency checks

- Check 1 (Limitations -> Key Idea): pass. Both limitations addressed
  by MCTS-at-inference.
- Check 2 (Key Idea -> Challenges): pass. Both challenges arise from
  MCTS.
- Check 3 (Challenges -> Methodology): pass. One-to-one mapping.
- Check 4 (Methodology -> Contributions): pass.

### Framing in the introduction

Technique Paper. Text-to-SQL is a long-established problem with
active benchmarks (Spider, BIRD). The contribution is a method:
MCTS-based inference-time search.

Paragraph 3 is a one-sentence bridge.

### Introduction outline

1. **Background and Motivation**. Real-world Text-to-SQL applications
   in production analytics; running example: a multi-table aggregation
   query on a retail database. Existing open-source LLM-based SQL
   generators struggle on complex cases.
2. **Limitations of existing work**:
   - L1: prior open-source methods rely on single-pass generation and
     fail on complex JOIN reasoning.
   - L2: fine-tuning approaches are expensive and do not generalise
     across schemas.
   - L3 is not claimed; the paper uses only two limitations to keep
     focus.
3. **Problem essence and Goal**. Hard constraint: open-source
   deployable without fine-tuning. Goal bridge: "Our goal is to
   improve complex-query SQL generation on open-source LLMs without
   fine-tuning."
4. **Key challenges**:
   - Ch1: decision-space explosion when enumerating SQL candidates.
   - Ch2: reward modelling without a trained critic.
5. **Solution overview**. Alpha-SQL with MCTS-guided inference and
   self-supervised reward signals. Module A addresses Ch1 via
   structured search. Module B addresses Ch2 via execution feedback.
6. **Contributions**:
   1. MCTS-based inference search for Text-to-SQL (Section 3).
   2. Self-supervised reward design from execution feedback
      (Section 4).
   3. Experiments on BIRD and Spider, showing N-point accuracy gains
      over strong open-source baselines (Section 5).

## AFlow

[Full paper analysis](cases/aflow.md)

### Paper-type positioning

Technique Paper, Mixed cross-domain. Operator-graph search
transplanted from NAS to agent workflow.

### Filled template

| Stage | Content |
|---|---|
| Research background | LLM agents for code generation; HumanEval and MBPP benchmarks; recent work on agent workflows |
| Limitation 1 | Prompt engineering alone yields brittle workflows |
| Limitation 2 | Single-agent architectures do not capture operator composition |
| Limitation 3 | Hand-designed workflows do not generalise across task families |
| Key Idea | Formulate agent-workflow design as search over operator graphs, borrowing from neural architecture search |
| Challenge 1 | Operator-graph search space is combinatorial |
| Challenge 2 | Reward signal for a workflow is discrete and sparse |
| Methodology topic sentence | AFlow combines operator-graph search guided by execution-based rewards |
| Module A (Challenge 1) | Operator-graph search with learned priors |
| Module B (Challenge 2) | Structured reward via code execution |
| Contribution 1 | Formulate workflow design as operator-graph search (Section 2) |
| Contribution 2 | AFlow search algorithm (Section 3) |
| Contribution 3 | Experiments on HumanEval, MBPP with consistent gains over hand-designed workflows (Section 4) |

### Consistency checks

- All four pass.
- Cross-domain framing is reflected in Contribution 1.

### Framing in the introduction

Technique Paper, framed to emphasise Broader-dimension cross-domain
transplantation (operator search for agent workflows, borrowed from
neural architecture search).

Paragraph 3 bridges briefly; the Key Idea weight is in Paragraph 4
and 5.

### Introduction outline

1. **Background and Motivation**. LLM agents for code generation;
   running example: an agent workflow for HumanEval tasks that fails
   when operators are mis-composed.
2. **Limitations of existing work**:
   - L1: prompt-engineering alone produces brittle workflows.
   - L2: single-agent architectures do not capture operator
     composition.
   - L3: hand-designed workflows do not generalise across task
     families.
3. **Problem essence and Goal**. Hard constraint: workflow design
   must generalise to unseen operators. Goal bridge: "Our goal is
   to automate workflow design for code-generation agents."
4. **Key challenges**:
   - Ch1: search space of operator graphs is combinatorial.
   - Ch2: evaluation signal for a workflow is discrete and sparse.
5. **Solution overview**. AFlow with operator-graph search (borrowed
   from NAS) and structured reward via code execution. Module A
   addresses Ch1; Module B addresses Ch2.
6. **Contributions**:
   1. Formulate agent-workflow design as operator-graph search
      (Section 2).
   2. AFlow algorithm with search guided by execution feedback
      (Section 3).
   3. Evaluation on HumanEval, MBPP, and adjacent benchmarks showing
      consistent gains over hand-designed and prompt-engineered
      workflows (Section 4).

## LEAD

[Full paper analysis](cases/lead.md)

### Paper-type positioning

New Problem/Setting Paper. Goal carries the narrative.

### Filled template

| Stage | Content |
|---|---|
| Research background | Instruction tuning of LLMs; data quality beats quantity; recent work on iterative data selection |
| Limitation 1 | Non-iterative selection does not adapt to model evolution |
| Limitation 2 | Iterative methods require expensive full-dataset inference per round |
| Key Idea / Our Goal | (Goal) Iterative data selection without any additional inference overhead. (Key Idea) Use the training loss already computed inside the fine-tuning loop as a zero-overhead utility signal |
| Challenge 1 | Extract a reliable utility signal from noisy training-loss trajectories |
| Challenge 2 | Integrate the selection signal into the training loop without disturbing convergence |
| Methodology topic sentence | LEAD uses Instance-level Dynamic Uncertainty as a utility signal and defers selection to a cadence that preserves convergence |
| Module A (Challenge 1) | Instance-level Dynamic Uncertainty signal with statistical denoising |
| Module B (Challenge 2) | Deferred selection integrated into the fine-tuning loop |
| Contribution 1 | Problem formulation: iterative data selection without additional inference (Section 2) |
| Contribution 2 | Instance-level Dynamic Uncertainty with theoretical analysis (Sections 3, 4) |
| Contribution 3 | LEAD framework design (Section 3) |
| Contribution 4 | Extensive experiments (Section 5) |

### Consistency checks

- All four pass.
- Contribution 1 directly encodes the Goal.

### Framing in the introduction

New Problem/Setting Paper. Paragraph 3 is load-bearing: the
contribution is the new setting "iterative data selection without
additional inference".

### Introduction outline

1. **Background and Motivation**. LLM instruction tuning; data
   quality beats quantity. Running example: a 50k-sample instruction
   corpus where iterative selection improves tuning quality but
   incurs full-dataset inference per round.
2. **Limitations of existing work**:
   - L1: non-iterative selection does not adapt to model evolution.
   - L2: iterative methods require expensive full-dataset inference
     per round.
3. **Problem essence and Goal**. Hard constraint: no additional
   inference budget on top of the existing fine-tuning loop.
   Research question as the core contribution: "Can iterative
   selection benefits be preserved while eliminating repeated
   full-dataset inference?" Key Idea: use the training loss already
   computed inside the fine-tuning loop as a zero-overhead utility
   signal.
4. **Key challenges**:
   - Ch1: extract a reliable utility signal from noisy training-loss
     trajectories.
   - Ch2: integrate the selection signal into the training loop
     without disturbing convergence.
5. **Solution overview**. LEAD framework with Instance-level Dynamic
   Uncertainty (IDU) as the utility signal; selection runs inline
   with training. Module A addresses Ch1 via statistical
   denoising; Module B addresses Ch2 via deferred selection.
6. **Contributions**:
   1. Formulation of iterative data selection without additional
      inference as a new problem setting (Section 2).
   2. Instance-level Dynamic Uncertainty signal and its theoretical
      analysis (Sections 3, 4).
   3. LEAD framework design (Section 3).
   4. Extensive experiments on multiple instruction-tuning
      benchmarks, showing matched-or-better quality at an order-of-
      magnitude lower cost (Section 5).

## Contribution statements

### Strong contribution phrasing

Strong contributions name the specific mechanism or result, cite a
section, and are defensible against a reviewer who asks "where in
the paper do you deliver this?".

Examples:

- "We propose `<framework name>`, the first system to do X under
  constraint Y, described in Section 3."
- "We introduce `<algorithm name>`, which reduces Z from O(n^2) to
  O(n log n), with proofs in Section 4."
- "We evaluate on `<benchmark>` against 12 baselines and show <gain>
  point gains on <metric>, with fine-grained analysis in Section 5."
- "We release `<dataset name>`, the first dataset to contain
  <property>, available at <url>. See Section 6."

### Weak contribution phrasing

Weak contributions are vague, unfalsifiable, or are expected work
that should not count as a contribution.

Examples of weak phrasing to avoid:

- "Extensive experiments demonstrate the effectiveness of our
  method." (Expected; not a contribution.)
- "We provide a comprehensive analysis." (Vague; describes every
  paper ever written.)
- "Our approach is state-of-the-art." (Claim, not contribution.)
- "We improve on prior work." (By how much, on what?)
- "We propose a new method." (Which? What does it do?)
