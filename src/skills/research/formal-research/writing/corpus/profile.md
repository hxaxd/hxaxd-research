# Award-Paper Corpus Profile (55 papers)

Source: titles, abstracts and introductions of 55 CVPR/ICCV/NeurIPS best papers, runners-up and award candidates from 2021–2025. Five 2024 papers are held out as the evaluation set. Every sentence was labelled with its function, and the resulting statistics are available in [the original data](corpus_stats.json).

Paper types: L1 method 23, L2 capability 6, L3 scaling 4, L4 re-examination 3, L5 mechanism 5, L6 theory 4, L7 resource 5, L8 measurement 5.

These are descriptive statistics of award papers, not causes of awards. Use the distributions to compare papers that solve similar writing problems.

## Narrative
| Observation | Value |
|---|---|
| Introductions that credit specific prior work | 55/55 |
| Gap first appears | paragraph 2 (median) |
| Insight or goal stated | 43/55, typically just before the method |
| “key insight”-type formula | 4/55 |
| Idea handle (distinct from method name) | 27/55 |
| Concrete example (scene, failure case, striking number, analogy) | 36/55, paragraph 1–2 |
| Contrast with specific prior work | 32/55 sentences; closest work named explicitly 24/55; position ≈ 58% of the intro |
| Stance sentence | 28–35/55 in the introduction (end); 10/55 in the abstract |
| Contributions | bullets 16, prose 17, none 22 |
| Last paragraph | contributions 18, results 15, stance 7, outline 4 |
| Tension types | tradeoff 21, capability-missing 13, obvious-fix-too-costly 8, unexplained-phenomenon 6, open-question 4, belief-overturned 2 |
| Own limitations stated in abstract/intro | ≥ 7/55 |

## Abstract
| Observation | Value |
|---|---|
| Words / sentences | 174 / 7 (p10–p90: 132–219 words, 6–9 sentences) |
| First sentence | setting 32, method 13, gap 7 |
| Most common arc | Setting → Gap → Method → Result |
| Last sentence | result 21, release 18, secondary result 8, stance 5 |
| Insight sentence | 14/55 |

## Style

The two values in a cell give the median and the 90th percentile.

| Metric | Abstract | Introduction |
|---|---|---|
| Words | 174; 219 | 613; 898 |
| Prose paragraphs | 1 | 6; 8 |
| Mean sentence length | 24 | 23 |
| Short sentences (≤ 12 words) | 0%; 17% | 11%; 22% |
| Numbers | 1; 5.6 | 4; 14.6 |
| Connectors per 100 words (*however, therefore, thus, moreover, yet, whereas, instead, specifically*) | 0.6; 1.6 | 0.9; 1.4 |
| Colon/dash sentences | 11%; 29% | 10%; 23% |
| Sentences ending in a participial clause | 8%; 25% | 8%; 20% |
| Hedges (*may, might, could, likely, suggest*) | 0; 1 | 1; 3.6 |
| Boosters (*significantly, remarkably, notably*) | 0; 1 | 1; 3 |
| Evaluative words (outperform, efficient, first, …) | 1; 3 | 3; 7.6 (p10 = 1) |
| Sentences starting with We/Our | 29% | 18% |
| Sentence openers | — | subject 54%, prepositional/clause 21%, We/Our 17%, connector 13% |

The sample counts a short sentence as one with at most 12 words. A participial ending includes constructions such as “…, making …”. These distributions describe the surrounding prose. A short observation that makes the technical reason memorable can be worth keeping even when it shifts the average.

## Form
| Observation | Value |
|---|---|
| Title | descriptive 25, “Name: description” 23, claim 4, question 2, metaphor 1 (put the idea’s handle in the title when there is one) |
| Figure 1 mentioned in the introduction | 29/55 |
| Mathematical expressions in the introduction | 9/55 |
| Separate outline paragraph | 4/55 |

## Figures (44 of 55 papers with PDFs; see [figure analyses](../../research-figures/figures.md))
| Observation | Two-column (CVPR/ICCV, 26) | One-column (NeurIPS, 18) |
|---|---|---|
| Figures / tables in the main paper | 7 / 3 (p90: 9 / 5) | 5 / 0 (p90: 6 / 2) |
| Figure 1 on page 1 | 21 / 26 (full width 16) | page 2 in 13 / 18 |
| Figure 1 type | showcase 9, contrast 7, concept 3, system 2, resource 2, plot 2, diagnosis 1 | plot 7, concept 5, system 2, showcase 2, contrast 2 |
| Method overview figure | 15 / 26, usually Figure 2 | 6 / 18 |
| Caption words (all / Figure 1) | 42 / 65 | 46 / 66 |
| Caption opens with a bold title | 48 % | 30 % |
