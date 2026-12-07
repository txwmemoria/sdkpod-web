---
title: 'Compiling an Avalonia desktop app into one native exe: notes on Native AOT'
tagline: Packaging and automated releases for Lumishot 0.1.0
lede: 'A screenshot tool has to be fast: press the shortcut and the window should already be there. Lumishot is written with Avalonia 12 and .NET 9 and published with Native AOT, so users don''t need .NET installed. This note records the project settings AOT needed, where the package size goes, and what we ran into automating releases with GitHub Actions.'
topic: Desktop
date: '2026-12-07'
related_url: /en/apps/lumishot/
related_label: Lumishot
draft: false
---

## Why Native AOT

A regular .NET program has the JIT compile intermediate code to machine code at start-up, and again the first time each window opens. For a tray app summoned by a hotkey, that delay is noticeable. Native AOT compiles the whole program to native code at publish time: no JIT at start-up, less memory, and an exe that doesn't depend on the .NET runtime.

The cost is that things decided at run time either stop working or need rewriting: reflection, generated code, looking types up by name. Avalonia and .NET 9 are well prepared for this, but the project's own code has to cooperate.

## Project settings for AOT

```
<PublishAot>true</PublishAot>
<RuntimeIdentifier>win-x64</RuntimeIdentifier>
<OptimizationPreference>Speed</OptimizationPreference>
<SatelliteResourceLanguages>zh-CN</SatelliteResourceLanguages>
<AvaloniaUseCompiledBindingsByDefault>true</AvaloniaUseCompiledBindingsByDefault>
```

- **Compiled bindings**. Avalonia's default data binding finds properties by name through reflection. With compiled bindings, XAML bindings become generated code at build time, which works with AOT and turns a misspelt property into a build error.
- **Source-generated JSON**. Settings are read and written with `System.Text.Json`, but through code generated from `[JsonSerializable(typeof(AppSettings))]` rather than the reflection-based serializer.
- **Only the languages we ship**. The UI is English and Chinese, so `SatelliteResourceLanguages` keeps only zh-CN and resources for other languages in dependencies are left out.
- **System DLLs only from System32**. The app calls many Win32 functions, and the assembly is marked `DefaultDllImportSearchPaths(System32)` so a same-named DLL next to the exe can't be loaded first.

## Where the size goes

The 0.1.0 publish folder is 49.8 MiB, 21.8 MiB zipped. It contains six files:

| File | Size | What it is |
| --- | --- | --- |
| `Lumishot.exe` | 31.8 MiB | The app, with the .NET libraries and Avalonia, all compiled to native code |
| `libSkiaSharp.dll` | 11.1 MiB | Skia, which Avalonia renders with; the beautifying and exporting use it too |
| `av_libglesv2.dll` | 5.1 MiB | ANGLE, translating OpenGL ES to Direct3D for GPU rendering |
| `libHarfBuzzSharp.dll` | 1.7 MiB | HarfBuzz text shaping |
| `zh-CN/Lumishot.resources.dll` | 36 KiB | Chinese UI text |
| `build-info.json` | < 1 KB | Version, commit, build time and the exe's SHA-256 |

One thing is easy to miss: the SkiaSharp and HarfBuzz NuGet packages copy their native debug symbols (`.pdb`, about 100 MB) into the publish folder. Nobody needs them in a download, so the project has an MSBuild target that runs after publishing and deletes them; otherwise the package would be several times larger.

## AOT needs a C++ toolchain

The last step of Native AOT runs the MSVC linker, so the machine needs Visual Studio's "Desktop development with C++" workload. .NET finds it through `vswhere.exe`, which isn't on PATH by default, so the local publish script adds the Visual Studio Installer folder to PATH first. GitHub's `windows-latest` runners already have the toolchain, so CI can publish directly.

## The release pipeline

The source repository is private and the downloads live in a separate public repository, which the website links to. There are two workflows:

- **CI** runs on every push and pull request: build on Windows and run the project's own regression program. It isn't `dotnet test` but a standalone executable that prints how many checks passed and failed and exits non-zero on failure, which is what CI goes by. At 0.1.0 there were 113 checks.
- **Release** runs on a `v*` tag: check the tag matches the version in the project file, run the regression checks again, publish with AOT, zip, compute the SHA-256, and create the release.

The very first release hit a small snag: the checksum file was written by PowerShell on Windows with CRLF line endings. `shasum -c` and `sha256sum -c` treat the trailing `\r` as part of the file name and report that the file doesn't exist. Writing it with `WriteAllText` and a plain LF fixed it.

## An aside: don't lose user data when you rename

The project was called Snapper during development and was renamed Lumishot before release. Settings and screenshot history live in folders named after the app under `%APPDATA%` and `%LOCALAPPDATA%`, so a rename would make them "disappear" for anyone upgrading. The new version therefore moves the old folders to the new name on first launch, before any settings are read, and removes the old start-up entry. One thing deliberately kept the old name: the fixed string mixed into Windows DPAPI encryption for the sharing keys. If it changed, saved keys could no longer be decrypted.

## Still open

- The app isn't code-signed, so SmartScreen stops it on first run until you choose Run anyway. A signing certificate is the next thing to look at.
- It is Windows x64 only. Capture, recording and OCR call Windows APIs directly, so another platform is more than a change of build target.
