# 聚清漫游 · 网页材质

使用 [Poly Haven](https://polyhaven.com/) 提供的 [CC0](https://polyhaven.com/en/license) 素材，图片取自各资产的 1K Diffuse、Normal GL、ARM 文件。把颜色按平均亮度校准，保留原校园的颜色，将细节法线的两个分量和粗糙度压入一张线性纹理。

| 来源 | 游戏内用途 |
| --- | --- |
| [Oak Veneer 01](https://polyhaven.com/a/oak_veneer_01) | 课桌椅、书架与门板 |
| [Wood Table 001](https://polyhaven.com/a/wood_table_001) | 深色木件、长椅与床架 |
| [Plastered Wall 05](https://polyhaven.com/a/plastered_wall_05) | 抹灰与漆面微观起伏 |
| [Granite Tile](https://polyhaven.com/a/granite_tile) | 校道、桥面和石材铺地 |
| [Concrete Floor 02](https://polyhaven.com/a/concrete_floor_02) | 大尺度磨损、雨水分布与石材颗粒 |
| [Clean Asphalt](https://polyhaven.com/a/clean_asphalt) | 跑道颗粒的底纹，颜色沿用红绿跑道 |
| [Grass Ground](https://polyhaven.com/a/grass_ground) | 草地及运动场 |

## 东南小办公室

- mathWeekly.webp 取自[扬中市第二高级中学 2025–2026 学年高一下学期数学周练 3](https://www.biganshijuan.com/gz/45371.html)公开预览第一页，仅作游戏道具示例。保留原校名及图形。

## 渲染与维护

- 参考 [Epic 的物理材质参数](https://dev.epicgames.com/documentation/en-us/unreal-engine/physically-based-materials-in-unreal-engine) 和[反射环境](https://dev.epicgames.com/documentation/en-us/unreal-engine/reflection-environment?application_version=4.27)。使用 Three.js 的标准材质，并针对本场景加入间接光、局部反射与潮湿度。局部反射使用预计算图集，无法反映移动角色和实时开关门等变化。
- places.webp 是用本游戏十二个机位离线采集的反射环境。indirect.rg.gz 来自项目已有的校园采光网格，尺寸 440 × 52 × 300，两个通道分别存天空可见度和局部照明。两者均供网页版独立使用。
- 日常在 work/v8 中运行 `node prepare20.cjs web` 即可，构建和游戏运行都不需要联网。保留 webSurfaces 内的材质文件。重新编译扫描材质可用 `node bakeFinishes.cjs`，需要 FFmpeg，缺源贴图时会通过 curl 下载。需要重新采集场景时，在已有网页版上运行 `node captureCampus.cjs`，再执行网页构建。以上操作均不需要改动 Unity 工程。
