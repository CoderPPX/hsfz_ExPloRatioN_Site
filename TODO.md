# TODO · 聚清漫游 C++17 重写技术方案与实施计划

本方案面向 **Windows 10+ (x64) / Linux (x64)**，目标是在保持**二进制轻量、高开发效率、兼顾核显（iGPU）流畅度**的前提下，完整复现 **2.1 单机版** 并为未来画质升级与多人联机预留清晰边界。工程约束见 [AGENTS.md](AGENTS.md)。

---

## 一、技术栈总览

全部 C++ 第三方依赖均 vendored 至 `thirdparty/`，删除各自 `.git` 与测试/文档/示例，由顶层 Git 仓库统一管理。

| 模块 | 选型 | 说明 |
| --- | --- | --- |
| **语言与构建** | **C++17 + CMake**（推荐 Ninja） | 优先使用 C++17 STL 与 SDL3 跨平台能力 |
| **窗口 / 输入 / IME** | **SDL3** | 高 DPI、Wayland/Win10 支持、中文输入法（IME）、跨平台路径与文件辅助 |
| **图形渲染** | **OpenGL 4.5 Core (DSA) + GLAD2** | 不引入第三方 RHI；薄封装 6 个 RAII 类并严格隔离在 `renderer/` 内；开启 `glDebugMessageCallback` |
| **UI 界面** | **Dear ImGui** | 直接使用官方 `imgui_impl_sdl3` + `imgui_impl_opengl3` 后端；**桌面端优先加载系统自带中文字体** |
| **数学库** | **GLM** | 向量、矩阵、四元数计算 |
| **音频** | **miniaudio** | 单头文件，跨平台音频输出与程序化环境音/音效合成 |
| **数据解析** | **nlohmann/json** | 解析 `CampusData.json`、`SchoolDay.json` 与数据驱动配置 |
| **压缩归档** | **zstd** | `campus.pak`、实例表与学生数据的快速压缩/解压 |
| **贴图编解码** | **KTX2 ETC1S (`basis_universal`) / WebP (`libwebp`) + `stb_image`** | 紧凑贴图方案，编解码内置于工程，免装外部 CLI 工具 |
| **切线计算** | **MikkTSpace** | 离线打包阶段补算精确切线（后续若接入 `.glb` 再按需补 `fastgltf` + `meshoptimizer`） |

---

## 二、渲染管线设计（Lv.2 + 渐进画质拓展）

### 1. Lv.2 几何生成与剔除管线
- **存储形态**：磁盘仅保存基础图元模板（立方体、平面、圆柱、圆角板、折面叶片等）与紧凑实例描述表（图元 ID、材质 ID、变换、颜色、UV 矩形、所属分块），大幅压缩包体。
- **启动时 Compute 展开**：程序启动时执行**一次** Compute Shader，将图元实例并行展开写入静态分块 VBO/IBO（无每帧同步、无全局原子争用、不干扰阴影与透明 Pass，对核显友好）。
- **运行时常规绘制**：
  - 按楼栋/楼层/教室分块记录 AABB，每帧由 **CPU 执行视锥粗剔除**；
  - 静态分块使用普通 `glDrawElements`；
  - 1,756 名学生及高重复小物件使用 `glDrawElementsInstanced`；
  - 启用 `glClipControl` **Reverse-Z**（浮点深度 `[1, 0]`）消除大跨度校园远景 Z-fighting，并在调用 ImGui 渲染前切回默认深度范围与 sRGB 状态；
  - 支持 GLSL 简易 `#include` 与文件监听热重载。

### 2. 2.1 画质基线
- **材质与贴图**：PBR 基础材质 + KTX2 ETC1S / WebP 贴图（保留无损/高质源导出并在打包阶段转码）+ MikkTSpace 切线法线。
- **间接光照**：直接复用 `440×52×300` `RG8` 3D Irradiance 光照体积纹理（`indirect.rg.gz` 解压后上传 `GL_RG8` 3D 纹理）。
- **阴影与天气**：太阳 CSM 级联阴影 + 屏幕空间接触阴影 + 晴朗/落日/阵雨/雨夜过渡 + 雨天湿地屏幕空间倒影（SSR）。

### 3. 未来画质拓展路线
- Compute 后处理管线平滑叠加：**GTAO** 环境光遮蔽、**HDR + AgX/ACES** 色调映射、**Bloom**、体积雾、物理大气散射天空；
- 动态角色增强：近景学生 Compute Shader 骨骼蒙皮 + LOD 自动切换；
- 模型管线升级：后续需要高精度楼宇时，引入 **glTF 2.0 (`.glb`)** 与程序化导出资产混用。

---

## 三、物理、配置与联机预留

