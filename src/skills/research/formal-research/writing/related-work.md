# Related work

The introduction needs the path that leads to the problem. This section has room to explain why the neighboring paths diverge. Put the closest work where the comparison is easiest to make. A paper that uses the same operation may be answering a different question. Two papers using different terminology may depend on exactly the same assumption.

Begin with the closest alternatives and representative recent baselines. Group them by the technical decision at stake. Useful groups include the mainstream approach to the task, methods closest to the central idea, and techniques on which the design depends. Use a group only when it helps readers understand a relationship they would otherwise miss. For discovery and comparison, see [prior work](../../research-idea/validation.md#查新与比较).

## Inside a comparison

Reconstruct what was possible after the earlier result. What did the authors hold fixed, which failure did they address, and how did their mechanism help? A contrast becomes meaningful at the first condition where the two approaches predict different behavior. If the two contributions are complementary, show how one makes the other possible. A group that supplies background can end when the reader understands the dependency.

One pattern for a competing line of work

1. Topic sentence: define scope of this topic.
2. Representative methods: one compact summary.
3. Limitation tied to your target technical challenge.
4. Transition sentence that leads to your method.

Compare the [two annotated passages](examples/related-work.md). DUSt3R follows successive improvements to show which property of the overall process remains. ManhattanSDF groups approaches by their response to a common failure and locates the contribution in the representation. The [corpus](corpus/README.md) has separate queries for `relwork.closest`, `relwork.contrast` and `relwork.complementary`.

## Transfer between fields

Trace both lineages. In the source field, identify the failure, the signal the method uses, and the assumption that connects the two. In the target field, describe how that failure presents itself and which assumption is in doubt. A change in vocabulary can hide an equivalent existing method. A familiar operation can acquire a different role when the available information changes.

For example, a sentence-pair matching architecture can compare a translation with a reference. That comparison leaves the source sentence out. The move to source-aware evaluation becomes intelligible when the reader sees what a reference-only comparison can miss, such as an omission. Compare the [transfer study](https://aclanthology.org/P19-1269/) and the [study of the added signal](https://aclanthology.org/2020.ccl-1.38/). Separate the borrowed mechanism, the adaptation and the conditions revealed by [the comparison](experiments.md#transfer-and-adaptation).

## Describing the gap (precise, not dramatic)

A good gap statement is exact, not theatrical.

- Use: remains poorly understood / has not been examined in... / has received
  limited attention / few studies have addressed... / evidence remains sparse for...
- Avoid: no one has ever studied / completely unknown / ignored by all previous
  work. These almost never survive review.

## Comparing with prior work

Alignment (this work agrees with prior reports):
- These results are consistent with... / This finding accords with... / Our
  observations broadly support...

Marking the difference (fairly, without belittling):
- In contrast to earlier reports... / This finding differs from... / One possible
  reason for this discrepancy is...

Stating the gap fairly instead of building a straw man:
- Although previous studies showed..., their performance in... remains unclear.
- Earlier work established..., but did not address...

Compare like with like. “Unlike prior methods, our method …” compares methods. Naming the authors as the second subject shifts the comparison to people. When giving priority to a contribution, state the capability and the inputs precisely enough to check it against the nearest work.

For the distinction between an original result and a later restatement, follow the [citation back to its source](../../research-idea/paper-discovery/REFERENCE.md#追踪引文和整理题录).

## Checklist

1. Are all strongest/recent competitors covered?
2. Is each topic connected to your problem setting?
3. Is your difference explained in technical terms, not marketing terms?
4. Is citation coverage complete for all core claims?
