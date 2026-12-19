# Innovation sub-patterns

The 31 clusters were induced with HDBSCAN (minimum cluster size 10) on embeddings of four abstract fields using text-embedding-3-large. Counts cover the 989 clustered papers. The [main index](../ideation-patterns/overview.md) describes the broader moves.

Read the condition that distinguishes nearby tactics. Borrow a tactic when its inputs are available and the move addresses the limitation. If it introduces a new claim or changes the question, stay with the broader pattern. The full cards include the tradeoffs and failure modes.

| Parent pattern | When to open the card | Papers |
|---|---|---:|
| [Audit and Pivot an Assumption](../ideation-patterns/assumption_audit_and_pivot.md) | [C01 · Test where a safety or provenance property is actually enforced](C01.md) | 48 |
| [Audit and Pivot an Assumption](../ideation-patterns/assumption_audit_and_pivot.md) | [C05 · Recover hidden structure under an alternative identifiability condition](C05.md) | 50 |
| [Audit and Pivot an Assumption](../ideation-patterns/assumption_audit_and_pivot.md) | [C11 · Reconsider the criterion that drives selection or stopping under a budget](C11.md) | 33 |
| [Audit and Pivot an Assumption](../ideation-patterns/assumption_audit_and_pivot.md) | [C19 · Weaken a distributional assumption behind a statistical guarantee](C19.md) | 13 |
| [Audit and Pivot an Assumption](../ideation-patterns/assumption_audit_and_pivot.md) | [C28 · Revisit a structural assumption in distributed optimization](C28.md) | 16 |
| [Audit and Pivot an Assumption](../ideation-patterns/assumption_audit_and_pivot.md) | [C29 · Reconsider the assumptions or target of a convergence guarantee](C29.md) | 21 |
| [Substitute the Operator or Representation](../ideation-patterns/architectural_operator_substitution.md) | [C09 · Route a costly computation through a compact intermediate representation](C09.md) | 21 |
| [Substitute the Operator or Representation](../ideation-patterns/architectural_operator_substitution.md) | [C12 · Replace or relocate an operator in a multistage architecture](C12.md) | 18 |
| [Substitute the Operator or Representation](../ideation-patterns/architectural_operator_substitution.md) | [C14 · Replace dense pairwise interactions while retaining their essential property](C14.md) | 50 |
| [Substitute the Operator or Representation](../ideation-patterns/architectural_operator_substitution.md) | [C30 · Replace a costly curvature computation in training or scoring](C30.md) | 20 |
| [Liberate a Fixed Generative Component](../ideation-patterns/generative_process_redesign.md) | [C15 · Change the geometric representation that restricts a generator](C15.md) | 34 |
| [Liberate a Fixed Generative Component](../ideation-patterns/generative_process_redesign.md) | [C23 · Redesign the initialization or trajectory of an iterative generator](C23.md) | 14 |
| [Liberate a Fixed Generative Component](../ideation-patterns/generative_process_redesign.md) | [C24 · Change the conditioning path or the space in which generation operates](C24.md) | 46 |
| [Design a Confound-Isolating Diagnostic](../ideation-patterns/controlled_diagnostic_design.md) | [C02 · Vary a suspected shortcut independently of the property being measured](C02.md) | 86 |
| [Unify Heterogeneous Inputs into One Space](../ideation-patterns/unify_into_shared_representation.md) | [C18 · Construct a missing interface between a new modality and a proven model](C18.md) | 82 |
| [Reframe as a Solvable Object](../ideation-patterns/reframe_as_solvable_object.md) | [C00 · Attribute a prediction or quantify uncertainty for a fixed model or dataset](C00.md) | 46 |
| [Reframe as a Solvable Object](../ideation-patterns/reframe_as_solvable_object.md) | [C21 · Recast sequential decisions when rewards or demonstrations are missing](C21.md) | 16 |
| [Reframe as a Solvable Object](../ideation-patterns/reframe_as_solvable_object.md) | [C27 · Recast the target as an equilibrium among interacting decision makers](C27.md) | 17 |
| [Manufacture the Supervisory Signal](../ideation-patterns/self_supervised_signal_engineering.md) | [C07 · Use an internal signal to adapt a trained model without source labels](C07.md) | 22 |
| [Manufacture the Supervisory Signal](../ideation-patterns/self_supervised_signal_engineering.md) | [C08 · Generate and filter data to repair missing coverage or unreliable labels](C08.md) | 25 |
| [Manufacture the Supervisory Signal](../ideation-patterns/self_supervised_signal_engineering.md) | [C26 · Turn comparisons or quality signals into a learning objective](C26.md) | 19 |
| [Encode Structure by Construction](../ideation-patterns/structural_prior_encoding.md) | [C13 · Build known connectivity or relational structure into the computation](C13.md) | 17 |
| [Encode Structure by Construction](../ideation-patterns/structural_prior_encoding.md) | [C16 · Build a known symmetry into the representation or operator](C16.md) | 28 |
| [Encode Structure by Construction](../ideation-patterns/structural_prior_encoding.md) | [C20 · Build a known forward process into generation or recovery](C20.md) | 16 |
| [Prove Equivalence to Unify](../ideation-patterns/algebraic_equivalence_unification.md) | [C06 · Show when different probabilistic objectives lead to the same estimator](C06.md) | 59 |
| [Decompose for Differentiated Treatment](../ideation-patterns/heterogeneous_decomposition.md) | [C04 · Treat components differently when a small subset carries most of the signal](C04.md) | 47 |
| [Decompose and Delegate to Solvers](../ideation-patterns/decompose_and_delegate.md) | [C25 · Pass a well-defined subproblem to a solver whose output can be checked](C25.md) | 42 |
| [Relax Discrete Search to Continuous](../ideation-patterns/relax_discrete_search_to_continuous.md) | [C22 · Learn a shared relaxation of repeated discrete design choices](C22.md) | 35 |
| [Adapt by Conditioning, Not Retraining](../ideation-patterns/adapt_via_conditioning.md) | [C03 · Express a family of tasks through shared context at inference time](C03.md) | 18 |
| [Characterize a Limit, Then Surpass It](../ideation-patterns/characterize_limit_then_surpass.md) | [C10 · Recover structural information lost by local or iterative procedures](C10.md) | 15 |
| [Design a Property-Targeting Pretext Objective](../ideation-patterns/targeted_self_supervised_objective.md) | [C17 · Choose training pairs or views that encode a desired geometric relation](C17.md) | 15 |
