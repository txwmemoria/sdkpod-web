---
title: 'Cups hanging in mid-air: Matter.js sleeping and level verification'
tagline: The first physics bug fixed after Cup Tower Slingshot shipped
lede: Soon after Cup Tower Slingshot launched, a player reported that on level 4 the top cups stayed floating after the cups under them were knocked away. The cause was the physics engine's sleeping optimisation. This note covers where the bug came from, how it was fixed, and how all twenty levels were later checked by simulation.
topic: Game development
date: '2026-12-07'
related_url: /en/games/sling/
related_label: Cup Tower Slingshot
draft: false
---

## The symptom: nothing underneath, still standing

Cup Tower Slingshot uses [Matter.js](https://brm.io/matter-js/) (0.20) for 2D rigid-body physics. Cups, books, boxes and rulers are all rigid bodies, and when a paper ball hits them the tower falls according to the collisions.

The report after launch: on level 4, once the bottom cups were knocked away, the top cups didn't fall. They just hung there. Besides looking wrong, it made the level impossible to finish, because a floating cup doesn't count as knocked down.

## The cause: sleeping bodies don't wake when their support disappears

Matter.js has an optimisation called sleeping. If a body has barely moved for a number of frames, the engine marks it as asleep and stops simulating it, which saves a lot of work. A sleeping body wakes up when something **collides** with it.

The catch is that only collisions wake it. When the bottom cup flies away, nothing hits the top cup; it simply loses what was holding it up. As far as the engine is concerned it still hasn't moved and hasn't been touched, so it stays asleep, in place.

We had turned sleeping on so freshly built towers would settle. At the start of a level everything drops into place and jostles a little; with sleeping on, the jitter stops quickly and the tower looks solid. The same switch became a bug once play started.

## The fix: sleep only while the tower is being built

The change is small. Sleeping is on when a level is built; the engine runs 90 fixed steps (1.5 seconds of simulated time) to let the tower settle, and the starting position of each cup is recorded. The moment the player releases a shot, sleeping is switched off and every body is woken.

```
/* After a launch nothing may sleep: otherwise, when the cups below are knocked out,
   the sleeping cups above stay floating */
engine.enableSleeping = false;
wakeAll();
```

The cost is simulating every body on every frame while a shot is in flight. A level has at most twenty or thirty bodies, which is no burden for today's phones and laptops. Physics advances in fixed 1/60 s steps, catching up at most four steps per frame so a slow frame doesn't snowball.

With sleeping off, "is this shot finished?" can no longer mean "has everything fallen asleep?". Instead, the game waits until the fastest body still in play (rotation included) has stayed below a threshold for a while: 0.9 s if cups remain, 0.5 s once they're all down, and never more than 10 s in total.

## What counts as knocked down

Fixing the floating cups exposed the opposite problem: some cups were shoved to the edge of a ruler, clearly out of place, yet still upright, so a "tilted means down" rule didn't count them. The final rule is that any one of four conditions counts:

- tilted more than 0.7 radians (about 40°);
- more than 24 px below its starting height (it fell from a higher level);
- pushed more than 30 px sideways (shoved off its platform);
- out of the scene.

Knocked-down cups fade and lose their orange outline, so you can see at a glance which ones are left.

## How the twenty levels were checked

The floating-cup bug showed that testing levels by hand isn't reliable: physics is continuous, and a slightly different pull gives a completely different result. So when the game went from 8 levels to 20, every level was checked by program for two things.

**1\. The tower doesn't collapse by itself**. The game was mounted off-screen in a browser with sleeping off, and each level was run with no shots at all for a stretch of simulated time (30 s for the first 8 levels, 20 s for the other 12), checking that no cup was ever counted as down. Any structure that slowly slid over was reworked until it held.

**2\. Plain paper balls can clear it within the ball limit**. Each level got a greedy search: from a grid of launch angles and strengths, take the shot that knocks down the most cups, then continue from the new position until the level is clear or the balls run out. Items were left out, so each level's ball count is set so it can be beaten without items; items only make it easier.

This caught several problems straight away. On level 3, the two cups under the ruler couldn't be reached from the slingshot at all, so they were moved. On level 5, a wall made of stacked books fell over in one piece on the first shot, so it became a fixed monitor. Level 8 was redesigned completely. We also measured what the items do: on the hardest shots, the big ball found about 8 times as many winning shots as a plain one, the popper about 4 times, and the triple shot about 3 times.

## Takeaways

- A physics engine's performance switches (sleeping, iteration counts, step size) change how a game plays. Think through what each one means at every stage of the game before turning it on.
- Don't test by hand what you can simulate. With an off-screen level runner, every level change can be checked in seconds.
- Base the rules on what the player sees. A cup pushed off its platform is, to the player, knocked down, even if it's still upright.

[Cup Tower Slingshot](/en/games/sling/) now has twenty levels and four items, and after reaching level 6, 11 or 16 you can start from there.
