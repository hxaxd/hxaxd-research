# Method

## Planning the explanation

The [research argument](REFERENCE.md#从直觉到方法) supplies the condition the idea should create. Try to implement that condition in the most direct way. Where would it fail? That failure motivates a design decision. The original task difficulty and the difficulty of implementing the proposed idea can arise at different steps.

Sketch the inputs, outputs, and intermediate states that actually change. Compare the sketch with the closest working alternative. A pipeline figure is particularly useful when an operation changes what becomes available downstream. When a derivation eliminates an operation, following that derivation may make the change clearer than a list of modules. See [the overview figure](../research-figures/figures.md#method-overview).

For a modular design, use the sketch to think through each component. Compare [a module explanation](#three-elements-of-a-pipeline-module), [the forward process](#how-to-write-module-design), [the source of the motivation](#how-to-write-module-motivation) and [the reasoning after an equation](#equations-and-objectives).

1. List all modules in the pipeline.
2. For each module, answer three questions:

- How does the module run?
- Why do we need this module?
- Why does this module work?

While drafting, it is often easier to write the concrete design first, then explain the motivation and the technical advantage. In the manuscript, place the reason where a reader first needs it. A [map of the section](images/方法内容拆解.png) and [the three elements of a module](images/方法段落三元素.png) illustrate how to plan the explanation.

## Orient the reader

`Overview should usually include: setting, core contribution, optional pipeline figure pointer, and a map of what each subsection contains.`

Writing structure:

1. One to two sentences for task setting.
2. One to two sentences for core contribution.
3. If pipeline/framework is novel, point to overview figure.
4. Tell readers what Section 3.1/3.2/3.3 covers.

[Overview template](examples/method-examples.md#overview-template)

> “Given a pair of images and their associated camera parameters, our method infers a 3D Gaussian representation of the underlying scene, which can be rendered to produce images of unseen viewpoints. Our method consists of a two-view image encoder and a pixel-aligned Gaussian prediction module.” (pixelSplat)

### When to explain the base model

If the new operation changes a familiar model, introduce just the original quantities that make the change intelligible. Indicate what stays fixed. Introduce each symbol at the first operation that needs it. Heavy notation may warrant a table.

> “In this section, we first review the sampling theorem in Section 3.1, laying the foundation for understanding the aliasing problem.” (Mip-Splatting)
> “The input is a sequence (I_i) of N RGB images …, observing the same 3D scene.” (VGGT)

## Three Elements of a Pipeline Module

`A pipeline module has three elements: Module design, Motivation of this module, and Technical advantages of this module.`

### 1) Module Design

Definition:

1. Describe representation/network/data-structure details.
2. Describe the forward process clearly: given input -> step 1 -> step 2 -> step 3 -> output.

### 2) Motivation of This Module

Definition:

1. Explain why this module is needed.
2. Use problem-driven logic: because problem X exists, we design module Y.

### 3) Technical Advantages of This Module

Definition:

1. Explain why this module has technical advantage over alternatives.
2. Tie advantage to measurable behavior when possible.

### Example of the Three Elements

[Example of the three elements](examples/method-three-elements.md)

## Method Content Decomposition

```mermaid
flowchart LR
    A["Draw the technical pipeline figure"] --> B["Decompose Method content"]
    B --> C1["Subsection 1 (Technical Module 1)"]
    B --> C2["Subsection 2 (Technical Module 2)"]
    B --> C3["Subsection 3 (Technical Module 3)"]
    C1 --> D1["Motivation"]
    C1 --> D2["Detailed design"]
    C1 --> D3["Technical advantage"]
```

## How to Write Module Design

`Module design usually has two parts: (1) describe specific data/network structures, and (2) describe forward process as input -> steps -> output.`

Writing structure:

1. Define key structures first (representation, network, data structure).
2. Write forward process in strict execution order.
3. End with output interpretation or purpose.

Sentence skeleton:

1. `We represent ... with ...`
2. `Given [input], we first ... then ... finally ...`
3. `This produces [output], which is used for ...`

[Instant-NGP](examples/method-modules.md#instant-ngp)

## How to Write Module Motivation

`Module motivation is usually problem-driven: because a problem exists, we design xx to solve it.`

Typical opening sentences:

1. `A remaining problem/challenge is ...`
2. `However, we ...`
3. `Previous methods have difficulty in ...`

[Motivating a module](examples/method-examples.md#motivating-a-module)

### Reading the section as a whole

A common sequence is a motivation, the forward process and the property the design enables. Another is to introduce a concrete representation first and reveal its purpose through the operation it makes possible. Compare [the planning outline](examples/method-examples.md#section-skeleton) with [the Neural Body annotations](examples/method-modules.md#neural-body-annotations). In either order, trace the input through the computation and identify exactly when the property needed by the reader appears.

## How one choice leads to the next

The reader may need to understand a limitation, an intervention, and a property of the result all at once. Where the intervention creates a side effect, that side effect gives the next component its reason to exist.

> “As discussed in Sec. 1, classical motion representations, such as pairwise optical flow, lose track of objects when they are occluded … To obtain accurate, consistent tracks even through occlusion, we therefore need a global motion representation …” (OmniMotion)
> “Our first task is to implant the subject instance into the output domain of the model … One natural idea is to fine-tune the model using the few-shot dataset of the subject.” then “… which gives rise to the problem of language drift.” (DreamBooth, the second component answers the first one’s side effect)
> “To overcome these challenges, we make two modifications to the original 3DGS model.” (Mip-Splatting)

A reader may also see an obvious alternative. Explain the specific condition under which it fails, what it costs, or what information it would require. If a solution is viable but trades away another property, describe the tradeoff.

### Equations and objectives

Equations carry the mechanism, prose carries the reason. After each key equation, explain what it means or why it works. Point to the term that changes the behavior, the circumstances in which it becomes active and the prediction a reader can check in [the results](experiments.md). Explain what is optimized, what is held fixed and what the method needs at inference time.

> “Our optimization process takes as input a video sequence and a collection of noisy correspondence predictions … as guidance, and generates a complete, globally consistent motion estimate for the entire video.” (OmniMotion)

### Explaining a change to an existing method

Give the reader enough of the old computation to locate the change. An unchanged part can be as informative as the new one.

> “Unlike prior RLHF methods, which learn a reward and then optimize it via RL, our approach bypasses the reward modeling step …” (DPO)
> “Aside from cone-tracing and IPE features, mip-NeRF behaves similarly to NeRF …” (Mip-NeRF, stating what does not change)

When writing about an adaptation, identify the unchanged part of the source method, the minimum interface change needed in the target task and the design choice whose effect is still in question. Point to the [comparison](experiments.md#transfer-and-adaptation) that separates them.

Use the method name as subject for what the method does, and “we” for choices made by the authors. Put a coordinate transform, normalization or parameter near the operation if it changes the meaning of the output. Layer counts, iteration schedules and other settings a reader needs when running the method can be collected in Implementation Details at the end of the method, in the experimental setup or in the appendix.

## Different section shapes in published papers

Derived from the section structure of 55 award papers (42 with a cleanly parsed method and experiments section) and a close reading of the method sections of 14 of them (DreamBooth, pixelSplat, Mip-Splatting, VGGT, Mip-NeRF, Swin, OmniMotion, DPO, IPG, NWM, DynIBaR, Imagen, MegaSaM, EPro-PnP). Quotes are verbatim and shown for structure only.

| Observation | Value |
|---|---|
| Length | median ~1,700 words, about as long as the experiments (~1,500) |
| Preliminaries / background section before the method | 12 / 42 papers (when the method modifies a known model: 3DGS, NeRF, RLHF, diffusion) |
| Method section title | named after the method or idea in 23 / 42 (“Mip Gaussian Splatting”, “Image-conditioned 3D Gaussian Inference”); generic “Method/Approach” in 12 / 42 |
| Number of method sections | usually one, with 2–4 subsections; some split representation and optimization (OmniMotion) or formulation and algorithm |
| Implementation details | in the experiments setup (13 / 42) or the appendix; almost never inside the method (2 / 42) |
| Analysis section between method and experiments | when the method has a theoretical reading (DPO “Theoretical Analysis”, Mip-Splatting “Sensitivity to Sampling Rate” before the method) |

For a short pipeline, an overview followed by the components may be enough. When readers need the base model, the training objective and a theoretical comparison, the larger outline below shows where these might fit.

```text
\section{<Method name or idea>}            % goal, input → output, components, Fig. 2
\subsection{Preliminaries}                 % base model + notation (if modifying one)
\subsection{<Component 1>}                 % need → mechanism (Eq.) → property
\subsection{<Component 2>}                 % often answers a side effect of component 1
\subsection{Training and inference}        % objective, optimization, inference
\subsection{Discussion} (optional)         % relation to prior mechanisms / theory
```

## How to Check Whether Method is Easy to Understand

`Check method clarity from three levels: writing logic, paragraph writing, and sentence writing.`

### 1) Logic-level check

1. After finishing the paper, summarize the Method writing logic again.
2. Check whether this summarized logic is smooth and easy to follow.

### 2) Paragraph-level check

1. The first sentence of each paragraph should make readers immediately understand what this paragraph is about.
2. One paragraph should clearly deliver one message.

### 3) Sentence-level check

1. Carefully check whether the **motivation** of each sentence is explicit. Keep one thing clear to readers at all times: **why this sentence content is needed**.
2. Carefully check sentence-to-sentence flow.
3. Carefully check term consistency and avoid changing key terms back and forth.

## Example Bank

- [Planning and writing the method section](examples/method-examples.md)
- [Explaining a module](examples/method-modules.md)
- [Example of the three elements](examples/method-three-elements.md)

For shorter passages, use [the corpus](corpus/README.md) with `method.setup`, `method.problem-to-design`, `method.reformulate`, `method.intuition`, `method.clarify` or `method.tradeoff`.
