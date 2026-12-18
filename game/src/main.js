// 11 EMBERS, 1 CALDERA — "Forge Pact Duel" (v2, verdict revision)
// Painted-2D card duel on a volcano forge. You vs three campaign rivals.
// Systems, all paid in code:
//  - Suit triangle Ember > Basalt > Ash > Ember; +4 ONLY vs the telegraphed suit.
//  - 3 forge stations (Anvil/Bellows/Quench): win with a suit to claim its
//    station; a station you hold gives +2 power to that suit.
//  - 33 named cards, keyword per suit: BURN +2 burn on a win, GUARD -3 damage
//    taken on a loss, VEIL steals 3 score when you do not win.
//  - Named combos with per-card preview: PAIR +5, RUN +6, TRIO +9,
//    FORGE PACT +12 (all three suits in a row), MAGMA CHAIN +7 (win streak).
//  - Eruption 3/3 is a choice: VENT (pay score, heal) or LET IT BLOW.
//  - Campaign: Ashen Gate -> Basalt Stairs -> Caldera Smith, boon draft between.
// Offline canvas 2D only. Scenes: ?scene=crisis|title|combo|receipt|loss|boon
"use strict";

const W = 1280, H = 720;
const SUITS = ["EMBER", "BASALT", "ASH"];
const BEATS = { EMBER: "BASALT", BASALT: "ASH", ASH: "EMBER" };
const SUIT_COLOR = { EMBER: "#ff7a1a", BASALT: "#e8b23a", ASH: "#cfd8e6" };
const SUIT_DARK = { EMBER: "#7a2405", BASALT: "#5c4307", ASH: "#39445c" };
const KEYWORD = { EMBER: "BURN", BASALT: "GUARD", ASH: "VEIL" };
const KEYWORD_TXT = { EMBER: "win: +2 burn", BASALT: "lose: -3 taken", ASH: "no win: steal 3" };
const NAMES = {
  EMBER: ["Spark Imp", "Cinder Fox", "Coal Sprite", "Ember Hound", "Flare Dancer", "Magma Serpent", "Pyre Knight", "Cinder Witch", "Inferno Ram", "Sunforge Titan", "Eleventh Ember"],
  BASALT: ["Pebble Golem", "Slate Monk", "Anvil Bearer", "Column Warden", "Basalt Ox", "Forge Mason", "Obsidian Guard", "Stair Titan", "Caldera Wall", "Mountain Smith", "First Anvil"],
  ASH: ["Ash Moth", "Smoke Veil", "Grey Pilgrim", "Cinder Ghost", "Quench Maiden", "Ash Oracle", "Pale Reaper", "Storm of Ash", "Widow of Smoke", "Ashen Queen", "Last Breath"],
};
const STATIONS = [
  { name: "ANVIL", suit: "BASALT", effect: "BASALT +2 while held" },
  { name: "BELLOWS", suit: "EMBER", effect: "EMBER +2 while held" },
  { name: "QUENCH", suit: "ASH", effect: "ASH +2 while held" },
];
const RIVALS = [
  { name: "GATE WARDEN", place: "ASHEN GATE", life: 24, blurb: "keeper of the ash road" },
  { name: "STAIR TITAN", place: "BASALT STAIRS", life: 27, blurb: "he counts every step in stone" },
  { name: "CALDERA SMITH", place: "THE CALDERA", life: 30, blurb: "keeper of the eleventh ember" },
];
const BOONS = [
  { name: "EMBER HEART", txt: "+8 life every duel", icon: "EMBER" },
  { name: "BASALT SKIN", txt: "-1 damage taken, always", icon: "BASALT" },
  { name: "ASH VEIL", txt: "combos pay +3 more", icon: "ASH" },
];
const INTENTS = ["AGGRESSIVE", "COUNTER", "GUARD"];
const MAX_ROUND = 9, HAND_SIZE = 5;

const canvas = document.createElement("canvas");
canvas.width = W; canvas.height = H;
canvas.style.cssText = "position:fixed;inset:0;margin:auto;background:#160a06;cursor:pointer;touch-action:none";
document.body.style.cssText = "margin:0;background:#0d0503;overflow:hidden";
document.body.appendChild(canvas);
const ctx = canvas.getContext("2d");
function fitCanvas() {
  const s = Math.min(window.innerWidth / W, window.innerHeight / H);
  canvas.style.width = Math.floor(W * s) + "px";
  canvas.style.height = Math.floor(H * s) + "px";
}
window.addEventListener("resize", fitCanvas); fitCanvas();

let seed = 1120261218;
function rnd() { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; }
function shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); const t = a[i]; a[i] = a[j]; a[j] = t; } return a; }

const G = {
  scene: "duel", phase: "choose", round: 4, node: 2, boons: [],
  player: { life: 19, maxLife: 30, score: 41, hand: [], streak: 1, roundsWon: 2 },
  rival: { life: 16, maxLife: 30, score: 38, hand: [], streak: 0, roundsWon: 1 },
  deck: [], discard: [], history: [], rivalHistory: [],
  stations: [ { control: -1, you: 1, him: 2 }, { control: 1, you: 2, him: 1 }, { control: 0, you: 1, him: 1 } ],
  eruption: 2, intent: "COUNTER", played: null, revealT: 0, frozen: false,
  moment: "ROUND 4 — BOTH HANDS OPEN", momentSub: "",
  log: [], chains: 0, eruptions: 0, combos: 0, hover: -1, shake: 0, flash: 0, time: 0,
  result: null, ventChoice: null,
};
window.__forge = G;

function card(suit, value) { return { suit, value, name: NAMES[suit][value - 1], keyword: KEYWORD[suit], id: Math.floor(rnd() * 1e9) }; }
function buildDeck() { const d = []; for (const s of SUITS) for (let v = 1; v <= 11; v++) d.push(card(s, v)); return shuffle(d); }
function draw(hand) {
  while (hand.length < HAND_SIZE) {
    if (!G.deck.length) { G.deck = shuffle(G.discard.splice(0)); if (!G.deck.length) break; }
    hand.push(G.deck.pop());
  }
}
function hasBoon(name) { return G.boons.includes(name); }

function resetMatch(round, node) {
  G.round = round; G.node = node; G.phase = "choose"; G.played = null; G.result = null; G.ventChoice = null;
  const rival = RIVALS[node];
  G.player = { life: 30 + (hasBoon("EMBER HEART") ? 8 : 0), maxLife: 30 + (hasBoon("EMBER HEART") ? 8 : 0), score: 0, hand: [], streak: 0, roundsWon: 0 };
  G.rival = { life: rival.life, maxLife: rival.life, score: 0, hand: [], streak: 0, roundsWon: 0 };
  G.deck = buildDeck(); G.discard = []; G.history = []; G.rivalHistory = [];
  G.stations = STATIONS.map(() => ({ control: 0, you: 0, him: 0 }));
  G.eruption = 0; G.chains = 0; G.eruptions = 0; G.combos = 0;
  G.intent = INTENTS[(round - 1) % 3];
  draw(G.player.hand); draw(G.rival.hand);
  G.moment = "ROUND " + round + " — BOTH HANDS OPEN";
  G.momentSub = "Read the telegraph. Claim stations. Preview every combo.";
  G.log = ["The forge pact is sealed at " + rival.place + "."];
}

// Crisis checkpoint the game boots into: Round 4 vs the Caldera Smith,
// stations split, eruption 2/3, combo history loaded so previews are live.
function crisisState() {
  resetMatch(4, 2);
  G.boons = ["ASH VEIL"];
  G.player.life = 19; G.player.score = 41; G.player.streak = 1; G.player.roundsWon = 2;
  G.rival.life = 16; G.rival.score = 38; G.rival.streak = 0; G.rival.roundsWon = 1;
  G.stations = [ { control: -1, you: 1, him: 2 }, { control: 1, you: 2, him: 1 }, { control: 0, you: 1, him: 1 } ];
  G.eruption = 2; G.intent = "COUNTER";
  G.history = [card("ASH", 6), card("EMBER", 8)]; // last: EMBER 8 -> pair/run/pact previews live
  G.player.hand = [card("EMBER", 9), card("ASH", 11), card("BASALT", 7), card("EMBER", 8), card("ASH", 6)];
  G.rival.hand = [card("BASALT", 10), card("EMBER", 8), card("ASH", 9), card("BASALT", 4), card("EMBER", 11)];
  G.moment = "ROUND 4 — BOTH HANDS OPEN";
  G.momentSub = "Eruption 2/3 · BELLOWS held · he telegraphs BASALT — punish it";
  G.log = ["R3 · Flare Dancer EMBER 8 melts BASALT 6", "BELLOWS claimed · EMBER +2 while held"];
  G.scene = "duel"; G.phase = "choose"; G.frozen = false;
}

