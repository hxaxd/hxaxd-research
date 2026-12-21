# ICLR 2025 — AFlow

[AFlow: Automating Agentic Workflow Generation](https://proceedings.iclr.cc/paper_files/paper/2025/file/5492ecbce4439401798dcd2c90be94cd-Paper-Conference.pdf) · [Compare the three introductions](../paper-outlines.md)

AFlow tackles an established task, designing agentic workflows. The reader needs to understand the change in representation and search strategy. A short statement of the goal leaves room to explain both.

## Reading the introduction

### The transition inside the opening paragraph

> "Large Language Models (LLMs) have emerged as powerful tools for solving complex tasks across various domains, including code generation, data analysis, decision-making, and question answering... However, the rapid advancement of LLMs heavily relies on manually designed agentic workflows – structured sequences of LLM invocations accompanied by detailed instructions. Designing and refining these workflows requires significant human effort, which limits the scalability and adaptability of LLMs to new, complex domains and hinders their ability to transfer skills across diverse tasks."

The opening credits the capabilities of language models. The latter part of the same paragraph shows how much those capabilities can depend on a manually designed workflow. The time and effort required to design one become a barrier to scaling the approach.

### Where automation still depends on people

> Recent efforts have focused on automating the discovery of effective agentic workflows to reduce the reliance on human intervention (Khattab et al., 2024; Yüksekg önül et al., 2024; Liu et al., 2023; Hu et al., 2024). Despite these advancements, full automation has not been achieved. For instance, Khattab et al. (2024) require manual workflow setup before automated prompt optimization. Similarly, methods proposed by Yüksekg önül et al. (2024) and Zhuge et al. (2024) fail to capture the full diversity of workflows necessary for a wide range of tasks (Yu et al., 2023; Yang et al., 2024b; Sun et al., 2023), as their optimization objectives struggle to represent the breadth of possible workflows.

The first comparison narrows the apparently broad problem of automation. Existing approaches still require significant human intervention or fail to cover enough possible workflow structures. A reader can now judge a representation by what it can express.

### Why code alone does not settle the question

> The inability to effectively model diverse workflow structures within these automated systems limits their utility and impact. ADAS (Hu et al., 2024) represents workflows using code, achieving a relatively complete representation. However, due to the efficiency limitations of its linear heuristic search algorithm, ADAS struggles to generate effective workflows within a limited number of iterations.

A code-based representation such as ADAS addresses part of the first difficulty. Linear heuristic search can still be inefficient and fail to find a good workflow within the available iterations. That residual problem justifies a second technical decision. Stopping after the difficulty of representing workflows would leave the choice of search algorithm unexplained.

### Two questions raised by the idea

Treat workflow design as an optimization problem over code. How can the search space express the range of workflows worth considering? How can the search find good candidates in that space within a small iteration budget?

A useful analogy when drafting is the search over operators in architecture design. Here the analogy helps a reader distinguish the space of programs from the strategy for navigating it. The actual argument still depends on the choices and feedback available for workflows.

### A mechanism that serves more than one purpose

> **To address these challenges**, we propose AFlow, a Monte Carlo Tree Search (MCTS)-based framework designed to systematically explore and discover optimal agentic workflows. **AFlow represents workflows as flexible nodes connected by code-based edges, which encapsulate possible relationships such as logical flows, conditions, and dependencies.** These edges allow the workflow to be modeled as a graph or network, offering a powerful structure for capturing complex interactions between LLM invocations. **To enhance the search process and improve efficiency, AFlow introduces a novel concept of operators — predefined, reusable combinations of nodes representing common agentic operations (e.g., Ensemble, Review & Revise).** These operators serve as foundational building blocks for constructing workflows and are integrated into the search space, ensuring that the exploration process leverages known patterns of effective agentic operations. **AFlow** employs the MCTS algorithm to navigate this infinite search space. The framework's workflow optimization process incorporates several key innovations: a soft mixed-probability selection mechanism for node exploration, LLM-driven node expansion to introduce new possibilities, execution evaluation to assess workflow performance, and backpropagation of experience to refine future search iterations.

In the overview, Monte Carlo tree search addresses both the speed of discovery and the quality of workflows found. The two motivations converge on one technical idea. Read the sentences about search after the explanation of the space it operates on.

### What the authors separate in their contribution list

> **We make the following key contributions:** **(1) Problem Formulation:** We formalize the workflow optimization problem, generalizing prior approaches as specific cases. This provides a unified framework for future research at both the node and workflow optimization levels. **(2) AFLOW:** We introduce AFLOW, an MCTS-based method that automatically discovers effective workflows across multiple domains with minimal human intervention. **(3) Extensive Evaluation:** We evaluate AFLOW on six benchmark datasets: HumanEval, MBPP, MATH, GSM8K, HotPotQA, and DROP. AFLOW outperforms manually designed methods by 5.7% and surpasses existing automated approaches by 19.5%. Notably, workflows generated by AFlow enable smaller LLMs to outperform larger models, offering better cost-performance efficiency, with significant implications for real-world applications.

Follow the movement from problem formulation through the algorithm to its evaluation. The boundaries of the contribution list differ from those of the opening comparison. Read the items again after looking at Figures 2 and 3.

## Reading the figures with the text

### Figure 2. Nodes, operators and edges

Use this figure when the reader needs to understand how the space of candidate programs is structured.

![Figure 2. Nodes, operators and edges](../../../research-figures/images/aflow_components.png)

### Figure 3. Workflow search

Follow the three parts of the overview together. The representation defines the search space, the search transforms candidates and the last panel shows the resulting workflow.

![Figure 3. Workflow search](../../../research-figures/images/aflow_solution_overview.png)

[Introduction guide](../../introduction.md) · [Planning the argument](../../REFERENCE.md#从问题到贡献)
