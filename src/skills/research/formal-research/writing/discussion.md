# Discussion, limitations and conclusion

## When several explanations fit

Start with what the reader could observe directly in the comparison. Which part of the original expectation survived? Which result forced a change of mind? A mechanism becomes more persuasive when a competing explanation would have predicted something different. A result shared by both explanations can still establish that an effect exists.

A result and its explanation sometimes rely on the same untested assumption. Ask what else would cease to follow if that assumption failed. If the comparison supports a practical choice but leaves the explanation open, a reader should be able to take away both judgments. Connect findings to the closest previous account at the point where the two make different predictions.

## Costs inside the task and limits outside it

A failure under the intended operating conditions can change the decision to adopt the method today. A setting outside the study leaves an open question. Distinguish these even when both appear in a single limitations paragraph.

Three boundaries often affect the interpretation.

1. Data regime limitation (e.g., only short sequences).
2. Assumption limitation (e.g., controlled viewpoints only).
3. Deployment scope limitation (e.g., specific sensor setup).

Avoid framing conclusion around fixable implementation flaws unless they critically define your method's scope.

For an observed failure, show the input or condition that exposes it, the approximation or dependency that explains it, and the consequence. If the mechanism is uncertain, separate the measured failure from the proposed explanation.

> “Our method employs a Gaussian filter as an approximation to a box filter for efficiency. However, this approximation introduces errors …” (Mip-Splatting)

## Limitations

- These findings should be interpreted with caution because... / A limitation of
  this study is that... / The generalisability of these results is limited by... /
  We cannot exclude the possibility that...

Tie each limitation to a real source of uncertainty; never write it as an empty
courtesy.

## Implications and future work

Implications (do not step past the evidence):
- An implication of this is that... / These findings may help to explain... /
  This work has implications for...

Future work (should grow out of a real limitation or opportunity):
- Further work is needed to determine whether... / Future studies should
  examine... / A useful next step would be to...

## What a reader can carry forward

A finding that changes a common practice deserves more than a recap of scores. State what someone who accepts the evidence would now expect, design or measure differently. A resource can change which question is answerable. A negative result can establish which explanation no longer suffices. If the main contribution is already clear, a concise account of what was solved, how it was solved and the strongest evidence can close the paper.

Where the main result depends on a boundary that suggests a concrete next question, this outline is useful.

1. This paper addresses [problem] by proposing [method].
2. The key idea is [core insight], which enables [main benefit].
3. Experiments show [main gains] across [datasets/settings].
4. A current limitation is [scope boundary], and extending to [future setting] is an important next step.

Compare [published passages](corpus/README.md) under `limit`, `concl.summary`, `concl.evidence-scope`, `concl.outlook` and `--para stance`.