function comboState() {
  crisisState();
  G.played = { p: card("EMBER", 9), r: card("BASALT", 10), pPow: 15, rPow: 12, winner: "player",
    chain: true, combo: { name: "RUN", bonus: 9 }, erupted: false, dmg: 6, kw: "BURN +2" };
  G.player.hand.splice(0, 1); G.rival.hand.splice(0, 1);
  G.history.push(card("EMBER", 9));
  G.stations[1] = { control: 1, you: 3, him: 1 };
  G.player.score = 72; G.rival.life = 10; G.player.streak = 2; G.chains = 1; G.combos = 1;
  G.eruption = 3;
  G.phase = "reveal"; G.revealT = 0.55; G.frozen = true;
  G.moment = "RUN +9 \u00b7 CHAIN +7";
  G.momentSub = "Inferno Ram EMBER 9 (15) melts Mountain Smith BASALT 10 (12) \u2014 eruption 3/3, your call next";
}

function receiptState() {
  crisisState();
  G.scene = "receipt"; G.round = 9;
  G.player.life = 11; G.rival.life = 0; G.player.score = 118; G.rival.score = 79;
  G.player.roundsWon = 6; G.rival.roundsWon = 3; G.chains = 2; G.eruptions = 1; G.combos = 4;
  G.stations = [ { control: 1, you: 3, him: 2 }, { control: 1, you: 3, him: 1 }, { control: 0, you: 2, him: 2 } ];
  G.result = { win: true, title: "PACT KEPT — CALDERA CLAIMED", sub: "The Smith kneels. The forge, and its eleven embers, are yours." };
  G.frozen = true;
}

// ---------- systems ----------
function stationOf(suit) { return G.stations[STATIONS.findIndex((s) => s.suit === suit)]; }
// The suit the rival's telegraphed intent points at. +4 badge pays ONLY vs this.
function telegraphSuit() {
  const hand = G.rival.hand;
  if (!hand.length) return "BASALT";
  if (G.intent === "AGGRESSIVE") return hand.reduce((a, b) => (b.value > a.value ? b : a)).suit;
  if (G.intent === "GUARD") return hand.reduce((a, b) => (b.value < a.value ? b : a)).suit;
  const strongest = G.player.hand.reduce((a, b) => (b.value > a.value ? b : a), G.player.hand[0]);
  return strongest ? SUITS.find((s) => BEATS[s] === strongest.suit) : "BASALT";
}
function previewPower(c, foeSuit, mine) {
  let p = c.value;
  if (BEATS[c.suit] === foeSuit) p += 4;
  const st = stationOf(c.suit);
  if (mine && st.control === 1) p += 2;
  if (!mine && st.control === -1) p += 2;
  return p;
}
// Named combo a card would complete, previewed before you play it.
function previewCombo(c) {
  const h = G.history, last = h[h.length - 1], prev = h[h.length - 2];
  const opts = [];
  if (last && prev && last.suit !== prev.suit && c.suit !== last.suit && c.suit !== prev.suit)
    opts.push({ name: "FORGE PACT", bonus: 12 });
  if (last && prev && last.suit === c.suit && prev.suit === c.suit) opts.push({ name: "TRIO", bonus: 9 });
  if (last && Math.abs(c.value - last.value) === 1) opts.push({ name: "RUN", bonus: 6 });
  if (last && c.value === last.value) opts.push({ name: "PAIR", bonus: 5 });
  if (!opts.length) return null;
  const best = opts.sort((a, b) => b.bonus - a.bonus)[0];
  return { name: best.name, bonus: best.bonus + (hasBoon("ASH VEIL") ? 3 : 0) };
}

function rivalPick() {
  const hand = G.rival.hand, tele = telegraphSuit();
  const ofSuit = hand.filter((c) => c.suit === tele);
  if (G.intent === "GUARD") return hand.reduce((a, b) => (b.value < a.value ? b : a));
  if (ofSuit.length) return ofSuit.reduce((a, b) => (b.value > a.value ? b : a));
  return hand.reduce((a, b) => (b.value > a.value ? b : a));
}

function playCard(index) {
  if (G.scene !== "duel" || G.phase !== "choose") return;
  const p = G.player.hand.splice(index, 1)[0];
  const rCard = rivalPick();
  G.rival.hand.splice(G.rival.hand.indexOf(rCard), 1);
  const pPow = previewPower(p, rCard.suit, true);
  const rPow = previewPower(rCard, p.suit, false);
  let winner = "tie";
  if (pPow > rPow) winner = "player"; else if (rPow > pPow) winner = "rival";
  const margin = Math.abs(pPow - rPow);
  let dmg = winner === "tie" ? 0 : 3 + Math.floor(margin / 2);
  let chain = false, kw = "";
  const combo = previewCombo(p);
  if (combo) { G.player.score += combo.bonus; G.combos++; }
  G.history.push(p); G.rivalHistory.push(rCard);

  if (winner === "player") {
    G.player.streak++; G.rival.streak = 0; G.player.roundsWon++;
    G.player.score += pPow;
    if (p.keyword === "BURN") { dmg += 2; kw = "BURN +2"; }
    G.rival.life -= dmg;
    const st = stationOf(p.suit); st.you++; st.control = 1;
    if (G.player.streak >= 2) { chain = true; G.player.score += 7; G.chains++; }
  } else if (winner === "rival") {
    G.rival.streak++; G.player.streak = 0; G.rival.roundsWon++;
    G.rival.score += rPow;
    if (p.keyword === "GUARD") { dmg = Math.max(1, dmg - 3); kw = "GUARD -3"; }
    if (hasBoon("BASALT SKIN")) dmg = Math.max(1, dmg - 1);
    G.player.life -= dmg;
    const st = stationOf(rCard.suit); st.him++; st.control = -1;
    if (G.rival.streak >= 2) { chain = true; G.rival.score += 7; }
  } else {
    G.player.score += p.value; G.rival.score += rCard.value;
    G.player.streak = 0; G.rival.streak = 0;
  }
  if (winner !== "player" && p.keyword === "VEIL") {
    const steal = Math.min(3, G.rival.score);
    G.rival.score -= steal; G.player.score += steal; kw = "VEIL steals " + steal;
  }
  const suitWin = (winner === "player" && BEATS[p.suit] === rCard.suit) ||
                  (winner === "rival" && BEATS[rCard.suit] === p.suit);
  if (winner === "tie" || suitWin) G.eruption++;
  G.player.life = Math.max(0, G.player.life); G.rival.life = Math.max(0, G.rival.life);
  G.played = { p, r: rCard, pPow, rPow, winner, chain, combo, dmg, kw, erupted: false };
  G.phase = "reveal"; G.revealT = 0; G.hover = -1;
  if (combo && chain) G.moment = combo.name + " +" + combo.bonus + " · CHAIN +7";
  else if (combo) G.moment = combo.name + " +" + combo.bonus + "!";
  else if (chain) G.moment = "MAGMA CHAIN +7";
  else if (winner === "player") G.moment = "YOU TAKE ROUND " + G.round;
  else if (winner === "rival") G.moment = RIVALS[G.node].name + " TAKES ROUND " + G.round;
  else G.moment = "DEAD HEAT — PRESSURE RISES";
  G.momentSub = p.name + " " + p.suit + " " + p.value + " (" + pPow + ")  vs  " +
    rCard.name + " " + rCard.suit + " " + rCard.value + " (" + rPow + ")" +
    (dmg ? "  ·  " + dmg + " burn" : "") + (kw ? "  ·  " + kw : "");
  G.log.unshift("R" + G.round + " · " + p.name + " vs " + rCard.name + " → " +
    (winner === "tie" ? "tie" : winner === "player" ? "you +" + pPow : "him +" + rPow) +
    (combo ? " · " + combo.name : ""));
  G.log = G.log.slice(0, 4);
  if (chain || combo) G.shake = Math.max(G.shake, 7);
}

