# Writing a research paper in English

Use these passages when drafting or revising English prose. Choose the change that makes the intended relationship easier to read. A short sentence can mark a turn. A longer one can keep a comparison together. If the original wording already does that job, keep it. The [corpus statistics](corpus/profile.md#style) describe published papers. They set no targets for your draft.

- If a claim sounds stronger or weaker than the finding, [choose the verb](#verbs-for-findings-and-explanations) and [place the condition](#specific-language) where it changes the meaning.
- If a sentence sounds impressive but says little, [make the description concrete](#making-a-description-informative) or [see what can be cut](#choosing-words-that-carry-information).
- If the reader loses the thread, [check the rhythm](#sentence-rhythm-and-continuity), [identify the subjects of a comparison](#keeping-the-subject-and-the-comparison-clear) or [connect two observations](#combining-two-observations).
- To compare several phrasings of the same argument, look up [sentence patterns by purpose](#wording-by-purpose).

## Claims and scope

### Specific language

Keep a design next to its benefit and a result next to the number that supports it. For example, consider the sentence “Trained once, X outperforms per-scene methods that require hours of fitting.” The opening words tell the reader which cost the comparison turns on.

When the contribution is a comparison, draft the result in words first (“X outperforms the strongest prior method while using a tenth of the compute”), then attach the headline number. If the ranking changes across settings, put the scope inside the claim, once. “On the two dynamic benchmarks”, “among unified models” and “without ground-truth cameras” answer different questions. “On all benchmarks” requires that the comparison holds on each one. If the restriction reverses the conclusion outside that subset, say where the reversal occurs.

For “the first … that …”, state the scope the related work supports (“the first method that [specific capability] from [specific input]”). For “efficient”, “robust” or “significantly”, see [what makes the description informative](#making-a-description-informative). “Up to 50×” with the setting tells readers more than “dramatically”.

### Verbs for findings and explanations

Separate the observation from the explanation it permits. For instance, removing a component can change performance even if the reason remains open. See [what the comparison establishes](experiments.md#how-strong-is-the-evidence).

**Strong (solid design and data)**
- show, demonstrate, establish, reveal, identify

**Medium (reasonable but not certain)**
- suggest, indicate, support the view that, be consistent with, point to

**Weak (beyond direct observation, speculative)**
- may reflect, could arise from, appears to, seems likely, might be
  explained by

Describing the evidence itself:
- weak: limited, scant, insufficient
- accumulating: growing, emerging, accumulating
- strong: robust, reliable, convincing, considerable

### Making a description informative

| Word | Condition |
|---|---|
| novel / new | replace “novel and effective” with *what* is new and the observed effect |
| efficient / fast | give time, FLOPs or memory |
| robust / general / scalable | state the tested range |
| significantly | only with a statistical test; otherwise give Δ |
| state-of-the-art | name the baselines/benchmarks |
| notably / remarkably / interestingly | give the contrast directly, including the expected result when the surprise matters |
| the first | scope it; prefer the specific difference |
| plays a … role | follow with the mechanism (“as it determines …”) |

### Choosing words that carry information

For introducing a contribution, describing a finding or marking a dependency, the following words often carry the relation on their own.

present, introduce, propose, show, find, observe, indicate, suggest, rely on, assume, be limited to, struggle to,
in contrast, whereas, rather than, specifically, in particular, to this end, note that, intuitively, at the cost of,
without requiring, allows us to, enables.

When space is tight, try deleting the following expressions. Keep the ones that change what the reader can infer. In “X plays a central role as it determines …”, the mechanism after “determines” may be the entire point.

has attracted increasing attention · in recent years, … has become a hot topic · plays an important role (bare) ·
extensive experiments demonstrate the effectiveness/superiority · to the best of our knowledge (as filler) ·
delve into · pivotal · crucial · paradigm shift · unlock the potential · seamlessly ·
a myriad of · landscape · in the realm of · it is worth noting that · it can be seen that · in order to (use “to”) ·
simple yet effective · comprehensive experiments.

Phrases like “has attracted increasing attention”, “plays an important role” and “extensive experiments demonstrate the effectiveness” leave room for information. Replace the first with the change in the field that matters here, the second with the mechanism and the third with the most informative result. A name can be enough once readers understand what it denotes.

### Distinguishing scope from drafting language

- “Supplied”, “provided results”, “the reported evaluation” and “according to the input” describe how the writer received the material. Name the experiment, dataset or prior work the reader can inspect. Remove planning labels such as “**Gap.**”, “[intro.insight]” and “History → gap” from the prose.
- “In our comparison”, “within the tested budgets”, “scores are computed on valid samples” and “under identical hyperparameters” often belong with the protocol. If the ranking depends on the budget, name the budget in the comparison. If excluding invalid samples changes the result, explain the exclusion where readers encounter the result.
- “We hypothesize …” signals a testable prediction. “We take the view …” and “we conjecture that …” can make an established design fact sound uncertain. State the design choice directly. Keep a conjecture explicit when the explanation is still open. A single hedge placed next to the uncertain inference usually suffices.
- Endings such as “this does not establish …”, “remains to be evaluated” or “in the supplied evaluation” can often be replaced by stating the tested scope in the first place. Keep a qualification when it changes the conclusion, as in “Although [metric] improves, this does not imply [capability].”

## Sentence rhythm and continuity

If the paragraph is hard to follow even in outline, [trace the argument back through its paragraphs](REFERENCE.md#从成稿反向列提纲). For a passage that works in outline, read it aloud. Listen for the turn in the argument, the distance between the subject and its verb, and the relation between successive statements.

Award introductions average **23 words per sentence** (p10–p90: 20–29), and about one sentence in nine is short (≤ 12 words). Readers remember the short ones, because they sit at the pivots. Uniformly long sentences read as heavy; uniformly short ones read as choppy.
- **Short sentences can mark pivots**: the bottleneck (“This person is the bottleneck of the cycle.”), the cause (“The main reason is that …”), the idea (“We therefore describe objects to the policy rather than name them.”), the turn (“But the two predictions solve different tasks.”).
- **Longer sentences can carry a relation inside the sentence** (cause, contrast, condition, means) through *because*, *while*, *by*, *which*, *so that*.
- **When the number makes the claim precise, try keeping them in one sentence**: “Method X lowers the error from 12.4 to 8.1 while running 3× faster”, not “Method X improves accuracy and speed. It lowers the error from 12.4 to 8.1. It runs 3× faster.”
- **Do not over-merge.** If a long sentence hides the paragraph’s key claim in a trailing clause, split it and let the key claim stand alone.

A run of short pivots makes every statement sound equally important. The pivot earns its rhythm from the fuller explanation around it. Fixing one tell by pushing a metric to zero creates the opposite tell. Removing every connector produces a string of short, unconnected sentences. Merging every short sentence gives trailing “, making …” clauses.

A contrast such as “code that runs is not a picture”, “X need not come from Y” or “rather than A, we B” is memorable once. Award introductions use such constructions in a median of 3% of sentences (p90: 8%), abstracts almost never (p90: 13%). Reserve this contrast for the thesis when it captures the distinction the paper establishes. It can then echo in the title. If the only thing the last sentence adds is a balanced maxim (“X is only the first half; the second half is Y”), end with the result or a concrete stance.

### Keeping the subject and the comparison clear

- If the reader must hold a long modifier in memory before reaching the verb, try moving it after the main clause.
- Comparisons compare like with like (“Unlike prior methods, our method …”, not “…, we …”). “Unlike prior methods, we …” compares the authors with the methods. When the subject is “we”, name the prior authors or compare the two operations.
- Define a term at first use (an in-sentence clause can suffice, as in “neural scaling laws, in which error falls off as a power of …”).
- Never mix `although … but`. Either subordinate the concession or join two independent clauses.

An interruption can hide the main verb. Try moving the condition to the front, naming the relation between two quantities, or putting the answer in a sentence of its own. These are alternatives when the punctuation is doing too much work.

| Instead of | Write |
|---|---|
| “Our model — trained once — handles any scene.” | “Trained once, our model handles any scene.” |
| “This leads to a tradeoff — quality or speed.” | “This forces a tradeoff between quality and speed.” or a colon |
| “The answer is simple — X.” | “The answer is simple: X.” or a short second sentence |

Numeric ranges (2–3) and hyphenated compounds are not punctuation dashes and are fine.

A colon can introduce a list, an example, or the idea at a pivot (“Anti-aliasing therefore asks for two things at once: …”). The next words should supply both requirements.

### Carry a relation across the paragraph
- Repeat the key noun of the previous sentence at the start of the next (“… a 2D dilation filter. This filter …”).
- Put old information first and new information last. This can make “therefore” redundant.
- At one real turn, a short sentence can replace a connector (“But the two predictions solve different tasks.”); do not chain several.
- Let the paragraph break mark the turn from gap to idea.

### Transitions

Find the relation first. If a proposed “therefore” is doing the work of a missing premise, supply the premise. When the relation is clear but easy to miss, choose a transition that names it.

- Cause and effect — accordingly, as a result, because, consequently, hence, so, then, therefore, thus
- Comparison — also, in the same way, likewise, similarly
- Contrast or exception — although, but, by contrast, despite this, even though, however, in contrast, instead, nevertheless, nonetheless, on the contrary, on the one hand … on the other hand, still, yet, whereas
- Addition — furthermore, in addition, moreover, also
- Qualification — notably, importantly, approximately, in part, at least in this cohort
- Example — even, for example, for instance, indeed, in fact, of course, such as
- Position — above, adjacent to, below, beyond, next to
- Time or sequence — after, as soon as, at first, at the same time, before, eventually, finally, immediately, later, meanwhile, next, simultaneously, so far, soon, then, thereafter
- Summary or conclusion — as a result, as we have seen, finally, in brief, in conclusion, in other words, in short, on the whole, therefore, thus, to summarize

When consecutive paragraphs open with "This suggests...", check what "This" refers to in each. If the reference is unclear, repeat the noun (Such heterogeneity...) or use a definite noun phrase (The resulting gradient...). To draw several findings together, use a participial summary (Taken together, ...). When the logic is already clear, connect with nothing at all.

### Combining two observations

Merging two facts by appending “, making …”, “, extending …”, “, bringing …” or “, enabling …” can leave the relation between them implicit. Choose a construction that says what the second fact does.

- a subordinate clause: “Inference is 20× faster because each scale is predicted in parallel.”
- *while* for two results: “Method X lowers the error from 12.4 to 8.1 while running 3× faster.”
- *by* for means: “TaylorRand avoids the exponential graph by propagating Taylor coefficients.”
- a relative clause: “…, which removes the task discrepancy.”
- or simply end the sentence. The significance usually follows in the next one or is not needed.

### Wording by purpose

| Pattern | Purpose | Example structure |
|---|---|---|
| `We present X, a [category] that [does] from [input].` | dense introduction | VGGT, pixelSplat |
| `Although X [credit], it [failure] when [condition].` | fair credit + gap | Mip-Splatting |
| `Specifically, [condition] changes A, while B remains fixed, causing C.` | failure mechanism | Mip-Splatting |
| `A straightforward solution is … But this is prohibitively expensive …, which requires …` | rule out the obvious | Mip-NeRF |
| `[Property of the problem] [consequence]. We therefore/Based on this, …` | pivot: state the observation directly | Mip-Splatting, DPO |
| `Rather than [A], we [B].` | design contrast | DynIBaR |
| `While existing methods use X to …, we use X to …` | mechanism-level contrast | DPO |
| `… does not require A, nor does it B.` | removed costs | SpiderMatch |
| `[Design] reduces [cost] by [mechanism], while still allowing [property].` | trade-off | Swin |
| `Although [metric] improves, this does not imply [capability].` | bounded conclusion | RLVR |
| `Note that our focus is on A, rather than on B.` | scope | DynIBaR |

For the frequency and placement of these moves in published introductions, see the [annotated sample](corpus/section-patterns.md#evidence-from-published-introductions).
