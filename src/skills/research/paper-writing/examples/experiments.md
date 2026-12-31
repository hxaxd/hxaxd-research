# Reading and writing experimental results

## Comparison without a direct baseline

Use strong, recent alternatives when the task has them. For a new task, a variant can isolate the capability that existing methods lack. Identify the change that makes the comparison possible.

![Comparison through variants](../images/对比实验表示例.png)

## Ablation tables

The first three layouts let readers compare the main contributions and the roles of important components. Compare what stays available in each row before attributing a change to an individual component.

![Main contributions in one table](../images/消融实验总表-1.png)

![A second layout for the main ablations](../images/消融实验总表-2.png)

![Component-level comparison](../images/消融实验模块表.png)

When the uncertainty lies inside a module, keep the rest of the design fixed and let the rows express that choice.

![A choice within a component](../images/消融实验设计选择表.png)

## Result passages

The following English renderings reproduce the reasoning and numerical comparisons of the annotated examples. Table numbers and bracketed references belong to the respective papers.

### From a strong result to its technical meaning

[DUSt3R](https://openaccess.thecvf.com/content/CVPR2024/html/Wang_DUSt3R_Geometric_3D_Vision_Made_Easy_CVPR_2024_paper.html) compares a by-product of reconstruction with methods specifically built for matching. That comparison explains why the result is informative.

Table 1 compares the methods on the Map-free visual relocalization test set. DUSt3R outperforms the earlier methods, sometimes by a large margin. Its median translation error is below one meter, compared with roughly 1.5 to 2.5 meters for the others. At a reprojection error threshold of 90 pixels, precision exceeds 50% and the area under the curve approaches 70%. It also exceeds most alternatives including RoMa [28], which uses powerful pretrained DINOv2 features [62].

The results suggest that DUSt3R produces more robust pixel correspondences than dedicated matching methods, even though correspondences are one of several by-products of reconstruction.

### From an ablation to a visible change and a technical explanation

[ManhattanSDF](https://openaccess.thecvf.com/content/CVPR2022/html/Guo_Neural_3D_Scene_Reconstruction_With_the_Manhattan-World_Assumption_CVPR_2022_paper.html) reports a case in which two metrics move in opposite directions. Looking at the associated regions in the figure gives a reason to study the next design.

We evaluated five configurations on ScanNet. VolSDF uses image supervision alone. VolSDF-D adds the depth supervision of Sec. 3.1. VolSDF-D-G adds the normal loss L_geo of Sec. 3.2 to VolSDF-D. VolSDF-D-S instead adds 3D semantic learning to VolSDF-D. The full method adds 3D semantic learning to VolSDF-D-G and replaces the normal loss with the joint loss L_joint of Sec. 3.3. Table 1 gives the quantitative results and Fig. 4 shows the reconstructions.

Comparing VolSDF with VolSDF-D, supervision from estimated sparse depth maps increases precision by 0.095 and recall by 0.061. Both planar and nonplanar regions improve in Fig. 4, although the reconstruction remains noisy and incomplete. This suggests that L_d helps the network converge but leaves substantial reconstruction errors.

Relative to VolSDF-D, VolSDF-D-G gains 0.031 in precision and loses 0.020 in recall. The planes in Fig. 4 are smoother and more complete, while details disappear in nonplanar regions. L_geo appears to improve planar reconstruction. Incorrect semantic segmentation may supply misleading constraints elsewhere.

To isolate the effect of learning the semantic field, we compared VolSDF-D and VolSDF-D-S. Precision increased by 0.047 and recall by 0.032, suggesting that 3D semantic learning can aid reconstruction.

Comparing VolSDF-D-G with the full method, the configuration using L_joint gains 0.174 in precision and 0.151 in recall. The full method maintains the quality of planar regions while markedly improving the nonplanar regions in Fig. 4, giving the most consistent reconstruction overall.

Notice that the final comparison changes both semantic learning and the loss. It shows what the full configuration achieved. Assigning the entire gain to the loss would require holding semantic learning fixed.

### Below the best score under different input assumptions

[DUSt3R](https://openaccess.thecvf.com/content/CVPR2024/html/Wang_DUSt3R_Geometric_3D_Vision_Made_Easy_CVPR_2024_paper.html) explains the strongest competitors' inputs before discussing the practical use of the lower-scoring result.

Our method falls short of the most accurate approaches. Those methods use ground-truth camera poses and, where applicable, train specifically on the DTU training set. They also typically rely on explicit camera parameters for subpixel triangulation. Our regression approach generally trades away some of that accuracy.

With no camera parameters at all, our method achieves 2.7 mm accuracy and 0.8 mm completeness, averaging 1.7 mm overall. The ability to apply the method directly makes that level of precision useful in settings where calibration is unavailable.