// Eruption choice: vent it safely, or let it blow on both.
function resolveVent(blow) {
  if (G.phase !== "vent") return;
  G.eruption = 0; G.eruptions++;
  if (blow) {
    G.player.life = Math.max(0, G.player.life - 4);
    G.rival.life = Math.max(0, G.rival.life - 4);
    if (G.played && G.played.winner === "player") G.player.score += 7;
    if (G.played && G.played.winner === "rival") G.rival.score += 7;
    G.shake = 14; G.flash = 0.7;
    G.moment = "THE CALDERA BLOWS!"; G.momentSub = "Both burn 4 · round winner banks +7";
    G.log.unshift("Eruption blows — both burn 4");
  } else {
    const cost = Math.min(5, G.player.score);
    G.player.score -= cost;
    G.player.life = Math.min(G.player.maxLife, G.player.life + 2);
    G.moment = "VENTED — STEAM, NOT FIRE"; G.momentSub = "Paid " + cost + " score · healed 2 · nobody burns";
    G.log.unshift("You vent the caldera for " + cost + " score");
  }
  G.log = G.log.slice(0, 4);
  G.phase = "reveal"; G.revealT = 1.2;
}

function nextRound() {
  if (G.eruption >= 3 && G.phase === "reveal") { G.phase = "vent"; return; }
  if (G.played) { G.discard.push(G.played.p, G.played.r); G.played = null; }
  if (G.player.life <= 0 || G.rival.life <= 0 || G.round >= MAX_ROUND) return finishMatch();
  G.round++; G.phase = "choose";
  G.intent = INTENTS[(G.round - 1) % 3];
  draw(G.player.hand); draw(G.rival.hand);
  G.moment = "ROUND " + G.round + " — BOTH HANDS OPEN";
  G.momentSub = "Telegraph: " + telegraphSuit() + " · +4 badge only vs that suit";
}

function finishMatch() {
  const win = G.rival.life <= 0 && G.player.life > 0 ? true
    : G.player.life <= 0 ? false
    : G.player.score !== G.rival.score ? G.player.score > G.rival.score
    : G.player.life >= G.rival.life;
  G.result = win
    ? { win: true, title: G.node === 2 ? "PACT KEPT — CALDERA CLAIMED" : RIVALS[G.node].place + " TAKEN",
        sub: G.node === 2 ? "The Smith kneels. The forge, and its eleven embers, are yours."
                          : "The road climbs on. Draft a boon before the next rival." }
    : { win: false, title: "PACT BROKEN — ASHES REMAIN", sub: "The forge keeps its embers. Stoke them and duel again." };
  G.scene = win && G.node < 2 ? "boon" : "receipt";
}

function pickBoon(i) {
  if (!G.boons.includes(BOONS[i].name)) G.boons.push(BOONS[i].name);
  resetMatch(1, G.node + 1);
  G.scene = "duel"; G.frozen = false;
}
// ---------- painted-2D helpers ----------
function rr(x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}
function text(str, x, y, size, color, align, weight, spacing) {
  ctx.font = (weight || 800) + " " + size + "px 'Trebuchet MS', Verdana, sans-serif";
  ctx.textAlign = align || "center"; ctx.textBaseline = "middle";
  try { ctx.letterSpacing = (spacing || 0) + "px"; } catch (err) { /* older canvas */ }
  ctx.fillStyle = "rgba(0,0,0,.55)"; ctx.fillText(str, x + 2, y + 2);
  ctx.fillStyle = color; ctx.fillText(str, x, y);
  try { ctx.letterSpacing = "0px"; } catch (err) { /* noop */ }
}
function panel(x, y, w, h, fill) {
  rr(x, y, w, h, 14); ctx.fillStyle = fill || "rgba(24,10,6,.88)"; ctx.fill();
  ctx.lineWidth = 2; ctx.strokeStyle = "rgba(255,150,60,.55)"; ctx.stroke();
  rr(x + 4, y + 4, w - 8, h - 8, 11); ctx.lineWidth = 1; ctx.strokeStyle = "rgba(255,210,140,.18)"; ctx.stroke();
}

// pre-painted noise texture (brush grain) reused every frame
const grain = document.createElement("canvas"); grain.width = grain.height = 256;
{
  const g = grain.getContext("2d");
  for (let i = 0; i < 5200; i++) {
    g.fillStyle = "rgba(" + (200 + rnd() * 55) + "," + (120 + rnd() * 80) + ",60," + (rnd() * 0.10) + ")";
    g.fillRect(rnd() * 256, rnd() * 256, 1 + rnd() * 3, 1 + rnd() * 2);
  }
  for (let i = 0; i < 2600; i++) {
    g.fillStyle = "rgba(0,0,0," + (rnd() * 0.16) + ")";
    g.fillRect(rnd() * 256, rnd() * 256, 1 + rnd() * 4, 1 + rnd() * 2);
  }
}
const grainPat = ctx.createPattern(grain, "repeat");

// rising ember particles
const embers = [];
for (let i = 0; i < 90; i++) embers.push({ x: rnd() * W, y: rnd() * H, s: 1 + rnd() * 3.2, v: 12 + rnd() * 34, ph: rnd() * 6.28 });

function paintBackground(t) {
  const sky = ctx.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, "#2b0d05"); sky.addColorStop(0.42, "#571d07");
  sky.addColorStop(0.72, "#7a2a08"); sky.addColorStop(1, "#1c0803");
  ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);
  // caldera glow behind the table
  const glow = ctx.createRadialGradient(640, 330, 60, 640, 330, 620);
  glow.addColorStop(0, "rgba(255,150,40,.50)"); glow.addColorStop(0.5, "rgba(230,80,10,.22)");
  glow.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = glow; ctx.fillRect(0, 0, W, H);
  // volcano cone + crater
  ctx.fillStyle = "#33130a";
  ctx.beginPath(); ctx.moveTo(120, 720); ctx.lineTo(430, 210); ctx.lineTo(520, 150);
  ctx.lineTo(760, 150); ctx.lineTo(860, 215); ctx.lineTo(1170, 720); ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#451c0c";
  ctx.beginPath(); ctx.moveTo(300, 720); ctx.lineTo(520, 210); ctx.lineTo(640, 168);
  ctx.lineTo(640, 720); ctx.closePath(); ctx.fill();
  // crater lava pool
  const pool = ctx.createRadialGradient(640, 158, 8, 640, 158, 150);
  pool.addColorStop(0, "#ffe9a8"); pool.addColorStop(0.45, "#ff8a1e"); pool.addColorStop(1, "rgba(200,50,0,0)");
  ctx.fillStyle = pool;
  ctx.beginPath(); ctx.ellipse(640, 160, 150, 26, 0, 0, 6.29); ctx.fill();
  // lava rivers down the cone
  ctx.lineCap = "round";
  for (const [x0, wdt, ph] of [[560, 13, 0], [700, 10, 2.1], [470, 7, 4.2], [800, 7, 1.2]]) {
    ctx.strokeStyle = "rgba(255,110,20,.85)"; ctx.lineWidth = wdt;
    ctx.beginPath(); ctx.moveTo(x0, 175);
    for (let y = 175; y <= 720; y += 45) ctx.lineTo(x0 + Math.sin(y / 90 + ph) * 34 + (y - 175) * (x0 < 640 ? -0.16 : 0.16), y);
    ctx.stroke();
    ctx.strokeStyle = "rgba(255,214,120,.9)"; ctx.lineWidth = Math.max(2, wdt * 0.38);
    ctx.beginPath(); ctx.moveTo(x0, 175);
    for (let y = 175; y <= 720; y += 45) ctx.lineTo(x0 + Math.sin(y / 90 + ph) * 34 + (y - 175) * (x0 < 640 ? -0.16 : 0.16), y);
    ctx.stroke();
  }
  // basalt columns flanking the forge
  for (const bx of [0, 36, 72, 1136, 1172, 1208]) {
    const bh = 300 + ((bx * 37) % 190);
    const grad = ctx.createLinearGradient(bx, 0, bx + 36, 0);
    grad.addColorStop(0, "#120806"); grad.addColorStop(0.5, "#3a2013"); grad.addColorStop(1, "#0d0503");
    ctx.fillStyle = grad; ctx.fillRect(bx, H - bh, 36, bh);
    ctx.fillStyle = "rgba(255,140,50,.35)"; ctx.fillRect(bx + 16, H - bh, 3, bh);
  }
  // forge table (duel scene only)
  if (G.scene === "duel") {
  const table = ctx.createLinearGradient(0, 226, 0, 720);
  table.addColorStop(0, "rgba(46,20,10,.92)"); table.addColorStop(1, "rgba(18,7,4,.96)");
  rr(204, 224, 872, 222, 26); ctx.fillStyle = table; ctx.fill();
  ctx.lineWidth = 3; ctx.strokeStyle = "rgba(255,160,70,.7)"; ctx.stroke();
  rr(218, 236, 844, 198, 20); ctx.lineWidth = 1.5; ctx.strokeStyle = "rgba(255,205,130,.30)"; ctx.stroke();
  // molten cracks on the table
  ctx.strokeStyle = "rgba(255,120,25,.55)"; ctx.lineWidth = 2.4;
  for (let i = 0; i < 7; i++) {
    let x = 250 + i * 128, y = 244 + ((i * 53) % 170);
    ctx.beginPath(); ctx.moveTo(x, y);
    for (let k = 0; k < 4; k++) { x += 22 + ((i + k) * 29) % 30; y += ((i * 7 + k * 13) % 25) - 12; ctx.lineTo(x, y); }
    ctx.stroke();
  }
  }
  ctx.fillStyle = grainPat; ctx.fillRect(0, 0, W, H);
  // embers drifting up
  for (const e of embers) {
    const y = ((e.y - t * e.v) % H + H) % H;
    const x = e.x + Math.sin(t * 1.4 + e.ph) * 16;
    ctx.fillStyle = "rgba(255," + (150 + Math.floor(70 * Math.sin(t * 3 + e.ph))) + ",50,.85)";
    ctx.beginPath(); ctx.arc(x, y, e.s, 0, 6.29); ctx.fill();
  }
  const vig = ctx.createRadialGradient(640, 360, 380, 640, 360, 860);
  vig.addColorStop(0, "rgba(0,0,0,0)"); vig.addColorStop(1, "rgba(0,0,0,.55)");
  ctx.fillStyle = vig; ctx.fillRect(0, 0, W, H);
}

