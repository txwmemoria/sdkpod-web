---
title: 'Same water, two phones: a friend challenge without a server'
tagline: Twelve characters hold the weather, the tide and every fish in the water
lede: 'Lunkercast is the lure-fishing game for iPhone we are working on; it is not released yet. It has a friend challenge: you send a friend a short code, and they face the same weather, the same tide and the same fish. There is no server in between. This note covers what the code holds, how both sides stay the same, and what it can''t promise.'
topic: Game development
date: '2026-12-30'
related_url: https://lunkercast.com/
related_label: Lunkercast
draft: false
---

## What the code holds

For a fishing contest to be fair, both people have to fish the same water. The obvious way is to store everything on a server and let both phones fetch it. But the game works offline, and we didn't want to run a server for one small feature.

The other way round: everything in the water is computed anyway. If two phones start from the same point, they should arrive at the same result. So only the starting point has to travel, and it is small enough to write like this:

```
LKC-5J85-SAPP-M1J5
```

Unpacked, that is 55 bits:

| Field | Bits | In this code |
|---|---|---|
| Version | 2 | version 1 |
| Spot | 3 | Inlet Jetty |
| Position | 2 | the third one |
| Lure allowed | 4 | popper |
| Start time | 7 | 16:15, in steps of 15 minutes |
| Weather | 6 | segment 28 of 64 |
| Season | 6 | day 253, in steps of 6 days |
| Tide | 3 | phase 5 of 8 |
| Feeding | 4 | spell 10 of 16 |
| Random events | 1 | on |
| Random seed | 17 | 86066 |

![Inlet Jetty in the game: a sandy shore on the left, a line of boulders running into the sea on the right](/assets/img/notes/lunkercast-inlet-jetty.jpg "Where this code leads: Inlet Jetty. Picture from the game.")

## When someone copies it wrong

People read these codes and say them aloud, so they use Crockford's Base32: 32 characters without I, L, O and U, which are easy to mix up. If someone still types O for 0 or L for 1, the decoder takes it as the digit.

Five bits of CRC follow the 55, which makes 60 bits, or exactly 12 characters. The check catches any single wrong character and any two neighbours swapped. A miscopied code is refused; it never takes you to a different water.

## Same seed, same fish

The seed feeds SplitMix64, a very short random number generator:

```swift
state &+= 0x9E3779B97F4A7C15
var z = state
z = (z ^ (z >> 30)) &* 0xBF58476D1CE4E5B9
z = (z ^ (z >> 27)) &* 0x94D049BB133111EB
return z ^ (z >> 31)
```

The system's own random numbers differ every time, so they are out. Every random choice that affects the result has to come from this one generator, in order. If one place draws a single extra number, everything after it shifts.

Random numbers are not the only thing that can pull the two sides apart:

- **The phone's clock.** Weather and feeding normally follow the real time. In a challenge they follow the seconds you have been fishing. You fish in the morning, your friend at night, and you both get the same rain.
- **Pausing.** Opening any sheet stops the 15-minute timer and everything in the water with it.
- **Settings.** You can't change position, the lure is the one in the code, and random events are on or off as the code says, whatever each phone's settings are.

## Checking that it really is the same

In the test, side A makes a challenge and side B gets only the text and decodes it. Both then run the same scripted casts and retrieves for 240 seconds. The fish landed, every event along the way and the final state of the whole simulation must be equal. We ran this on the reservoir, on the jetty with tide and random events, and on the mountain stream.

The opposite is tested too: a different seed must put different fish in the water, and a different cast in the same challenge must lead to a different result. Otherwise "both sides are equal" might only mean that nothing happened.

## From 7 spots to 50

The first version had 3 bits for the spot, so 8 at most. Then the game grew to 50 spots.

We didn't want longer codes, so version 2 borrows 3 bits from the seed. The spot gets 6 bits, room for 64. The seed goes from 17 bits to 14, which still leaves 16,384 different sets of fish for every mix of weather and time. The first eight spots keep sending version 1 codes, so older copies of the game can read them.

It also set a rule we can't break later: **a spot's place in the list is part of every code ever shared**. New spots go at the end. No inserting, no sorting.

## What it doesn't do

- The start and the rules are the same, not what follows. You and your friend cast differently, so the fish react differently. That is the point of a contest.
- The simulation steps with the frame rate. In the tests both sides use the same step and the results match exactly. On two real phones with different frame rates, details may drift apart even with identical input. We have not tested that on two phones yet.
- The result is a code as well, sent back by the player. It guards against copying mistakes, not against someone who wants to cheat. Among friends we think that is enough.
