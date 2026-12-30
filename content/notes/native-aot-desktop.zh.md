---
title: 把 Avalonia 桌面应用编成一个原生 exe：Native AOT 发布记录
tagline: 'Lumishot 0.1.0：六个文件，49.8 MiB'
lede: 'Lumishot 是截图工具，按下快捷键，窗口就得出来。它用 Avalonia 12 和 .NET 9 写成，发布时用 Native AOT 编成原生程序，用户不用装 .NET。这里记下我改了哪些设置、49.8 MiB 都是什么，还有第一次发布时惹麻烦的换行符。'
topic: 桌面开发
date: '2026-12-07'
related_url: /zh/apps/lumishot/
related_label: Lumishot 光截
draft: false
---

普通的 .NET 程序启动时要由 JIT 现场编译，第一次打开某个窗口也要编。截图工具平时待在托盘里，随时会被叫出来，这点等待感觉得到。Native AOT 在发布时就全部编好，启动不用 JIT，内存占用也更小。

代价是反射、动态生成代码、按名字找类型这些事，要么不能用，要么得改写。Avalonia 和 .NET 9 自己准备得不错，剩下的是我这边的代码。

## 改了哪些设置

```
<PublishAot>true</PublishAot>
<RuntimeIdentifier>win-x64</RuntimeIdentifier>
<OptimizationPreference>Speed</OptimizationPreference>
<SatelliteResourceLanguages>zh-CN</SatelliteResourceLanguages>
<AvaloniaUseCompiledBindingsByDefault>true</AvaloniaUseCompiledBindingsByDefault>
```

最后一行打开了编译绑定。Avalonia 默认靠反射按名字找属性，打开后绑定在编译时就生成代码，AOT 能用，属性名写错了编译时也会报出来。

设置文件用 `System.Text.Json` 读写，同样不能走反射，要写上 `[JsonSerializable(typeof(AppSettings))]`，让编译器生成序列化代码。

界面只有中英文，所以 `SatelliteResourceLanguages` 只留 zh-CN，依赖包里其他语言的资源就不会打进来。另外程序调用了不少 Win32 接口，我给程序集加了 `DefaultDllImportSearchPaths(System32)`，免得同目录下一个同名的 DLL 被抢先加载。

## 49.8 MiB 都是什么

0.1.0 的发布目录是 49.8 MiB，打成 zip 是 21.8 MiB，一共六个文件：

| 文件 | 大小 | 是什么 |
| --- | --- | --- |
| `Lumishot.exe` | 31.8 MiB | 程序本身，连同 .NET 运行库和 Avalonia，全部编成原生代码 |
| `libSkiaSharp.dll` | 11.1 MiB | Skia 绘图引擎，Avalonia 用它渲染界面，截图的美化和导出也靠它 |
| `av_libglesv2.dll` | 5.1 MiB | ANGLE，把 OpenGL ES 调用翻译成 Direct3D，用于 GPU 渲染 |
| `libHarfBuzzSharp.dll` | 1.7 MiB | HarfBuzz 文字排版 |
| `zh-CN/Lumishot.resources.dll` | 36 KiB | 中文界面文字 |
| `build-info.json` | < 1 KB | 版本、提交号、构建时间、exe 的 SHA-256 |

SkiaSharp 和 HarfBuzz 的 NuGet 包还会往发布目录里塞调试符号（`.pdb`），约 100 MB，用户根本用不上。我加了一个发布后执行的 MSBuild 目标把它们删掉，不然包会大好几倍。

## 发布

AOT 的最后一步要用 MSVC 的链接器，所以本机得装 Visual Studio 的「使用 C++ 的桌面开发」。.NET 靠 `vswhere.exe` 找它，而 vswhere 默认不在 PATH 里，我的发布脚本会先把 Visual Studio Installer 的目录加进去。GitHub 的 `windows-latest` 机器上这些都装好了。

源码仓库是私有的，安装包放在另一个公开仓库，网站的下载链接指向那里。每次推送和 PR，CI 都在 Windows 上构建，再跑项目自带的回归程序。我没用 `dotnet test`，它就是一个独立的可执行程序，跑完打印多少项通过、多少项失败，失败时退出码非 0。0.1.0 时有 113 项。

打 `v*` 标签就会正式发布：先核对标签和项目文件里的版本号，再跑一遍回归，然后编译、打 zip、算 SHA-256、建 Release。

第一次发布，校验就过不去，`shasum -c` 说找不到文件。问题出在校验文件上：它是在 Windows 上用 PowerShell 写的，行尾是 CRLF，`shasum -c` 和 `sha256sum -c` 都把那个 `\r` 当成了文件名的一部分。改用 `WriteAllText`，只写 LF，就好了。

## 改过一次名

Lumishot 开发时叫 Snapper，发布前才改名。设置和截图历史存在 `%APPDATA%` 和 `%LOCALAPPDATA%` 下以应用名命名的文件夹里，直接改名，老用户一升级就全「不见了」。所以新版第一次启动时，会先把旧文件夹整个搬到新名字下，再去读设置，旧的开机启动项也一并删掉。

有一处我故意没改。分享功能的密钥是用 Windows DPAPI 加密的，加密时附带一串固定字符串，里面还是旧名字。改了它，已经保存的密钥就解不开了。

程序还没有代码签名，第一次运行会被 SmartScreen 拦一下，要点「仍要运行」，证书是下一步要考虑的事。系统也只支持 Windows x64，截图、录屏、OCR 都直接调用 Windows 接口，换平台要重写不少东西。