// suit emblems, painted shapes
function suitIcon(suit, cx, cy, s) {
  ctx.save(); ctx.translate(cx, cy); ctx.scale(s, s);
  if (suit === "EMBER") { // flame
    const f = ctx.createLinearGradient(0, -30, 0, 30);
    f.addColorStop(0, "#ffd23e"); f.addColorStop(0.55, "#ff7a1a"); f.addColorStop(1, "#d63c00");
    ctx.fillStyle = f;
    ctx.beginPath();
    ctx.moveTo(0, -32); ctx.bezierCurveTo(16, -12, 24, 2, 20, 16);
    ctx.bezierCurveTo(16, 28, 7, 33, 0, 33); ctx.bezierCurveTo(-8, 33, -17, 27, -20, 15);
    ctx.bezierCurveTo(-23, 2, -14, -14, -6, -22); ctx.bezierCurveTo(-4, -14, -1, -10, 2, -8);
    ctx.bezierCurveTo(1, -16, 0, -24, 0, -32); ctx.fill();
    ctx.fillStyle = "#fff3c4";
    ctx.beginPath(); ctx.moveTo(0, -6); ctx.bezierCurveTo(8, 4, 10, 12, 6, 20);
    ctx.bezierCurveTo(3, 25, -3, 25, -6, 20); ctx.bezierCurveTo(-10, 12, -7, 3, 0, -6); ctx.fill();
  } else if (suit === "BASALT") { // hexagonal rock column
    const rock = ctx.createLinearGradient(-24, -30, 24, 32);
    rock.addColorStop(0, "#8a6a35"); rock.addColorStop(0.5, "#5e4520"); rock.addColorStop(1, "#33240e");
    ctx.fillStyle = rock;
    ctx.beginPath();
    const pts = [[0, -32], [24, -17], [24, 17], [0, 32], [-24, 17], [-24, -17]];
    ctx.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < 6; i++) ctx.lineTo(pts[i][0], pts[i][1]);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = "#e8b23a"; ctx.lineWidth = 3.4; ctx.stroke();
    ctx.strokeStyle = "rgba(255,214,120,.85)"; ctx.lineWidth = 2.6;
    ctx.beginPath(); ctx.moveTo(0, -32); ctx.lineTo(0, 32);
    ctx.moveTo(-24, -17); ctx.lineTo(24, 17); ctx.moveTo(24, -17); ctx.lineTo(-24, 17); ctx.stroke();
    ctx.fillStyle = "#ffd23e"; ctx.beginPath(); ctx.arc(0, 0, 5.5, 0, 6.29); ctx.fill();
  } else { // ASH swirl plume
    ctx.lineCap = "round";
    for (let i = 0; i < 3; i++) {
      ctx.strokeStyle = ["#e8eef7", "#b9c6da", "#8494ad"][i]; ctx.lineWidth = 8 - i * 1.6;
      ctx.beginPath();
      ctx.arc(0, 6 - i * 3, 24 - i * 6.5, 2.6 + i * 0.7, 6.9 + i * 0.7);
      ctx.stroke();
    }
    ctx.fillStyle = "#f2f6fc"; ctx.beginPath(); ctx.arc(0, 2, 6, 0, 6.29); ctx.fill();
    for (const [dx, dy] of [[-26, -22], [24, -26], [28, 18], [-28, 14]]) {
      ctx.fillStyle = "rgba(230,238,248,.9)"; ctx.beginPath(); ctx.arc(dx, dy, 3.4, 0, 6.29); ctx.fill();
    }
  }
  ctx.restore();
}

function drawSmithPortrait(cx, cy, s) {
  // the Caldera Smith: ash beard, brass goggles, basalt hood — painted shapes
  ctx.save(); ctx.translate(cx, cy); ctx.scale(s, s);
  const hood = ctx.createLinearGradient(0, -58, 0, 58);
  hood.addColorStop(0, "#4a2c14"); hood.addColorStop(1, "#1d0e05");
  ctx.fillStyle = hood;
  ctx.beginPath(); ctx.moveTo(-46, 58); ctx.bezierCurveTo(-52, -6, -34, -52, 0, -58);
  ctx.bezierCurveTo(34, -52, 52, -6, 46, 58); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = "#ff8a2a"; ctx.lineWidth = 3; ctx.stroke();
  const face = ctx.createRadialGradient(-8, -18, 6, 0, 0, 46);
  face.addColorStop(0, "#e8a878"); face.addColorStop(1, "#9c5a30");
  ctx.fillStyle = face;
  ctx.beginPath(); ctx.ellipse(0, -6, 30, 36, 0, 0, 6.29); ctx.fill();
  // ash-grey beard with ember flecks
  const beard = ctx.createLinearGradient(0, 8, 0, 62);
  beard.addColorStop(0, "#c9cfd8"); beard.addColorStop(1, "#5d6675");
  ctx.fillStyle = beard;
  ctx.beginPath(); ctx.moveTo(-27, 4); ctx.bezierCurveTo(-24, 40, -10, 58, 0, 62);
  ctx.bezierCurveTo(10, 58, 24, 40, 27, 4); ctx.bezierCurveTo(14, 16, -14, 16, -27, 4); ctx.fill();
  for (let i = 0; i < 14; i++) {
    ctx.fillStyle = "rgba(255,130,30,.9)";
    ctx.beginPath(); ctx.arc(-20 + (i * 37) % 40, 22 + (i * 23) % 34, 1.8, 0, 6.29); ctx.fill();
  }
  // brass goggles pushed up on the brow
  ctx.fillStyle = "#6e4a12"; ctx.fillRect(-32, -40, 64, 7);
  for (const gx of [-16, 16]) {
    ctx.fillStyle = "#2b1a06"; ctx.beginPath(); ctx.arc(gx, -36, 13, 0, 6.29); ctx.fill();
    ctx.lineWidth = 4; ctx.strokeStyle = "#e8b23a"; ctx.stroke();
    ctx.fillStyle = "#ff9a2e"; ctx.beginPath(); ctx.arc(gx, -36, 7.5, 0, 6.29); ctx.fill();
    ctx.fillStyle = "#fff0c0"; ctx.beginPath(); ctx.arc(gx - 2.5, -39, 2.6, 0, 6.29); ctx.fill();
  }
  // stern eyes + nose + mouth slit
  ctx.fillStyle = "#241105";
  ctx.beginPath(); ctx.ellipse(-13, -14, 4.6, 3.2, 0, 0, 6.29); ctx.fill();
  ctx.beginPath(); ctx.ellipse(13, -14, 4.6, 3.2, 0, 0, 6.29); ctx.fill();
  ctx.strokeStyle = "#5e3418"; ctx.lineWidth = 3.4; ctx.lineCap = "round";
  ctx.beginPath(); ctx.moveTo(-21, -22); ctx.lineTo(-6, -18); ctx.moveTo(21, -22); ctx.lineTo(6, -18); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(0, -12); ctx.lineTo(-3, 2); ctx.lineTo(3, 4); ctx.stroke();
  ctx.restore();
}

