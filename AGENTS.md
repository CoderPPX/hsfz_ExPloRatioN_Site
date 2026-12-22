# AGENTS.md

本文件定义 **聚清漫游 · 石牌校区（C++ 重写版）** 的核心要求与工程约束。所有参与开发的贡献者与 AI Agent 均须严格遵守。

## 1. 目标平台与语言标准

- **目标平台**：仅支持 **Windows 10+ (x64)** 与 **Linux (x64)**。
- **语言标准**：统一使用 **C++17**，禁止引入 C++20 及以上语法或标准库特性（如 concepts、ranges、modules、`<span>`、`std::format`、`#embed` 等）。
- **跨平台规范**：
  - 优先使用 **C++17 STL**（如 `<filesystem>`、`<thread>`、`<chrono>`）或第三方库（如 **SDL3**）提供的跨平台接口。
  - 避免手写 Win32 / POSIX 底层分支或重复造轮子；确有平台差异（如获取系统字体路径或自身可执行文件路径）时，必须优先借助 SDL3，或仅在单一薄封装单元内处理。

## 2. 代码风格（Qt CamelCase）

- **类型名**（类、结构体、枚举、类型别名）：`UpperCamelCase`（如 `CampusRenderer`、`AvatarState`、`PhysicsWorld`）。
- **函数、方法与局部变量**：`lowerCamelCase`（如 `loadCampusPak`、`updateCamera`、`chunkCount`）。
- **成员变量**：`m_camelCase`（如 `m_window`、`m_irradianceTex`、`m_deltaTime`）。
- **文件与目标命名**：头文件/源文件保持清晰一致，避免引入风格混杂的蛇形命名或匈牙利前缀。

## 3. 构建系统与依赖管理

- **构建系统**：统一使用 **CMake**（推荐配合 **Ninja**）。
- **零外部依赖构建**：
  - 所有 C++ 第三方库通过 Git submodule 完整拉取到本地并放入 `thirdparty/` 目录。
  - 入库前删除各第三方库自带的 `.git` 目录以及测试、文档、示例等非必要文件，统一由顶层 `.git` 管理。
  - 除系统基础编译环境与平台图形/窗口开发头外，C++ 工程本身不得依赖外部网络下载或包管理器。

## 4. 仓库洁净度与资产管理

- **资产工具随源码维护**：C++ 资产打包工具 `shipaiCooker` 与客户端置于同一 CMake 工程内，共享 `common/AssetFormat.hpp` 二进制格式定义。
- **不提交派生二进制资产**：`campus.pak`、导出网格、压缩贴图等派生二进制文件仅在构建/打包阶段生成，禁止提交到 Git 仓库。
- **构建解耦**：
  - 常规 C++ 增量编译仅构建 `shipai` 与 `shipaiCooker`，不自动触发重资产导出或打包。
  - 资产导出与打包作为独立构建目标显式触发，并基于输入文件哈希做增量缓存。
- **光照体积烘焙**：3D 光照体积烘焙（`bakeLight.py`）支持单独手动触发；常规构建直接复用本地缓存或 Release 资产（如 `indirect.rg.gz`）。

## 5. 架构边界与技术约束

- **OpenGL 严格隔离**：OpenGL 4.5 Core (DSA) 头文件（如 `<glad/gl.h>`）与原生 GL 调用严格隔离在 `renderer/` 目录内，禁止泄露到场景、物理、玩法、UI 等模块；上层仅通过不透明句柄与纯数据结构交互。
- **渲染封装**：不引入第三方重型 RHI（如 bgfx、Diligent、nvrhi 等）；自行维护极薄的 OpenGL 4.5 DSA RAII 封装（`Buffer`、`Texture`、`Shader`、`Framebuffer`、`VertexArray`、`PipelineState`）。
- **UI 后端与字体**：
  - Dear ImGui 直接使用官方 `imgui_impl_sdl3` 与 `imgui_impl_opengl3` 后端，不自行重写后端。
  - 桌面端优先加载系统自带中文字体，不将大体积全量中文字体硬塞进发布包。
- **运行时零 Python 与脚本克制**：
  - 运行时禁止嵌入 Python（不使用 `pybind11`）。
  - 初期不引入脚本语言；机位、地点、门牌、对话、商品等易变数据统一采用 JSON 数据驱动（支持热重载）；未来确有 MOD 需求时再按需接入 Lua。
- **外置资产包分发**：
  - 禁止将大体积资产编进可执行文件 `.rodata` 段（仅允许极小的兜底资源内嵌）。
  - 发布产物采用 `shipai(.exe)` + `campus.pak` 外置双文件形态；`campus.pak` 末尾保留固定 16 字节 Footer（魔数 + 包大小），按需支持命令行尾部拼接生成单文件绿色版。
- **功能范围与扩展预留**：
  - 第一阶段专注 **2.1 纯单机完整复现**。
  - 角色状态与控制器需做抽象（统一 `AvatarState`），保留未来接入多人联机与 Jolt Physics 的扩展边界。
  - 几何管线优先兼顾集成显卡（iGPU）性能：启动时一次性 Compute Shader 展开静态几何，避免每帧无收益的高复杂度 GPU-Driven 同步与全局原子争用。
