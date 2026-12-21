# Introduction

An introduction lets the reader follow the change in your understanding of a problem. The starting point might be a working method, a shared belief or an observation that the field has trouble explaining. Follow the [argument in the paper](REFERENCE.md#从问题到贡献) back to the last step a reader would already accept.

For a method paper, work through [what happens in earlier approaches](#from-the-task-to-a-specific-difficulty) and [how the idea becomes a method](#from-an-observation-to-a-solution). For a new question, finding, theory or resource, start with [the contribution](#what-drives-the-introduction). To revise an existing introduction, compare [paragraphs in context](examples/paper-outlines.md) or check [rhythm and continuity](#sentence-rhythm-and-continuity).

| Where the draft stalls | What to compare |
|---|---|
| The reader already knows the field, but may not know this setting | [Four ways to open](#introducing-the-task-and-application) |
| The draft names a failure without showing why it persists | [Tracing the technical challenge](#explaining-the-technical-challenge) |
| The idea is clear but the method reads like a list | [How the choices depend on one another](#from-an-observation-to-a-solution) |
| The main contribution is a finding, resource or formulation | [Alternative arguments](#what-drives-the-introduction) |
| The ending repeats the abstract or results | [Results and contributions](#results-and-contributions) |
| The logic looks right in outline but the prose is hard to follow | [Sentence rhythm](#sentence-rhythm-and-continuity) and [examples by function](#evidence-from-published-introductions) |

## From the task to a specific difficulty

### Backward reasoning

1. What technical problem do we solve, and why is there no well-established solution?
2. What are the contributions of our pipeline (e.g., a new valuable task, a new valuable metric, a new technical problem, or a new technique)?
3. What are the benefits of our contributions, why can they solve this technical challenge, and what new insight do they bring?
4. How do we use prior methods to lead readers to our solved challenge and our new insight?

### Writing forward in a method paper

1. Introduce the paper's task.
2. Use prior methods to lead to the technical challenge we solve.
3. Present the contributions to solve this technical challenge.
4. Explain which technical property makes the contribution useful and what the reader can now understand.

## Section Skeleton

```latex
\section{Introduction}
% Task and application
% Technical challenge for previous methods (discuss around the technical challenge that we solved. A technical challenge includes both limitation and technical reason)
% Introduce our pipeline for solving the challenge
% Experiment
% Contributions
```

The [planning diagram](images/引言内容拆解.png) separates what the researcher needs to understand from the order in which the reader meets it. The map below fits work where a technical cause explains a shortfall on a meaningful metric.

```mermaid
graph LR
  L1[What task are we solving]
  L2[Which metrics should this task improve]
  L3[SOTA methods fail to meet target metrics]
  L4[Root technical issue behind this failure]
  L5[Our technical solution and method pipeline]
  L6[Why the solution works]
  L7[Additional technical contributions]

  R1[Part 1 Task applications and target metrics]
  R2[Part 2 SOTA methods failure and root issue]
  R3[Part 3 Proposed solution and why it works]
  R4[Part 4 Additional contributions and impact]
  R5[Part 5 Experiments]

  L1 --> L2
  L2 --> L3
  L3 --> L4
  L4 --> L5
  L5 --> L6
  L6 --> L7

  R1 --> R2
  R2 --> R3
  R3 --> R4
  R4 --> R5

  L1 --> R1
  L2 --> R1
  L3 --> R2
  L4 --> R2
  L5 --> R3
  L6 --> R3
  L7 --> R4
```

### Choosing an opening

1. **Tension before idea.** The sample contains several kinds of tension that an idea can resolve, including two goals that pull apart (*tradeoff*, 21/55), a missing capability (13), an obvious fix that is too expensive (8), an unexplained phenomenon (6), an open question (4), a belief the results overturn (2).
2. **Credit, then gap.** Each of the 55 introductions credits prior work with a specific achievement. Before explaining why a component fails, give readers the part of its design that will let them follow the diagnosis.
3. **A concrete example.** 36/55 use a concrete example (an input that breaks prior work, a scene, a striking number, an analogy), usually in paragraph 1–2. A list of application domains is not an example.

## Introducing the task and application

### Define an unfamiliar task

`Version 1: If the task is relatively niche, introduce the task first, then introduce applications.`

Writing structure:

1. Define the task in one clear sentence (`what output` from `what input`).
2. Briefly explain the task objective or scope (optional).
3. Introduce application value with 2-3 representative scenarios.

Sentence skeleton:

1. `[xxx task] aims to recover/reconstruct/estimate [xxx output] from [xxx input].`
2. `[xxx task] has a variety of applications such as [xxx], [xxx], and [xxx].`

[Task before application](examples/introduction-openings.md#task-before-application)

### Start from an application readers know

`Version 2: If the task is already familiar to most readers, introduce applications directly.`

Writing structure:

1. Skip formal task definition.
2. Open with application importance in one concise sentence.
3. Optionally append target requirement (e.g., accuracy/efficiency/robustness).

Sentence skeleton:

1. `[xxx task] has a variety of applications such as [xxx], [xxx], and [xxx].`

[Application first](examples/introduction-openings.md#application-first)

### Narrow a familiar task to a new setting

`Version 3: Introduce applications of the general task first, then introduce the specific task setting. (Personally recommended when the setting is relatively new.)`

Writing structure:

1. Start from the general task and why it matters.
2. Narrow down to the specific setting of this paper.
3. Clarify exact input/output and boundary of the setting.

Sentence skeleton:

1. `[general task] has a variety of applications such as [xxx], [xxx], and [xxx].`
2. `This paper focuses on the specific setting of recovering/reconstructing/estimating [xxx output] from [xxx input].`

[From general application to specific setting](examples/introduction-openings.md#from-general-application-to-specific-setting)

### Start with a recognizable failure

`Version 4: If the task is familiar, introduce applications directly and expose the target technical challenge in the opening paragraph via previous methods (failure cases / target metric improvements).`

Writing structure:

1. Start with task/application importance.
2. Immediately summarize how representative previous methods work.
3. Immediately expose the unresolved failure case + technical reason.
4. Use this opening as a bridge to the later prior-work paragraphs.

Opening-paragraph skeleton:

1. `[Task/application importance sentence].`
2. `Given input ..., previous methods usually ...`
3. `Although they work in many cases, they fail at ... because ...`

Expert note:

1. It is often good if the first paragraph already states what problem you want to solve, instead of requiring several paragraphs of prior work before the challenge appears.
2. This style needs the right conditions and is less common.
3. Typical Version 4 flow: Part 1 (task + application and directly expose challenge via previous methods 1) -> Part 2 (previous methods 2 try to solve it but still fail) -> Part 3 (our method).
4. More common general flow: Part 1 (task + application) -> Part 2 (previous methods 1 + limitation) -> Part 3 (previous methods 2 + limitation; here the target challenge emerges) -> Part 4 (our method).

[Opening with a challenge](examples/introduction-openings.md#opening-with-a-challenge)

## Explaining the technical challenge

Purpose:

1. Discuss around the exact technical challenge we solved.
2. Build reader curiosity about how to solve this challenge.
3. Make motivation/benefit of our method clear.

Trace the technical reason

1. First make clear the logic for "leading to the technical challenge we solved".
2. For existing tasks: identify which recent methods have this challenge, why those methods exist, and optionally what earlier challenge they were trying to solve.
3. For novel tasks: at minimum, define the technical challenge solved by our pipeline.

A contrived weak solution followed by a string of small patches can make the central difficulty disappear. The reader sees the fixes before understanding why the problem resisted a good solution. A serious alternative earns its place when you can show why someone would choose it and where it breaks down. In a cost argument, quantifying what the obvious fix would require may be the decisive step.

### Technical-Challenge Version 1 (existing task, with existing methods)

`Version 1: For existing tasks, discuss the challenge chain from general challenge -> traditional methods -> recent methods -> remaining challenge that we solve.`

Writing structure:

1. Start with a general challenge statement for this task.
2. Briefly summarize traditional methods and their limitation.
3. Briefly summarize recent methods (1) and their limitation with technical reason.
4. Briefly summarize recent methods (2) and their limitation with technical reason.
5. Ensure the final limitation is exactly the challenge your method solves.

Sentence skeleton:

1. `This problem is particularly challenging due to ...`
2. `To overcome these challenges, traditional methods ... However, they ...`
3. `Recently, ... methods ... However, they ... because ...`
4. `To overcome this challenge, ... methods ... However, they ... because ...`

[Existing task and methods](examples/introduction-challenges.md#existing-task-and-methods)

### Technical-Challenge Version 2 (existing task + our insight seen in traditional methods)

`Version 2: For existing tasks, when our insight has historical roots in traditional methods, use that line as conceptual backing and then show why new methods still fail.`

Writing structure:

1. Start from mainstream methods and state their limitation.
2. Introduce a classical/traditional line that already contains insight similar to yours.
3. Explain why that classical line is still insufficient.
4. Return to modern methods and show the unresolved technical reason.
5. Bridge to your method naturally.

Sentence skeleton:

1. `Traditional/recent methods ... However, they ... because ...`
2. `To overcome this problem, a typical approach is [insight], which has long been explored ...`
3. `However, these methods still ... because ...`
4. `To overcome this challenge, newer methods ... However, they ... because ...`

[An insight from traditional methods](examples/introduction-challenges.md#an-insight-from-traditional-methods)

### Technical-Challenge Version 3 (novel task, no direct methods)

`Version 3: For novel tasks without direct prior methods, define the challenge directly and decompose it into several concrete challenge points.`

Writing structure:

1. State the goal and explain that the problem is challenging for N reasons.
2. Use `First/Second/Finally` to separate independent challenge points.
3. For each point, state the observable limitation and the technical reason.
4. End with a transition to your pipeline.

Sentence skeleton:

1. `In this work, our goal is to ... This problem is challenging for three reasons.`
2. `First, ...`
3. `Second, ...`
4. `Finally, ...`

[A new task](examples/introduction-challenges.md#a-new-task)

## From an observation to a solution

Key questions before writing:

### For existing tasks

1. What technical challenge does our pipeline solve?
2. What is our technical contribution?
3. Why can our method work in essence?
4. What benefits does our method have over previous methods?

### For novel tasks

1. What technical challenge does our pipeline solve?
2. What is our technical contribution?
3. Why can our method work in essence?

**State the observation.** 43/55 state an insight or goal, usually just before the method, but only 4/55 use “our key insight is”. Write the observation itself: “The highest frequency a scene can contain is bounded by the sampling rate of its views.”, “We find that …”, “The main idea is …”, “Our work is based on the observation that …”, “Surprisingly, …”.

**A handle when there is one.** 27/55 name the idea itself (“next-brick prediction”, “foundation datasets”) — distinct from the method’s name. Name it once, where it is introduced, and reuse the same words.

**Position against the closest work.** After the method (median position 0.58), name the closest work and state one checkable difference — mechanism (most common), scope, cost, evaluation, assumption, input or output. Forms: “Unlike X, which …, our …”, “In contrast to X, which requires …, Y …”, “Previous work addresses … by …, which is not applicable to …”, “While X …, we …”. Reviewers will look for this paragraph.

One mechanism can relieve several difficulties. Conversely, the next component may be necessary only because the first changes the problem. Explain that dependence where it arises. [AFlow](examples/cases/aflow.md) and [Alpha-SQL](examples/cases/alpha-sql.md) illustrate why the number of stated limitations need not determine the number of paragraphs or contributions.

### Pipeline Version 1

`Version 1: One contribution with multiple advantages, and one teaser figure to present the basic idea.`

Writing structure:

1. Introduce one core framework/representation for the target task.
2. Point to teaser figure for the basic idea.
3. State key novelty in one sentence.
4. Explain concrete implementation steps (`Specifically, ...`).
5. State multiple advantages (`In contrast ...`, `Another advantage ...`).

Sentence skeleton:

1. `In this paper, we propose a novel framework/representation, named ..., for ...`
2. `The basic idea is illustrated in Figure ...`
3. `Our innovation is in ...`
4. `Specifically, ...`
5. `In contrast to previous methods, ...`
6. `Another advantage of the proposed method is that ...`

[One contribution with several advantages](examples/introduction-solutions.md#one-contribution-with-several-advantages)

### Pipeline Version 2

`Version 2: Two contributions, and one teaser figure to present the basic idea.`

Writing structure:

1. Introduce framework and key novelty sentence.
2. Point to teaser figure.
3. Explain contribution 1 and its advantage.
4. Introduce a remaining challenge.
5. Explain contribution 2 as the response to that challenge.

Sentence skeleton:

1. `In this paper, we propose ...`
2. `Our innovation is in ...`
3. `The basic idea is illustrated in Figure ...`
4. `Specifically, ...` (contribution 1)
5. `In contrast to previous methods, ...`
6. `However, ...` (remaining challenge)
7. `Specifically, ...` (contribution 2)

[Two contributions](examples/introduction-solutions.md#two-contributions)

### Pipeline Version 3

`Version 3: Build on a prior pipeline and introduce one new module, with a teaser figure for the basic idea.`

Writing structure:

1. Start from prior pipeline setup.
2. Introduce one new module as key innovation.
3. Provide an observation that motivates the module design.
4. Explain the module mechanism.
5. Compare against generic alternatives and state why it is better.

Sentence skeleton:

1. `Inspired by previous methods, ...`
2. `Our innovation is introducing ...`
3. `We observe that ...`
4. `Considering that ..., we introduce ...`
5. `In contrast to ..., our module ...`

[A new module in an existing pipeline](examples/introduction-solutions.md#a-new-module-in-an-existing-pipeline)

### Pipeline Version 4

`Version 4: Contribution comes from one important observation. Introduce key innovation first, then a listener-friendly observation as motivation, then method details, then benefits.`

Writing structure:

1. State key innovation first.
2. State one intuitive observation as motivation.
3. Explain implementation details.
4. Explain technical advantage and empirical gain.

Sentence skeleton:

1. `Our innovation is ...`
2. `We observe that ...`
3. `Considering that ..., we ...`
4. `This leads to ... and achieves ...`

[A contribution motivated by an observation](examples/introduction-solutions.md#a-contribution-motivated-by-an-observation)

### Not Recommended Writing

`Not recommended: If the method is simple, do not hide concrete method design in Introduction and only describe abstract insights to make the work look novel.`

Expert note:

1. In this template, the writing craft is about making a simple pipeline sound novel.
2. The key caution: people often make the pipeline steps sound novel, not the real insight.
3. In most cases this is not recommended. The better target is to clearly explain core contribution implementation in Introduction.

Why not recommended (writing structure warning):

1. Presenting only abstract insight without concrete pipeline steps weakens technical clarity.
2. Introducing many new terms without mechanism-level explanation creates a novelty illusion.
3. Reviewers may interpret this as shallow or incremental work.

[Pitfall of repeating the abstract](examples/introduction-solutions.md#pitfall-of-repeating-the-abstract)

## What drives the introduction

The following sequences reconstruct arguments from [award-paper introductions](corpus/profile.md). Read each numbered item as a change in what the reader knows. Several can happen in one paragraph. Choose by the reason the study exists. A paper may measure a scaling law while its central contribution is to overturn an accepted explanation.

A useful comparison for a new setting is [LEAD](examples/cases/lead.md). The goal itself changes what counts as a solution. Contrast that with a method paper where a single sentence can establish the task. The theory, resource, measurement and re-examination groups each contain only three to five papers.

| Type | Choose when | Diagnostic question |
|---|---|---|
| `failure` | A strong method breaks under a specific, reproducible condition | Can you show a figure where the baseline visibly fails? |
| `cost` | Existing methods (or an obvious fix) work but are too slow/expensive/complex | Can you quantify the cost you remove? |
| `capability-gap` | Existing models cannot do something users want at all | Is there no reasonable baseline for the full task? |
| `insight` | An analytical or empirical observation makes a complex pipeline unnecessary | Is there one sentence of math/observation from which the method follows? |
| `trend` | Your work is the next step of a visible field-wide trend | Which advances made the current change possible? |

### An observable failure

Compare the [annotated Mip-Splatting introduction](corpus/cards/mip-splatting.md).

1. Task → lineage ending at the method you fix; credit it with specifics.
2. How that method works — include the component you will blame.
3. Failure condition (Fig. 1) → root cause → mechanism (“Specifically, [condition] changes A while B stays fixed, causing …”).
4. Key insight → contribution 1 (answers symptom 1). “Nonetheless, [symptom 2] …” → contribution 2.
5. Contrast with how prior work handles it + benefit beyond training conditions; evidence with numbers; contributions.

### An obvious fix costs too much

Compare the [annotated Mip-NeRF introduction](corpus/cards/mip-nerf.md).

1. Credit the method and state the flaw as a thesis (“is flawed in a manner that …”).
2. Mechanism; “works well when [contrived condition] … but in less contrived scenarios …”.
3. Obvious fix → why it is prohibitive, **quantified**.
4. Borrowed or new principle that moves the cost (e.g., pre-filtering); our method.
5. Evidence (numbers) + secondary advantages (speed, size).

### A capability is missing

Compare the [annotated DreamBooth introduction](corpus/cards/dreambooth.md).

1. Concrete scenario(s) a reader can picture; why it is hard.
2. Credit current models; “they lack the ability to …”; “The main reason is …”.
3. Goal phrased as a mechanism; technique 1.
4. Side effect of technique 1 → technique 2.
5. Applications; new evaluation (dataset/protocol/user study) for the new task.

### An observation simplifies the method

Compare the [annotated DPO introduction](corpus/cards/dpo.md).

1. Why the capability matters, with one or two vivid examples.
2. Dominant method credited; its cost itemised.
3. “In this paper, we show that [objective] can be optimized [directly] …” + the analytical observation.
4. Intuition of the resulting update/design; mechanism-level contrast (“While existing methods use X to …, we use it to …”).
5. Single main contribution; evidence with scope (tasks, model size).

### A change in the field makes a new approach feasible

Compare the [annotated VGGT introduction](corpus/cards/vggt.md).

1. Problem + approach category in sentence 1; history of the shifts that enabled the approach; “Even so, [old paradigm] still …”.
2. “As [enabler] improves, we ask whether … almost entirely”; closest work with its checkable limits.
3. “We take a further step towards …”; method answering each limit; calibrated result; named departure.
4. Optional side claims, each with its exception or pre-empted objection.

### `scaling` (L3, empirical scaling / recipe)
1. The ingredient that drove progress elsewhere, or the practical decision at stake (with a concrete number).
2. The state of this field: what people use and believe, and what prior attempts found.
3. The open question, asked plainly.
4. What we changed to make the study possible (the ingredients/setting), in a short enumerated sentence.
5. The regularity found, with the headline numbers and the most surprising observation; contributions.

### `mechanism` (L5, analysis / explanation)
1. The phenomenon, stated so a newcomer sees why it is puzzling.
2. Existing explanations and why they do not account for it (one sentence each).
3. Our claim, named (“implicit X”, “two timescales”), stated as the paper’s thesis.
4. The mechanism in one or two sentences, with intuition.
5. Evidence from two sides (controlled experiments + tractable model), with key numbers; contributions.

### `resource` (L7, dataset / benchmark / platform)
Coarse arc in award papers: Gap → Resource → (Gap) → Method/collection → Result.
1. The capability the field wants and why existing data cannot deliver it (scale, realism, diversity, labels, representativeness) — a concrete number or example.
2. Why the obvious way to collect it fails (cost, hardware, privacy); our collection principle.
3. What the resource contains, with one or two scale numbers; the closest existing datasets and the checkable difference.
4. What it enables: baselines, a benchmark, a model trained on it, or findings — stated as findings, not as possibilities.
5. Release and contributions.

### `measurement` (L8, sensing / optics / physical system)
Coarse arc: Setting (what we want to measure) → Gap/tradeoff of existing sensors → Method (sensing principle) → Result (prototype).
1. The phenomenon and why measuring it matters, with a concrete scene.
2. Existing sensors and the tradeoff they face (speed vs. resolution, bandwidth vs. range…).
3. The principle we borrow or introduce and how it escapes the tradeoff.
4. Prototype and demonstrations; contributions.

### `theory` (L6)
Coarse arc: Setting/question → prior results → main result in words → comparison with known bounds → implications.
1. The question and why it is open or important.
2. What is known (prior bounds, assumptions) and what is missing.
3. Our main result in plain words (cite the theorem), then the technique.
4. How it compares with known results; implications; outline (theory papers often end with an outline).

### `re-examination` (L4)
Coarse arc: Credit/common belief → question → our test → findings → stance.
1. The belief or practice and its supporting evidence, credited fairly.
2. The question we ask and why the existing evidence does not settle it.
3. Our test (controlled comparison, new metric) in one paragraph.
4. Findings, then a stance that follows from them (“X is a property of the metric, not of the model”).

## Results and contributions

Results can be the natural ending. Of 55 introductions, 16 listed contributions, 17 stated them in prose and 22 used neither form. A single strong contribution can often be stated in a sentence, as in DPO or CO3D. If several components jointly implement one idea, the reader may learn more from a single contribution that states what their interaction enables. An independent finding or resource can deserve its own place.

Read each proposed contribution without the others. What would the reader lose if it disappeared? Can the reader locate the definition, evidence or argument that delivers it? Keep the gain with the comparison that gives it meaning. Protocol details belong with the experiment unless they change the claim.

A stance says what the work changes for the field. About half of award introductions have one (28–35 of 55 depending on how strictly it is counted, usually in the last paragraph); only 10/55 abstracts do. Write one when the results support a claim beyond “better on benchmark B”; otherwise end with the strongest result. It is an interpretation of the results, so it must follow from them, but it is written as a confident sentence.

- “We argue that [practice] is unnecessarily [complex], and show that [simpler alternative] suffices.”
- “Contrary to the common view that [belief], we find that [result].”
- “Challenging this norm, we posit that [claim], and show …”
- “This is a step toward [long-standing goal]: [what now works].”
Use “first” when the user’s related work supports it and the scope is precise.

Compare [two complete contribution endings](examples/introduction-solutions.md#closing-with-contributions) and [strong and weak formulations](examples/paper-outlines.md#contribution-statements).

### Revising the closing paragraphs

Read only the first sentence of each paragraph. Check what each leaves for the next one to do. The observation may first explain a choice, then carry a prediction into the experiments. If the second occurrence adds no inference, use that space for the missing condition or comparison. Keep a short sentence that names the bottleneck, the reason or the turn in the argument when it gives readers a place to pause.

A reader should be able to distinguish the change to the architecture from the observation about the problem that suggested it. Describe what is compared, who or what makes the choice, and how the chosen information reaches the next operation. Nouns such as “inspection” and “protocol” are informative only once those relationships are clear. When revising an existing draft, check figure and table references against the version that readers will have in front of them.

## Sentence rhythm and continuity

Award introductions average **23 words per sentence** (p10–p90: 20–29), and about one sentence in nine is short (≤ 12 words). Readers remember the short ones, because they sit at the pivots. Uniformly long sentences read as heavy; uniformly short ones read as choppy.
- **Short sentences go at the pivots**: the bottleneck (“This person is the bottleneck of the cycle.”), the cause (“The main reason is that …”), the idea (“We therefore describe objects to the policy rather than name them.”), the turn (“But the two predictions solve different tasks.”).
- **Everything else carries a relation inside the sentence** (cause, contrast, condition, means) through *because*, *while*, *by*, *which*, *so that*.
- **Keep a claim and its evidence in one sentence**: “Method X lowers the error from 12.4 to 8.1 while running 3× faster”, not “Method X improves accuracy and speed. It lowers the error from 12.4 to 8.1. It runs 3× faster.”
- **Do not over-merge.** If a long sentence hides the paragraph’s key claim in a trailing clause, split it and let the key claim stand alone.

A run of short pivots makes every statement sound equally important. The pivot earns its rhythm from the fuller explanation around it. Keep the reader's attention on the technical change. If each paragraph ends in a maxim, the argument has to start again with every new paragraph.

### Carry a relation across the paragraph
- Repeat the key noun of the previous sentence at the start of the next (“… a 2D dilation filter. This filter …”).
- Put old information first and new information last; the reader then needs no “therefore”.
- At one real turn, a short sentence can replace a connector (“But the two predictions solve different tasks.”); do not chain several.
- Let the paragraph break mark the turn from gap to idea.

### Transitions

- Contrast: however, by contrast, nevertheless, despite this, whereas
- Addition: furthermore, in addition, moreover, also
- Cause: therefore, thus, consequently, as a result, thereby
- Qualification: notably, importantly, approximately, in part, at least in this
  cohort

Do not open consecutive paragraphs with "This suggests...". Alternatives: repeat
the noun (Such heterogeneity...), use a definite noun phrase (The resulting
gradient...), use a participial summary (Taken together, ...), or, when the logic
is already clear, connect with nothing at all. One demonstrative-opening per

### Combining two observations

A string of trailing “making”, “enabling” or “bringing” clauses leaves the relation between facts implicit. Choose a construction that says what the second fact does.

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

## Evidence from published introductions

Each sentence of 55 award introductions was labelled with its function. Presence = number of papers in which the function occurs; position = where it first appears (0 = first sentence, 1 = last).

| Function | Papers | First appears at |
|---|---|---|
| Credit to prior work (specific achievements) | **55** | 0.03 |
| Gap (limitation, its reason, the tension) | 54 | 0.10 |
| Method | 54 | 0.41 |
| Results | 51 | 0.67 |
| Setting / task / concrete scene | 47 | 0.00 |
| Insight or goal (usually just before the method) | 43 | 0.38 |
| Contributions (list 16, prose 17, none 22) | 33 | 0.83 |
| Contrast with specific prior work | 32 | 0.58 |
| Stance | 28–35 | 0.88 |

Shape:
- 6 prose paragraphs (p10–p90: 3–8), ~610 words (430–900), 26 sentences (17–38).
- The gap appears by paragraph 2 (median); the last paragraph is contributions (18), results (15) or a stance (7).

To see the actual passages, run `python corpus/find_exemplars.py intro.gap` for ways to introduce a limitation or `python corpus/find_exemplars.py --para credit` to see how prior work earned its place. The [retrieval guide](corpus/README.md) explains how to narrow a search by contribution or motivation.

| Move id | Purpose |
|---|---|
| `intro.task` | define task / importance concretely |
| `intro.gap.assumption` | prior methods assume X; X breaks when … |
| `intro.gap.failure` | credit + observable failure under a condition |
| `intro.gap.mechanism` | why the failure happens (what changes, what stays fixed) |
| `intro.gap.reason` | “The main reason is …” |
| `intro.gap.cost` | the method/fix is too expensive, quantified |
| `intro.gap.capability` | models lack the ability to … |
| `intro.gap.unknown` | origin/why remains unclear |
| `intro.question` | “This raises the question …” / “we ask whether …” |
| `intro.insight` | the observation the method follows from (state it directly) |
| `intro.borrowed-principle` | principle from another field that solves the cost |
| `intro.goal` | goal phrased as a mechanism |
| `intro.remaining-problem` / `intro.second-technique` | problem left by contribution 1 → contribution 2 |
| `intro.contrast-mechanism` | “While existing methods use X to …, we …” |
| `intro.claim-exception` | strong claim with its exception in parentheses |
| `intro.evidence` | calibrated result sentence with scope |
| `intro.ours` | “In this work, we present …” |
| `intro.scope` | “Our focus is on A, rather than on B.” |
| `intro.contribution` | contribution sentence(s) |

## Annotated openings

- [Opening the introduction](examples/introduction-openings.md)
- [Explaining the technical challenge](examples/introduction-challenges.md)
- [Introducing the solution](examples/introduction-solutions.md)

## Quick Quality Checklist

1. Does the first sentence of each paragraph state its message?
2. Does each paragraph carry one message only?
3. Are technical challenge, technical reason, and solved mechanism all explicit?
4. Are claims in Introduction aligned with experiment evidence?
5. Is terminology stable across all sections?
