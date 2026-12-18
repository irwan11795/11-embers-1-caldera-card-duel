# 11 EMBERS, 1 CALDERA — Forge Pact Duel

[![make.fun · best-card-game-20261218-0000](https://make.fun/badge/best-card-game-20261218-0000.svg)](https://make.fun/bounty/best-card-game-20261218-0000?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)
[![rank](https://make.fun/badge/best-card-game-20261218-0000/irwan11795/11-embers-1-caldera-card-duel/rank.svg)](https://make.fun/bounty/best-card-game-20261218-0000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)
[![reward](https://make.fun/badge/best-card-game-20261218-0000/irwan11795/11-embers-1-caldera-card-duel/reward.svg)](https://make.fun/bounty/best-card-game-20261218-0000?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)

A painted-2D card duel on a volcano forge table. You are the Emberwright;
across the basalt sits the **Caldera Smith**, keeper of the eleventh ember.
Both hands lie open — this is a duel of reading, not luck.

![Round 4 crisis — both hands open](screenshots/01-crisis-round4.jpg)

## How to play

- **Suit triangle:** Ember > Basalt > Ash > Ember. The **+4 badge pays only
  against the rival's telegraphed suit** — the intent box shows which suit he
  leads (AGGRESSIVE slams his biggest, COUNTER counters your strongest suit,
  GUARD holds small). Preview power under each of your cards already counts it.
- **Three forge stations — ANVIL (Basalt), BELLOWS (Ember), QUENCH (Ash).**
  Win a round with a suit to claim its station; a station you hold gives
  **+2 power** to that suit. Station score and holder are on the table.
- **33 named cards, keyword per suit:** **BURN** (Ember, win: +2 burn),
  **GUARD** (Basalt, lose: -3 damage taken), **VEIL** (Ash, no win: steal 3
  score). Name and keyword are printed on every card face.
- **Named combos, previewed per card before you play:** PAIR +5 (same value
  as your last card), RUN +6 (value one off), TRIO +9 (three of a suit),
  **FORGE PACT +12** (all three suits in a row). Win twice in a row for the
  **MAGMA CHAIN +7** on top.
- **Eruption Meter 0/3:** ties and suit-advantage wins feed the caldera. At
  3/3 **you choose**: VENT (pay 5 score, heal 2) or LET IT BLOW (both burn
  4, round winner banks +7).
- **Campaign:** Ashen Gate (Gate Warden) -> Basalt Stairs (Stair Titan) ->
  the Caldera Smith, with a **boon draft** between rivals (Ember Heart +8
  life, Basalt Skin -1 damage taken, Ash Veil combos +3).
- Click a card (or press **1-5**) to strike. Burn him to 0 life, or
  out-score him after round 9. Win and loss receipts close every duel.

The game boots straight into the Round 4 crisis checkpoint — stations split,
eruption meter 2/3, combo previews live, both hands open. `T` opens the
campaign title, `R` restarts, `V`/`B` answer an eruption. Scene deep-links:
`?scene=crisis|title|combo|receipt|loss|boon`.

## Run it

Offline, static, no dependencies, no network, no external assets — every
pixel is painted with canvas 2D code in `game/src/main.js`.

```sh
node serve.ts        # play at http://localhost:8080
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts   # build the dossier
```

Structure follows the make.fun game kit starter: `main.ts` (Node 22) hands in
`game/` + `screenshots/` with the vendored `vendor/makefun-game.ts` unchanged.

## License

MIT — see [LICENSE](LICENSE).