function drawButton(x, y, w, h, label, action, primary, size) {
  buttons.push({ x, y, w, h, label, action });
  const g = ctx.createLinearGradient(x, y, x, y + h);
  if (primary) { g.addColorStop(0, "#ffb02e"); g.addColorStop(0.55, "#f96d00"); g.addColorStop(1, "#c23c00"); }
  else { g.addColorStop(0, "#4a2410"); g.addColorStop(1, "#261106"); }
  rr(x, y, w, h, 12); ctx.fillStyle = g; ctx.fill();
  ctx.lineWidth = 2.4; ctx.strokeStyle = primary ? "#ffe9a8" : "rgba(255,170,90,.7)"; ctx.stroke();
  text(label, x + w / 2, y + h / 2 + 1, size || 21, primary ? "#2b0f02" : "#ffd9a8", "center", 900, 1);
}


// ---------- input ----------
const buttons = [];
function toGame(e) {
  const r = canvas.getBoundingClientRect();
  return { x: (e.clientX - r.left) * W / r.width, y: (e.clientY - r.top) * H / r.height };
}
const playerCardRect = (i) => ({ x: 296 + i * 138, y: 462, w: 128, h: 168 });
const rivalCardRect = (i) => ({ x: 372 + i * 112, y: 80, w: 102, h: 124 });

canvas.addEventListener("pointermove", (e) => {
  const m = toGame(e); G.hover = -1;
  if (G.scene === "duel" && G.phase === "choose")
    for (let i = 0; i < G.player.hand.length; i++) {
      const r = playerCardRect(i);
      if (m.x >= r.x && m.x <= r.x + r.w && m.y >= r.y && m.y <= r.y + r.h) G.hover = i;
    }
});
canvas.addEventListener("pointerdown", (e) => {
  const m = toGame(e);
  for (const b of buttons)
    if (m.x >= b.x && m.x <= b.x + b.w && m.y >= b.y && m.y <= b.y + b.h) { b.action(); return; }
  if (G.scene === "duel" && G.phase === "choose")
    for (let i = 0; i < G.player.hand.length; i++) {
      const r = playerCardRect(i);
      if (m.x >= r.x && m.x <= r.x + r.w && m.y >= r.y && m.y <= r.y + r.h) { playCard(i); return; }
    }
  else if (G.scene === "duel" && G.phase === "reveal" && !G.frozen) nextRound();
});
window.addEventListener("keydown", (e) => {
  if (G.scene === "duel" && G.phase === "choose" && e.key >= "1" && e.key <= "5") playCard(Number(e.key) - 1);
  else if (G.scene === "duel" && G.phase === "vent" && (e.key === "v" || e.key === "V")) resolveVent(false);
  else if (G.scene === "duel" && G.phase === "vent" && (e.key === "b" || e.key === "B")) resolveVent(true);
  else if (G.scene === "duel" && G.phase === "reveal" && (e.key === "Enter" || e.key === " ") && !G.frozen) nextRound();
  else if (G.scene === "boon" && e.key >= "1" && e.key <= "3") pickBoon(Number(e.key) - 1);
  else if (e.key === "t" || e.key === "T") { G.scene = "title"; G.frozen = false; }
  else if (e.key === "r" || e.key === "R") { resetMatch(1, G.node); G.scene = "duel"; G.frozen = false; }
  else if ((G.scene === "title" || G.scene === "receipt") && (e.key === "Enter" || e.key === " ")) {
    resetMatch(1, G.scene === "receipt" && G.result && G.result.win ? G.node : G.node); G.scene = "duel"; G.frozen = false;
  }
});

function lifeBar(x, y, w, life, maxLife, color) {
  rr(x, y, w, 17, 8); ctx.fillStyle = "rgba(0,0,0,.65)"; ctx.fill();
  const frac = Math.max(0, life / maxLife);
  if (frac > 0) {
    const g = ctx.createLinearGradient(x, y, x + w, y);
    g.addColorStop(0, "#d63c00"); g.addColorStop(0.6, color); g.addColorStop(1, "#ffd23e");
    rr(x + 2, y + 2, (w - 4) * frac, 13, 6); ctx.fillStyle = g; ctx.fill();
  }
  ctx.lineWidth = 1.6; ctx.strokeStyle = "rgba(255,200,140,.65)"; rr(x, y, w, 17, 8); ctx.stroke();
  text("LIFE " + life + " / " + maxLife, x + w / 2, y + 9, 14, "#ffffff", "center", 900, 1);
}

// Named card with keyword strip — name and keyword readable on the card face.
function drawCard(c, x, y, w, h, opts) {
  opts = opts || {};
  y -= opts.lift || 0;
  ctx.save();
  if (opts.tilt) { ctx.translate(x + w / 2, y + h / 2); ctx.rotate(opts.tilt); ctx.translate(-w / 2, -h / 2); x = 0; y = 0; }
  ctx.shadowColor = "rgba(0,0,0,.65)"; ctx.shadowBlur = 15; ctx.shadowOffsetY = 6;
  const body = ctx.createLinearGradient(x, y, x, y + h);
  body.addColorStop(0, "#fff6e3"); body.addColorStop(0.55, "#ffe9c4"); body.addColorStop(1, "#f7cf96");
  rr(x, y, w, h, 12); ctx.fillStyle = body; ctx.fill();
  ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
  ctx.lineWidth = opts.highlight ? 5 : 3;
  ctx.strokeStyle = opts.highlight ? "#ffd23e" : SUIT_COLOR[c.suit]; ctx.stroke();
  ctx.save(); rr(x, y, w, h, 12); ctx.clip();
  const band = ctx.createLinearGradient(x, y, x + w, y);
  band.addColorStop(0, SUIT_DARK[c.suit]); band.addColorStop(0.5, SUIT_COLOR[c.suit]); band.addColorStop(1, SUIT_DARK[c.suit]);
  ctx.fillStyle = band; ctx.fillRect(x, y, w, h * 0.17);
  ctx.fillStyle = "rgba(255,255,255,.20)"; ctx.fillRect(x, y, w, h * 0.06);
  // keyword strip at the foot
  ctx.fillStyle = SUIT_DARK[c.suit]; ctx.fillRect(x, y + h * 0.865, w, h * 0.135);
  ctx.restore();
  text(c.suit, x + w / 2, y + h * 0.09, Math.max(13, w * 0.135), "#ffffff", "center", 900, 1);
  text(c.name.toUpperCase(), x + w / 2, y + h * 0.235, Math.max(10.5, w * 0.088), SUIT_DARK[c.suit], "center", 900, 0);
  suitIcon(c.suit, x + w / 2, y + h * 0.44, w / 118);
  ctx.font = "900 " + Math.floor(w * 0.36) + "px 'Trebuchet MS', Verdana, sans-serif";
  ctx.textAlign = "center"; ctx.textBaseline = "middle";
  ctx.fillStyle = SUIT_DARK[c.suit]; ctx.fillText(String(c.value), x + w / 2 + 2, y + h * 0.72 + 2);
  ctx.fillStyle = c.suit === "ASH" ? "#2e3a52" : "#b63c00";
  ctx.fillText(String(c.value), x + w / 2, y + h * 0.72);
  text(c.keyword + " · " + KEYWORD_TXT[c.suit], x + w / 2, y + h * 0.935, Math.max(10, w * 0.082), "#ffe9a8", "center", 900, 0);
  if (opts.dim) { rr(x, y, w, h, 12); ctx.fillStyle = "rgba(10,4,2,.45)"; ctx.fill(); }
  ctx.restore();
}

