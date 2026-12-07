---
title: 'Every deal is winnable: running a solver before dealing'
tagline: How the deals in Clock-Out Solitaire are made
lede: A fair share of randomly shuffled Klondike deals are dead ends, and players can't tell whether they made a mistake or the cards were never going to work out. Our approach is to have the program play each deal first and reshuffle if it can't win. This note covers how the solver works, why it is fast enough, and what it doesn't do.
topic: Game development
date: '2026-12-07'
related_url: /en/games/solitaire/
related_label: Clock-Out Solitaire
draft: false
---

## The problem: dead deals make you doubt yourself

A randomly shuffled Klondike deal is not guaranteed to be winnable. A common estimate is that with draw-one and unlimited passes about eight in ten deals can be won in theory, many of them only by a precise line of play; the rest cannot be won whatever you do.

For a game you play for a few minutes at lunch, that is a bad experience. You get stuck at the end and don't know whether you went wrong or the deal was hopeless. So Clock-Out Solitaire has one rule: **every deal it shows you has already been solved once by the program**.

## Reducing the rules to a searchable state

The solver is a depth-first search with pruning. A state has three parts: the seven columns (cards, and how many are still face down), how far each foundation has been built, and which cards remain in the stock.

The key simplification is the stock. With draw-one and unlimited passes, **any** card in the stock can be brought to the top if you are willing to cycle through it. So the solver doesn't simulate which card is showing: it treats the stock as an unordered set from which any card can be taken. That cuts the number of states by an order of magnitude and makes repeated states easy to spot.

```
function key() {
  var s = found.join('') + '|';
  for (var i = 0; i < 7; i++) s += cols[i].down + ':' + cols[i].cards.join(',') + ';';
  return s + '|' + tl.slice().sort(function (a, b) { return a - b; }).join(',');
}
```

The stock is sorted before it goes into the state key, so stocks with the same cards in a different order count as the same state and are never searched twice.

## Which move to try first

Move order decides the speed. At each level the solver tries, in order:

1. **Safe foundation moves, done automatically**. A card whose rank is at most two above the lower of the two opposite-colour foundations can never block a later move, so it goes up without backtracking. Aces and twos are always safe.
2. **Column tops to the foundations**.
3. **Column to column**. Only whole face-up runs are moved, and only when that turns over a face-down card or empties a column. Moving a king from one empty column to another is skipped, and with several empty columns only one is tried, since they are interchangeable.
4. **Stock to a column**.
5. **Stock straight to a foundation** (the unsafe kind), last.

Each move edits the arrays in place and is undone from a log on failure; the position is never copied. In JavaScript that matters a lot for speed.

## A budget for predictable timing

A depth-first search can run for a long time on a hard deal, and the deal has to be ready the moment the player presses Start. So each search has a node budget of 9,000 states. If it runs out without a win, the deal counts as unwinnable and the next one is tried.

```
for (var attempt = 0; attempt < 60; attempt++) {
  var deck = shuffledDeck();
  /* …deal seven columns… */
  if (solvable(tab, stock, 9000)) { deal.checked = true; return deal; }
  if (Date.now() - t0 > 900) break;
}
```

This throws away some deals that are winnable but very hard, which is what we want anyway: if the program can find a win within 9,000 steps, a person has a fair chance too.

On an ordinary laptop one check takes about 6 ms on average, and about 57% of random deals are solved within the budget, so a deal is usually found on the first or second try. Two more limits sit outside: at most 60 shuffles, and a stop after 0.9 seconds. If it ever stops (it practically never has), the last deal is used rather than making the player wait.

## Daily challenge: everyone gets the same deal

Shuffling goes through the arcade's shared random-number helper. In normal play it is ordinary randomness; in the daily challenge it becomes a pseudo-random generator seeded with the date. The solver is deterministic, so the same seed produces the same sequence of shuffles and the same deal passes the check. Everyone gets the same winnable deal that day, which makes scores comparable.

## What it doesn't do

- Winnable means a path exists, not that it is easy. Some deals have only one narrow path.
- The solver doesn't find the best line, so the in-game hint uses a simpler set of rules (build foundations when you can, then moves that turn over a face-down card, then draw from the stock) instead of reading out the solver's route.
- One bad move can still turn a deal into a dead end. When no useful move is left the game tells you, and a Settle button appears in the bottom bar so you aren't left cycling the stock.

[Clock-Out Solitaire](/en/games/solitaire/) is in the arcade if you'd like to try it. There's no sign-up, and progress stays in your own browser.
