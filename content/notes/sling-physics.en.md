---
title: 'Cups hanging in mid-air: Matter.js sleeping and level verification'
tagline: 'On level 4 the bottom cups flew off and the top ones stayed'
lede: 'Soon after Cup Tower Slingshot launched, a player said that on level 4 the top cups kept floating after the ones below were knocked away. The physics engine had put them to sleep. The fix was a few lines. After that I wrote a program to play through all twenty levels.'
topic: Game development
date: '2026-12-07'
related_url: /en/games/sling/
related_label: Cup Tower Slingshot
draft: false
---

The physics in Cup Tower Slingshot runs on [Matter.js](https://brm.io/matter-js/) 0.20. Cups, books, boxes and rulers are all rigid bodies. A paper ball hits them and the tower falls according to the collisions.

Level 4 didn't do that. The bottom cups flew off and the top ones just hung there. A floating cup doesn't count as knocked down, so you couldn't finish the level.

## They were asleep

Matter.js has an optimisation called sleeping. If a body has barely moved for a number of frames, the engine treats it as asleep and stops calculating it, which saves a lot of work. It wakes up when something hits it.

Nothing had hit the top cups. The floor had just gone from under them. The engine saw something that hadn't moved and hadn't been touched, and let it sleep.

I had turned sleeping on myself. When a level starts, everything drops into place and jostles a little, and with sleeping on it settles quickly and the tower looks solid. Once play began, the same switch was a bug.

Now it only sleeps while the tower is being built. The engine runs 90 fixed steps, or 1.5 seconds of simulated time, to let it settle, and I record where each cup stands. When the player lets go of a shot, sleeping goes off and everything is woken up.

```
/* After a launch nothing may sleep: otherwise, when the cups below are knocked out,
   the sleeping cups above stay floating */
engine.enableSleeping = false;
wakeAll();
```

The cost is calculating every body on every frame while the ball is flying. A level has twenty or thirty at most, which today's phones and computers can handle. Physics moves in steps of 1/60 s and catches up at most four per frame, so a slow frame doesn't make the next one slower.

There was a knock-on problem. "Everything is asleep" used to mean the shot was over, and now nothing sleeps. So the game watches the fastest body still in play, rotation included, and waits until it has stayed below a threshold: 0.9 s if there are cups left, 0.5 s if they're all down, and 10 s at the very most.

## A cup can be down and still standing

With the floating fixed, the opposite turned up. Some cups were shoved to the edge of a ruler, clearly out of place but still upright, and "tilted means down" didn't count them. To the player, that cup had been knocked off.

Now any of four things counts: tilted more than 0.7 radians (about 40°), more than 24 px below where it started, pushed more than 30 px sideways, or out of the scene. A cup that counts as down fades and loses its orange outline.

## Letting a program play twenty levels

Pull the same shot slightly harder and you get a completely different result, so testing by hand couldn't keep up. When the game went from 8 levels to 20, I had a program check each one in two ways.

First, does the tower fall over on its own? The game runs off-screen with sleeping off and no shots at all, for 30 s of simulated time on the first 8 levels and 20 s on the other 12. If a cup slid down by itself, I reworked the tower until it held.

Then, are plain paper balls enough? From a set of angles and strengths, the program takes the shot that knocks down the most cups, then picks the next one, until the level is clear or the balls run out. It doesn't use items, so the ball count on every level is enough without them.

It did find problems. On level 3, two cups under the ruler couldn't be hit from the slingshot at all, so I moved them. On level 5 a wall of stacked books fell over in one piece on the first shot, and I replaced it with a fixed monitor. Level 8 I redesigned completely.

I measured the items while I was at it. On the hardest shots, the big ball had about 8 times as many winning combinations of angle and strength as a plain one, the popper about 4 times, and the triple shot about 3 times.

When I change a level now, I know within seconds whether it can still be beaten. [Cup Tower Slingshot](/en/games/sling/) has twenty levels and four items, and once you reach level 6, 11 or 16 you can start from there.