### 1. 物理与碰撞
- 抽象极薄的 `PhysicsWorld` 接口（暴露 `movePlayer`、`raycast`、`updateDoor`、`updateLift` 等方法）。
- **v0.1 实现**：直接移植原版 `work/v8/ShipaiUnity/Assets/Scripts/CampusMotion.cs` 与 `SchoolDoors.cs`：
  - `8m×8m` 空间哈希网格存储 2.5D OBB 碰撞盒（含 100 扇可开关教室门与 50 扇阳台门动态更新）；
  - 楼层/楼梯/坡道/状元桥解析高度函数（单步高差限制防穿层）；
  - 第三人称相机防穿墙使用同一批 OBB 做 Slab 射线求交。
- **v0.2 扩展预留**：若未来加入球类运动、自由跳跃坠落或刚体互动，将底层实现平滑替换为 **Jolt Physics**（使用 `CharacterVirtual` 处理楼梯与斜坡），上层代码几乎零改动。

### 2. 数据驱动与脚本预留
- 188 个机位、26 个足迹地点、班级门牌、对话文本、商品清单与天气参数均以 **JSON 配置驱动**并支持开发期热重载。
- 初期不引入脚本语言（彩蛋状态机用纯 C++ 实现，保持轻量与高可调试性）；未来有校友 MOD 或热更新剧情需求时再按需接入 **Lua 5.4 + `sol2`**。

### 3. 多人联机预留
- 抽象统一的 `AvatarState`（位置、朝向、动作姿态、状态标记、气泡文本）与角色控制器接口。
- v0.1 仅由本地输入与学生 AI 驱动；v0.2 可在不改动场景与渲染主体的前提下接入网络同步层。

---

## 四、资产工具链与分发形态

### 1. 上游导出（保留 Node.js + Headless Chrome）
- 保留 `work/package.json` 的 3 个 npm 包（`three`、`esbuild`、`playwright-core`），调用本机 Chrome/Chromium 无头导出。
- 改造 `work/v8/src/world.js` 与 `work/v8/export.js`：
  - 截获 `World::add()` 输出 **Lv.2 基础图元模板 + 紧凑实例表**，而非展开后的 551 万顶点；
  - 去掉面向 Unity 左手系的 Z 轴取反与三角形绕序翻转，保持 OpenGL 右手系一致；
  - 同时导出贴图、材质表、`CampusData.json`、`SchoolDay.json` 与 `Students.bytes`。

### 2. C++ 资产打包器（`shipaiCooker`）
- 与客户端位于同一 CMake 工程，共享 `common/AssetFormat.hpp` 二进制结构体与版本号定义。
- 仅在显式构建目标（如 `cook_assets`）触发，并基于输入文件哈希做增量缓存，不拖慢日常 C++ 增量编译。
- 职责：MikkTSpace 切线补算、贴图压缩（KTX2 ETC1S / WebP）、分块 AABB 汇总、`Students.bytes`/JSON/实例表 `zstd` 压缩与 `campus.pak` 封包。

### 3. 光照体积烘焙（Blender Cycles OptiX 双 `RGBA8` 3D GI，Web 与 C++ 共享）
- 新增离线管线 `tools/exportBakeScene.cjs`（纯 Node 导出无损静态几何与灯具）+ `tools/bakeLightOptix.py`（`blender --background --python`，调用 Cycles OptiX RT Core），仅在修改建筑布局或升级烘焙质量时**手动单独触发**。
- 将原版单张 `440×52×300 RG8`（`13.1 MB` 显存，单色 19 射线 AO + 无遮挡高斯灯光模糊）升级为**两张 `220×26×150 RGBA8` 3D 纹理**（共 **`6.8 MB`** 显存，WebGL 2 与 OpenGL 4.5 均原生支持硬件三线性插值）：
  - `skyVolume`（`skyGI.rgba.gz`）：`RGB` 为多反弹彩色天光 GI（平方根感知编码，保留真实 Color Bleeding），`A` 为纯 1-bounce 天空直达可见度 `openness`（专用于雨天遮雨、树叶透光与反射衰减，避免室内被反弹照亮后误判淋雨）。
  - `lampVolume`（`lampGI.rgba.gz`）：`RGB` 为 Cycles OptiX 真实光线遮挡的彩色室内灯 GI（**零穿墙漏光**，保留各房间真实灯色），`A` 为垂直方向性因子 `upBias`（模拟 L1 垂直球谐立体感）。
- **双端兼容**：
  - WebGL 2 端通过 `prepare20.cjs` 内联两张 `.rgba.gz`，`daylight.js` / `avatar.js` / `studentRenderer.js` 同步升级为双 3D 纹理采样 + ACES Filmic 色调映射。
  - C++ OpenGL 4.5 端可直接复用同一对 `RGBA8` 体积（打包进 `campus.pak`），并预留可选超集导出（完整 L1 球谐 `SH0+SH1` / `RGB9E5` + `zstd`）。
