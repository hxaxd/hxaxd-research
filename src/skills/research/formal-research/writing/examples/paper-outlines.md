# From a technical contribution to an introduction

Read the three openings as decisions about what a reader needs to understand. The passages in the individual readings are paired with commentary. The comparisons here are ways of reading those passages.

An introduction compresses the argument of the paper. A familiar application or running example can establish why the task matters. From the frontier of existing work, identify which assumptions, input properties, workload or system constraints still make it hard. Scale, changing conditions and end-to-end cost become useful when they explain a concrete obstacle. The reader can then understand why a different goal or a new mechanism is called for.

The [planning sketch](../images/intro_flowchart_board.png) separates earlier limitations from the difficulties of putting a new idea to work. The sketch groups each into a few points. In the actual introductions, a goal can take a sentence or a whole paragraph, one design can answer several difficulties, and the discussion of implementation challenges can be embedded in the method overview.

## Where the comparison leads

| Paper | What remains difficult | What the reader needs next |
|---|---|---|
| [Alpha-SQL](cases/alpha-sql.md) | Training is expensive to repeat. The zero-shot route still faces a generation problem. | Why search and its feedback mechanism change what the second route can accomplish. |
| [AFlow](cases/aflow.md) | Expressive workflow representations still leave the search inefficient. | What can be expressed in code and how the search makes use of the available iterations. |
| [LEAD](cases/lead.md) | Static selection loses adaptability. Repeated scoring over the whole dataset is costly. | A definition of the desired setting, then the observation that makes it feasible. |

## Checking an outline against the paper

- If the idea worked exactly as proposed, which limitation would change? Separate the reason to choose a route from the problem the new design solves within it.
- Which difficulty appears only after one tries to realize the idea? Look for a choice the obvious implementation cannot make or a signal it lacks.
- If the design has several parts, does a later part address a side effect of an earlier one? Does one change help in two ways? Read the method overview before deciding whether the challenges need separate paragraphs.
- For each contribution, locate the definition, design, proof or experiment that delivers it. Compare the result of this exercise with the actual ending. The same information can fit in continuous prose, a list or a paragraph that also reports results.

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
