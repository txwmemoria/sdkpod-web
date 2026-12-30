---
title: 'Compiling an Avalonia desktop app into one native exe: notes on Native AOT'
tagline: 'Lumishot 0.1.0: six files, 49.8 MiB'
lede: 'Lumishot is a screenshot tool, so the window has to be there as soon as you press the shortcut. It''s written with Avalonia 12 and .NET 9 and compiled to a native program with Native AOT, so users don''t need to install .NET. These are the settings I changed, what the 49.8 MiB consists of, and the line ending that spoiled the first release.'
topic: Desktop
date: '2026-12-07'
related_url: /en/apps/lumishot/
related_label: Lumishot
draft: false
---

A regular .NET program has the JIT compile it at start-up, and again the first time each window opens. A screenshot tool sits in the tray and gets called up at any moment, so you notice that wait. Native AOT compiles everything when I publish. There's no JIT at start-up, and it uses less memory.

In return, reflection, code generated at run time and looking types up by name either stop working or need rewriting. Avalonia and .NET 9 are well prepared for that. The rest was my own code.

## The settings

```
<PublishAot>true</PublishAot>
<RuntimeIdentifier>win-x64</RuntimeIdentifier>
<OptimizationPreference>Speed</OptimizationPreference>
<SatelliteResourceLanguages>zh-CN</SatelliteResourceLanguages>
<AvaloniaUseCompiledBindingsByDefault>true</AvaloniaUseCompiledBindingsByDefault>
```

The last line turns on compiled bindings. By default Avalonia finds properties by name through reflection. With this on, bindings become code at build time, which works with AOT, and a misspelt property name is a build error.

Settings are read and written with `System.Text.Json`, and that can't go through reflection either. It takes `[JsonSerializable(typeof(AppSettings))]`, which has the compiler generate the code.

The interface is only in English and Chinese, so `SatelliteResourceLanguages` keeps zh-CN and leaves out the other languages that come with dependencies. The app also calls a lot of Win32 functions, so I marked the assembly `DefaultDllImportSearchPaths(System32)`. That way a DLL with the same name next to the exe can't get loaded first.

## What's in 49.8 MiB

The 0.1.0 publish folder is 49.8 MiB, or 21.8 MiB zipped. It has six files:

| File | Size | What it is |
| --- | --- | --- |
| `Lumishot.exe` | 31.8 MiB | The app, with the .NET libraries and Avalonia, all compiled to native code |
| `libSkiaSharp.dll` | 11.1 MiB | Skia, which Avalonia renders with; the beautifying and exporting use it too |
| `av_libglesv2.dll` | 5.1 MiB | ANGLE, translating OpenGL ES to Direct3D for GPU rendering |
| `libHarfBuzzSharp.dll` | 1.7 MiB | HarfBuzz text shaping |
| `zh-CN/Lumishot.resources.dll` | 36 KiB | Chinese UI text |
| `build-info.json` | < 1 KB | Version, commit, build time and the exe's SHA-256 |

The SkiaSharp and HarfBuzz NuGet packages also drop their debug symbols (`.pdb`, about 100 MB) into the publish folder, and users have no use for them. I added an MSBuild target that deletes them after publishing. Otherwise the download would be several times larger.

## Releasing

The last step of AOT uses the MSVC linker, so you need Visual Studio's "Desktop development with C++". .NET finds it through `vswhere.exe`, which isn't on PATH by default, so my publish script adds the Visual Studio Installer folder first. GitHub's `windows-latest` machines have all of it already.

The source is in a private repository and the downloads are in a public one, which the website links to. On every push and pull request, CI builds on Windows and runs the project's own regression program. I don't use `dotnet test`. It's a standalone executable that prints how many checks passed and failed, and exits non-zero if any did. There were 113 checks at 0.1.0.

A `v*` tag makes a release. It checks the tag against the version in the project file, runs the regression checks again, then compiles, zips, computes the SHA-256 and creates the release.

On the very first one, the checksum didn't work. `shasum -c` said the file didn't exist. PowerShell had written the checksum file on Windows with CRLF line endings, and both `shasum -c` and `sha256sum -c` took the `\r` as part of the file name. I switched to `WriteAllText` with a plain LF, and that was it.

## It used to have another name

Lumishot was called Snapper during development, and I renamed it before release. Settings and screenshot history live in folders named after the app under `%APPDATA%` and `%LOCALAPPDATA%`, so after a plain rename, everything would "disappear" for anyone upgrading. On first launch the new version moves the old folder to the new name before it reads any settings, and removes the old start-up entry.

One thing I left alone on purpose. The keys for sharing are encrypted with Windows DPAPI together with a fixed string, and that string still has the old name in it. Change it and saved keys can't be decrypted.

The app isn't code-signed yet, so SmartScreen stops it on first run and you have to choose "Run anyway". A certificate is the next thing to look at. It's also Windows x64 only. Capture, recording and OCR call Windows directly, so another platform would mean rewriting a good part of it.