- **四项零/极低实时开销的离线增强**（后续随 OptiX Blender 管线一次性产出，Web 与 C++ 共用）：
  1. **方向性 GI / Bent Normal 3D 纹理（`dirVolume`）**：`220×26×150 RGBA8`（3 张总显存 `10.2 MB`，仍低于原版 `13.1 MB`），从 6 面探针顺带提取主入光方向（`RGB`）与方向集中度（`A`），零额外烘焙耗时、运行时仅增 1 次 3D 纹理采样。
  2. **晴天太阳二次反弹（Sun-Bounce GI）**：在离线 Pass 中单独追踪太阳直射后的间接反弹并叠加进天光间接通道，零实时开销且不影响晴/阴/雨/夜切换。
  3. **Blender Cycles OptiX 重烘环境反射图集（`places.webp`）**：以 12 机位 HDR 全景 + 离线 GGX 预过滤替换原版低动态截图图集（增大 guard band 防渗色），零实时开销。
  4. **静态短距接触 AO**：对楼梯、门窗框、柱脚、家具等细碎静态构件烘焙约 `0.5 m` 半径接触暗部至顶点色 / 顶点 `aAO` 通道，零额外纹理采样。
- **缓存约束**：常规构建与打包直接复用本地缓存或 Release 资产，派生二进制资产不提交到 Git 仓库（原 `work/v8/bakeLight.py` 保留作对照回退）。

### 4. 目录与分发形态
- **推荐工程布局**：
  ```text
  common/
    AssetFormat.hpp       # 客户端与 shipaiCooker 共享的二进制格式定义
  renderer/               # OpenGL 4.5 DSA 封装与 GLSL 着色器（GL 头文件严格隔离在此）
  engine/                 # 窗口、输入、资源包加载、场景、物理、学生、交互、音频、HUD
  tools/
    cooker/               # shipaiCooker (C++17)
    cook.mjs              # 跨平台资产导出与增量打包编排脚本
  thirdparty/             # vendored 第三方源码（无 .git / tests / docs / examples）
  ```
- **三种运行/分发形态（预计发布总包 ~25–35 MB）**：
  1. **开发期**：直接读取散装输出目录，支持 Shader 与 JSON 热重载；
  2. **标准发布（默认）**：`shipai(.exe)`（~2–3 MB）+ `campus.pak`（~22–32 MB）；
  3. **单文件绿色版（按需）**：`campus.pak` 末尾写入固定 16 字节 Footer（`magic[8] + uint64_t pakSize`），使用 `cat` / `copy /b` 将 Pak 拼接至可执行文件尾部，启动时自动探测并按偏移读取。

---

## 五、分阶段实施清单

### Phase 0：工程骨架与依赖落位
- [x] 建立目录骨架：`common/`、`renderer/`、`engine/`、`tools/cooker/`、`thirdparty/`
- [x] 拉取并裁剪第三方源码到 `thirdparty/`（SDL3、GLAD2、GLM、Dear ImGui、miniaudio、nlohmann/json、zstd、stb_image、MikkTSpace、`basis_universal`/`libwebp`），删除各自 `.git`、测试、文档与示例
- [x] 编写顶层 `CMakeLists.txt`（严格限定 C++17，Win10+ / Linux x64 双平台编译 `shipai` 与 `shipaiCooker`，默认不触发资产导出）
- [x] 实现基础日志、断言、Qt CamelCase 风格约定与 `campus.pak` 三级路径探测（散装目录 → 同目录 Pak → 可执行文件尾部 16 B Footer）

### Phase 1：Lv.2 资产导出与 `shipaiCooker`
- [x] 设计 `common/AssetFormat.hpp`（图元模板、Lv.2 实例记录、材质表、分块 AABB、Pak 目录索引与 Footer 结构体）
- [x] 改造 `work/v8/src/world.js` 与 `work/v8/export.js`，导出 OpenGL 右手系的 Lv.2 图元/实例表、材质表与 Canvas 生成贴图
- [x] 实现 `tools/cooker/`：校验导出数据、MikkTSpace 切线补算、KTX2 ETC1S / WebP 贴图压缩、`Students.bytes` 与 JSON 打包、`zstd` 写入 `campus.pak`
- [x] 编写跨平台增量编排脚本 `tools/cook.mjs`（按哈希跳过未变更步骤，复用缓存/Release 的 `indirect.rg.gz`），并在 CMake 中挂载独立的 `cook_assets` 目标

