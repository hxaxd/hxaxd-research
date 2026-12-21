# Related work in context

These English renderings preserve the two comparisons and the papers' local citation numbers. Follow the links for the original passages.

## An improving pipeline with a persistent bottleneck

[DUSt3R](https://openaccess.thecvf.com/content/CVPR2024/html/Wang_DUSt3R_Geometric_3D_Vision_Made_Easy_CVPR_2024_paper.html) grants the progress on each component before asking what the architecture of the entire pipeline still makes possible.

**Structure from motion.** Structure from motion [18, 19, 40, 42, 83] reconstructs a sparse 3D map from a collection of images while estimating camera parameters. The traditional pipeline matches keypoints across images [4, 5, 39, 53, 80] to obtain pixel correspondences and establish geometric relationships. Bundle adjustment then jointly refines the 3D point coordinates and camera parameters.

Learning has improved individual steps substantially. Examples include stronger feature descriptions [23, 26, 77, 101, 127], more accurate matching [3, 15, 27, 28, 51, 65, 81, 92, 96, 107], feature-metric refinement [50] and neural bundle adjustment [49, 116]. Despite these advances, the stages still run in sequence. Noise or errors in any one component can therefore affect the rest of the reconstruction.

## A common procedure, diverging remedies and a change in representation

[ManhattanSDF](https://openaccess.thecvf.com/content/CVPR2022/html/Guo_Neural_3D_Scene_Reconstruction_With_the_Manhattan-World_Assumption_CVPR_2022_paper.html) explains the shared failure before sorting methods by the remedy they offer. This lets the final comparison turn on how the scene is represented.

**Multi-view stereo.** Many methods reconstruct a scene in two stages. They estimate a depth map for each image [24, 45], then fuse the maps into a 3D reconstruction. Traditional methods [43, 44] recover highly accurate 3D surfaces and have been widely used for tasks such as novel view synthesis [39, 40]. Dense feature matching becomes difficult in textureless regions, however, and reconstruction quality suffers there.

One line of work uses learned features to construct cost volumes and applies 3D convolutional networks [13, 15, 17, 44] or coarse-to-fine inference [34, 40, 56]. Another line draws on scene priors [11, 41, 48, 51]. Planar priors help fill textureless planes, and joint constraints on depth and surface normals further improve reconstruction [19, 25, 56]. These approaches predict a separate depth map for each view. We learn an implicit neural representation to obtain more consistent and accurate reconstructions.
