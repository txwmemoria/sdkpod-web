---
title: 'Same water, two phones: a friend challenge without a server'
tagline: 'The weather, the tide and the fish in twelve characters'
lede: 'Lunkercast has a friend challenge. You send a friend a code, and when they open it they get the same weather, the same tide and the same fish as you. There''s no server in between. Everything that has to travel is in those twelve characters.'
topic: Game development
date: '2026-12-30'
related_url: https://lunkercast.com/
related_label: Lunkercast
draft: false
---

Lunkercast is a lure-fishing game for iPhone that I'm making. It isn't released yet. It works offline, and I didn't want to start running a server for one contest feature.

Luckily everything in the water is computed anyway. Two phones that start from the same point should end up with the same result, so all I have to send is the starting point. Written out, it looks like this:

```
LKC-5J85-SAPP-M1J5
```

That's 55 bits:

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

People will read these codes and maybe say them aloud, so I used Crockford's Base32. It has 32 characters and leaves out I, L, O and U, which are easy to mix up. If someone types O for 0 or L for 1, it still works.

Another 5 bits of CRC bring the total to 60, which is exactly 12 characters. Get any one character wrong, or swap two neighbours, and the check catches it. The game simply refuses the code.

## The same fish

The seed goes into SplitMix64, a very short random number generator:

```swift
state &+= 0x9E3779B97F4A7C15
var z = state
z = (z ^ (z >> 30)) &* 0xBF58476D1CE4E5B9
z = (z ^ (z >> 27)) &* 0x94D049BB133111EB
return z ^ (z >> 31)
```

Every random number that affects the result comes from here, in order. If one place takes an extra number, everything after it shifts.

The phone's clock gets in the way as well. Weather and feeding normally follow the real time. In a challenge they have to follow the seconds you've been fishing, or you in the morning and your friend at night would get different rain. Opening any sheet stops the 15-minute timer and the water with it. You can't change position, and the code decides the lure and whether random events happen, whatever each phone's settings say.

In the test, side A makes a challenge and side B gets nothing but the text. Both run the same scripted casts and retrieves for 240 seconds. Then the fish landed, every event and the final state have to be exactly equal. I ran it on the reservoir, on the jetty with tide and random events, and on the mountain stream.

It needs testing the other way round too. A different seed has to give different fish, and a different cast in the same challenge has to give a different result. If nothing happened on either side, that would be "exactly equal" as well.

## Fifty spots didn't fit

The first version had 3 bits for the spot, so 8 at most. Then there were 50.

I didn't want longer codes, so I took 3 bits from the seed. In version 2 the spot has 6 bits, enough for 64. The seed went from 17 bits to 14, which still gives 16,384 different sets of fish for any weather and time. The first eight spots keep sending version 1 codes, so older copies of the game can read them.

It also means a spot can never move in the list, because every code ever sent has its position in it. New spots go at the end.

## Not tried on two real phones yet

The simulation steps with the frame rate. In the tests both sides use the same step and match bit for bit. On two real phones running at different frame rates, small details could drift apart even if both people did exactly the same thing. I haven't tested that.

In a real contest you and your friend won't cast the same way anyway. What you share is the start and the rules.

The result comes back as a code too, sent by the player. That stops copying mistakes. It won't stop someone who wants to cheat, but between friends I think it's enough.
