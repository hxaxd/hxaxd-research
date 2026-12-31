# Paragraph patterns for the introduction

Choose the [argument of the introduction](../introduction.md#what-drives-the-introduction) first. Use the patterns below for the part that needs work.

## Section Skeleton

```latex
\section{Introduction}
% Task and application
% Technical challenge for previous methods (discuss around the technical challenge that we solved. A technical challenge includes both limitation and technical reason)
% Introduce our pipeline for solving the challenge
% Experiment
% Contributions
```

The [planning diagram](../images/引言内容拆解.png) separates what the researcher needs to understand from the order in which the reader meets it. The map below fits work where a technical cause explains a shortfall on a meaningful metric.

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

[Task before application](introduction-openings.md#task-before-application)

### Start from an application readers know

`Version 2: If the task is already familiar to most readers, introduce applications directly.`

Writing structure:

1. Skip formal task definition.
2. Open with application importance in one concise sentence.
3. Optionally append target requirement (e.g., accuracy/efficiency/robustness).

Sentence skeleton:

1. `[xxx task] has a variety of applications such as [xxx], [xxx], and [xxx].`

[Application first](introduction-openings.md#application-first)

### Narrow a familiar task to a new setting

`Version 3: Introduce applications of the general task first, then introduce the specific task setting. (Personally recommended when the setting is relatively new.)`

Writing structure:

1. Start from the general task and why it matters.
2. Narrow down to the specific setting of this paper.
3. Clarify exact input/output and boundary of the setting.

Sentence skeleton:

1. `[general task] has a variety of applications such as [xxx], [xxx], and [xxx].`
2. `This paper focuses on the specific setting of recovering/reconstructing/estimating [xxx output] from [xxx input].`

[From general application to specific setting](introduction-openings.md#from-general-application-to-specific-setting)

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

[Opening with a challenge](introduction-openings.md#opening-with-a-challenge)

## Explaining the technical challenge

### Existing methods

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

[Existing task and methods](introduction-challenges.md#existing-task-and-methods)

### An observation from an earlier method

`Version 2: For existing tasks, when our insight has historical roots in traditional methods, use that line as conceptual backing and then show why new methods still fail.`

Writing structure:

1. Start from mainstream methods and state their limitation.
2. Introduce a classical/traditional line that already contains insight similar to yours.
3. Explain why that classical line is still insufficient.
4. Return to modern methods and show the unresolved technical reason.
5. Identify the condition your method changes so that the classical idea can work here.

Sentence skeleton:

1. `Traditional/recent methods ... However, they ... because ...`
2. `To overcome this problem, a typical approach is [insight], which has long been explored ...`
3. `However, these methods still ... because ...`
4. `To overcome this challenge, newer methods ... However, they ... because ...`

[An insight from traditional methods](introduction-challenges.md#an-insight-from-traditional-methods)

### A new task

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

[A new task](introduction-challenges.md#a-new-task)

## From an observation to a solution

### Pipeline Version 1

A single contribution has several advantages. This example uses an overview figure to show what a representation retains.

Writing structure:

1. Introduce one core framework/representation for the target task.
2. Point to teaser figure for the basic idea.
3. Describe in one sentence what the representation lets the method do differently.
4. Explain concrete implementation steps (`Specifically, ...`).
5. State multiple advantages (`In contrast ...`, `Another advantage ...`).

Sentence skeleton:

1. `We introduce [representation] for [task].`
2. `Figure [n] shows how [input] becomes [representation].`
3. `The representation retains [information] even when [condition].`
4. `We compute [quantity] from [retained information] by [operation].`
5. `This lets us [capability] under [condition that limits the previous approach].`
6. `The same representation also supports [second use] because [property].`

[One contribution with several advantages](introduction-solutions.md#one-contribution-with-several-advantages)

### Pipeline Version 2

The first change leaves a problem that motivates the second. The overview figure can show where the two meet.

Writing structure:

1. Introduce the framework through the change it makes to the existing approach.
2. Point to teaser figure.
3. Explain contribution 1 and its advantage.
4. Introduce a remaining challenge.
5. Explain contribution 2 as the response to that challenge.

Sentence skeleton:

1. `We propose [method] for [task].`
2. `It replaces [previous step] with [operation].`
3. `Figure [n] shows where [operation] enters the pipeline.`
4. `Given [input], [first component] produces [intermediate result].`
5. `This removes the need for [previous requirement].`
6. `However, [intermediate result] still lacks [property] when [condition].`
7. `To recover [property], [second component] uses [available signal].`

[Two contributions](introduction-solutions.md#two-contributions)

### Pipeline Version 3

One module changes an existing pipeline. In the overview figure, show where it receives its input and which later step uses its output.

Writing structure:

1. Start from prior pipeline setup.
2. Locate the new module in that pipeline.
3. Provide an observation that motivates the module design.
4. Explain the module mechanism.
5. Compare against generic alternatives and state why it is better.

Sentence skeleton:

1. `We build on [prior pipeline], which passes [information] to [step].`
2. `We insert [module] before [step] to [purpose].`
3. `When [condition], [signal] reveals [distinction].`
4. `The module uses [signal] to [operation].`
5. `Compared with [alternative], this preserves [property] under [condition].`

[A new module in an existing pipeline](introduction-solutions.md#a-new-module-in-an-existing-pipeline)

### Pipeline Version 4

When one observation motivates the design, give the reader the proposed change first, then the reason to expect it to work.

Writing structure:

1. State which operation changes.
2. State one intuitive observation as motivation.
3. Explain implementation details.
4. Explain technical advantage and empirical gain.

For an efficiency result at matched quality, the sequence could read as follows.

1. `We [change to the original operation].`
2. `Under [condition], [observable relation holds].`
3. `This allows us to compute [quantity] directly from [input].`
4. `On [task], this reduces [cost] by [amount] at [matched quality].`

[A contribution motivated by an observation](introduction-solutions.md#a-contribution-motivated-by-an-observation)
