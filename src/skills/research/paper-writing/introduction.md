# Introduction

Start from a working method, a shared belief or an observation the field has trouble explaining. Trace the [argument](REFERENCE.md#从问题到贡献) back to the last step a reader would already accept. Use the [sentence-by-sentence approach](REFERENCE.md#逐句写作与审读) to draft and reread the introduction on its own.

For a method paper, work through [what happens in earlier approaches](#from-the-task-to-a-specific-difficulty) and [how the idea becomes a method](#from-an-observation-to-a-solution). For a new question, finding, theory or resource, start with [the contribution](#what-drives-the-introduction). To revise an existing introduction, compare [paragraphs in context](examples/paper-outlines.md) or check [rhythm and continuity](english.md#sentence-rhythm-and-continuity).

| Where the draft stalls | What to compare |
|---|---|
| The reader already knows the field, but may not know this setting | [Four ways to open](#introducing-the-task-and-application) |
| The draft names a failure without showing why it persists | [Tracing the technical challenge](#explaining-the-technical-challenge) |
| The idea is clear but the method reads like a list | [How the choices depend on one another](#from-an-observation-to-a-solution) |
| The main contribution is a finding, resource or formulation | [Alternative arguments](#what-drives-the-introduction) |
| The ending repeats the abstract or results | [Results and contributions](#results-and-contributions) |
| The logic looks right in outline but the prose is hard to follow | [Sentence rhythm](english.md#sentence-rhythm-and-continuity) and [wording by purpose](english.md#wording-by-purpose) |

**Choose the argument for the whole introduction before choosing a paragraph pattern.** Read [the route that fits the contribution](#what-drives-the-introduction) against the abstract. Where does the reader first need to know why one particular explanation, design or comparison matters? Expand that step.

## From the task to a specific difficulty

### Backward reasoning

Start with the change the paper makes. For a technique, find the step where the strongest existing approach still fails and the reason it fails there. For a task or metric, find the distinction the old formulation obscures. Work back to the earlier success that makes the remaining difficulty worth explaining.

### Writing forward in a method paper

1. Introduce the paper's task.
2. Use prior methods to lead to the technical challenge we solve.
3. Describe the change at the point of failure.
4. Explain which property of the change removes the obstacle and what becomes possible as a result.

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

## Introducing the task and application

Open with the conflict the paper resolves. For a tradeoff, show why improving one objective hurts the other. For a missing capability, identify the operation the current system cannot perform. Credit the earlier design for what it does well before tracing where it breaks down.

Use a scene, input, number or analogy when it makes the conflict visible faster than the general account does. If every detail of the scene can change without affecting the argument, start with the task itself.

Use the [section outline and planning diagram](examples/introduction-patterns.md#section-skeleton) to separate the order of discovery from the order of explanation. For the opening, choose the first fact the reader needs.

- If the input and desired outcome are unfamiliar, [define the task](examples/introduction-patterns.md#define-an-unfamiliar-task).
- If the reader knows the task, [start from the application](examples/introduction-patterns.md#start-from-an-application-readers-know).
- If the new setting changes what counts as a solution, [specify what changed](examples/introduction-patterns.md#narrow-a-familiar-task-to-a-new-setting).
- If the reader can recognize the failure without further groundwork, [open with it](examples/introduction-patterns.md#start-with-a-recognizable-failure).

## Explaining the technical challenge

For an established task, take the best available approach and explain which earlier difficulty led to its design. Locate the condition under which that design still fails. For a new task with no direct predecessor, derive the difficulty from the inputs available and the output required.

A contrived weak solution followed by a string of small patches can make the central difficulty disappear. The reader sees the fixes before understanding why the problem resisted a good solution. A serious alternative earns its place when you can show why someone would choose it and where it breaks down. In a cost argument, quantifying what the obvious fix would require may be the decisive step.

Choose the history that explains the difficulty. For an [established task](examples/introduction-patterns.md#existing-methods), follow the improvements that led to the strongest current approach. If an [earlier method](examples/introduction-patterns.md#an-observation-from-an-earlier-method) preserved a property that a later one lost, return to the older design where that property matters. For a [new task without direct predecessors](examples/introduction-patterns.md#a-new-task), show where a reasonable first attempt would break and why.

## From an observation to a solution

For an existing task, locate the choice where the proposed method and its strongest alternative diverge. For a new task, explain which part of the definition makes the problem tractable and what still requires a new technique.

“The highest frequency a scene can contain is bounded by the sampling rate of its views.” Once the reader knows what sets the bound, the next sentence can describe the operation that enforces it. The phrases “We find that …”, “Our work is based on the observation that …” and “Surprisingly, …” can signal the turn. Read what follows on its own. If “The main idea is …” introduces only a method name, the sentence still owes the reader the observation that made the method possible.

Try deleting “Our key insight is …” from the draft. In “Our key insight is that …”, the words after “that” should still explain why the operation makes sense. The frequency bound above does this on its own. “We argue that …” serves a different purpose when the authors take a position on a disputed practice.

A recurring concept such as “next-brick prediction” or “foundation datasets” can have a stable name of its own, distinct from the method name.

Once the design is clear, compare it with the closest work on the dimension that matters here. The difference may lie in the mechanism, scope, cost, evaluation, assumption, input or output. Choose the form that puts the difference in view.

- “Unlike X, which …, our …”
- “In contrast to X, which requires …, Y …”
- “Previous work addresses … by …, which is not applicable to …”
- “While X …, we …”

One mechanism can relieve several difficulties. Conversely, the next component may be necessary only because the first changes the problem. Introduce the components through the problem each one solves and how they depend on one another. If “A does … . B does … . C does … .” hides a dependency, show what A makes available to B. [AFlow](examples/cases/aflow.md) and [Alpha-SQL](examples/cases/alpha-sql.md) illustrate why the number of stated limitations need not determine the number of paragraphs or contributions.

Choose a structure by how the contributions depend on one another. Follow the role of each sentence in the first draft. The operations in the examples apply to the particular designs shown.

The [sentence patterns](examples/introduction-patterns.md#from-an-observation-to-a-solution) cover four relationships. A single change can yield several benefits. A second change may be necessary because the first leaves a new obstacle. An existing system may need only one operation replaced. A single observation may make the operation follow directly.

### Simple methods

When the implementation is simple, describe it in the introduction. The difficult part may have been seeing why that operation suffices. Hiding it behind several new terms leaves reviewers unable to tell what changed and can make the contribution look incremental.

[Pitfall of repeating the abstract](examples/introduction-solutions.md#pitfall-of-repeating-the-abstract)

## Results and contributions

Results can be the natural ending. Of 55 introductions, 16 listed contributions, 17 stated them in prose and 22 used neither form. A single strong contribution can often be stated in a sentence, as in DPO or CO3D. If several components jointly implement one idea, the reader may learn more from a single contribution that states what their interaction enables. An independent finding or resource can deserve its own place.

Read each proposed contribution without the others. What would the reader lose if it disappeared? Can the reader locate the definition, evidence or argument that delivers it? Keep the gain with the comparison that gives it meaning. Protocol details belong with the experiment unless they change the claim.

A stance says what the work changes for the field. About half of award introductions have one (28–35 of 55 depending on how strictly it is counted, usually in the last paragraph); only 10/55 abstracts do. Write one when the results support a claim beyond “better on benchmark B”; otherwise end with the strongest result. It is an interpretation of the results, so it must follow from them, but it is written as a confident sentence.

- “We argue that [practice] is unnecessarily [complex], and show that [simpler alternative] suffices.”
- “Contrary to the common view that [belief], we find that [result].”
- “Challenging this norm, we posit that [claim], and show …”
- “This is a step toward [long-standing goal]: [what now works].”

For a priority claim, [state exactly what is new](english.md#specific-language) and check it against the closest prior work.

Compare [two complete contribution endings](examples/introduction-solutions.md#closing-with-contributions) and [strong and weak formulations](examples/paper-outlines.md#contribution-statements).

### Revising the closing paragraphs

Read only the first sentence of each paragraph. Check what each leaves for the next one to do. The observation may first explain a choice, then carry a prediction into the experiments. If the second occurrence adds no inference, use that space for the missing condition or comparison. Keep a short sentence that names the bottleneck, the reason or the turn in the argument when it gives readers a place to pause.

A reader should be able to distinguish the change to the architecture from the observation about the problem that suggested it. Describe what is compared, who or what makes the choice, and how the chosen information reaches the next operation. Nouns such as “inspection” and “protocol” are informative only once those relationships are clear. When revising an existing draft, check figure and table references against the version that readers will have in front of them.

## Annotated openings

- [Opening the introduction](examples/introduction-openings.md)
- [Explaining the technical challenge](examples/introduction-challenges.md)
- [Introducing the solution](examples/introduction-solutions.md)

## Reread the introduction

Read the paragraph openings in sequence. Where a paragraph promises a cause, check that it explains the failure before moving to the remedy. If it introduces a second problem, show how that problem arose or start a new paragraph. Follow the same terms into the method and results. A change in the task, comparator or conditions there can leave the original promise unanswered.
