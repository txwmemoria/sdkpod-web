---
title: 'Rearranging the iPhone home screen from a Mac: no wipe, no jailbreak'
tagline: Read the layout, reshape it in a script, write it back in one go
lede: 'A phone with over a hundred apps spread across five or six pages, folders with duplicate names, things filed in the wrong place. Dragging it all by hand takes ages, and iOS gives ordinary users no way to arrange icons in bulk. This note records the process we actually used: connect the phone to a Mac by cable, read the home screen layout, generate a new one with a script, and write it back in one go. No wipe, no jailbreak, and the widgets stay where they are.'
topic: Tools
date: '2026-12-14'
draft: false
---

## The short version

| Method | Read layout | Write layout | Cost |
|---|---|---|---|
| Shortcuts, Finder sync | No | No | Not possible |
| Apple Configurator's `cfgutil` | Yes | Supervised devices only | Supervising a phone means erasing it |
| iPhone Mirroring + simulated drags | You can see it | Yes, one icon at a time | Slow, drags can miss |
| pymobiledevice3 talking to SpringBoard | Yes | Yes | Third-party open-source tool, a little Python |

We ended up combining two of them: `cfgutil` gives a clean listing that is easy to check, and pymobiledevice3 does the backup and the write. Tested on an iPhone running iOS 27.3, an ordinary personal device, neither supervised nor jailbroken.

## Why iOS can't do it on its own

iTunes once let you drag icons around the home screen from a computer. That feature was removed, and Finder sync never picked it up. Shortcuts can open apps and change settings, but it cannot touch icon positions.

Managed devices can receive a Home Screen Layout profile through MDM, and Apple Configurator can apply the same thing, but both are aimed at supervised devices. Supervising your own phone means erasing it first, which is not worth it.

## Step 1: read the current layout

Install Apple Configurator from the Mac App Store, connect the iPhone by cable and tap "Trust This Computer" on the phone.

`cfgutil` lives inside the app bundle and may not be on your PATH:

```bash
CFG="/Applications/Apple Configurator.app/Contents/MacOS/cfgutil"
"$CFG" list
"$CFG" --format JSON get-icon-layout > layout.json
```

The output is a nested array: the first element is the dock, each following element is a page; a folder is `["Folder name", [apps on page 1], [apps on page 2]]`, and apps are bundle ids. Widgets are not included.

Bundle ids are hard to read. Xcode's `devicectl` can map them to app names:

```bash
xcrun devicectl list devices
xcrun devicectl device info apps --device <device id> --include-all-apps --json-output apps.json
```

Join the two files and you get a listing of which page, which folder and what is in it. That listing alone showed a lot: three folders all named "Productivity", a "Books" folder full of music and video apps, and Settings and the App Store hidden on the second page of a folder.

## Step 2: install pymobiledevice3 and back up

[pymobiledevice3](https://github.com/doronz88/pymobiledevice3) is an open-source Python tool that talks to the iPhone's system services over USB. One of them, the SpringBoard service (the home screen process), can read and write the icon layout; it is what iTunes used to arrange icons.

Install it into its own virtual environment so it stays out of the system Python:

```bash
python3 -m venv ~/.pmd3
~/.pmd3/bin/pip install pymobiledevice3
```

**Back up before changing anything.** This script saves the current layout as a plist, exactly as the phone reports it. That file is your undo button:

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

In our setup the script prints an `Event loop is closed` traceback as it exits. That happens while the connection is being torn down; the file has already been written and the error can be ignored.

## Reading the layout file

`backup.plist` has much more detail than the `cfgutil` output:

- The top level is an array: item 0 is the dock, each later item is a page.
- An app is a dictionary with `bundleIdentifier`, `displayName` and a few more fields.
- A folder is a dictionary with `listType: folder`; `displayName` is its name and `iconLists` holds its pages, one array per page.
- Widgets carry `elementType: widget` and a `gridSize` (small, medium and so on). A widget stack keeps its widgets in `elements`. Siri Suggestions is `elementType: appPredictions`.

Widgets take up grid cells too. A page has 4 columns and 6 rows, 24 cells; a small widget takes 4 and a medium one 8. Our first page had one medium widget, three small ones and 4 apps, exactly 24 cells. So when building the new layout it is best to keep the widget pages as they are.

## Step 3: build the new layout in a script

The idea is simple: put every app dictionary into a "pool" keyed by name, take them out one by one into the folders you define, and at the end check that the pool is empty. Anything left over is an error, so no app gets lost.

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

A few details:

- Picking apps by `displayName` is convenient, but names repeat. Microsoft's and Google's authenticator apps are both called Authenticator, so each name in the pool maps to a list.
- A few app dictionaries have no `bundleIdentifier`, only `displayIdentifier` (GarageBand, in our case), so accept either.
- A folder page holds 9 apps; past that you have to swipe inside the folder. We kept every folder at 9 or fewer so each one shows everything as soon as it opens.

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

No restart is needed: reading the layout right after the write already returns the new one. To be safe, read it once more with `cfgutil get-icon-layout` and check that the total number of apps matches what you had before.

To undo everything, write the backup from step 2 back:

```bash
~/.pmd3/bin/python sb_set.py backup.plist after.plist
```

## The big gotcha: App Library apps come back

After the first write the app count was right but there were more pages: fifty-odd apps that had lived only in the App Library, never on the home screen, had been appended to the end of the home screen, three extra pages of loose icons.

SpringBoard treats any app the new layout does not mention as newly installed and places it on the home screen by its default rules. The interface has no way to say "App Library only".

The fix is to give every app a place in the new layout: write once, read it back, file the extra apps into folders, and write again. The "pool must be empty" check at the end of the script exists for exactly this. If you really want some apps to live only in the App Library, you still have to remove them from the home screen by hand on the phone after the write.

## Summary

- Reading: `cfgutil get-icon-layout` gives a clean listing that is good for checking.
- Writing: pymobiledevice3's `set_icon_state` works on an unsupervised personal device, and widgets can be kept as they are.
- Always back up before writing, and always read back afterwards to check.
- Every app needs a place in the new layout, or the system puts it back on the home screen.

Rearranging 160-odd apps this way took a few minutes from the first read to the final check. The time goes into deciding on the categories, not into dragging icons.
