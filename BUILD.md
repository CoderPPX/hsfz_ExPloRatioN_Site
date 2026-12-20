# 从源码构建聚清漫游

以下命令均在仓库根目录用 Windows 版 PowerShell 7 运行。建议使用简短的纯英文检出路径，减少 Android 构建工具遇到路径过长或字符编码问题的概率。

## 只更新网页版

使用 Node.js 24 和 npm。首次检出后安装依赖，之后可直接运行第二行。

~~~powershell
npm ci --prefix work
pwsh -File work/v8/rebuild20.ps1 -Steps Web
~~~

生成的单文件页面位于 `outputs/校园复原版/聚清漫游.html`，可直接用浏览器打开。要同时生成黑板报图集，使用 `npm run build --prefix work`。网页自动化检查使用 `npm test --prefix work`，需要本机安装 Chrome。

## 用已保存的 Unity 场景构建

通过 Unity Hub 安装 `work/v8/ShipaiUnity/ProjectSettings/ProjectVersion.txt` 记录的编辑器版本（本版为 6000.7.1f1），在本机完成激活。Windows 版使用 x86-64 和 Mono。Android 版需安装同一编辑器版本的 Android Build Support、OpenJDK、SDK 和 NDK，在 Unity 的外部工具设置中选用随编辑器安装的工具，并确认 SDK 含 Android API 36。首次使用可能需要联网解析 Unity 包和 Gradle 依赖。

在 Unity Hub 中打开 `work/v8/ShipaiUnity`，选择 `Assets/Scenes/Shipai.unity` 可预览。运行命令行构建前先保存并关闭工程。脚本默认按 Hub 的标准安装路径查找 Unity。自定义安装可传 `-UnityEditor` 参数或将 `UNITY_EDITOR` 环境变量指向 Unity.exe。

~~~powershell
pwsh -File work/v8/rebuild20.ps1 -Steps Windows
pwsh -File work/mobile/AndroidBuild.ps1
py -3.12 work/v8/package20.py
~~~

Windows 和 Android 可以分开执行。第三行使用 Python 3.12 标准库校验和打包。只打包一项时在命令末尾加 `windows` 或 `unity`。Android 脚本使用同一个工程并切换活动平台，APK 在构建成功后单独复制和校验。下次执行 Windows 构建会自动切回 Win64。Unity 批处理日志位于 `work/v8/logs20/`。

| 产物 | 路径 |
| --- | --- |
| Windows 程序 | `work/v8/ShipaiWindows/Shipai.exe`，运行时保留整个目录 |
| Windows 压缩包 | `outputs/校园复原版/ShipaiWindows.zip` |
| Unity 工程压缩包 | `outputs/校园复原版/ShipaiUnity.zip` |
| Android 横屏安装包 | `outputs/校园复原版/Shipai-Android.apk`，ARM64，Android 8.0 及以上 |

工程压缩包包含 Unity 的 Assets、Packages 和 ProjectSettings。重新从网页生成几何和烘焙数据需要完整仓库。脚本使用 Unity 本机签名设置，默认调试签名。自建 APK 与已安装版本的签名不一致时无法覆盖安装。请将自定义签名密钥和密码保留在本机，工程打包脚本遇到自定义签名配置会停止。

## 验证本机构建

先生成相应平台的成品。以下命令分别检查 Windows 和安卓。

~~~powershell
pwsh -File work/v8/review20.ps1
pwsh -File work/mobile/Verify-Apk.ps1
~~~

Windows 测试启动隐藏的游戏进程，在 work/v8/ShipaiChecks 保存游戏截图，并将交互、路线和触控检查结果写入 review12.log。安卓脚本检查 APK 签名、文件对齐、2.1 的版本信息、ARM64 原生库和 Unity 场景文件。自定义 Android 工具路径时用 -BuildTools 指定 36.0.0 目录、-Jdk 指定 OpenJDK 根目录。实际设备上的性能和操作手感需另行测试。

## 从网页源码刷新 Unity 场景

使用本机 Chrome、Node.js 24 和 64 位 Python 3.12。先安装上文的 Unity 和 Android 组件。全量导入会重写生成的网格、材质、贴图和场景，手动编辑这些资产前请另存副本。

~~~powershell
npm ci --prefix work
py -3.12 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r work/requirements.txt
pwsh -File work/v8/rebuild20.ps1 -Python .\.venv\Scripts\python.exe
~~~

脚本依次执行 `Export → Maps → Students → Web → Bake → Font → Unity → Android → Package`。

- `Export` 在无界面 Chrome 中生成 `world.bin`、`world.json`、材质贴图和校园交互数据。`Maps` 生成地图，`Students` 校验路线并导出人物和动作。
- `Web` 打包网页。`Bake` 用场景几何计算 Unity 光照体积，使用 NumPy、SciPy 和 Embreex。`Font` 从仓库内的 Noto Sans SC 字体生成并检查游戏字库。
- `Unity` 校验导出结果，调用 `ImportCampus.Run` 重建场景并构建 Windows。`Windows` 是可单独选用的步骤，直接使用保存的场景。`Android` 与 `Package` 分别构建 APK 和生成两个 ZIP。

可按以下方式分段运行。`-From` 和 `-To` 均包含指定步骤。单独重跑 `Bake` 需保留同一次导出的 `world.bin` 和 `world.json`。

~~~powershell
pwsh -File work/v8/rebuild20.ps1 -To Font -Python .\.venv\Scripts\python.exe
pwsh -File work/v8/rebuild20.ps1 -From Unity -To Unity -Python .\.venv\Scripts\python.exe
pwsh -File work/v8/rebuild20.ps1 -Steps Android,Package -Python .\.venv\Scripts\python.exe
~~~
