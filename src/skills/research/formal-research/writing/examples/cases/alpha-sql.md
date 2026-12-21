# ICML 2025 — Alpha-SQL

[Alpha-SQL: Zero-Shot Text-to-SQL using Monte Carlo Tree Search](https://openreview.net/pdf?id=kGg1ndttmI) · [Compare the three introductions](../paper-outlines.md)

The task is familiar. Alpha-SQL proposes a way to produce SQL from natural language. A sentence can establish the goal, leaving the introduction room to develop the mechanism. Compare [LEAD](lead.md), where defining the goal is itself a research contribution. The passages set off below are paired with the writing notes.

## Reading the introduction

### A task that already works in many cases

> "Text-to-SQL (a.k.a. NL2SQL) converts natural language queries into SQL, simplifying access to relational databases and enabling both lay and expert users to derive insights effectively."

Define the input, the output and who benefits. The opening establishes why access to relational data matters. The progress of large language models makes the remaining question more specific.

### The transition from progress to choices

> "Generally, these LLM-based Text-to-SQL methods fall into two categories: trained methods and zero-shot methods."

The transition gives the reader two plausible ways to solve the same problem. This is enough to organize the comparison.

### What training buys and what it costs

> "**Training LLMs for Text-to-SQL.** Pre-training or fine-tuning LLMs on task-specific datasets is a common approach to improving Text-to-SQL performance... While effective, this method requires extensive labeled datasets and significant computational resources for model training. Moreover, as newer and more powerful LLMs emerge, the training process must be repeated to maintain competitive performance, further increasing the cost and effort."

The authors identify the cost of training data and compute. A new base model can force the same fine-tuning effort all over again. That last consequence gives the reader a reason to consider a route that avoids training.

### Why going zero-shot still leaves a problem

> "**Zero-Shot LLMs for Text-to-SQL.** As an alternative, zero-shot Text-to-SQL methods... leverage the general knowledge encoded in LLMs to generate SQL queries without requiring task-specific fine-tuning... While this approach offers a practical and cost-effective solution, it faces a fundamental challenge. The key challenge in zero-shot Text-to-SQL is the difficulty of transferring and generalizing knowledge from pre-trained LLMs to the specific task of SQL generation..."

The second route answers the objection just raised. The authors can now locate the weakness within that route and examine its cause. Notice the change in the question. The first comparison justifies working without training. The second explains what has to change about zero-shot generation itself.

Two limitations carry the argument. Introducing another would distract from the decision to improve the second route. Both limitations can help motivate one idea. Counting the limitations tells the writer very little about how many methods or contributions the paper will need.

### How the idea enters the method

> **Based on this idea,** Alpha-SQL leverages a Monte Carlo Tree Search (MCTS) framework (Coulom, 2006; Xie et al., 2024) to generate and explore SQL construction actions dynamically. To facilitate efficient and effective search within the MCTS framework, we introduce the following novel techniques. **First**, to enhance reasoning capabilities during the search process, we propose the LLM-as-Action-Model, which invokes an LLM as the reasoning action model in the MCTS framework to generate step-by-step reasoning (i.e., Chain-of-Thought) after each action taken. This reasoning is stored in each node alongside the partial state, enabling Alpha-SQL to maintain context and track the LLM's thought process throughout the SQL construction process. **This ensures that each SQL construction action is both context-aware and aligned with the overall reasoning path, which can guide the search toward more promising SQL queries.** **Second**, to ensure accurate and efficient query generation during the MCTS search process, we introduce a self-supervised reward function to evaluate the quality of candidate SQL queries. Specifically, for each reasoning path, Alpha-SQL generates multiple candidate SQL queries using high-temperature sampling, filters out invalid queries, and computes a self-consistency score by comparing the execution results of the sampled queries with those of the predicted SQL. **This helps prioritize promising paths and refines the exploration process.** Finally, Alpha-SQL calculates the self-consistency scores of all candidate SQL queries and selects the SQL with the highest score as the final output.

The notes single out the opening “The key idea of Alpha-SQL is to…” as a direct bridge into the mechanism. The short introduction folds the core idea and technical novelty into the method overview. There is no separate list of technical challenges. Instead, readers see what is hard while learning how the search works. The model proposes reasoning actions in context. The search also needs to decide which candidates to prefer, which motivates the execution-based self-consistency signal.

For a draft about a similar mechanism, ask what makes the space of candidates difficult to explore and what feedback is available without training a critic. The answers can motivate successive design choices even if the paper never gives these questions headings.

### An ending that combines the framework and its evidence

> **In summary**, Alpha-SQL is a fine-tuning-free, plug-and-play Text-to-SQL framework that enhances small open-source LLMs for Text-to-SQL tasks. As shown in Figure 1, it can integrate and boost existing LLMs without fine-tuning on Text-to-SQL datasets. Extensive experiments show Alpha-SQL's strong performance, achieving 69.7% execution accuracy on the BIRD development set, significantly outperforming existing zero-shot methods. Ablation studies confirm the effectiveness of our reasoning actions, and performance improves with more MCTS rollouts.

The ending combines a summary of the framework with the empirical result. There is no separate numbered contribution list. A writer who needed a list could distinguish the overall framework, the search procedure and language model as action model, and the evaluation. That is one way to unpack the paragraph for revision.

## Reading the figures with the text

### Figure 1. Performance teaser

The early comparison lets a reader see the size of the improvement before learning the details of the search.

![Figure 1. Performance teaser](../../../research-figures/images/performance_teaser_example.png)

### Figure 3. Method overview

Trace the search, the action space and the final SQL selection in the order in which the method paragraph introduces them.

![Figure 3. Method overview](../../../research-figures/images/alpha_sql_solution_overview.png)

[Introduction guide](../../introduction.md) · [Planning the argument](../../REFERENCE.md#从问题到贡献)
