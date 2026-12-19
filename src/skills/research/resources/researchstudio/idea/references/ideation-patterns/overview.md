# Innovation patterns

Start with the limitation that remains after the closest prior work. What would actually resolve it: a construction, a measurement, an explanation, or a proof? Compare moves that could deliver that result even if their names come from different fields. Read the definition, operational signature and applicability below before opening a full card.

The 15 families summarize 31 clusters containing 989 of the 1,891 papers with usable signatures in the 1,947-paper corpus. The counts describe the clustered subset. If no move addresses the limitation, develop the idea in its own terms.

| Pattern card | Operational cue | Papers | [Tactics](../ideation-sub-patterns/overview.md) |
|---|---|---:|---|
| [Audit and Pivot an Assumption](assumption_audit_and_pivot.md) | Audit the load-bearing assumption and pivot | 181 | [C01](../ideation-sub-patterns/C01.md), [C05](../ideation-sub-patterns/C05.md), [C11](../ideation-sub-patterns/C11.md), [C19](../ideation-sub-patterns/C19.md), [C28](../ideation-sub-patterns/C28.md), [C29](../ideation-sub-patterns/C29.md) |
| [Substitute the Operator or Representation](architectural_operator_substitution.md) | Substitute the operator or representation | 109 | [C09](../ideation-sub-patterns/C09.md), [C12](../ideation-sub-patterns/C12.md), [C14](../ideation-sub-patterns/C14.md), [C30](../ideation-sub-patterns/C30.md) |
| [Liberate a Fixed Generative Component](generative_process_redesign.md) | Liberate a fixed generative component | 94 | [C15](../ideation-sub-patterns/C15.md), [C23](../ideation-sub-patterns/C23.md), [C24](../ideation-sub-patterns/C24.md) |
| [Design a Confound-Isolating Diagnostic](controlled_diagnostic_design.md) | Design a confound-isolating diagnostic | 86 | [C02](../ideation-sub-patterns/C02.md) |
| [Unify Heterogeneous Inputs into One Space](unify_into_shared_representation.md) | Unify heterogeneous inputs in one space | 82 | [C18](../ideation-sub-patterns/C18.md) |
| [Reframe as a Solvable Object](reframe_as_solvable_object.md) | Reformulate the unsolved as a solvable object | 79 | [C00](../ideation-sub-patterns/C00.md), [C21](../ideation-sub-patterns/C21.md), [C27](../ideation-sub-patterns/C27.md) |
| [Manufacture the Supervisory Signal](self_supervised_signal_engineering.md) | Manufacture the supervisory signal | 66 | [C07](../ideation-sub-patterns/C07.md), [C08](../ideation-sub-patterns/C08.md), [C26](../ideation-sub-patterns/C26.md) |
| [Encode Structure by Construction](structural_prior_encoding.md) | Encode structure by construction | 61 | [C13](../ideation-sub-patterns/C13.md), [C16](../ideation-sub-patterns/C16.md), [C20](../ideation-sub-patterns/C20.md) |
| [Prove Equivalence to Unify](algebraic_equivalence_unification.md) | Prove equivalence to unify methods | 59 | [C06](../ideation-sub-patterns/C06.md) |
| [Decompose for Differentiated Treatment](heterogeneous_decomposition.md) | Decompose heterogeneity for differentiated treatment | 47 | [C04](../ideation-sub-patterns/C04.md) |
| [Decompose and Delegate to Solvers](decompose_and_delegate.md) | Decompose and delegate to solvers | 42 | [C25](../ideation-sub-patterns/C25.md) |
| [Relax Discrete Search to Continuous](relax_discrete_search_to_continuous.md) | Relax discrete search to continuous | 35 | [C22](../ideation-sub-patterns/C22.md) |
| [Adapt by Conditioning, Not Retraining](adapt_via_conditioning.md) | Adapt by conditioning, not retraining | 18 | [C03](../ideation-sub-patterns/C03.md) |
| [Characterize a Limit, Then Surpass It](characterize_limit_then_surpass.md) | Characterize the limit, then surpass it | 15 | [C10](../ideation-sub-patterns/C10.md) |
| [Design a Property-Targeting Pretext Objective](targeted_self_supervised_objective.md) | Design a property-targeting pretext objective | 15 | [C17](../ideation-sub-patterns/C17.md) |

## Using the cards

