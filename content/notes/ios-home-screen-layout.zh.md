---
title: 用 Mac 自动整理 iPhone 主屏幕：不抹机、不越狱
tagline: '一百六十多个 App，用脚本排，一次写回去'
lede: '手机里一百六十多个 App，散在五六页上，光叫「效率」的文件夹就有三个。我不想一个个拖，就用数据线连上 Mac，把主屏幕布局读出来，用脚本重新排好，再写回手机。没有抹机，没有越狱，小组件也还在原位。'
topic: 工具
date: '2026-12-14'
draft: false
---

先看看有哪些路可走：

| 方法 | 能读布局 | 能写布局 | 代价 |
|---|---|---|---|
| 快捷指令、Finder 同步 | 否 | 否 | 做不到 |
| Apple Configurator 的 `cfgutil` | 能 | 需要受监管设备 | 设成受监管要抹掉整台手机 |
| iPhone 镜像 + 模拟拖动 | 看得到 | 能，但一次拖一个 | 慢，容易拖歪 |
| pymobiledevice3 调 SpringBoard 服务 | 能 | 能 | 第三方开源工具，要自己写一点 Python |

我用了两个：`cfgutil` 读出来的清单清楚，拿来核对；备份和写回交给 pymobiledevice3。手机是 iOS 27.3，普通个人设备，没有受监管，也没有越狱。

很早以前 iTunes 能在电脑上拖图标，后来这个功能没了，Finder 也没接上。快捷指令碰不到图标位置。公司的设备可以用 MDM 下发主屏幕布局，Apple Configurator 也行，但都要求手机受监管，而设成受监管得先抹掉整台手机，不值得。

## 第一步：读出现在的布局

在 Mac 上从 App Store 装 Apple Configurator，用数据线连上 iPhone，手机上点「信任此电脑」。`cfgutil` 就在 App 包里，不一定在 PATH 上：

```bash
CFG="/Applications/Apple Configurator.app/Contents/MacOS/cfgutil"
"$CFG" list
"$CFG" --format JSON get-icon-layout > layout.json
```

输出是一个嵌套数组：第一个元素是底栏，后面每个元素是一页；文件夹写成 `["文件夹名", [第一页的 App], [第二页的 App]]`，App 用 bundle id 表示。小组件不在里面。

bundle id 不好认，可以用 Xcode 自带的 `devicectl` 换成 App 名字：

```bash
xcrun devicectl list devices
xcrun devicectl device info apps --device <设备 ID> --include-all-apps --json-output apps.json
```

两份文件一对，每一页、每个文件夹里有什么就都清楚了。我这才看到自己手机有多乱：三个文件夹都叫「效率」，「图书」里放的是音乐和视频 App，设置和 App Store 藏在一个文件夹的第二页。

## 第二步：装 pymobiledevice3，先备份

[pymobiledevice3](https://github.com/doronz88/pymobiledevice3) 是一个开源的 Python 工具，通过 USB 和 iPhone 上的系统服务通信。主屏幕那个进程叫 SpringBoard，它的服务可以读写图标布局，当年 iTunes 排图标用的就是这个接口。

装在独立的虚拟环境里：

```bash
python3 -m venv ~/.pmd3
~/.pmd3/bin/pip install pymobiledevice3
```

动手之前一定先备份。下面的脚本把当前布局原样存成 plist，排坏了就靠它恢复：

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

我这里脚本退出时会打印一段 `Event loop is closed` 的报错，那是断开连接时的问题，文件已经写好了，不用管。

## 布局文件长什么样

`backup.plist` 比 `cfgutil` 的输出详细得多。顶层是一个数组，第 0 项是底栏，后面每项是一页。里面会碰到这几种东西：

- App 是一个字典，有 `bundleIdentifier`、`displayName` 等字段；
- 文件夹是 `listType: folder` 的字典，`displayName` 是名字，`iconLists` 是里面的分页，每页一个数组；
- 小组件带 `elementType: widget` 和 `gridSize`（small、medium 等），叠放的小组件把几个放在 `elements` 里，Siri 建议是 `elementType: appPredictions`。

小组件也占格子。一页 4 列 6 行，共 24 格，小号占 4 格，中号占 8 格。我的第一页有一个中号、三个小号，再加 4 个 App，正好占满。有小组件的那一页，最好原样留着别动。

## 第三步：排新布局

脚本先把所有 App 按名字收进一个「池子」，再照你写的分类一个个取出来，放进新文件夹。最后池子里要是还有剩的，就报错，这样不会漏掉 App。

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

有几处要留意。名字会重复，微软和谷歌的身份验证器都叫 Authenticator，所以池子里每个名字对应一个列表。个别 App 没有 `bundleIdentifier`，只有 `displayIdentifier`，我碰到的是库乐队，两个字段都要认。文件夹一页最多放 9 个，再多就得滑，我尽量没让哪个文件夹超过 9 个。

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

不用重启，写完马上读，拿到的就是新布局。再用 `cfgutil get-icon-layout` 读一次，数一下 App 总数和之前是不是一样。

想恢复原样，把备份写回去：

```bash
~/.pmd3/bin/python sb_set.py backup.plist after.plist
```

## 多出来三页

第一次写回之后，App 一个没少，页数却多了。五十多个原本只放在 App 资源库里的 App，全被补到了主屏幕末尾，散成三页。

新布局里没提到的 App，SpringBoard 会当成刚装的，按默认规则放上主屏幕。这个接口里也没有「只放在资源库」的写法。

所以每个 App 都得有个位置。先写一次，读回来，把多出来的也分进文件夹，再写一次。脚本最后检查池子是不是空的，就是为了这个。真想让某些 App 只留在资源库，写完以后还得在手机上手动「从主屏幕移除」。

从读布局到写完核对，前后几分钟。想清楚怎么分类花的时间更多。
