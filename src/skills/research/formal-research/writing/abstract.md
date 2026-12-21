# Abstract

A reader who knows the task should be able to explain what kept it difficult, what changed, and which result would change their judgment. Read the abstract without the title. If a name carries the whole explanation, replace its first occurrence with a short description of what it does.

The choice between a direct contribution and an observation-led account depends on what a reader needs to infer. If the missing condition follows readily from the failure, the contribution can follow immediately. When the same failure admits several explanations, the observation that made you choose one is often the most valuable sentence.

## Questions behind the abstract

1. What technical problem do we solve, and why is there no well-established solution?
2. What is our technical contribution?
3. Why can our method work in essence?
4. What technical advantage and new insight do we provide?

## From the challenge to the contribution

Introduce the technical challenge, then use one to two sentences to present the technical contribution that solves the challenge.

1. Setting: what works today, concretely (one sentence).
2. Gap: what fails or is missing, under which condition — and, in the same or the next sentence, why.
3. Method: name it with its category and the one idea that answers the gap (“We present X, a … that …”). Optional: one sentence of mechanism or the insight it rests on.
4. Benefit/evidence: one or two results with benchmark and baseline.
5. Optional last sentence: a secondary capability, a stance, or the release of code/data.

### Making the contribution intelligible

1. Discuss previous work around the technical challenge that we actually solve.
2. For the contribution sentence(s), usually mention the technical term/name only; do not explain every detailed step.
3. The technical term must be easy to understand; readers should not feel a jump.

[From challenge to contribution](examples/abstract-examples.md#from-challenge-to-contribution)

## When one observation changes the solution

Introduce the technical challenge, then use one to two sentences to present the insight for solving the challenge, and then one sentence to present the technical contribution that implements this insight.

### Structure

1. Task.
2. Technical challenge for previous methods.
3. One sentence introducing the insight for solving the challenge.
4. One to two sentences introducing the technical contribution that implements the insight.
5. Benefits of technical novelty.
6. Experiment summary.

### Connecting the observation to the implementation

1. Discuss previous work around the technical challenge that we actually solve.
2. Introduce the insight in one clear sentence.
3. For the implementation sentence(s), usually mention the technical term/name only; do not explain every detailed step.
4. The technical term must be easy to understand; do not create a jump in reading.

For a result about sampling, the reader can reason from “The highest frequency a scene can contain is bounded by the sampling rate of its views.” The statement identifies what sets the bound. The next sentence can explain which operation enforces it. Check that removing the observation would actually leave a gap in the argument.

[From challenge to insight to contribution](examples/abstract-examples.md#from-challenge-to-insight-to-contribution)

## Several distinct contributions

When there are multiple technical contributions, describe each contribution together with its technical advantage.

### A possible sequence for three contributions

1. Task.
2. If needed, one contrast sentence about prior methods.
3. Contribution sentence 1 + technical advantage.
4. Contribution sentence 2 + technical advantage.
5. Contribution sentence 3 + technical advantage.
6. Experiment summary.

The ability to express "contribution + advantage" in one sentence is very important for writing a good abstract.

[Multiple contributions](examples/abstract-examples.md#multiple-contributions)

## Different kinds of contribution

A new capability may be clearest if the first sentence says exactly what can now be done. The restriction on the closest method then explains why this is a capability gain.

1. `We present [Name], a [category] that [does what] from [input].` 2. Prior methods [restriction] → consequence. 3. [Name] instead [key design], allowing [capabilities matching the restriction]. 4. Evidence. 5. Optional transfer/secondary result or release.

| Type | Typical arc (coarse) |
|---|---|
| L1 method | Setting → Gap → Method → Result |
| L2 capability | Method → Result (Direct), or Setting → Method → Result |
| L3 scaling | Setting/Question → Method (the study) → Results (the regularity) → Method (recipe) → Result |
| L4 re-examination | Setting → Method (our test) → several Results → Stance |
| L5 mechanism | Setting → Gap/puzzle → Method → Insight (explanation) → Result |
| L6 theory | Setting → Setting of the problem → theorem-level results in words → implication |
| L7 resource | Gap → Resource (scale number) → what it enables → baseline/benchmark result → release |
| L8 measurement | Setting → Method (sensing principle) → Mechanism → Result (prototype) |

In a re-examination, the result may reverse the premise a reader arrived with. In a benchmark paper, a scale number helps define the work, but the revealing observation is how the new evaluation changes the comparison. For the reasoning behind each opening, see [introduction structures](introduction.md#what-drives-the-introduction).

## What earns space in the abstract

Keep the comparison and the condition that makes it meaningful together. When a model performs better on the two dynamic benchmarks, the word “dynamic” tells readers where the improvement occurred. If the main result is a tradeoff, state both sides. A secondary measurement belongs here when it changes how one would use the method.

| Role | Where | Guide |
|---|---|---|
| Headline | abstract (and introduction) | the 1–2 results that carry the main claim; a scale number (dataset size, model size) if it defines the work |
| Supporting | introduction results paragraph | the comparison that explains a claim about scale, efficiency or a resource |
| Table-only | experiments | everything else, including ablation values and secondary metrics |

In the sample, 37 of 55 abstracts used an evaluative term such as “outperforms” or “first”. Others made the comparison through numbers. Supply the benchmark, baseline or scope that makes the evaluation interpretable. Read the abstract and the last paragraph of the introduction side by side. Are they promising the same thing?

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

These are observations from the [55-paper sample](corpus/profile.md). A release can be the outcome of a resource paper, while a stance earns the last sentence when the evidence changes what readers should expect. An implementation choice or an ablation result earns space if it is itself the main discovery.

Compare [complete annotated examples](examples/abstract-examples.md). In the [passage index](corpus/README.md), query `abstract.open` for the first sentence, `abstract.insight` for the observation or `abstract.capability` for the new capability.

### Specific language

Keep a design next to its benefit and a result next to the number that supports it. For example, “Trained once, X outperforms per-scene methods that require hours of fitting” places the scope inside the comparison. “Up to 50×” is useful if the reader can tell which setting produced the maximum. The specific capability and the input that made it possible often convey more than “the first”.

Phrases like “has attracted increasing attention”, “plays an important role” and “extensive experiments demonstrate the effectiveness” leave room for information. Replace the first with the change in the field that matters here, the second with the mechanism and the third with the most informative result. A name can be enough once readers understand what it denotes.

## Read the finished paragraph

1. Can a reader identify task, challenge, insight/contribution, and results in one pass?
2. Are all major claims supported by the corresponding analysis or experiments?
3. Are technical names self-contained and readable?
4. Is there any sentence that mixes too many messages?
