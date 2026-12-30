---
title: 'Every deal is winnable: running a solver before dealing'
tagline: 'Clock-Out Solitaire plays every deal itself first'
lede: 'Some randomly shuffled solitaire deals can''t be won at all, and when you get stuck you can''t tell whether it was you or the cards. So before Clock-Out Solitaire deals, the program solves the deal itself, and shuffles again if it can''t. One check takes about 6 ms on average.'
topic: Game development
date: '2026-12-07'
related_url: /en/games/solitaire/
related_label: Clock-Out Solitaire
draft: false
---

For Klondike with draw-one and unlimited passes, a common estimate is that about eight in ten deals can be won in theory, many of them only with very exact play. The rest are dead whatever you do.

You play for a few minutes at lunch, get stuck at the end, and don't know whether to blame yourself or the cards. That's no fun. So I made one rule: every deal the game shows you has already been solved once by the program.

## The stock doesn't need an order

The solver is a depth-first search with pruning. It keeps track of three things: the seven columns, including which cards are still face down, how far each foundation has got, and which cards are left in the stock.

The stock is where I could save work. With unlimited passes you can reach any card in it if you're willing to go round again, so there's no need to simulate which one is showing. It's just a pile you can take anything from. That cuts the number of states by an order of magnitude.

```
function key() {
  var s = found.join('') + '|';
  for (var i = 0; i < 7; i++) s += cols[i].down + ':' + cols[i].cards.join(',') + ';';
  return s + '|' + tl.slice().sort(function (a, b) { return a - b; }).join(',');
}
```

The stock is sorted before it goes into the key. Two stocks with the same cards in a different order become the same state, and it's never searched twice.

## What to try first

How fast the search runs depends mostly on what it tries first.

Cards that are safe to put up go up straight away, with no backtracking. Safe means the rank is at most two above the lower of the two opposite-colour foundations. A card like that can't block anything later, and aces and twos always qualify. Next it tries the top card of each column on the foundations, then moves between columns, then stock to column. Moves from the stock straight to a foundation that aren't safe come last.

Between columns it only moves whole face-up runs, and only if that turns over a card or empties a column. Moving a king from one empty column to another achieves nothing, so it's skipped. If several columns are empty, it only tries one.

Every move changes the arrays in place and is undone from a log if it leads nowhere. The position is never copied, which makes a big difference to speed in JavaScript.

## 9,000 steps and no more

A hard deal can keep the search busy for a long time, but the cards should be there when the player presses Start. So each deal gets at most 9,000 states. If it isn't solved by then, I count it as unwinnable and try the next one.

```
for (var attempt = 0; attempt < 60; attempt++) {
  var deck = shuffledDeck();
  /* …deal seven columns… */
  if (solvable(tab, stock, 9000)) { deal.checked = true; return deal; }
  if (Date.now() - t0 > 900) break;
}
```

This throws out some deals that could be won but are very hard, and I'm fine with that. If the program finds a way within 9,000 steps, a person has a fair chance too.

On an ordinary laptop one check averages about 6 ms, and about 57% of random deals are solved within the budget, so it usually takes one or two tries. It stops after 60 shuffles or 0.9 seconds in total and uses the last deal, so the player isn't left waiting. That has practically never happened.

The daily challenge uses the date as the random seed. The solver always gives the same answer for the same cards, so everyone gets the same winnable deal that day and scores can be compared directly.

## Winnable can still be hard

Some deals have one narrow way through, and one wrong move kills them. When there's no useful move left, the game tells you, and a Settle button appears in the bottom bar so you don't keep cycling the stock for nothing.

The in-game hint doesn't read out the solver's answer either. The solver doesn't look for the best line, so the hint uses simpler rules: put cards up if you can, otherwise find a move that turns over a face-down card, otherwise draw from the stock.

[Clock-Out Solitaire](/en/games/solitaire/) is in the arcade. There's no sign-up, and your progress stays in your own browser.
