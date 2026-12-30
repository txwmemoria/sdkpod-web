---
title: Fifty waters, one table
tagline: Before adding the eighth spot, we took the first seven apart
lede: 'The first seven spots in Lunkercast were written one by one, with their climate, camera, lake bed and fish spread over many files. That does not scale to fifty. So we first turned the seven into seven entries of one table, checked that nothing in the game had changed, and only then added new ones. This note covers how we split them up, how we checked, and what a table can''t do.'
topic: Game development
date: '2026-12-30'
related_url: https://lunkercast.com/
related_label: Lunkercast
draft: false
---

## Where it stands

Lunkercast is the lure-fishing game for iPhone we are working on; it is not released yet. It now has 10 regions with 5 spots each.

![Fifty pictures from the game, one row per region](/assets/img/notes/lunkercast-fifty-waters.jpg "All fifty, one region per row: China, Northern America, the American South, American coasts, Japan, the Nordic countries, Central and Southern Europe, South and Southeast Asia, South America and Africa, Oceania and the open sea. Pictures from the game.")

## The problem: code that keeps asking which spot you are

With seven spots, many places in the code said "if this is the mountain stream do this, if it is the jetty do that": weather, water temperature, camera height, background sound, random events, the shape of the bottom, the scenery on the bank. Every new spot meant finding them all again. Miss one and nothing fails. Some corner just quietly uses another spot's settings.

So we turned it round. The code no longer asks who you are; it reads the settings the spot brings along. The main ones look like this:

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

This is City Park Pond. Bluegill keep to the weed line, catfish lie in the hole by the fountain, and the table says where they live and how many there are.

![City Park Pond: a row of towers behind the water and a fountain in the distance](/assets/img/notes/lunkercast-city-park.jpg "City Park Pond, the eleventh spot. Picture from the game.")

## First, prove that nothing changed

The change touched 66 files, with 6,401 lines added and 614 removed. Nobody can see by eye where the water got one degree warmer.

Before starting, we recorded a baseline of the seven spots, 28 text files in all, with four kinds of facts:

- settings and climate, on 80 dates through the year;
- the depth of the bottom and the places of the fish, for 3 random seeds;
- the results of simulated fishing, 25 casts with each of 4 lures;
- every named part of the scene and its number of triangles.

Afterwards we made them again and compared line by line. Not one line may differ. The third kind is the strictest: random numbers must be drawn in the original order, because one extra draw changes every catch after it. The move counted as done only when all seven matched.

To change a spot on purpose, we delete its baseline, run it again and read the difference. It shows exactly what changed.

## Let the tests say what is missing

A new spot is more than an entry in a table. It needs three positions, a legendary fish, a picture for the map, and names and texts in seven languages. Memory will miss something, so tests check it:

- every spot has three positions, a legendary fish and a picture;
- every text exists in all seven languages;
- its point on the map is on land, not in a big lake, and at least 2.5 degrees from its neighbours so a finger can hit it;
- the fish named on its card are the fish that live there.

There is also a robot angler that casts over and over with a fixed technique, to show which lure works too well and which fish never bites.

## What a table can't do

The table gave new spots a clear shape. It didn't turn them into a form to fill in. City Park Pond takes some thirty lines in the table, but its skyline, the windows that light up at night and the fountain took another 337 lines of scenery code. Making a place look like itself is still done piece by piece.

Two pitfalls along the way:

- The sky is a sphere with a radius of 200 metres, and anything beyond it is never seen. Every distant hill and tower has to be squeezed inside 195 metres and scaled down to match.
- Settings that can be combined freely don't always work together. So one test uses a lake that exists nowhere, with lily pads, a pier, a breakwater, dead trees and weeds all in it, and checks that they get along.

What is not done: we have looked at all fifty spots in the simulator, but have not fished each one on a real phone. And the robot angler can only say that the numbers are reasonable. Whether a spot is fun takes a person.
