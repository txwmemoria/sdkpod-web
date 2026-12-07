---
title: 'Why the web weather always said Shanghai: time zones, IP and city search'
tagline: How the little weather in the arcade lobby decides where you are
lede: 'The window in the Slack Inc. arcade lobby rains and snows with the real weather. After launch, someone reported the location was wrong: they were in Beijing and it showed Shanghai. This note looks at the ways a web page can guess a visitor''s city without asking for location permission, what goes wrong with each, and the order we settled on.'
topic: Front end
date: '2026-12-07'
related_url: /en/games/
related_label: the arcade lobby
draft: false
---

## Why it was always Shanghai

The first version looked only at the browser's time zone. `Intl.DateTimeFormat().resolvedOptions().timeZone` needs no permission and no network; if it said `Asia/Shanghai`, we showed Shanghai's weather.

The trouble is that almost every device in mainland China uses `Asia/Shanghai`, from Harbin to Sanya. A time zone tells you roughly which country someone is in and nothing about the city. A visitor in Beijing saw Shanghai's weather, and that was the report.

## Finding the city without a permission prompt

The browser's geolocation API is the most accurate, but it pops up a permission request. A casual game lobby asking for your location the moment it opens feels wrong, so geolocation can only be something the user chooses, not the default.

That leaves IP geolocation: a public IP maps roughly to a city. We use GeoJS, which is free and needs no key. It has two known problems:

- **Behind a proxy or VPN, you get the exit server's location**. A visitor in Hangzhou might see the weather in Tokyo or Los Angeles, which is worse than showing Shanghai.
- **City names come back in English**. "Hangzhou" looks out of place in the Chinese interface.

## Using the time zone to vet the IP result

The fix for the first problem reuses the time zone. GeoJS also returns the time zone of the IP's location. If it **matches** the browser's own time zone, the IP location is probably right; if not, a proxy is the likely reason, so we ignore it and fall back to the time zone's representative city.

```
if (j.timezone !== tz || !j.city || isNaN(lat) || isNaN(lon)) return rec; // not used
rec.lat = Math.round(lat * 100) / 100;   // two decimals only, about a kilometre
rec.lon = Math.round(lon * 100) / 100;
```

The check doesn't catch everything (a proxy in the same time zone gets through), but it stops the most common and most visible mistake.

## Turning English city names into Chinese

The second problem is solved with Open-Meteo's place search. We search for the English city name from GeoJS, ask for Chinese names, and pick the result in **the same country, within 80 km of the IP coordinates, and closest**. That step matters because many places share a name; taking the first match by name alone can land on a small town in another country.

## Most reliable of all: let people choose

However good the guess, it is sometimes wrong. So the city name itself is a button that opens a small panel:

- **Search for a city** in Chinese or English using the same place search, and the choice is remembered;
- **Use my location**, which is the only time browser geolocation is used, again keeping two decimals;
- **Automatic**, which clears the manual choice and goes back to guessing.

## The final order

1. A city the user picked, or coordinates from "Use my location";
2. The IP location, but only if its time zone matches the browser's; looked up at most once a day;
3. A representative city for the browser's time zone (Shanghai for `Asia/Shanghai`, Berlin for `Europe/Berlin`).

Everything is stored only in your browser. Weather results are cached for 30 minutes, so going in and out of the lobby doesn't repeat requests. Weather data comes from Open-Meteo (CC BY 4.0), credited in the footer, and the privacy notice names both outside services that are contacted.

## Takeaways

- A time zone is a good country-level signal, not a city-level one.
- Assume IP geolocation may be seeing a proxy, and cross-check it with an independent signal.
- Next to any automatic guess, give people a way to correct it, somewhere they'll see it. We made the city name itself the button.
