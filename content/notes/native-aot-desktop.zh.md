---
title: 把 Avalonia 桌面应用编成一个原生 exe：Native AOT 发布记录
tagline: Lumishot 0.1.0 的打包与自动发布
lede: 截图工具最怕慢：按下快捷键，窗口要立刻出来。Lumishot 用 Avalonia 12 和 .NET 9 写成，发布时用 Native AOT 编译成原生程序，用户不需要装 .NET。这篇记下项目里为 AOT 做的几处设置、包的体积都花在哪，以及用 GitHub Actions 自动出包时踩到的坑。
topic: 桌面开发
date: '2026-12-07'
related_url: /zh/apps/lumishot/
related_label: Lumishot 光截
draft: false
---

## 为什么用 Native AOT

普通的 .NET 程序启动时要由 JIT 把中间代码编译成机器码，第一次打开某个窗口也要现编。对一个常驻托盘、随时被快捷键唤起的截图工具，这段等待是能感觉到的。Native AOT 在发布时就把整个程序编译成原生代码：启动不需要 JIT，内存占用更小，而且发布出来的是一个不依赖 .NET 运行时的 exe。

代价是一些「运行时才决定」的能力用不了或者要改写：反射、动态生成代码、按名字找类型。Avalonia 和 .NET 9 在这方面已经准备得比较好，但项目自己的代码也要配合。

## 项目里为 AOT 做的设置

```
<PublishAot>true</PublishAot>
<RuntimeIdentifier>win-x64</RuntimeIdentifier>
<OptimizationPreference>Speed</OptimizationPreference>
<SatelliteResourceLanguages>zh-CN</SatelliteResourceLanguages>
<AvaloniaUseCompiledBindingsByDefault>true</AvaloniaUseCompiledBindingsByDefault>
```

- **编译绑定**。Avalonia 默认的数据绑定靠反射按名字找属性。打开编译绑定后，XAML 里的绑定在编译时就生成代码，既兼容 AOT，写错属性名也会在编译时报错。
- **源生成的 JSON**。设置文件用 `System.Text.Json` 读写，但不用反射版的序列化器，而是用 `[JsonSerializable(typeof(AppSettings))]` 让编译器生成序列化代码。
- **只留需要的语言资源**。界面只有中英文，`SatelliteResourceLanguages` 只保留 zh-CN，依赖包里其他语言的资源不会打进去。
- **系统 DLL 只从 System32 加载**。程序调用了不少 Win32 接口，程序集上加了 `DefaultDllImportSearchPaths(System32)`，防止同目录下同名的 DLL 被优先加载。

## 体积都花在哪

0.1.0 的发布目录一共 49.8 MiB，打成 zip 是 21.8 MiB。里面只有六个文件：

| 文件 | 大小 | 是什么 |
| --- | --- | --- |
| `Lumishot.exe` | 31.8 MiB | 程序本身，连同 .NET 运行库和 Avalonia，全部编成原生代码 |
| `libSkiaSharp.dll` | 11.1 MiB | Skia 绘图引擎，Avalonia 用它渲染界面，截图的美化和导出也靠它 |
| `av_libglesv2.dll` | 5.1 MiB | ANGLE，把 OpenGL ES 调用翻译成 Direct3D，用于 GPU 渲染 |
| `libHarfBuzzSharp.dll` | 1.7 MiB | HarfBuzz 文字排版 |
| `zh-CN/Lumishot.resources.dll` | 36 KiB | 中文界面文字 |
| `build-info.json` | < 1 KB | 版本、提交号、构建时间、exe 的 SHA-256 |

有一个容易漏掉的地方：SkiaSharp 和 HarfBuzz 的 NuGet 包会把原生调试符号（`.pdb`，约 100 MB）一起复制到发布目录。分发时用不到，项目里加了一个在发布后执行的 MSBuild 目标把它们删掉，不然包会大好几倍。

## AOT 需要 C++ 工具链

Native AOT 最后一步是调用 MSVC 的链接器，所以本机要装 Visual Studio 的「使用 C++ 的桌面开发」工作负载。.NET 通过 `vswhere.exe` 找它，而 vswhere 默认不在 PATH 里，于是本地的发布脚本会先把 Visual Studio Installer 的目录加进 PATH。GitHub 提供的 `windows-latest` 机器已经装好了这套工具，CI 上可以直接发布。

## 自动发布的流程

源码仓库是私有的，安装包放在一个单独的公开仓库，网站上的下载链接指向那里。工作流分两条：

- **CI**：每次推送和 PR，在 Windows 上构建并运行项目自带的回归程序。它不是 `dotnet test`，而是一个独立的可执行程序，跑完打印「多少项通过、多少项失败」，失败时退出码非 0，CI 就据此判断。0.1.0 时一共 113 项。
- **Release**：打 `v*` 标签时，先核对标签和项目文件里的版本号一致，再跑一遍回归检查，然后 AOT 发布、打 zip、算 SHA-256，最后建 Release。

第一次正式发布就踩了一个小坑：校验文件是在 Windows 上用 PowerShell 写的，行尾是 CRLF。`shasum -c` 和 `sha256sum -c` 会把行尾的 `\r` 当作文件名的一部分，于是报「找不到文件」。改成用 `WriteAllText` 写入、只用 LF 结尾就好了。

## 顺带一提：改名时别丢用户数据

这个项目开发时叫 Snapper，发布前改名为 Lumishot。程序把设置和截图历史存在 `%APPDATA%` 和 `%LOCALAPPDATA%` 下以应用名命名的文件夹里，改名意味着老用户一升级，设置和历史就「不见了」。所以新版第一次启动时，会在读取任何设置之前，把旧名字的文件夹整个搬到新名字下，并删掉旧的开机启动项。有一处故意没改名：分享功能的密钥用 Windows DPAPI 加密时附带的一串固定字符串。它变了，已经保存的密钥就解不开了。

## 还没解决的

- 程序没有代码签名，第一次运行会被 SmartScreen 拦一下，需要点「仍要运行」。代码签名证书是下一步要考虑的事。
- 目前只有 Windows x64。程序里截图、录屏、OCR 都直接调用 Windows 接口，移植到其他系统不是改个编译目标的事。
