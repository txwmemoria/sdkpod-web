---
title: 用 Mac 自动整理 iPhone 主屏幕：不抹机、不越狱
tagline: 读出布局、改成想要的样子、一次写回手机
lede: 手机里装了一百多个 App，散在五六页上，文件夹重名、分类乱放。手动拖一遍要很久，iOS 也没有给普通用户提供批量排列图标的办法。这篇记下我们实际用过的一套流程：用数据线连上 Mac，先读出主屏幕布局，用脚本生成新布局，再一次写回手机。全程不抹机、不越狱，小组件也能保留。
topic: 工具
date: '2026-12-14'
draft: false
---

## 先说结论

| 方法 | 能读布局 | 能写布局 | 代价 |
|---|---|---|---|
| 快捷指令、Finder 同步 | 否 | 否 | 做不到 |
| Apple Configurator 的 `cfgutil` | 能 | 需要受监管设备 | 设成受监管要抹掉整台手机 |
| iPhone 镜像 + 模拟拖动 | 看得到 | 能，但一次拖一个 | 慢，容易拖歪 |
| pymobiledevice3 调 SpringBoard 服务 | 能 | 能 | 第三方开源工具，要自己写一点 Python |

我们最后用的是两者结合：`cfgutil` 读一份清晰的布局清单方便核对，pymobiledevice3 负责备份和写回。实测环境是 iOS 27.3 的 iPhone，普通个人设备，没有受监管，也没有越狱。

## 为什么 iOS 自己做不到

很早以前 iTunes 可以在电脑上拖图标排主屏幕，后来这个功能被去掉了，Finder 同步也没有接上。快捷指令能开 App、改设置，但碰不到图标位置。

企业设备可以用 MDM 下发「主屏幕布局」描述文件，Apple Configurator 也有同样的功能，但它们面向的是受监管（supervised）设备。把自己的手机设成受监管，需要先抹掉整台手机，不值得。

## 第一步：读出现在的布局

在 Mac 上从 App Store 装 Apple Configurator，用数据线连上 iPhone，手机上点「信任此电脑」。

`cfgutil` 就在 App 包里，不一定在 PATH 上：

```bash
CFG="/Applications/Apple Configurator.app/Contents/MacOS/cfgutil"
"$CFG" list
"$CFG" --format JSON get-icon-layout > layout.json
```

输出是一个嵌套数组：第一个元素是底栏，后面每个元素是一页；文件夹写成 `["文件夹名", [第一页的 App], [第二页的 App]]`，App 用 bundle id 表示。它不包含小组件。

bundle id 不好读，可以用 Xcode 自带的 `devicectl` 换成 App 名字：

```bash
xcrun devicectl list devices
xcrun devicectl device info apps --device <设备 ID> --include-all-apps --json-output apps.json
```

把两份文件对一下，就能得到一份「第几页、哪个文件夹、里面有什么」的清单。光是这份清单就能看出很多问题：我们看到了三个都叫「效率」的文件夹，「图书」文件夹里放的是音乐和视频 App，设置和 App Store 藏在一个文件夹的第二页。

## 第二步：装 pymobiledevice3 并备份

