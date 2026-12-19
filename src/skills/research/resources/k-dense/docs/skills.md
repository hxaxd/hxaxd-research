# 通用科研工具

按当前任务选读手册。直接点工具名，或在科研目录运行 `node skill-search.mjs` 浏览。命令后加工具名、中文用途或英文关键词可以筛选，多词用空格隔开。

## 算力与作业

- [get-available-resources](../skills/get-available-resources/REFERENCE.md) 检查可用算力、CPU 核数、内存、磁盘和 GPU 配额，识别作业限制。
- [optimize-for-gpu](../skills/optimize-for-gpu/REFERENCE.md) 定位 Python 科学计算的性能瓶颈，评估 NVIDIA GPU 加速与数据传输开销。
- [modal](../skills/modal/REFERENCE.md) 用云端 GPU 运行 Python 任务，按需部署模型服务。
- [nextflow](../skills/nextflow/REFERENCE.md) 编排多步骤计算工作流和批量作业，处理任务依赖、缓存和断点续跑。

## 数据管理与处理

- [datalad](../skills/datalad/REFERENCE.md) 用 Git 和 git-annex 做大型数据集的版本管理，按需取文件、重跑处理步骤。
- [zarr-python](../skills/zarr-python/REFERENCE.md) 把多维数组分块存储，按区域读取本地或云端数据。
- [polars](../skills/polars/REFERENCE.md) 做表格数据清洗、连接和聚合，按列处理 CSV、Parquet 或迁移 pandas 代码。
- [dask](../skills/dask/REFERENCE.md) 对超出内存的大数组和大表做并行计算，或把任务扩展到分布式集群。
- [vaex](../skills/vaex/REFERENCE.md) 对磁盘上的大表做惰性筛选、分箱统计和交互式探索。

## 模型与训练

- [hugging-science](../skills/hugging-science/REFERENCE.md) 找科学数据集、预训练模型、方法说明和可运行演示，比较可复用的资源。
- [scikit-learn](../skills/scikit-learn/REFERENCE.md) 搭建分类、回归或聚类的机器学习基线，组合预处理、交叉验证和超参数搜索。
- [pytorch-lightning](../skills/pytorch-lightning/REFERENCE.md) 组织 PyTorch 深度学习任务的多卡训练、验证与检查点恢复。
- [transformers](../skills/transformers/REFERENCE.md) 加载 Hugging Face 模型，进行文本、图像和多模态推理或微调。
- [torch-geometric](../skills/torch-geometric/REFERENCE.md) 用图神经网络做节点分类、链接预测和图分类。
- [shap](../skills/shap/REFERENCE.md) 做模型解释，比较各特征对单个样本预测和全局输出的贡献。
- [umap-learn](../skills/umap-learn/REFERENCE.md) 用非线性降维将高维表示可视化，或为近邻分析和聚类做准备。
- [stable-baselines3](../skills/stable-baselines3/REFERENCE.md) 训练和评估单智能体强化学习基线，接入自定义 Gymnasium 环境。
- [pufferlib](../skills/pufferlib/REFERENCE.md) 为强化学习组织并行环境、向量化采样和高吞吐训练。

## 统计、时序与优化

- [statsmodels](../skills/statsmodels/REFERENCE.md) 做回归分析，拟合混合效应或时间序列模型，检查残差和估计误差。
- [pymc](../skills/pymc/REFERENCE.md) 构建贝叶斯模型与层次模型，做后验采样、诊断和预测检查。
- [scikit-survival](../skills/scikit-survival/REFERENCE.md) 做生存分析，比较存在删失或竞争风险时的预测模型。
- [aeon](../skills/aeon/REFERENCE.md) 对时间序列做分类、回归、聚类、预测和异常检测。
- [timesfm-forecasting](../skills/timesfm-forecasting/REFERENCE.md) 用预训练的 TimesFM 模型做零样本时间序列预测和分位数预测。
- [pymoo](../skills/pymoo/REFERENCE.md) 求解带约束的单目标或多目标优化问题，分析目标之间的取舍。

## 绘图、网络与数值计算

- [matplotlib](../skills/matplotlib/REFERENCE.md) 科研绘图时精细控制坐标轴、图层、标注、子图布局和图表导出。
- [seaborn](../skills/seaborn/REFERENCE.md) 做统计绘图，按变量和分组比较分布、类别差异和统计关系。
- [networkx](../skills/networkx/REFERENCE.md) 做复杂网络分析，求最短路径、连通性、中心性和社区结构。
- [sympy](../skills/sympy/REFERENCE.md) 做符号推导、方程求解、微积分和精确矩阵运算。
- [matlab](../skills/matlab/REFERENCE.md) 用 MATLAB 或 GNU Octave 处理数值计算、数组、表格和已有脚本。
- [simpy](../skills/simpy/REFERENCE.md) 用离散事件仿真研究排队、资源争用、任务调度和系统吞吐。
