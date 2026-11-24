# Second-round funnel

Question: after a first game, do players keep playing?

All events respect the opt-in consent (nothing is sent until the user agrees) and carry no names or words. Every event also has the super properties `app`, `environment`, `app_version`, `build_number` and `is_dev`.

## Funnel

`app_open` > `game_started` > `round_completed` > `play_again_tapped` > `game_started` where `game_index_in_session = 2`

## Event notes

- `game_index_in_session`: games started since the app was opened (1 for the first, 2 for the second). Kept in memory, so it resets on every cold start.
- Existing property names were kept instead of adding duplicates:
  - players count: `players` (on `game_started` and `round_completed`)
  - duration: `duration_s`
  - result: `outcome`, which is richer than spy_caught / spy_won: `spy_caught_guessed`, `spy_caught_failed`, `spy_escaped`, `no_spy_correct`, `no_spy_wrong`. In PostHog, group `spy_escaped` as "spy won" and the two `spy_caught_*` values as "spy caught".
- `play_again_tapped` has `source`:
  - `next_round`: same game, another round (fired only once the round actually started). This does **not** fire `game_started`.
  - `change_settings`: leads to setup and a new `game_started`.
- `game_abandoned` (`step_name`: reveal, discussion, vote, last_chance) fires only when a new game replaces one in progress, or `endGame()` runs mid-round (never on data reset). The game screens have no exit button, and closing the app cannot be detected simply, so the reliable abandonment signal is the funnel itself: `game_started` without `round_completed`.

## Build it in PostHog

1. Product analytics > New insight > Funnels.
2. Add the steps in order: `app_open`, `game_started`, `round_completed`, `play_again_tapped`, `game_started`.
3. On the last step click "Filter" and add `game_index_in_session` = `2`. The first `game_started` step can stay unfiltered, or be filtered to `= 1`.
4. Global filters: `app` = `mole` (the PostHog project is shared with other apps) and `is_dev` = `false` (or `environment` = `production`) to exclude development builds.
5. Funnel options: conversion window 1 day, step order "Sequential", unique users.
6. Breakdowns: `language`, `app_version`, or `source` on the `play_again_tapped` step.

Because `next_round` never fires `game_started`, make a second funnel for "kept playing at all": `game_started` (index 1) > `round_completed` > `play_again_tapped`, with no fifth step. Compare it to the full funnel: the gap between them is players who continued with another round in the same game.

Round-per-game depth: Trends on `round_completed`, breakdown `round_number`.