// ---------- duel scene ----------
function drawStations(t) {
  STATIONS.forEach((st, i) => {
    const x = 296 + i * 232, y = 212, w = 224, h = 52, s = G.stations[i];
    panel(x, y, w, h, s.control === 1 ? "rgba(90,40,4,.92)" : s.control === -1 ? "rgba(40,16,20,.92)" : "rgba(24,10,6,.88)");
    suitIcon(st.suit, x + 28, y + 26, 0.52);
    text(st.name, x + 54, y + 17, 19, SUIT_COLOR[st.suit], "left", 900, 1);
    text("+2 while held", x + 54, y + 38, 12.5, "#e8c9a0", "left", 800, 0);
    const holder = s.control === 1 ? "YOU" : s.control === -1 ? "HIM" : "OPEN";
    rr(x + w - 76, y + 8, 66, 22, 7);
    ctx.fillStyle = s.control === 1 ? "#c23c00" : s.control === -1 ? "#5c2a3a" : "rgba(0,0,0,.6)"; ctx.fill();
    ctx.lineWidth = 1.4; ctx.strokeStyle = "#ffd23e"; ctx.stroke();
    text(holder, x + w - 43, y + 20, 13.5, "#ffffff", "center", 900, 1);
    text(s.you + " — " + s.him, x + w - 43, y + 42, 14, "#ffe2b8", "center", 900, 0);
  });
}

