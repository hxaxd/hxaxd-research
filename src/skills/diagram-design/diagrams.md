# 关系与过程图选型

先辨认图中最重要的一条关系。例如，同一套下单系统，模块如何连接可用架构图，一次下单中谁先调用谁可用时序图，订单何时允许取消可用状态图。若重点是每条路径上有多少订单，参见[数据图选型](charts.md)。

## 结构与依赖

| 想看出什么 | 已知关系与图形选择 | 容易混淆的地方 |
|---|---|---|
| 系统由什么组成，改造了哪里 | 组件和连接用[架构图](references/type-architecture.md)，两版拓扑用[架构差异图](references/type-architecture-delta.md)，按部门或阶段盘点存量系统用[现状图](references/type-it-state.md) | 对照图中保留可比节点的位置和名称，让增删与移位能分开读 |
| 谁包含谁，谁负责谁 | 范围包含用[嵌套图](references/type-nested.md)，单一父子归属用[树图](references/type-tree.md)，汇报和权责用[组织图](references/type-org-chart.md) | 多重依赖或回路很难用一棵树表示 |
| 哪些模块互相依赖，拆分会牵动谁 | 有向引用用[依赖图](references/type-dependency.md)，节点已有自然次序时用[弧线图](references/type-dependency.md#arc-diagram)找跨区连接 | 标明箭头指向调用方还是被调用方，弧高通常反映排列跨度 |
| 各层分别负责什么，服务实际跑在哪里 | 抽象层次用[分层图](references/type-layers.md)，区域、主机、实例和端口用[部署图](references/type-deployment.md) | 逻辑模块与运行实例可能是一对多 |
| 哪些对象有关联，落到代码或数据库是什么样 | 概念和基数用[实体关系图](references/type-er.md)，字段、键和约束用[数据库结构图](references/type-db-schema.md)，方法、继承和组合用[类图](references/type-uml-class.md) | 区分概念、存储和程序中的关系 |
| 各部件如何装配，场所如何分布 | 单个对象的部件用[轴测爆炸图](references/type-exploded.md)，房间、场地和设施用[轴测平面图](references/type-axonometric-plan.md) | 示意位置与按比例尺寸分开标注 |

## 行为、时序与协作

| 想看出什么 | 已知关系与图形选择 | 容易混淆的地方 |
|---|---|---|
| 接下来做什么，何时改走另一条路 | 简短顺序用[步骤图](references/type-steps.md)，条件分支用[流程图](references/type-flowchart.md)，结果反馈到起点用[循环图](references/type-loop.md) | 分支写触发条件，回路说明什么发生了变化 |
| 谁在何时发消息，对象怎样变更状态 | 参与方之间的消息用[时序图](references/type-sequence.md)，同一对象的状态、事件与转移条件用[状态图](references/type-state.md) | 一次执行轨迹只覆盖部分可能状态 |
| 工作怎样交接，用户在哪一步受阻 | 阶段与交付物用[过程图](references/type-process.md)，角色交接用[泳道图](references/type-swimlane.md)，用户体验用[旅程图](references/type-journey.md)，前台接触点和后台支撑用[服务蓝图](references/type-service-blueprint.md) | 标明用户看得见的部分，区分已观察到的体验与推测 |
| 哪些事件先发生，哪些任务并行或积压 | 事件时点用[时间线](references/type-timeline.md)，起止和依赖用[甘特图](references/type-gantt.md)，当前状态与阻塞用[看板](references/type-kanban.md) | 排列顺序、持续时间和当前快照各有不同含义 |
| 一个操作产生什么记录，后续如何读取 | 命令、事件与读模型用[事件建模图](references/type-event-modeling.md) | 区分意图、已发生的事实和据此推导的视图 |
| 哪些因素可能促成同一结果 | 已知现象和候选原因用[鱼骨图](references/type-fishbone.md)归类 | 备选解释与已经验证的因果关系应有区别 |
| 哪些能力优先建设，怎样分批交付 | 价值链与成熟度用[沃德利地图](references/type-wardley.md)，用户活动与发布切片用[故事地图](references/type-story-map.md)，需求到设计和测试的覆盖用[需求追踪图](references/type-requirement-traceability.md) | 依赖、成熟度、交付先后和覆盖关系分开读 |

## 专项关系

| 想看出什么 | 已知关系与图形选择 | 容易混淆的地方 |
|---|---|---|
| 数据从何而来，在哪一环被谁处理 | 数据源、核心平台和消费端用[平台集成图](references/type-dp-integration.md)，处理步骤与角色用[数据流图](references/type-data-flow.md)，容器集群中的端到端组件用[数据平台全景图](references/type-high-level.md) | 逻辑流向、处理职责与实际部署位置可以不同 |
| 数据在哪一层达到什么质量，谁能访问 | 逐层加工和质量用[数据分层架构图](references/type-medallion.md)，角色对资源的访问权用[权限矩阵](references/type-dp-security-matrix.md) | 区分可见性、读取和修改，未知权限单独标明 |
| 生物实体与过程如何关联 | 需要领域标准符号时参考[系统生物学图形表示法](references/type-sbgn.md) | 按所用符号体系区分实体、过程与关系 |

若核心在于排队瓶颈、两条规则在哪一步分歧、信任边界或等待与重试等行为，可补看[语义模式](references/semantic-patterns.md)。想比较构图时可浏览[示例图库](assets/index.html)。
