---
title: 'Rearranging the iPhone home screen from a Mac: no wipe, no jailbreak'
tagline: '160-odd apps, sorted by a script and written back in one go'
lede: 'I had 160-odd apps spread over five or six pages, and three folders all called "Productivity". I didn''t want to drag them one by one, so I connected the phone to a Mac, read the home screen layout, sorted it in a script and wrote it back. No wipe, no jailbreak, and the widgets stayed where they were.'
topic: Tools
date: '2026-12-14'
draft: false
---

These are the ways to do it:

| Method | Read layout | Write layout | Cost |
|---|---|---|---|
| Shortcuts, Finder sync | No | No | Not possible |
| Apple Configurator's `cfgutil` | Yes | Supervised devices only | Supervising a phone means erasing it |
| iPhone Mirroring + simulated drags | You can see it | Yes, one icon at a time | Slow, drags can miss |
| pymobiledevice3 talking to SpringBoard | Yes | Yes | Third-party open-source tool, a little Python |

I used two of them. `cfgutil` gives a clear listing, so I checked against that, and pymobiledevice3 did the backup and the writing. The phone runs iOS 27.3 and is an ordinary personal one, neither supervised nor jailbroken.

iTunes once let you drag icons around from a computer. That was removed, and Finder never picked it up. Shortcuts can't touch icon positions. Companies can push a home screen layout through MDM, and Apple Configurator can do it too, but both need a supervised device, and supervising your own phone means erasing it first. Not worth it.

## Step 1: read the current layout

Install Apple Configurator from the Mac App Store, connect the iPhone by cable and tap "Trust This Computer" on the phone. `cfgutil` lives inside the app bundle and may not be on your PATH:

```bash
CFG="/Applications/Apple Configurator.app/Contents/MacOS/cfgutil"
"$CFG" list
"$CFG" --format JSON get-icon-layout > layout.json
```

The output is a nested array. The first element is the dock and each one after it is a page. A folder looks like `["Folder name", [apps on page 1], [apps on page 2]]`, and apps are bundle ids. Widgets aren't included.

Bundle ids are hard to read, but Xcode's `devicectl` can turn them into names:

```bash
xcrun devicectl list devices
xcrun devicectl device info apps --device <device id> --include-all-apps --json-output apps.json
```

Put the two files together and you can see what's on every page and in every folder. That's when I saw what a mess it was: three folders called "Productivity", a "Books" folder full of music and video apps, and Settings and the App Store on the second page of a folder.

## Step 2: install pymobiledevice3 and back up

[pymobiledevice3](https://github.com/doronz88/pymobiledevice3) is an open-source Python tool that talks to the iPhone's system services over USB. The home screen process is called SpringBoard, and its service can read and write the icon layout. iTunes used the same interface.

Put it in its own virtual environment:

```bash
python3 -m venv ~/.pmd3
~/.pmd3/bin/pip install pymobiledevice3
```

Back up before you change anything. This script saves the current layout as a plist, exactly as the phone reports it. If the new one goes wrong, this is how you get the old one back:

```python
# sb_get.py: save the current home screen layout as a plist
import asyncio, inspect, plistlib, sys
from pymobiledevice3.lockdown import create_using_usbmux
from pymobiledevice3.services.springboard import SpringBoardServicesService

async def aw(x):  # works whether the API is sync or async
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

On my setup the script prints an `Event loop is closed` error as it exits. That comes from closing the connection. The file has already been written, so ignore it.

## What the layout file looks like

`backup.plist` has a lot more detail than `cfgutil` gives you. The top level is an array: item 0 is the dock, and each later item is a page. Inside you'll find:

- apps, as dictionaries with `bundleIdentifier`, `displayName` and a few more fields;
- folders, with `listType: folder`, the name in `displayName`, and `iconLists` holding one array per page;
- widgets, with `elementType: widget` and a `gridSize` (small, medium and so on). A stack keeps its widgets in `elements`, and Siri Suggestions is `elementType: appPredictions`.

Widgets take up cells too. A page is 4 columns by 6 rows, 24 cells. A small widget takes 4 and a medium one 8. My first page had one medium, three small and 4 apps, which filled it exactly. It's best to leave a page with widgets the way it is.

## Step 3: build the new layout

The script puts every app into a "pool" by name, then takes them out one by one into the folders you define. If anything is left in the pool at the end, it stops with an error, so no app gets lost.

```python
# build.py: build a new layout from your categories (excerpt)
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

for page in S[2:]:          # keep the dock and the first (widget) page as they are
    for x in page:
        walk(x)

def take(name):
    if not pool.get(name):
        sys.exit(f"not found: {name}")
    return pool[name].pop(0)

def folder(title, names):
    items = [take(n) for n in names]
    # at most 9 per folder page; the rest go to the folder's next page
    return {"displayName": title, "listType": "folder",
            "iconLists": [items[i:i + 9] for i in range(0, len(items), 9)]}

predictions = [x for x in S[2] if x.get("elementType") == "appPredictions"]
page2 = predictions + [take(n) for n in ["Settings", "Notes", "Chrome"]] + [
    folder("Tools", ["Calculator", "Voice Memos", "Files"]),
    folder("Music", ["Music", "Classical"]),
    # ...carry on with your own categories
]
page3 = [folder("Learning", ["Books", "Translate"])]

left = [n for n, l in pool.items() for _ in l]
if left:
    sys.exit(f"not placed yet: {left}")

plistlib.dump([S[0], S[1], page2, page3], open(sys.argv[2], "wb"), fmt=plistlib.FMT_XML)
```

Some things to watch for. Names repeat: Microsoft's and Google's authenticators are both called Authenticator, so each name in the pool holds a list. A few apps have no `bundleIdentifier`, only `displayIdentifier`. For me it was GarageBand, so accept both. And a folder page holds 9 apps before you have to swipe, so I kept every folder to 9 or fewer.

## Step 4: write it back

```python
# sb_set.py: write the new layout, then read it back and save a copy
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

You don't need to restart. Read the layout right after writing and you get the new one. Then read it once more with `cfgutil get-icon-layout` and check that the number of apps is the same as before.

To go back, write the backup:

```bash
~/.pmd3/bin/python sb_set.py backup.plist after.plist
```

## Three extra pages

After the first write no app was missing, but there were more pages. Fifty-odd apps that had only ever been in the App Library were now at the end of the home screen, loose, over three pages.

If the new layout doesn't mention an app, SpringBoard treats it as newly installed and puts it on the home screen by its default rules. The interface has no way to say "App Library only".

So every app needs a place. Write once, read it back, sort the extra ones into folders and write again. That's what the empty-pool check at the end of the script is for. If you really want an app only in the App Library, you still have to remove it from the home screen by hand afterwards.

From the first read to the final check it took a few minutes. Deciding on the folders took longer.
