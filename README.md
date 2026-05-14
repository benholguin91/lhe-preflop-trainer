# 6-max Limit Hold'em Preflop Trainer

A browser-based flashcard app for studying preflop decisions in 6-max Limit Hold'em.
Strategy data is extracted from a published Monker-solver chart and covers every
6-max position (LJ/HJ/CO/BTN/SB/BB), plus heads-up and 3-handed scenarios — 81
scenarios in total, each with a full 169-hand strategy.

## Play it

Live: **https://benholguin91.github.io/lhe-preflop-trainer/**

(Or open `index.html` directly in any modern browser — no server needed.)

## Features

- **Random mode** — random (scenario, hand) drills, biased toward in-range hands.
- **Pick Scenario** — choose a specific position, scenario, and hand from a 13×13 grid.
- **Study (SR) mode** — spaced repetition over cards you've seen. Wrong answers
  return in 1 day; correct answers space out over increasing intervals. Progress
  persists to `localStorage`.
- **Stats** — running accuracy, cards due, cards "learned" (≥7-day interval).
- **Frequency-aware grading** — answers are graded against the chart's mixed
  strategy. Any action played ≥40% of the time is "acceptable"; the chart's
  primary play is the "best" answer.

## Color legend (in the underlying chart)

- Green = raise
- Yellow = call
- White = fold (or check, in BB-facing-limp scenarios)

## File layout

| File              | Role                                                            |
|-------------------|-----------------------------------------------------------------|
| `index.html`      | Entry point — minimal HTML shell                                |
| `style.css`       | Styling                                                         |
| `app.js`          | Scenario selection, grading, SR scheduler, all UI rendering     |
| `data.js`         | Wraps `ranges.json` as `window.RANGES_DATA` for file:// loading |
| `ranges.json`     | Pure-JSON copy of the extracted strategy data                   |
| `extract_ranges.py` | Pipeline that turned chart images into `ranges.json` (kept for reference; the source spreadsheet is not included) |

## Notes

- The strategy data was extracted from a Monker-solved range chart for capped
  6-max Limit Hold'em. Some of the solver's recommendations are unintuitive
  (e.g., some 4-bet mixes with marginal hands while calling premiums for
  balance). Trust the chart over poker folk-wisdom — that's the point of
  using a solver.
- No build step. No framework. ~600 lines of vanilla JS.
