# 11 EMBERS, 1 CALDERA — Forge Pact Duel

[![LIVE on make.fun](https://img.shields.io/badge/make.fun-LIVE-ff7a1a?style=for-the-badge)](https://make.fun/bounty/best-card-game-20261218-0000)
[![Best Card Game bounty](https://img.shields.io/badge/bounty-Best%20Card%20Game-c23c00?style=for-the-badge)](https://make.fun/bounty/best-card-game-20261218-0000)
[![Play the duel](https://img.shields.io/badge/play-Forge%20Pact%20Duel-ffd23e?style=for-the-badge)](https://make.fun/bounty/best-card-game-20261218-0000)

A painted-2D card duel on a volcano forge table. You are the Emberwright;
across the basalt sits the **Caldera Smith**, keeper of the eleventh ember.
Both hands lie open — this is a duel of reading, not luck.

![Round 4 crisis — both hands open](screenshots/01-crisis-round4.jpg)

## How to play

- **Suit triangle:** Ember > Basalt > Ash > Ember. Suit advantage = **+4 power**.
- Click a card (or press **1–5**) to strike. Higher power takes the round,
  scores its power, and burns the loser for 3+ life.
- **Magma Chain:** win two rounds in a row (and every win after) for **+7 score**.
- **Eruption Meter 0/3:** ties and suit-advantage wins feed the caldera.
  At 3/3 it erupts and burns **both** duelists for 4.
- The Smith telegraphs his **intent** every round — AGGRESSIVE slams his
  biggest card, COUNTER plays the suit that beats your strongest card,
  GUARD holds back. His hand is open; punish what he shows you.
- Burn him to 0 life, or out-score him after round 9. Win and loss receipts
  close every duel; duel again from the receipt or the campaign title screen.

The game boots straight into the Round 4 crisis checkpoint — eruption meter
2/3, your Magma Chain armed, both hands open. `T` opens the campaign title,
`R` restarts a fresh duel. Scene deep-links: `?scene=crisis|title|combo|receipt|loss`.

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
