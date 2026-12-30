---
title: Nobody touched the phone, and the game began to stutter
tagline: A dropped-frame case that isn't quite closed
lede: 'Left alone on a phone, Lunkercast would fall from 60 frames a second to the thirties after a while. The phone was not hot and the scene had not changed. It turned out that the graphics chip had slowed itself down. This note covers how we measured it, what we did about it, and why we can''t call it fixed yet.'
topic: Game development
date: '2026-12-30'
related_url: https://lunkercast.com/
related_label: Lunkercast
draft: false
---

## The symptom: it stutters when you stand still

Lunkercast is the lure-fishing game for iPhone we are working on; it is not released yet. It draws 60 frames a second, which leaves 16.7 milliseconds for each.

On 24 December we measured frame rates on a real phone. We switched off the power saver that drops to 30 frames when nobody is playing, and left the phone alone. The first half minute was steady. After about 28 seconds the rate fell to around 36 and stayed there. We ran it four times and it happened four times.

The system reported a normal temperature, so this was not the usual slowdown of a hot phone.

![Jiangnan Sluice: a two-storey sluice house and white houses with dark roofs behind the water](/assets/img/notes/lunkercast-jiangnan-sluice.jpg "One of the spots we tested on: Jiangnan Sluice. Picture from the game.")

## The cause: the graphics chip thinks it can rest

We used Xcode's Metal System Trace to record two seconds at two moments and see how fast the graphics chip was running:

| Moment | Speed of the chip | Picture |
|---|---|---|
| 12 seconds in | medium about half the time | nearly every frame on time |
| 45 seconds in | lowest all the time | about 17 ms to draw a frame |

When nobody touches the phone for a while, the system drops the graphics chip to its lowest speed to save power. The same picture that used to fit now takes 17 milliseconds, a hair over 16.7.

But the screen doesn't wait. A frame that is 0.3 milliseconds late has to wait for the next refresh, so it takes 33. The picture jumps between 60 and 30, which looks worse than an honest 30.

It wasn't only in tests. In actual play we recorded 39.5 to 60 frames a second, mostly between 45 and 58.

## Which quality holds up

Again left alone, for 50 seconds:

| Quality | Pixels per point | Result |
|---|---|---|
| Smooth (no shadows or lamp light) | 1.8 | 59.8 fps |
| High | 2.2 | fell to 37 fps |

High is normally 2.4 pixels per point. It was 2.2 in that run, probably because the phone had warmed a little and had already been stepped down once. We did not measure Balanced, the one in between. But the direction was clear: we were only just over, and drawing a little less would bring us back under 16.7.

## The remedy: draw a little less when it stutters

We added a small frame watcher:

1. It counts every 2 seconds. If a fifth of the frames were late (more than 24 milliseconds), those 2 seconds count as bad.
2. Two bad counts in a row, and the 3D scene is drawn one step coarser, 0.2 pixels per point less. A single late frame doesn't matter.
3. Three steps at most, and never below 1.8, where it starts to look soft. Text and buttons always stay at full sharpness.
4. **It never goes back up by itself.** If it did, the finer picture would fit while the chip runs fast and fail when it slows down. The scene would flip between two levels of sharpness, which is easier to notice than staying slightly coarse.
5. If the player has picked Ultra, it doesn't take away a single pixel.

We also removed the shadows cast by moonlight. At night you can hardly see them, but they still cost an extra pass.

## Why we can't call it fixed

On 29 December the new version went on the phone. Left alone for 60 seconds at Jiangnan Sluice, it held 59 to 60 frames a second, by day and by night.

That sounds like a fix, but it doesn't count as one: the watcher never stepped in. And by day, the code that draws the scene was the same as five days before, yet the drop didn't come back there either. So something else kept the 36 away this time, and we don't know what. The watcher's rules are tested, but it has not yet done its job on a real phone.

One more thing didn't work out. We wanted the game to drop to 30 frames by itself while you stand still, to save power. iOS 27 ignores the request and goes on at 60.

So this is where it stands: the cause is measured, the remedy is in, and only some real fishing will show whether it works.
