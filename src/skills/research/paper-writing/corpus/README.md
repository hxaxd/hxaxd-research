# Award-paper passages

Use a [chapter](../REFERENCE.md#按章节选读) to decide what the reader needs. When several ways of explaining it look plausible, compare passages with the same function and, where possible, the same kind of contribution. Look at what the authors have already established, what changes in the selected passage and what it lets them say next.

Run the [retrieval script](find_exemplars.py) from the writing directory. A sentence query accepts a prefix. Paragraph and phrase queries use the exact function shown by `list`.

```sh
python corpus/find_exemplars.py
python corpus/find_exemplars.py intro.gap
python corpus/find_exemplars.py --para list
python corpus/find_exemplars.py --para contrast --type L2
python corpus/find_exemplars.py --phrases list
python corpus/find_exemplars.py --phrases transition -n 5
```

- [Paragraphs](paragraphs.jsonl) contain 79 English passages with an editorial note on the role each plays. Use `--para credit` to study how a paper makes an achievement understandable before discussing the limit of that achievement. A query falling back to other paper types prints a notice.
- [Sentences](moves.jsonl) contain 162 passages. Each row identifies the paper, venue, year, page, function and category. The field `source_doc` records the upstream annotation file name. Use the paper and page to recover context.
- [Phrases](phrasebank.csv) provide 234 sentence frames with examples, source papers and counts. Compare ways of expressing the same relation after deciding which relation holds.
- [Corpus profile](profile.md) gives the sample and descriptive statistics. Its 55-paper aggregate has a different denominator from counts of excerpts in these files. The 42-paper section analysis and the 44-paper figure analysis use subsets.

## Comparable introductions

| Writing problem | Introduction with annotated passages |
|---|---|
| An observed failure has a specific technical cause | [Mip-Splatting](cards/mip-splatting.md) |
| An obvious correction is too expensive | [Mip-NeRF](cards/mip-nerf.md) |
| A new capability introduces a new failure | [DreamBooth](cards/dreambooth.md) |
| A derivation changes which steps are necessary | [DPO](cards/dpo.md) |
| A field-wide shift makes a different design feasible | [VGGT](cards/vggt.md) |

The data uses L1 for method improvements, L2 for new capabilities, L3 for empirical scaling, L4 for re-examination, L5 for explanations, L6 for theory, L7 for a dataset, benchmark or platform, and L8 for measurement systems. When the same paper fits several, compare the function of the passage first. Motivation labels include `failure`, `cost`, `capability-gap`, `insight` and `trend`.
