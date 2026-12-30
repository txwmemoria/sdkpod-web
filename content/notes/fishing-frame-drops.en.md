---
title: Nobody touched the phone, and the game began to stutter
tagline: 'From 60 frames a second to 36, at a normal temperature'
lede: 'Leave Lunkercast alone on a phone and after half a minute it falls from 60 frames a second to about 36, with the temperature normal. The graphics chip had dropped itself to its lowest speed. I added a remedy, but since then the drop hasn''t come back and the remedy has never kicked in, so I don''t know yet whether it works.'
topic: Game development
date: '2026-12-30'
related_url: https://lunkercast.com/
related_label: Lunkercast
draft: false
---

Lunkercast is a lure-fishing game for iPhone that I'm making. It isn't released yet. On 24 December I was measuring frame rates on a real phone. I turned off the power saver that drops to 30 frames when nobody is playing, and left the phone lying there.

The first half minute was steady. At about 28 seconds the rate fell to around 36 and never came back up. I ran it three more times and got the same thing each time.

It wasn't heat. The system reported a normal temperature.

![Jiangnan Sluice: a two-storey sluice house and white houses with dark roofs behind the water](/assets/img/notes/lunkercast-jiangnan-sluice.jpg "One of the spots we tested on: Jiangnan Sluice. Picture from the game.")

## Late by 0.3 milliseconds

I recorded two seconds with Xcode's Metal System Trace at the 12-second mark, and two more at 45.

At 12 seconds the graphics chip was at medium speed about half the time and nearly every frame was on time. By 45 seconds it sat at its lowest speed and needed about 17 milliseconds to draw a frame. Nobody was touching the phone, so the system was saving power.

At 60 frames a second, each frame gets 16.7 milliseconds. Seventeen is barely over, but the screen refreshes on a fixed beat, and a frame that misses one has to wait for the next. That frame takes 33. The picture ends up jumping between 60 and 30, which looks worse than a steady 30.

It happens in real play too. When I fished with the recorder on, I got 39.5 to 60 frames a second, mostly 45 to 58.

Then I tried different quality settings, 50 seconds each. Smooth, which has no shadows or lamp light and draws 1.8 pixels per point, held 59.8. High fell to 37. High is normally 2.4 pixels per point but was at 2.2 in that run, probably because the phone had warmed a little and already been stepped down once. I didn't measure Balanced, the one in between.

## Draw it a bit coarser

It was only just over the limit, so drawing a little less should be enough. I added some code that checks the frame rate every 2 seconds. If a fifth of the frames took more than 24 milliseconds, that's a bad check. After two bad checks in a row, the 3D scene loses 0.2 pixels per point. It can do that three times and stops at 1.8, because below that the picture looks soft. Text and buttons aren't affected, and if the player chose Ultra it leaves everything alone.

Once it has stepped down, it doesn't step back up. When the chip speeds up, the sharper picture fits again; when it slows down, it doesn't. Going back and forth would make the scene turn sharp and soft by turns.

I also took out the shadows cast by moonlight. They were too faint to see and still cost an extra pass.

## Now it's smooth, and I don't know why

On 29 December the new version went on the phone. I left it alone at Jiangnan Sluice for 60 seconds, by day and by night, and got 59 to 60 frames a second.

But the code that watches the frame rate never triggered. The daytime scene ran the same code as five days earlier, and it didn't drop either. I don't know why the 36 from the 24th didn't show up this time. The remedy has tests, but it hasn't had to do anything on a real phone.

I also wanted the game to go down to 30 frames by itself when nobody is playing, to save power. iOS 27 ignores the request and keeps running at 60. That one is still open.

Whether the remedy works, only some real fishing will tell.
