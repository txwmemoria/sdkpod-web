---
title: Fifty waters, one table
tagline: 'Before adding the eighth spot, I took the first seven apart'
lede: 'I wrote the first seven spots in Lunkercast one at a time, with their climate, camera, lake bed and fish spread over many files. That wasn''t going to work for fifty. So I turned the seven into a table first, made sure nothing in the game had changed, and then started adding.'
topic: Game development
date: '2026-12-30'
related_url: https://lunkercast.com/
related_label: Lunkercast
draft: false
---

Lunkercast is a lure-fishing game for iPhone that I'm making. It isn't released yet. It has 10 regions now, with 5 spots in each.

![Fifty pictures from the game, one row per region](/assets/img/notes/lunkercast-fifty-waters.jpg "All fifty, one region per row: China, Northern America, the American South, American coasts, Japan, the Nordic countries, Central and Southern Europe, South and Southeast Asia, South America and Africa, Oceania and the open sea. Pictures from the game.")

With seven spots, the code was full of "if this is the mountain stream do this, if it's the jetty do that". Weather, water temperature, camera height, background sound, the bottom, the scenery on the bank all worked that way. A new spot meant finding every one of those places. If I missed one, nothing failed. The spot just quietly used another one's settings.

Now the code doesn't care which spot it is. It reads the settings the spot brings with it. Here's part of City Park Pond:

```swift
traits: SpotTraits(
    region: .southernAmerica, map: MapPoint(33.8, -84.4),
    unlockLevel: 4, water: .lake(.cityPark), body: .lake,
    climate: SpotClimate(airMeanC: 17.5, airSwingC: 9.5, …),
    ambience: .lake,
    population: .schools([
        FishSchool(species: .bluegill, home: .weedEdge, count: 3...3, …),
        FishSchool(species: .channelCatfish, home: .dropOff, count: 2...3, …)
    ]),
    …
)
```

Bluegill keep to the weed line and catfish lie in the hole by the fountain. Where they live and how many there are is all in the table.

![City Park Pond: a row of towers behind the water and a fountain in the distance](/assets/img/notes/lunkercast-city-park.jpg "City Park Pond, the eleventh spot. Picture from the game.")

## How I knew it wasn't broken

The change touched 66 files, with 6,401 lines added and 614 removed. In something that size you can't see by eye where the water got a degree warmer.

So before I started, I saved a record of the seven spots, 28 text files in all. They hold the settings and climate on 80 dates through the year, the depth of the bottom and the places of the fish for 3 random seeds, the simulated catch from 25 casts with each of 4 lures, and every named part of the scene with its triangle count.

Afterwards I made them again and compared line by line. Not one line could differ. The simulated catch was the strictest: random numbers have to be drawn in the original order, and one extra changes every fish after it. I called it done when all seven matched.

When I want to change a spot now, I delete its record, run it again and read the difference.

## What a new spot needs

Besides its entry in the table, a spot needs three positions, a legendary fish, a small picture for the map, and names and texts in seven languages. I'd forget something for sure, so the tests check. A missing picture or a missing sentence in one language is an error. The point on the map has to be on land, not in a big lake, and at least 2.5 degrees from its neighbours, or a finger can't hit it. And if the card names a fish, that fish has to live there.

There's also a robot angler that casts over and over in a fixed way, to show me which lure is too good and which fish never bites.

Even with the table, a new spot isn't just a form to fill in. City Park Pond is some thirty lines there. Its skyline, the windows that light up at night and the fountain took another 337 lines of scenery code.

Distant things also have to be resized. The sky in the game is a sphere with a radius of 200 metres, and you can't see anything beyond it. Every far hill and tower gets pulled inside 195 metres and scaled down to match.

And I made one lake that exists nowhere, with lily pads, a pier, a breakwater, dead trees and weeds all crammed in, just to test that they work together.

I've looked at all fifty spots in the simulator, but I haven't fished each one on a real phone. The robot can tell me whether the numbers are reasonable. Whether a spot is fun takes a person with a rod.