function drawDuel(t) {
  const rival = RIVALS[G.node], tele = telegraphSuit();
  // top HUD
  panel(8, 8, 1264, 64);
  drawSmithPortrait(50, 40, 0.54);
  text(rival.name, 92, 28, 26, "#ffb35c", "left", 900, 1);
  text(rival.place + " · RIVAL " + (G.node + 1) + " / 3", 93, 54, 13.5, "#e8c9a0", "left", 800, 2);
  rr(392, 14, 300, 52, 10); ctx.fillStyle = "rgba(120,30,0,.88)"; ctx.fill();
  ctx.lineWidth = 2; ctx.strokeStyle = "#ff8a2a"; ctx.stroke();
  suitIcon(tele, 424, 40, 0.55);
  text("TELEGRAPH · " + G.intent, 458, 30, 18, "#ffe9a8", "left", 900, 0);
  text("leads " + tele + " · +4 only vs " + tele, 458, 53, 13.5, "#ffd9a8", "left", 800, 0);
  text("ROUND " + G.round + " / " + MAX_ROUND, 792, 28, 23, "#ffffff", "center", 900, 1);
  text("rounds won  " + G.player.roundsWon + " — " + G.rival.roundsWon, 792, 54, 14.5, "#e8c9a0");
  lifeBar(884, 14, 238, G.rival.life, G.rival.maxLife, "#ff7a1a");
  text("SCORE " + G.rival.score, 1196, 28, 24, "#ffd23e", "center", 900, 1);
  text("his burn total", 1196, 54, 13.5, "#e8c9a0");

  // left rail: eruption + vent choice + suit triangle
  panel(8, 80, 196, 364);
  text("ERUPTION", 106, 102, 20, "#ffb35c", "center", 900, 2);
  text("METER " + G.eruption + " / 3", 106, 127, 19, "#ffffff", "center", 900, 1);
  for (let i = 0; i < 3; i++) {
    const cy = 262 - i * 56, filled = i < G.eruption;
    const pulse = filled ? 1 + Math.sin(t * 5 + i) * 0.06 : 1;
    ctx.save(); ctx.translate(106, cy); ctx.scale(pulse, pulse);
    ctx.beginPath(); ctx.arc(0, 0, 23, 0, 6.29);
    const g = ctx.createRadialGradient(-6, -7, 3, 0, 0, 24);
    if (filled) { g.addColorStop(0, "#fff3c4"); g.addColorStop(0.5, "#ff8a1e"); g.addColorStop(1, "#c23c00"); }
    else { g.addColorStop(0, "#4a3423"); g.addColorStop(1, "#1d0f06"); }
    ctx.fillStyle = g; ctx.fill();
    ctx.lineWidth = 3; ctx.strokeStyle = filled ? "#ffd23e" : "rgba(255,170,90,.45)"; ctx.stroke();
    ctx.restore();
  }
  text("at 3/3 YOU choose:", 106, 300, 14.5, "#ffe2b8", "center", 800, 0);
  text("VENT -5 score, heal 2", 106, 322, 14, "#9fe8c9", "center", 800, 0);
  text("or BLOW: both burn 4", 106, 343, 14, "#ff9a6a", "center", 800, 0);
  ctx.strokeStyle = "rgba(255,170,90,.4)"; ctx.lineWidth = 1.4;
  ctx.beginPath(); ctx.moveTo(24, 362); ctx.lineTo(188, 362); ctx.stroke();
  text("EMBER > BASALT", 106, 384, 16, "#ff9a4a", "center", 900, 0);
  text("BASALT > ASH", 106, 406, 16, "#e8b23a", "center", 900, 0);
  text("ASH > EMBER", 106, 428, 16, "#cfd8e6", "center", 900, 0);

  // right rail: combo tracker + chain + log
  panel(1076, 80, 196, 364);
  text("COMBO TRACK", 1174, 102, 18, "#ffb35c", "center", 900, 1);
  const last = G.history[G.history.length - 1], prev = G.history[G.history.length - 2];
  text("last played:", 1174, 128, 13.5, "#e8c9a0");
  if (prev) text(prev.suit + " " + prev.value, 1174, 150, 16, SUIT_COLOR[prev.suit], "center", 900, 0);
  if (last) text(last.suit + " " + last.value, 1174, 174, 18, SUIT_COLOR[last.suit], "center", 900, 0);
  text("PAIR +5 · RUN +6", 1174, 202, 14.5, "#ffe2b8", "center", 800, 0);
  text("TRIO +9 · PACT +12", 1174, 224, 14.5, "#ffe2b8", "center", 800, 0);
  if (hasBoon("ASH VEIL")) text("ASH VEIL: combos +3", 1174, 246, 13.5, "#9fe8c9", "center", 800, 0);
  ctx.strokeStyle = "rgba(255,170,90,.4)"; ctx.lineWidth = 1.4;
  ctx.beginPath(); ctx.moveTo(1092, 262); ctx.lineTo(1256, 262); ctx.stroke();
  text("MAGMA CHAIN", 1174, 284, 18, "#ffb35c", "center", 900, 1);
  text(G.player.streak >= 1 ? "+7 ARMED" : "WIN x2 = +7", 1174, 312, 22,
    G.player.streak >= 1 ? "#ffd23e" : "#e8c9a0", "center", 900, 1);
  text("streak you " + G.player.streak + " · him " + G.rival.streak, 1174, 338, 14, "#e8c9a0");
  text("DECK " + G.deck.length + " · DISCARD " + G.discard.length, 1174, 366, 14, "#ffffff", "center", 800, 0);
  G.log.slice(0, 2).forEach((line, i) => {
    const words = line.split(" "); let row = "", rows = [];
    for (const w of words) { if ((row + " " + w).length > 23) { rows.push(row); row = w; } else row = row ? row + " " + w : w; }
    rows.push(row);
    rows.slice(0, 2).forEach((r, k) => text(r, 1174, 392 + i * 34 + k * 16, 12.5, "#f3ddba"));
  });

  // rival hand open
  G.rival.hand.forEach((c, i) => {
    const r = rivalCardRect(i);
    drawCard(c, r.x, r.y, r.w, r.h, { tilt: (i - 2) * 0.02, dim: G.phase !== "choose" });
  });
  drawStations(t);

  // moment + duel slots / reveal / vent choice
  const big = G.phase !== "choose";
  text(G.moment, 640, 288, big ? 38 : 32, G.played && (G.played.combo || G.played.chain) && big ? "#ffd23e" : "#ffffff", "center", 900, 1);
  text(G.momentSub, 640, 316, 16, "#ffe2b8", "center", 800, 0);
  if (G.phase === "vent") {
    text("ERUPTION 3/3 — YOUR CALL, EMBERWRIGHT", 640, 352, 24, "#ff9a6a", "center", 900, 1);
    drawButton(392, 376, 228, 56, "VENT · -5, HEAL 2", () => resolveVent(false), false, 19);
    drawButton(660, 376, 228, 56, "LET IT BLOW · -4 BOTH", () => resolveVent(true), true, 19);
  } else if (G.phase === "reveal" && G.played) {
    const p = G.played, k = Math.min(1, G.revealT / 0.45), ease = 1 - Math.pow(1 - k, 3);
    drawCard(p.r, 470, 330 - (1 - ease) * 46, 96, 118, { highlight: p.winner === "rival" });
    drawCard(p.p, 714, 330 + (1 - ease) * 46, 96, 118, { highlight: p.winner === "player" });
    text("VS", 640, 382, 36, "#ffd23e", "center", 900, 0);
    rr(464, 420, 108, 30, 8); ctx.fillStyle = p.winner === "rival" ? "#c23c00" : "rgba(0,0,0,.7)"; ctx.fill();
    text("POWER " + p.rPow, 518, 436, 16.5, "#ffffff", "center", 900, 0);
    rr(708, 420, 108, 30, 8); ctx.fillStyle = p.winner === "player" ? "#c23c00" : "rgba(0,0,0,.7)"; ctx.fill();
    text("POWER " + p.pPow, 762, 436, 16.5, "#ffffff", "center", 900, 0);
    if (!G.frozen) text("click to continue ▸", 640, 436, 14, "rgba(255,226,184,.9)");
  } else {
    for (const sx of [470, 714]) {
      rr(sx, 330, 96, 118, 12); ctx.fillStyle = "rgba(0,0,0,.42)"; ctx.fill();
      ctx.lineWidth = 2.4; ctx.setLineDash([9, 7]); ctx.strokeStyle = "rgba(255,190,110,.75)"; ctx.stroke(); ctx.setLineDash([]);
    }
    text("HIS", 518, 376, 18, "rgba(255,217,168,.85)", "center", 900, 2);
    text("CARD", 518, 400, 18, "rgba(255,217,168,.85)", "center", 900, 2);
    text("YOUR", 762, 376, 18, "rgba(255,217,168,.85)", "center", 900, 2);
    text("CARD", 762, 400, 18, "rgba(255,217,168,.85)", "center", 900, 2);
    text("VS", 640, 389, 36, "#ffd23e", "center", 900, 0);
  }

  // player hand with preview chips: power vs telegraph + combo + badge
  G.player.hand.forEach((c, i) => {
    const r = playerCardRect(i);
    const hovered = G.hover === i && G.phase === "choose";
    if (G.phase === "choose") {
      const pow = previewPower(c, tele, true);
      const combo = previewCombo(c);
      const badge = BEATS[c.suit] === tele;
      const lift = hovered ? 16 : 0;
      rr(r.x - 3, r.y - 34 - lift, r.w + 6, 28, 8);
      ctx.fillStyle = combo ? "#7a4a00" : "rgba(0,0,0,.78)"; ctx.fill();
      ctx.lineWidth = 1.8; ctx.strokeStyle = combo ? "#ffd23e" : "rgba(255,190,110,.8)"; ctx.stroke();
      text("POW " + pow + (badge ? " (+4)" : "") + (combo ? " · " + combo.name + " +" + combo.bonus : ""),
        r.x + r.w / 2, r.y - 19 - lift, combo ? 13.5 : 15, combo ? "#ffd23e" : "#ffffff", "center", 900, 0);
    }
    drawCard(c, r.x, r.y, r.w, r.h, { lift: hovered ? 16 : 0, highlight: hovered, dim: G.phase !== "choose" });
  });

  // lower side rails
  panel(8, 454, 196, 178);
  text("KEYWORDS", 106, 478, 17, "#ffb35c", "center", 900, 1);
  text("BURN  win: +2 burn", 106, 504, 14.5, "#ff9a4a", "center", 800, 0);
  text("GUARD lose: -3 taken", 106, 528, 14.5, "#e8b23a", "center", 800, 0);
  text("VEIL  no win: steal 3", 106, 552, 14.5, "#cfd8e6", "center", 800, 0);
  text("Win claims its station.", 106, 584, 14.5, "#ffe2b8");
  text("Held station: suit +2.", 106, 606, 14.5, "#e8c9a0");
  panel(1076, 454, 196, 178);
  text("DUEL LEDGER", 1174, 478, 17, "#ffb35c", "center", 900, 1);
  text("YOU  " + G.player.score, 1174, 510, 22, "#ffd23e", "center", 900, 0);
  text("HIM  " + G.rival.score, 1174, 542, 22, "#ff9a6a", "center", 900, 0);
  text("combos " + G.combos + " · chains " + G.chains, 1174, 576, 14.5, "#ffe2b8");
  text(G.boons.length ? "boon: " + G.boons.join(", ") : "no boon yet", 1174, 602, 13.5, "#9fe8c9");

  // bottom HUD
  panel(8, 640, 1264, 72);
  text("YOU · EMBERWRIGHT", 26, 664, 23, "#ffb35c", "left", 900, 1);
  text("eleven embers, one caldera — take it", 27, 692, 14.5, "#e8c9a0", "left", 800, 0);
  lifeBar(356, 652, 280, G.player.life, G.player.maxLife, "#ff7a1a");
  text("SCORE " + G.player.score, 726, 664, 25, "#ffd23e", "center", 900, 1);
  text("your burn total", 726, 692, 14, "#e8c9a0");
  text(G.phase === "choose" ? "▶ CLICK A CARD (OR 1-5) TO STRIKE" : G.phase === "vent" ? "▶ VENT (V) OR BLOW (B)" : "▶ CLICK TO CONTINUE",
    1004, 664, 18, "#ffffff", "center", 900, 0);
  drawButton(892, 678, 104, 30, "TITLE", () => { G.scene = "title"; G.frozen = false; }, false, 15);
  drawButton(1006, 678, 104, 30, "RESTART", () => { resetMatch(1, G.node); G.scene = "duel"; G.frozen = false; }, false, 15);
  drawButton(1120, 678, 132, 30, "CRISIS R4", () => { crisisState(); }, true, 15);
}