- To [identify a move in prior work](../pattern-summary-rubric.md), separate the part that produces the result from the tools used to evaluate it. A paper can instantiate a pattern and still leave the central problem open.
- Compare the full card's success conditions with the proposed mechanism. Use the failure modes to look for an alternative explanation. The examples and reviewer reactions belong to the source corpus.
- Combine moves when an output of one enables the next. [Observed pairs](companion-combos.md) suggest possibilities. [Composition risks](../anti-patterns.md) flag contributions whose effects may be hard to separate.

---

### Audit and Pivot an Assumption (`assumption_audit_and_pivot`) — _Audit the load-bearing assumption and pivot_

**Definition**. Locate the load-bearing implicit assumption a result, guarantee, or defense rests on, then pivot on it: relax it to a weaker condition and re-prove (extending the guarantee), or violate it with a constructed counterexample/exploit (breaking the system or unlocking new behavior).

**Operational signature**. identify the implicit assumption a result or defense rests on → relax it (weaker condition) or violate it (counterexample/exploit) → re-derive the guarantee or demonstrate the new behavior

**When to apply**. When a result's strength or a system's safety hinges on an assumption that real settings can weaken or that an adversary can violate.

---

### Substitute the Operator or Representation (`architectural_operator_substitution`) — _Substitute the operator or representation_

**Definition**. Replace or relocate a costly computational operator, primitive, or intermediate representation with a cheaper surrogate that provably preserves the essential property (expressivity, sensitivity bound, curvature spectrum), breaking a complexity or cost bottleneck.

**Operational signature**. identify an expensive operator or representation → substitute a cheaper surrogate → prove it preserves the essential property (expressivity, sensitivity, curvature)

**When to apply**. When a cost/complexity bottleneck comes from an operator or representation that can be cheaply approximated without losing what matters.

---

### Liberate a Fixed Generative Component (`generative_process_redesign`) — _Liberate a fixed generative component_

**Definition**. Recognize a conventionally-fixed component of an iterative or staged generative procedure (the uninformative prior, fixed endpoints, unimodal step distribution, latent space, intermediate representation, or conditioning granularity) as a free design variable, and redesign it for quality or efficiency.

**Operational signature**. identify a conventionally-fixed component of an iterative/staged procedure → treat it as a free design variable → redesign it to gain quality or efficiency

**When to apply**. When an iterative or generative pipeline inherits a default design choice that was never the actual constraint.

---

### Design a Confound-Isolating Diagnostic (`controlled_diagnostic_design`) — _Design a confound-isolating diagnostic_

**Definition**. Build an evaluation instrument that holds confounds fixed (source capability, retrieval shortcuts, surface form) or systematically varies a hidden axis, isolating it so the measurement reflects the true property rather than an artifact.

**Operational signature**. identify a confound inflating a measurement → construct controlled instances that isolate it → measure the true property versus the artifact

**When to apply**. When reported performance may reflect a confound or shortcut rather than the capability you intend to measure.

---

### Unify Heterogeneous Inputs into One Space (`unify_into_shared_representation`) — _Unify heterogeneous inputs in one space_

**Definition**. Map heterogeneous modalities or tasks into a single shared representation space, vocabulary, or generative objective, replacing bespoke per-modality pipelines with one uniform model.

**Operational signature**. identify heterogeneous inputs/tasks → map them into one shared representation/vocabulary/objective → process them with a single uniform model

**When to apply**. When multiple modalities or tasks are handled by separate bespoke pipelines that a shared substrate could subsume.

---

### Reframe as a Solvable Object (`reframe_as_solvable_object`) — _Reformulate the unsolved as a solvable object_

**Definition**. Recast an intractable problem as a different, well-studied mathematical object — combinatorial selection, an optimization/constraint program, a game/equilibrium, or a supervised-relabeling problem — so that existing solvers and guarantees apply.

**Operational signature**. identify an intractable problem → recast it as a well-studied object (subset selection, game, constraint, supervised relabeling) → solve with that object's existing machinery

**When to apply**. When the native formulation is intractable but isomorphic to a problem class with mature solvers or guarantees.

---

### Manufacture the Supervisory Signal (`self_supervised_signal_engineering`) — _Manufacture the supervisory signal_

**Definition**. In the absence of ground-truth labels, derive the training or adaptation signal from the model itself — its output entropy/uncertainty, pseudo-labels, internal-state agreement, self-generated preferences, or generated-and-filtered synthetic samples.

**Operational signature**. identify missing ground-truth supervision → derive a signal from the model's own outputs/uncertainty/generated samples → train or adapt on that manufactured signal