### Phase 2：OpenGL 4.5 DSA 封装、SDL3 + ImGui 与首帧出图
- [x] 在 `renderer/` 内实现 6 个极薄 RAII 类：`Buffer`、`Texture`、`Shader`（支持 `#include` 与热重载）、`Framebuffer`、`VertexArray`、`PipelineState`
- [x] 接入 SDL3 窗口、输入、中文 IME、高 DPI 与 `glDebugMessageCallback` 调试回调
- [x] 接入 Dear ImGui 官方 `imgui_impl_sdl3` + `imgui_impl_opengl3` 后端，实现 Windows/Linux 系统自带中文字体自动探测与加载
- [x] 启用 Reverse-Z（`glClipControl`），确保 ImGui 渲染前正确切换深度范围与 sRGB 状态
- [x] 实现启动时 **Lv.2 Compute Shader** 展开实例表至静态分块 VBO/IBO，以及 CPU 分块 AABB 视锥剔除，跑通完整校园白模/贴图首帧渲染

### Phase 3：2.1 光照、阴影、天气与学生系统
- [x] 解压并上传双 `220×26×150 RGBA8` 3D GI 光照体积（`skyVolume` + `lampVolume`），与 WebGL 2 端共用同一套解码与垂直方向性调制公式（保留对旧 `indirect.rg.gz` 的回退能力）
- [x] 实现 PBR 材质着色、太阳 CSM 级联阴影与屏幕空间接触阴影
- [x] 复现晴朗、落日、阵雨、雨夜天气系统，天空过渡、雨滴渲染与雨天湿地 SSR
- [x] 解析 `Students.bytes` 与 `SchoolDay.json`，实现 1,756 名学生的 `glDrawElementsInstanced` 渲染、LOD 切换与校园寻路/动作播放

### Phase 4：物理、完整 2.1 单机交互与 HUD
- [x] 抽象 `PhysicsWorld` 接口并移植 `CampusMotion.cs`（`8m×8m` 空间哈希 2.5D OBB、楼层/楼梯/状元桥高度函数、相机防穿墙）
- [x] 移植 `SchoolDoors.cs`（100 扇教室门与 50 扇阳台门动态开关与碰撞更新）、观光电梯与 4,428 个座位坐起逻辑
- [x] 抽象统一 `AvatarState` 与角色控制器（本地驱动，预留联机同步接口）
- [x] 复现 2.1 单机全部交互：第一/三人称切换、188 机位、26 地点小地图、楼层图、东南小办公室周练卷与年级广播台、东 503 一体机、饮水机接水、小卖部选品刷卡、同学打招呼对话、礼堂演出/食堂隔板/棋艺社/毕业长联切换
- [x] 接入 `miniaudio` 程序化环境音与基础交互音效
- [x] 验证 Windows 10+ / Linux x64 独立构建与打包（双文件与尾部拼接单文件形态）

### Phase 5：画质拓展与架构演进（后续迭代）
- [x] Compute 后处理管线：半分辨率 GTAO（含 5×5 双边模糊）、线性 HDR + 4× MSAA、5-mip Karis Bloom 与色调映射
- [x] 进阶光照体积与反射：三通道 `220×26×150 RGBA8` OptiX 3D GI（`skyGI` + `lampGI` + `dirGI`）+ 24 探针 BPCM `places.webp` + 实时平面荷塘/卫生间镜面反射
- [x] 网页 UI 完整复刻：校徽地名徽章、天气时间胶囊、圆形小地图、全校导览大地图、教学区 1F–6F 楼层图、188 机位检索、操作说明与可关闭 Debug 信息窗口（`F3`）
- [x] 最大无损压缩与 Release 瘦身：`Lv2InstanceDisk`（160B）+ `ZSTD-22 LDM` + `Shuffle4`/`Delta4Planar` + 无损 WebP preset 9（`campus.pak` `56.28 MB → 44.73 MB`）；Release `LTO + --gc-sections + strip`（`shipai` `6.2 MB → 4.3 MB`）
- [x] x64 跨平台收口：解耦 `ShipaiUnity` 学生资源构建、`CMakePresets.json`（Win x64 / Linux x64）、64 位构建校验、UTF-8 控制台初始化与 `tools/packSingleFile.mjs` 单文件绿色版打包
- [ ] 近景学生 Compute Shader 骨骼蒙皮与可选 GPU 局部剔除
- [ ] 3D 实例化植被（`canopy.webp` 树冠 + 分块风吹草叶）与体积雾 / 物理大气散射天空
- [ ] 引入 glTF 2.0 (`.glb`) 加载（`fastgltf` + `meshoptimizer`），支持高精度建模替换
- [ ] 按需接入 Jolt Physics（球类运动/自由跳跃/刚体互动）
- [ ] 按需接入多人联机同步层（复用 `AvatarState`）与可选 Lua 5.4 + `sol2` MOD 脚本支持
