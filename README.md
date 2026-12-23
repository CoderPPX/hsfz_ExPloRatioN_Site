# 聚清漫游 · 华师附中石牌校区

在聚清园走过状元桥，乘观光电梯去东楼五层，去教室看看各班的黑板报。校园可用第一人称或第三人称探索，支持切换天气、查看楼层图和选择 188 个校园机位。这里是一份非官方的校园复原，建筑与班级布景综合了不同年份的素材。

## [下载 2.1](https://github.com/cqy20070511/hsfz_ExPloRatioN_Site/releases/tag/v2.1)

| 版本 | 打开方式 |
| --- | --- |
| [安卓横屏 APK](https://github.com/cqy20070511/hsfz_ExPloRatioN_Site/releases/download/v2.1/Shipai-Android.apk) | 适用 Android 8.0 及以上 ARM64 手机。包名 `com.juqing.shipai`，版本代码 13，使用测试签名。 |
| [Windows 64 位](https://github.com/cqy20070511/hsfz_ExPloRatioN_Site/releases/download/v2.1/ShipaiWindows.zip) | 完整解压，运行 `ShipaiWindows/Shipai.exe`，保留同目录的依赖和数据文件。 |
| [离线网页版](https://github.com/cqy20070511/hsfz_ExPloRatioN_Site/releases/download/v2.1/Shipai-Web.html) | 下载 HTML 文件，用支持 WebGL 2 的 Chrome 或 Edge 打开。 |
| [Unity 工程](https://github.com/cqy20070511/hsfz_ExPloRatioN_Site/releases/download/v2.1/ShipaiUnity.zip) | 解压后在 Unity Hub 添加 `ShipaiUnity`，使用 6000.7.1f1 打开 `Assets/Scenes/Shipai.unity`。 |
| [全部源码](https://github.com/cqy20070511/hsfz_ExPloRatioN_Site/archive/refs/tags/v2.1.zip) | 包含网页版、Unity 工程、跨端导出与构建工具。四个发行文件的校验值见 [SHA256SUMS.txt](https://github.com/cqy20070511/hsfz_ExPloRatioN_Site/releases/download/v2.1/SHA256SUMS.txt)。 |

## 五楼课间

![东南小办公室，左边是电脑和广播台，白色会议桌上摆放着数学周练卷](docs/office.jpg)

在地图上选「东南办公室」，或从东楼五层电梯厅步行进入。靠近会议桌取走周练卷，可以放大阅读。带着试卷走进下一间教室，会有同学围上来说「又在卷了！」。左边最里面的广播台支持自定义文字。之后第一次进入四至六楼的教室时会收到通知，经过二、三楼不会用掉这次广播。广播仅在本局游戏内生效。

![学生离开座位围观，后方是一体机与黑板](docs/classroom.jpg)

到东 503（高三 7 班）讲台前可以开启一体机。也可以给同学打招呼、坐下、去走廊接水，或去小卖部挑选点心、刷卡结账。

桌面端用 **WASD** 行走，**Shift** 奔跑，拖动鼠标环视，**V** 切换视角，**E** 交互。**M** 打开地图，**L** 查看楼层，**P** 选择机位。手机横屏时用左侧摇杆移动，在右侧拖动环视，点击提示交互。

## 工程与复现

- **C++17 + OpenGL 4.5 DSA 桌面版（Windows 10+ x64 / Linux x64）**：源码位于 `common/`、`renderer/`、`engine/`、`tools/cooker/`，零外部包管理器依赖，支持 4× MSAA 线性 HDR、半分辨率 Compute GTAO、5-mip Bloom、三通道 OptiX 3D GI、24 探针环境反射、实时荷塘/镜面反射、1,759 名动画学生及网页同款导览 UI（`F3` 开关调试信息窗口）。详见 [构建说明](BUILD.md)，使用 `cmake --preset linux-release && cmake --build --preset linux-release` 即可构建。
- [网页源码](work/v8/src) 与 [材质图集](work/v8/webSurfaces) 用于构建 [单文件游戏及教室图册](outputs/校园复原版)。下载整个仓库后直接打开根目录 `index.html` 即可游玩。
- [Unity 工程](work/v8/ShipaiUnity) 包含已保存的校园场景、网格、材质、角色数据、C# 脚本和编辑器菜单。[原生版操作与工程说明](work/v8/ShipaiUnity/README.md) 介绍了场景结构。
- [构建说明](BUILD.md) 涵盖 Web、Windows、Android、场景导入、烘焙和打包。安装 Node.js 24 后可在仓库根目录执行以下命令，最后一项检查需要 Chrome。

```sh
npm ci --prefix work
npm run build --prefix work
npm test --prefix work
```

## 素材说明

地图数据来自 [OpenStreetMap 贡献者](https://www.openstreetmap.org/copyright)，遵循 ODbL。另见 [Three.js 许可](THREE-LICENSE.txt)、[字体许可](work/mobilefont/OFL.txt)、[表面材质来源](work/v8/webSurfaces/SOURCES.md) 和 [教室板报、课件来源](work/v8/schoolBoards/README.md)。校方、师生及第三方创作的板报、课件、试卷和界面图像权利归各自权利人，尚未逐项核实再分发许可。仓库不含原始个人相册、签名私钥或本机开发缓存。