**When to apply**. When ground-truth labels are scarce or unavailable but the model (or a generator) can produce a usable proxy signal.

---

### Encode Structure by Construction (`structural_prior_encoding`) — _Encode structure by construction_

**Definition**. Bake a known invariant or structure of the problem — a symmetry group, relational topology, geometric manifold, or physical forward model — directly into the model's operators or representation so it is satisfied by construction rather than relearned from data.

**Operational signature**. identify a known invariant/structure of the problem → encode it directly into the operator or representation → guarantee it is satisfied by construction

**When to apply**. When the problem carries a known symmetry, topology, or physical law that a generic model would have to relearn from data.

---

### Prove Equivalence to Unify (`algebraic_equivalence_unification`) — _Prove equivalence to unify methods_

**Definition**. Establish an algebraic equivalence showing that distinct procedures, or a family of seemingly different objectives, are the same thing — collapsing a multi-stage pipeline into one stage or unifying heuristics under a single principled form.

**Operational signature**. identify distinct procedures/objectives → prove an algebraic equivalence between them → collapse the stages or unify them into one principled form

**When to apply**. When two procedures or a family of heuristics look different but you suspect they optimize the same thing.

---

### Decompose for Differentiated Treatment (`heterogeneous_decomposition`) — _Decompose heterogeneity for differentiated treatment_

**Definition**. Partition a resource (parameters, error terms, conditioning signals, corruption modes) into components with systematically different properties, then apply a treatment tailored to each rather than a single uniform operation.

**Operational signature**. identify a resource with heterogeneous components → partition it by a discriminating property → apply a tailored operation to each partition

**When to apply**. When a uniform treatment is suboptimal because the resource's components have systematically different properties.

---

### Decompose and Delegate to Solvers (`decompose_and_delegate`) — _Decompose and delegate to solvers_

**Definition**. Split a monolithic task into sub-problems and route each to the best-suited solver — delegating structured/symbolic reasoning to sound external solvers while the learned model handles extraction, enrichment, and interfacing via structured intermediate artifacts.

**Operational signature**. identify a monolithic task → decompose it into sub-problems → route each to the best-suited (learned or symbolic/external) solver via structured intermediate artifacts

**When to apply**. When part of a task is better handled by a sound external/symbolic solver than by an end-to-end learned model.

---

### Relax Discrete Search to Continuous (`relax_discrete_search_to_continuous`) — _Relax discrete search to continuous_

**Definition**. Convert a combinatorial structural-search problem into a differentiable or amortized one — via continuous relaxation, learnable distributions over configurations, or learned configuration prediction — and optimize the structure jointly with the task objective.

**Operational signature**. identify a discrete structural search → relax it to a differentiable or amortized form → jointly optimize structure with the task objective

**When to apply**. When the design space is a combinatorial structure and exhaustive or nested search is prohibitively expensive.

---

### Adapt by Conditioning, Not Retraining (`adapt_via_conditioning`) — _Adapt by conditioning, not retraining_

**Definition**. Achieve task generalization by expressing each new task as conditioning — in-context examples, retrieved instances, goal specifications, or a unified task format — so the model solves it at inference without per-task parameter updates.

**Operational signature**. identify a new task → express it as conditioning (examples, retrieval, goals, unified format) → solve it at inference without parameter updates

**When to apply**. When you need broad task generalization but per-task training is costly or infeasible.

---

### Characterize a Limit, Then Surpass It (`characterize_limit_then_surpass`) — _Characterize the limit, then surpass it_

**Definition**. Formalize the exact distinguishability or expressivity limit of an established method class as a separation criterion, then construct an augmented operator proven to exceed that limit.

**Operational signature**. identify a method class's exact distinguishability/expressivity limit → formalize it as a separation criterion → construct an augmented operator that provably exceeds it

**When to apply**. When an established method class plateaus and you can pinpoint a structural property it provably cannot capture.

---

### Design a Property-Targeting Pretext Objective (`targeted_self_supervised_objective`) — _Design a property-targeting pretext objective_

**Definition**. Construct a label-free objective (e.g., continuous-label contrastive, hierarchical-ordering, masked prediction on normalized signals) whose minimization forces the representation to encode one specific targeted structural property rather than generic invariance.

**Operational signature**. identify a target structural property → design a label-free objective that only that property minimizes → train the representation to encode it

**When to apply**. When generic representation objectives fail to capture a specific attribute the downstream task depends on.

---
