---
title: 'Why the web weather always said Shanghai: time zones, IP and city search'
tagline: 'In Beijing, with Shanghai''s rain outside the window'
lede: 'The window in the Slack Inc. arcade lobby rains and snows with the real weather. After launch someone said it had the wrong place. They were in Beijing and it showed Shanghai. I''d only looked at the browser''s time zone. Later I added IP location and a way to pick your city, and this is how each of them goes wrong.'
topic: Front end
date: '2026-12-07'
related_url: /en/games/
related_label: the arcade lobby
draft: false
---

The first version was as simple as it gets: read `Intl.DateTimeFormat().resolvedOptions().timeZone`, which needs no permission and no network, and if it says `Asia/Shanghai`, show Shanghai's weather.

But almost every device in mainland China says `Asia/Shanghai`. Harbin does, and so does Sanya. Someone in Beijing was always going to see Shanghai.

## No permission prompt

The browser's own geolocation is the most accurate, but it pops up a request. A little game that asks where you are the moment it opens is annoying, so I only kept it as something you can click yourself.

That leaves the IP address. I use GeoJS, which is free and needs no key. It has two flaws. City names come back in English, and "Hangzhou" looks odd in a Chinese interface. Worse, behind a proxy or VPN you get the exit server's location. Someone in Hangzhou might see the weather in Tokyo or Los Angeles, and then Shanghai would have been better.

## The time zone comes in handy after all

GeoJS also tells you which time zone the IP is in. I compare that with the browser's. If they match, I use the result. If they don't, it's probably a proxy, so I throw it away and go back to a representative city for the time zone.

```
if (j.timezone !== tz || !j.city || isNaN(lat) || isNaN(lon)) return rec; // not used
rec.lat = Math.round(lat * 100) / 100;   // two decimals only, about a kilometre
rec.lon = Math.round(lon * 100) / 100;
```

A proxy in the same time zone still gets through. But the mistake people notice most, weather from another country, is mostly gone.

To turn English city names into Chinese I use Open-Meteo's place search. I search for the English name, ask for Chinese results, and take the closest one that's in the same country and within 80 km of the IP's coordinates. Many places share a name, and taking the first match could land you in a small town abroad.

## If it's wrong, change it

Any guess is wrong sometimes, so I made the city name a button. Click it and you can search for a city in Chinese or English, and it remembers your choice. You can also click "Use my location", which is the only time the browser's geolocation is used, and it keeps just two decimals of the coordinates. "Automatic" goes back to guessing.

So the order now is: the city or location you chose yourself. If there isn't one, the IP location, as long as the time zones match, looked up at most once a day. Failing that, a city for the time zone, such as Berlin for `Europe/Berlin`.

All of this stays in your browser. Weather is cached for 30 minutes, so going in and out of the lobby doesn't ask again. The data comes from Open-Meteo (CC BY 4.0), credited in the footer, and the privacy notice names the two outside services it contacts.