// ---------- title / campaign ----------
function drawTitle(t) {
  drawSmithPortrait(1064, 292, 2.4);
  text("11 EMBERS, 1 CALDERA", 472, 104, 70, "#ffffff", "center", 900, 1);
  text("F O R G E   P A C T   D U E L", 472, 156, 32, "#ffd23e", "center", 900, 2);
  text("Named cards. Three forge stations. Combos you can read", 472, 196, 19.5, "#ffe2b8");
  text("before you play them. Both hands open — out-read the Smith.", 472, 224, 19.5, "#ffe2b8");
  const chips = [["EMBER", "BURN · beats BASALT"], ["BASALT", "GUARD · beats ASH"], ["ASH", "VEIL · beats EMBER"]];
  chips.forEach(([suit, sub], i) => {
    const x = 92 + i * 256;
    panel(x, 252, 240, 104);
    suitIcon(suit, x + 46, 304, 0.9);
    text(suit, x + 148, 286, 23, SUIT_COLOR[suit], "center", 900, 1);
    text(sub, x + 148, 314, 14.5, "#ffe2b8");
    text("+4 only vs telegraph", x + 148, 336, 13.5, "#e8c9a0");
  });
  text("CAMPAIGN — THREE RIVALS, BOON DRAFT BETWEEN", 472, 392, 18, "#ffb35c", "center", 900, 2);
  ctx.strokeStyle = "rgba(255,170,90,.65)"; ctx.lineWidth = 4; ctx.setLineDash([12, 9]);
  ctx.beginPath(); ctx.moveTo(196, 444); ctx.lineTo(748, 444); ctx.stroke(); ctx.setLineDash([]);
  RIVALS.forEach((rival, i) => {
    const x = 196 + i * 276, done = i < G.node, current = i === G.node;
    ctx.beginPath(); ctx.arc(x, 444, current ? 33 : 27, 0, 6.29);
    const g = ctx.createRadialGradient(x - 8, 434, 4, x, 444, 35);
    if (done || current) { g.addColorStop(0, "#fff3c4"); g.addColorStop(0.55, "#ff8a1e"); g.addColorStop(1, "#c23c00"); }
    else { g.addColorStop(0, "#4a3423"); g.addColorStop(1, "#1d0f06"); }
    ctx.fillStyle = g; ctx.fill();
    ctx.lineWidth = 3; ctx.strokeStyle = current ? "#ffffff" : "#ffd23e"; ctx.stroke();
    text(done ? "✓" : String(i + 1), x, 445, 25, done || current ? "#2b0f02" : "#e8c9a0", "center", 900, 0);
    text(rival.place, x, 494, 16.5, current ? "#ffffff" : "#e8c9a0", "center", 900, 1);
    text(rival.name + " · " + rival.life + " life", x, 518, 14.5, "#ffe2b8");
  });
  text("CALDERA SMITH", 1064, 472, 25, "#ffb35c", "center", 900, 1);
  text("keeper of the eleventh ember", 1064, 500, 15.5, "#ffe2b8");
  if (G.boons.length) text("boons held: " + G.boons.join(" · "), 1064, 528, 14.5, "#9fe8c9");
  drawButton(252, 556, 420, 62, "▶  START THE DUEL", () => { resetMatch(1, G.node); G.scene = "duel"; G.frozen = false; }, true, 27);
  drawButton(692, 556, 260, 62, "CRISIS · ROUND 4", () => { crisisState(); }, false, 20);
  text("Stations +2 · PAIR/RUN/TRIO/FORGE PACT previews · eruption: vent or blow · chain +7",
    640, 664, 17, "#ffe2b8", "center", 800, 0);
  text("Burn him to 0, or out-score him after round 9. Draft a boon after each rival.",
    640, 692, 16, "#e8c9a0", "center", 800, 0);
}

// ---------- boon draft ----------
function drawBoon(t) {
  text("★ " + RIVALS[G.node].place + " TAKEN ★", 640, 110, 46, "#ffd23e", "center", 900, 2);
  text("Draft one boon before " + RIVALS[G.node + 1].name + " at " + RIVALS[G.node + 1].place, 640, 158, 21, "#ffe2b8");
  BOONS.forEach((boon, i) => {
    const x = 170 + i * 330, held = G.boons.includes(boon.name);
    panel(x, 220, 300, 300, held ? "rgba(40,40,40,.9)" : "rgba(26,11,5,.94)");
    suitIcon(boon.icon, x + 150, 320, 1.5);
    text(boon.name, x + 150, 410, 26, held ? "#9a9a9a" : "#ffffff", "center", 900, 1);
    text(boon.txt, x + 150, 444, 17, "#ffe2b8");
    drawButton(x + 55, 472, 190, 40, held ? "HELD" : "DRAFT · " + (i + 1), () => pickBoon(i), !held, 18);
  });
  text("Score " + G.player.score + " — " + G.rival.score + " · life " + G.player.life + " — " + G.rival.life +
    " · combos " + G.combos + " · chains " + G.chains, 640, 586, 19, "#e8c9a0", "center", 800, 0);
}

// ---------- receipt ----------
function drawReceipt(t) {
  const win = G.result && G.result.win, rival = RIVALS[G.node];
  drawSmithPortrait(232, 292, 2.0);
  text(rival.name, 232, 442, 23, "#ffb35c", "center", 900, 1);
  text(win ? "kneeling in the ash" : "still standing, still smug", 232, 470, 15.5, "#ffe2b8");
  suitIcon("EMBER", 1048, 282, 2.5);
  text("YOU · EMBERWRIGHT", 1048, 442, 23, "#ffb35c", "center", 900, 1);
  text(win ? "eleven embers, claimed" : "embers banked for next time", 1048, 470, 15.5, "#ffe2b8");
  panel(398, 52, 484, 616, "rgba(26,11,5,.94)");
  text(win ? "★ VICTORY ★" : "✕ DEFEAT ✕", 640, 122, 50, win ? "#ffd23e" : "#ff7a5c", "center", 900, 2);
  text(G.result.title, 640, 172, 24, "#ffffff", "center", 900, 0);
  const words = G.result.sub.split(" "); let row = "", rows = [];
  for (const w of words) { if ((row + " " + w).length > 44) { rows.push(row); row = w; } else row = row ? row + " " + w : w; }
  rows.push(row);
  rows.forEach((r, i) => text(r, 640, 204 + i * 23, 16.5, "#ffe2b8"));
  ctx.strokeStyle = "rgba(255,170,90,.5)"; ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.moveTo(440, 262); ctx.lineTo(840, 262); ctx.stroke();
  const held = G.stations.filter((s) => s.control === 1).length;
  const stats = [
    ["FINAL SCORE", G.player.score + "  —  " + G.rival.score],
    ["LIFE REMAINING", G.player.life + "  —  " + G.rival.life],
    ["ROUNDS WON", G.player.roundsWon + "  —  " + G.rival.roundsWon],
    ["STATIONS HELD", held + " / 3"],
    ["COMBOS LANDED", String(G.combos)],
    ["MAGMA CHAINS +7", String(G.chains)],
    ["ERUPTIONS", String(G.eruptions)],
    ["BOONS", G.boons.length ? G.boons.join(", ") : "none"],
  ];
  stats.forEach(([k, v], i) => {
    const y = 290 + i * 34;
    if (i % 2 === 0) { rr(424, y - 16, 432, 33, 8); ctx.fillStyle = "rgba(255,140,50,.10)"; ctx.fill(); }
    text(k, 446, y, 16, "#e8c9a0", "left", 800, 1);
    text(v, 834, y, 19, "#ffffff", "right", 900, 0);
  });
  drawButton(468, 568, 344, 52, "▶  DUEL AGAIN", () => { resetMatch(1, G.node); G.scene = "duel"; G.frozen = false; }, true, 24);
  drawButton(522, 626, 236, 36, "TITLE / CAMPAIGN", () => { G.scene = "title"; G.frozen = false; }, false, 16);
}

// ---------- main loop + boot ----------
let lastTs = 0;
function frame(ts) {
  const dt = Math.min(0.05, (ts - lastTs) / 1000 || 0.016); lastTs = ts;
  if (!G.frozen) {
    G.time += dt;
    if (G.shake > 0) G.shake = Math.max(0, G.shake - dt * 26);
    if (G.flash > 0) G.flash = Math.max(0, G.flash - dt * 1.4);
    if (G.scene === "duel" && G.phase === "reveal") {
      G.revealT += dt;
      if (G.revealT > 2.4) nextRound();
    }
  }
  buttons.length = 0;
  ctx.save();
  if (G.shake > 0) ctx.translate((rnd() - 0.5) * G.shake, (rnd() - 0.5) * G.shake);
  paintBackground(G.time);
  if (G.scene === "title") drawTitle(G.time);
  else if (G.scene === "boon") drawBoon(G.time);
  else if (G.scene === "receipt") drawReceipt(G.time);
  else drawDuel(G.time);
  ctx.restore();
  if (G.flash > 0) { ctx.fillStyle = "rgba(255,190,90," + G.flash * 0.55 + ")"; ctx.fillRect(0, 0, W, H); }
  requestAnimationFrame(frame);
}

(function boot() {
  const scene = new URLSearchParams(window.location.search).get("scene");
  if (scene === "title") { crisisState(); G.scene = "title"; G.node = 2; }
  else if (scene === "combo") comboState();
  else if (scene === "receipt") receiptState();
  else if (scene === "boon") { crisisState(); G.node = 1; G.scene = "boon"; G.frozen = true; }
  else if (scene === "loss") { receiptState(); G.player.life = 0; G.rival.life = 14;
    G.player.score = 71; G.rival.score = 104; G.player.roundsWon = 3; G.rival.roundsWon = 6;
    G.result = { win: false, title: "PACT BROKEN — ASHES REMAIN", sub: "The Smith keeps his caldera. Stoke the embers and duel again." }; }
  else crisisState();
  requestAnimationFrame(frame);
})();
