# Match replays

JSON files replayed by the oracle. Validated by `loadReplay()` from `@possession/shared/replay`
(seq strictly increasing from 1, minutes 0–90 non-decreasing, valid types/teams).

- `liv-mun-2026-11-22.json`: Liverpool 4–0 Manchester United, Anfield.
- `example-match.json`: minimal 3-event example.

TODO: corner and shot_on_target events still to be added from Opta/API data.

## On-chain encoding

The oracle signs each event as Borsh `{match_id: sha256(matchId), seq: u32, minute: u8, type: u8, team: u8}`.
Type codes: card 0, corner 1, goal 2, shot_on_target 3. Team codes: home 0, away 1.
`player` and `detail` stay off-chain (broadcast over the oracle WebSocket only).
