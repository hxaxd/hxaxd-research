# Abstract

For the first draft, use the [sentence-by-sentence approach](REFERENCE.md#逐句写作与审读) with the pattern that fits the contribution.

## Choosing an abstract template

Choose the template by what the reader needs to understand before the result will mean anything.

- When the failure points directly to a remedy, go [from the challenge to the contribution](#from-the-challenge-to-the-contribution).
- When several explanations fit, use [the observation that distinguishes them](#when-one-observation-changes-the-solution). The reader needs that observation to see why this particular change should work.
- When different parts solve different problems, [pair each contribution with its advantage](#several-distinct-contributions). If the parts only work together, explain the change they make together.

If the main contribution is a new capability, finding, theory, resource or measurement, [start with what that contribution establishes](#different-kinds-of-contribution). If a draft already tells the story but runs long, [choose which comparison earns space](#choosing-the-comparison).

## From the challenge to the contribution

Introduce the technical challenge, then use one to two sentences to present the technical contribution that solves the challenge.

1. Setting: what works today, concretely (one sentence).
2. Gap: what fails or is missing, under which condition — and, in the same or the next sentence, why.
3. Method: name it with its category and the change that addresses the failure (“We present X, a … that …”). If the effect is unclear, add a sentence explaining how the change affects the failing step.
4. Benefit/evidence: one or two results with benchmark and baseline.
5. Optional last sentence: a secondary capability, a stance, or the release of code/data.

Limit the account of prior work to the obstacle the method addresses. A familiar technical term can stand for several steps. If the term is new, describe the operation the reader needs to understand the result.

[From challenge to contribution](examples/abstract-examples.md#from-challenge-to-contribution)

## When one observation changes the solution

1. Task.
2. Technical challenge for previous methods.
3. In one sentence, identify the condition that governs the failure. Give it a second sentence if the contrast needs both cases.
4. In one or two sentences, describe the operation that changes that condition or exploits the relation.
5. State the resulting capability or advantage.
6. Report the comparison that measured it.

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

Try fitting each change and its advantage into one sentence. If the same advantage fits all three equally well, check whether the paper has one contribution with several implementation steps.

[Multiple contributions](examples/abstract-examples.md#multiple-contributions)

## Different kinds of contribution

A new capability may be clearest if the first sentence says exactly what can now be done. The restriction on the closest method then explains why this is a capability gain.

1. `We present [Name], a [category] that [does what] from [input].`
2. Prior methods [restriction] → consequence.
3. [Name] instead [key design], allowing [capabilities matching the restriction].
4. Evidence.
5. Optional transfer/secondary result or release.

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

## Choosing the comparison

After the first draft, cover the results and ask what the reader would still doubt. If a familiar alternative could produce the headline gain, keep the comparison that distinguishes the two accounts, even when its numerical margin is smaller. A detail about the protocol earns space when leaving it out would let the reader attribute the result to a different change. State the distinction it makes possible.

When several results compete for the same sentence, try removing each in turn. Keep the result whose absence changes what the reader can conclude. If the claim is a gain under a constraint, preserve the constraint with the gain. Move repetitions of the same finding to the results section.

## What earns space in the abstract

Keep the comparison and the condition that makes it meaningful together. When a model performs better on the two dynamic benchmarks, the word “dynamic” tells readers where the improvement occurred. If the main result is a tradeoff, state both sides. A secondary measurement belongs here when it changes how one would use the method.

| Role | Where | Guide |
|---|---|---|
| Headline | abstract (and introduction) | the 1–2 results that carry the main claim; a scale number (dataset size, model size) if it defines the work |
| Supporting | introduction results paragraph | the comparison that explains a claim about scale, efficiency or a resource |
| Table-only | experiments | supporting details such as ablation values and secondary metrics, unless they carry the main finding |

In the [sample](corpus/section-patterns.md#how-published-abstracts-vary), 37 of 55 abstracts used an evaluative term such as “outperforms” or “first”. Others made the comparison through numbers. Supply the benchmark, baseline or scope that makes the evaluation interpretable. Read the abstract and the last paragraph of the introduction side by side. Are they promising the same thing?

A release can be the outcome of a resource paper, while a stance earns the last sentence when the evidence changes what readers should expect. An implementation choice or an ablation result earns space if it is itself the main discovery.

Compare [complete annotated examples](examples/abstract-examples.md). In the [passage index](corpus/README.md), query `abstract.open` for the first sentence, `abstract.insight` for the observation or `abstract.capability` for the new capability.

“Opens new avenues” leaves the consequence unnamed. End with the strongest evidence, a concrete secondary result, a stance supported by the results, or the release of code or data when that is the contribution.

When drafting in English, see [scope and comparisons](english.md#specific-language) for ways to fit a result and its conditions into one sentence. For a crowded abstract, [trim phrases that add no information](english.md#choosing-words-that-carry-information).

## Read the finished paragraph

Read the abstract without the title. If the name of a method carries the whole explanation, replace its first occurrence with a short description of what it does. Can you explain why this particular change should help with the stated difficulty? If you have to consult the method section, put the missing link where the method first appears. Split a sentence if its different claims apply to different settings. Compare the scope of the last claim with what the reported comparison actually tested.