[pymobiledevice3](https://github.com/doronz88/pymobiledevice3) 是一个开源的 Python 工具，通过 USB 和 iPhone 上的各种系统服务通信。其中 SpringBoard 服务（主屏幕的那个进程）提供了读写图标布局的接口，当年 iTunes 排图标用的就是它。

装在一个独立的虚拟环境里，不影响系统：

```bash
python3 -m venv ~/.pmd3
~/.pmd3/bin/pip install pymobiledevice3
```

**动手之前先备份。** 下面这个脚本把当前布局原样存成 plist，这份文件就是你的后悔药：

```python
# sb_get.py：把当前主屏幕布局存成 plist
import asyncio, inspect, plistlib, sys
from pymobiledevice3.lockdown import create_using_usbmux
from pymobiledevice3.services.springboard import SpringBoardServicesService

async def aw(x):  # 兼容同步和异步两种版本的接口
    return (await x) if inspect.isawaitable(x) else x

async def main():
    sb = SpringBoardServicesService(await aw(create_using_usbmux()))
    state = await aw(sb.get_icon_state(format_version="2"))
    plistlib.dump(state, open(sys.argv[1], "wb"), fmt=plistlib.FMT_XML)

asyncio.run(main())
```

```bash
~/.pmd3/bin/python sb_get.py backup.plist
```

在我们的环境里，脚本退出时会打印一段 `Event loop is closed` 的报错，那是连接清理阶段的问题，文件已经正常写好，可以忽略。

## 看懂布局文件

`backup.plist` 比 `cfgutil` 的输出详细得多，结构是：

- 顶层是一个数组，第 0 项是底栏，后面每项是一页；
- 普通 App 是一个字典，有 `bundleIdentifier`、`displayName` 等字段；
- 文件夹是 `listType: folder` 的字典，`displayName` 是文件夹名，`iconLists` 是文件夹里的分页，每页一个数组；
- 小组件带 `elementType: widget` 和 `gridSize`（small、medium 等）；叠放的小组件把几个小组件放在 `elements` 里；Siri 建议是 `elementType: appPredictions`。

小组件也占格子：一页是 4 列 6 行共 24 格，小号小组件占 4 格，中号占 8 格。我们的第一页有一个中号、三个小号小组件再加 4 个 App，正好占满 24 格。所以排新布局时，那些小组件所在的页最好原样保留。

## 第三步：用脚本生成新布局

思路很简单：先把所有 App 的字典按名字收进一个「池子」，再按你写的分类一个个取出来，装进新的文件夹。最后检查池子是不是空了，有剩下的就报错，保证没有 App 被漏掉。

```python
# build.py：按分类生成新布局（节选）
import plistlib, sys

S = plistlib.load(open(sys.argv[1], "rb"))
pool = {}

def walk(x):
    if x.get("listType") == "folder":
        for page in x["iconLists"]:
            for y in page:
                walk(y)
    elif x.get("elementType") is None and ("bundleIdentifier" in x or "displayIdentifier" in x):
        pool.setdefault(x["displayName"], []).append(x)

for page in S[2:]:          # 底栏和第一页（小组件页）原样保留
    for x in page:
        walk(x)

def take(name):
    if not pool.get(name):
        sys.exit(f"找不到 {name}")
    return pool[name].pop(0)

def folder(title, names):
    items = [take(n) for n in names]
    # 每页最多 9 个，超过的放到文件夹第二页
    return {"displayName": title, "listType": "folder",
            "iconLists": [items[i:i + 9] for i in range(0, len(items), 9)]}

predictions = [x for x in S[2] if x.get("elementType") == "appPredictions"]
page2 = predictions + [take(n) for n in ["Settings", "Notes", "Chrome"]] + [
    folder("工具", ["Calculator", "Voice Memos", "Files"]),
    folder("音乐", ["Music", "Classical"]),
    # ……按自己的习惯继续写
]
page3 = [folder("学习", ["Books", "Translate"])]

left = [n for n, l in pool.items() for _ in l]
if left:
    sys.exit(f"还没分类：{left}")

plistlib.dump([S[0], S[1], page2, page3], open(sys.argv[2], "wb"), fmt=plistlib.FMT_XML)
```

几个细节：

- 按 `displayName` 取 App 很方便，但会有重名，比如微软和谷歌的身份验证器都叫 Authenticator，所以池子里每个名字对应的是一个列表。
- 个别 App 的字典里没有 `bundleIdentifier`，只有 `displayIdentifier`（我们碰到的是库乐队），两个都要认。
- 文件夹一页最多 9 个，超过了打开时要滑。我们分类时尽量让每个文件夹不超过 9 个，这样一打开就能看全。

## 第四步：写回手机

```python
# sb_set.py：写入新布局，再读回来存一份
import asyncio, inspect, plistlib, sys
from pymobiledevice3.lockdown import create_using_usbmux
from pymobiledevice3.services.springboard import SpringBoardServicesService

async def aw(x):
    return (await x) if inspect.isawaitable(x) else x

async def main():
    sb = SpringBoardServicesService(await aw(create_using_usbmux()))
    await aw(sb.set_icon_state(plistlib.load(open(sys.argv[1], "rb"))))
    state = await aw(sb.get_icon_state(format_version="2"))
    plistlib.dump(state, open(sys.argv[2], "wb"), fmt=plistlib.FMT_XML)
    print("pages after:", len(state))

asyncio.run(main())
```

```bash
~/.pmd3/bin/python sb_set.py new.plist after.plist
```

不用重启手机，写完马上读回来，拿到的就已经是新布局。保险起见，再用 `cfgutil get-icon-layout` 读一次，数一下 App 总数和写之前是否一致。

想恢复原样，把第二步的备份写回去就行：

```bash
~/.pmd3/bin/python sb_set.py backup.plist after.plist
```

## 最大的坑：App 资源库里的 App 会被加回来

第一次写回之后，App 数没少，页数却多了：原本只放在 App 资源库、不在主屏幕上的五十多个 App，被系统自动补到了主屏幕末尾，多出了三页散图标。

原因是新布局里没提到的 App，SpringBoard 会当成「新装的」，按默认规则放到主屏幕上。这个接口里没有「只放在资源库」的写法。

解决办法是在新布局里给每个 App 都安排一个位置：先写一次，读回来，把多出来的 App 也分进文件夹，再写一次。脚本最后的「池子必须为空」检查就是为这个加的。如果你很在意让某些 App 只留在资源库，写回之后还得在手机上手动「从主屏幕移除」。

## 小结

- 读布局：`cfgutil get-icon-layout` 给出清晰的清单，适合核对。
- 写布局：pymobiledevice3 的 `set_icon_state`，不受监管的个人设备上也能用，小组件可以原样保留。
- 写之前一定备份，写之后一定读回来核对。
- 每个 App 都要在新布局里有位置，否则会被系统补回主屏幕。

这套流程整理一百六十多个 App，从读布局到写完核对，前后几分钟。花时间的是想清楚分类，而不是拖图标。
