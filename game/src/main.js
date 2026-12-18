// 11 EMBERS, 1 CALDERA — "Forge Pact Duel"
// A painted-2D card duel on a volcano forge table. You vs the Caldera Smith.
// Suit triangle: Ember > Basalt > Ash > Ember. Suit advantage = +4 power.
// Win rounds to score and burn rival life. Consecutive wins ignite a
// MAGMA CHAIN (+7). Suit-advantage wins and ties feed the Eruption Meter;
// at 3/3 the caldera erupts on both duelists.
// Offline, single file, canvas 2D only — every pixel is painted in code.
// Scene deep-links (also used for screenshots): ?scene=crisis|title|combo|receipt

"use strict";

/** @typedef {{suit:string, value:number, id:number}} Card */

const W = 1280, H = 720;
const SUITS = ["EMBER", "BASALT", "ASH"];
const BEATS = { EMBER: "BASALT", BASALT: "ASH", ASH: "EMBER" };
const SUIT_COLOR = { EMBER: "#ff7a1a", BASALT: "#e8b23a", ASH: "#cfd8e6" };
const SUIT_DARK = { EMBER: "#7a2405", BASALT: "#5c4307", ASH: "#39445c" };
const INTENTS = ["AGGRESSIVE", "COUNTER", "GUARD"];
const MAX_LIFE = 30, MAX_ROUND = 9, HAND_SIZE = 5;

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

// ---------- deterministic rng (stable painted texture + shuffles per seed) ----------
let seed = 1120261218;
function rnd() { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; }
function shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); const t = a[i]; a[i] = a[j]; a[j] = t; } return a; }

// ---------- game state ----------
const G = {
  scene: "duel",           // title | duel | receipt
  phase: "choose",         // choose | reveal
  round: 4,
  player: { name: "YOU · EMBERWRIGHT", life: 19, score: 41, hand: [], streak: 1, roundsWon: 2 },
  rival:  { name: "CALDERA SMITH", life: 16, score: 38, hand: [], streak: 0, roundsWon: 1 },
  deck: [], discard: [],
  eruption: 2,             // 0..3
  intent: "COUNTER",
  played: null,            // {p:Card, r:Card, pPow, rPow, winner, chain, erupted, dmg}
  revealT: 0, frozen: false,
  moment: "ROUND 4 — BOTH HANDS OPEN",
  momentSub: "The Smith shows his hand. Pick a card and strike.",
  log: ["R3 · You took the round · Magma Chain armed"],
  chains: 0, eruptions: 0, hover: -1, shake: 0, flash: 0, time: 0,
  result: null, campaignNode: 2,
};
window.__forge = G; // QA hook: lets headless tests read real state

function buildDeck() {
  const d = []; let id = 0;
  for (const s of SUITS) for (let v = 1; v <= 11; v++) d.push({ suit: s, value: v, id: id++ });
  return shuffle(d);
}
function draw(hand) {
  while (hand.length < HAND_SIZE) {
    if (!G.deck.length) { G.deck = shuffle(G.discard.splice(0)); if (!G.deck.length) break; }
    hand.push(G.deck.pop());
  }
}
function card(suit, value) { return { suit, value, id: Math.floor(rnd() * 1e9) }; }

function resetMatch(round) {
  G.round = round; G.phase = "choose"; G.played = null; G.result = null;
  G.player = { name: "YOU · EMBERWRIGHT", life: MAX_LIFE, score: 0, hand: [], streak: 0, roundsWon: 0 };
  G.rival = { name: "CALDERA SMITH", life: MAX_LIFE, score: 0, hand: [], streak: 0, roundsWon: 0 };
  G.deck = buildDeck(); G.discard = []; G.eruption = 0; G.chains = 0; G.eruptions = 0;
  G.intent = INTENTS[(round - 1) % 3];
  draw(G.player.hand); draw(G.rival.hand);
  G.moment = "ROUND " + round + " — BOTH HANDS OPEN";
  G.momentSub = "Read his hand. Ember > Basalt > Ash > Ember.";
  G.log = ["The forge pact is sealed. First to burn the other down."];
}

// The locked crisis checkpoint the game boots into: Round 4, both hands open,
// eruption meter at 2/3, your Magma Chain armed on a 1-win streak.
function crisisState() {
  resetMatch(4);
  G.player.life = 19; G.player.score = 41; G.player.streak = 1; G.player.roundsWon = 2;
  G.rival.life = 16; G.rival.score = 38; G.rival.streak = 0; G.rival.roundsWon = 1;
  G.eruption = 2; G.intent = "COUNTER";
  G.player.hand = [card("EMBER", 9), card("ASH", 11), card("BASALT", 7), card("EMBER", 5), card("ASH", 6)];
  G.rival.hand = [card("BASALT", 10), card("EMBER", 8), card("ASH", 9), card("BASALT", 4), card("EMBER", 11)];
  G.moment = "ROUND 4 — BOTH HANDS OPEN";
  G.momentSub = "Eruption 2/3 · your chain is armed · he counters your strongest suit";
  G.log = ["R3 · EMBER 8 melts BASALT 6 — you took the round", "Magma Chain armed: win again for +7"];
  G.scene = "duel"; G.phase = "choose";
}

function comboState() {
  crisisState();
  G.played = { p: card("EMBER", 9), r: card("BASALT", 10), pPow: 13, rPow: 10, winner: "player", chain: true, erupted: false, dmg: 4 };
  G.player.hand.splice(0, 1); G.rival.hand.splice(0, 1);
  G.player.score = 61; G.rival.life = 8; G.player.life = 15; G.player.streak = 2; G.chains = 1; G.eruption = 3; G.eruptions = 1; G.flash = 0.30;
  G.phase = "reveal"; G.revealT = 0.55; G.frozen = true;
  G.moment = "MAGMA CHAIN +7";
  G.momentSub = "EMBER 9 melts BASALT 10 — second win in a row, caldera erupting";
}

function receiptState() {
  crisisState();
  G.scene = "receipt";
  G.player.life = 11; G.rival.life = 0; G.player.score = 96; G.rival.score = 71;
  G.player.roundsWon = 6; G.rival.roundsWon = 3; G.chains = 2; G.eruptions = 1; G.round = 9;
  G.result = { win: true, title: "PACT KEPT — CALDERA CLAIMED", sub: "The Smith kneels. The forge, and its eleven embers, are yours." };
  G.frozen = true;
}

// ---------- duel logic ----------
function power(c, foe) { return c.value + (BEATS[c.suit] === foe.suit ? 4 : 0); }

function rivalPick() {
  const hand = G.rival.hand;
  if (G.intent === "AGGRESSIVE") return hand.reduce((a, b) => (b.value > a.value ? b : a));
  if (G.intent === "GUARD") return hand.reduce((a, b) => (b.value < a.value ? b : a));
  // COUNTER: play the suit that beats your strongest card, biggest of that suit
  const strongest = G.player.hand.reduce((a, b) => (b.value > a.value ? b : a));
  const counterSuit = SUITS.find((s) => BEATS[s] === strongest.suit);
  const options = hand.filter((c) => c.suit === counterSuit);
  if (options.length) return options.reduce((a, b) => (b.value > a.value ? b : a));
  return hand.reduce((a, b) => (b.value > a.value ? b : a));
}

function playCard(index) {
  if (G.scene !== "duel" || G.phase !== "choose") return;
  const p = G.player.hand.splice(index, 1)[0];
  const rCard = rivalPick();
  G.rival.hand.splice(G.rival.hand.indexOf(rCard), 1);
  const pPow = power(p, rCard), rPow = power(rCard, p);
  let winner = "tie";
  if (pPow > rPow) winner = "player"; else if (rPow > pPow) winner = "rival";
  const margin = Math.abs(pPow - rPow);
  const dmg = winner === "tie" ? 0 : 3 + Math.floor(margin / 2);
  let chain = false, erupted = false;

  if (winner === "player") {
    G.player.streak++; G.rival.streak = 0; G.player.roundsWon++;
    G.player.score += pPow; G.rival.life -= dmg;
    if (G.player.streak >= 2) { chain = true; G.player.score += 7; G.chains++; }
  } else if (winner === "rival") {
    G.rival.streak++; G.player.streak = 0; G.rival.roundsWon++;
    G.rival.score += rPow; G.player.life -= dmg;
    if (G.rival.streak >= 2) { chain = true; G.rival.score += 7; }
  } else {
    G.player.score += p.value; G.rival.score += rCard.value;
    G.player.streak = 0; G.rival.streak = 0;
  }
  // forge pressure: ties and suit-advantage wins feed the caldera
  const suitWin = (winner === "player" && BEATS[p.suit] === rCard.suit) ||
                  (winner === "rival" && BEATS[rCard.suit] === p.suit);
  if (winner === "tie" || suitWin) G.eruption++;
  if (G.eruption >= 3) {
    erupted = true; G.eruptions++; G.eruption = 0;
    G.player.life -= 4; G.rival.life -= 4; G.shake = 14; G.flash = 0.7;
  }
  G.player.life = Math.max(0, G.player.life); G.rival.life = Math.max(0, G.rival.life);
  G.played = { p, r: rCard, pPow, rPow, winner, chain, erupted, dmg };
  G.phase = "reveal"; G.revealT = 0; G.hover = -1;
  if (chain) { G.moment = "MAGMA CHAIN +7"; G.shake = Math.max(G.shake, 8); }
  else if (erupted) G.moment = "THE CALDERA ERUPTS!";
  else if (winner === "player") G.moment = "YOU TAKE ROUND " + G.round;
  else if (winner === "rival") G.moment = "THE SMITH TAKES ROUND " + G.round;
  else G.moment = "DEAD HEAT — PRESSURE RISES";
  G.momentSub = p.suit + " " + p.value + " (" + pPow + ")  vs  " + rCard.suit + " " + rCard.value + " (" + rPow + ")" +
    (dmg ? "  ·  " + dmg + " burn damage" : "") + (erupted ? "  ·  eruption burns both for 4" : "");
  G.log.unshift("R" + G.round + " · " + p.suit + " " + p.value + " vs " + rCard.suit + " " + rCard.value +
    " → " + (winner === "tie" ? "tie" : winner === "player" ? "you +" + pPow : "Smith +" + rPow) + (chain ? " · CHAIN +7" : ""));
  G.log = G.log.slice(0, 4);
}

function nextRound() {
  if (G.played) { G.discard.push(G.played.p, G.played.r); G.played = null; }
  const dead = G.player.life <= 0 || G.rival.life <= 0;
  if (dead || G.round >= MAX_ROUND) return finishMatch();
  G.round++; G.phase = "choose";
  G.intent = INTENTS[(G.round - 1) % 3];
  draw(G.player.hand); draw(G.rival.hand);
  G.moment = "ROUND " + G.round + " — BOTH HANDS OPEN";
  G.momentSub = G.player.streak === 1 ? "Win again to ignite the Magma Chain +7"
    : G.eruption === 2 ? "Eruption meter 2/3 — one spark sets it off"
    : "Intent: " + G.intent + " · Ember > Basalt > Ash > Ember";
}

function finishMatch() {
  const win = G.rival.life <= 0 && G.player.life > 0 ? true
    : G.player.life <= 0 ? false
    : G.player.score !== G.rival.score ? G.player.score > G.rival.score
    : G.player.life >= G.rival.life;
  G.scene = "receipt";
  G.result = win
    ? { win: true, title: "PACT KEPT — CALDERA CLAIMED", sub: "The Smith kneels. The forge, and its eleven embers, are yours." }
    : { win: false, title: "PACT BROKEN — ASHES REMAIN", sub: "The Smith keeps his caldera. Stoke the embers and duel again." };
  if (win) G.campaignNode = Math.min(3, G.campaignNode + 1);
}

// ---------- input ----------
const buttons = []; // {x,y,w,h,label,action,primary} rebuilt each frame
function toGame(e) {
  const r = canvas.getBoundingClientRect();
  return { x: (e.clientX - r.left) * W / r.width, y: (e.clientY - r.top) * H / r.height };
}
const playerCardRect = (i) => ({ x: 285 + i * 142, y: 446, w: 132, h: 184 });
const rivalCardRect = (i) => ({ x: 350 + i * 120, y: 84, w: 110, h: 132 });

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

// keyboard play: 1-5 strike with that card, Enter/Space continue, T title, R restart
window.addEventListener("keydown", (e) => {
  if (G.scene === "duel" && G.phase === "choose" && e.key >= "1" && e.key <= "5") playCard(Number(e.key) - 1);
  else if (G.scene === "duel" && G.phase === "reveal" && (e.key === "Enter" || e.key === " ") && !G.frozen) nextRound();
  else if (e.key === "t" || e.key === "T") { G.scene = "title"; G.frozen = false; }
  else if (e.key === "r" || e.key === "R") { resetMatch(1); G.scene = "duel"; G.frozen = false; }
  else if (G.scene === "title" && (e.key === "Enter" || e.key === " ")) { resetMatch(1); G.scene = "duel"; G.frozen = false; }
  else if (G.scene === "receipt" && (e.key === "Enter" || e.key === " ")) { resetMatch(1); G.scene = "duel"; G.frozen = false; }
});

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

function drawCard(c, x, y, w, h, opts) {
  opts = opts || {};
  const lift = opts.lift || 0; y -= lift;
  ctx.save();
  if (opts.tilt) { ctx.translate(x + w / 2, y + h / 2); ctx.rotate(opts.tilt); ctx.translate(-w / 2, -h / 2); x = 0; y = 0; }
  ctx.shadowColor = "rgba(0,0,0,.65)"; ctx.shadowBlur = 16; ctx.shadowOffsetY = 7;
  const body = ctx.createLinearGradient(x, y, x, y + h);
  body.addColorStop(0, opts.faceDown ? "#2a1408" : "#fff6e3");
  body.addColorStop(0.55, opts.faceDown ? "#1c0d05" : "#ffe9c4");
  body.addColorStop(1, opts.faceDown ? "#120702" : "#f7cf96");
  rr(x, y, w, h, 13); ctx.fillStyle = body; ctx.fill();
  ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
  ctx.lineWidth = opts.highlight ? 5 : 3;
  ctx.strokeStyle = opts.highlight ? "#ffd23e" : SUIT_COLOR[c.suit]; ctx.stroke();
  rr(x + 6, y + 6, w - 12, h - 12, 9);
  ctx.lineWidth = 1.4; ctx.strokeStyle = SUIT_DARK[c.suit] + "88"; ctx.stroke();
  // suit band across the top
  ctx.save(); rr(x, y, w, h, 13); ctx.clip();
  const band = ctx.createLinearGradient(x, y, x + w, y);
  band.addColorStop(0, SUIT_DARK[c.suit]); band.addColorStop(0.5, SUIT_COLOR[c.suit]); band.addColorStop(1, SUIT_DARK[c.suit]);
  ctx.fillStyle = band; ctx.fillRect(x, y, w, h * 0.20);
  ctx.fillStyle = "rgba(255,255,255,.20)"; ctx.fillRect(x, y, w, h * 0.07);
  ctx.restore();
  text(c.suit, x + w / 2, y + h * 0.105, Math.max(14, w * 0.145), "#ffffff", "center", 900, 1);
  suitIcon(c.suit, x + w / 2, y + h * 0.47, w / 108);
  // huge value, readable at thumbnail size
  ctx.font = "900 " + Math.floor(w * 0.40) + "px 'Trebuchet MS', Verdana, sans-serif";
  ctx.textAlign = "center"; ctx.textBaseline = "middle";
  ctx.fillStyle = SUIT_DARK[c.suit]; ctx.fillText(String(c.value), x + w / 2 + 2, y + h * 0.80 + 2);
  ctx.fillStyle = c.suit === "ASH" ? "#2e3a52" : "#b63c00";
  ctx.fillText(String(c.value), x + w / 2, y + h * 0.80);
  // corner pips
  text(String(c.value), x + w * 0.15, y + h * 0.30, Math.max(13, w * 0.15), SUIT_DARK[c.suit]);
  text(String(c.value), x + w * 0.85, y + h * 0.93, Math.max(13, w * 0.15), SUIT_DARK[c.suit]);
  if (opts.dim) { rr(x, y, w, h, 13); ctx.fillStyle = "rgba(10,4,2,.45)"; ctx.fill(); }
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

function lifeBar(x, y, w, life, color) {
  rr(x, y, w, 17, 8); ctx.fillStyle = "rgba(0,0,0,.65)"; ctx.fill();
  const frac = Math.max(0, life / MAX_LIFE);
  if (frac > 0) {
    const g = ctx.createLinearGradient(x, y, x + w, y);
    g.addColorStop(0, "#d63c00"); g.addColorStop(0.6, color); g.addColorStop(1, "#ffd23e");
    rr(x + 2, y + 2, (w - 4) * frac, 13, 6); ctx.fillStyle = g; ctx.fill();
  }
  ctx.lineWidth = 1.6; ctx.strokeStyle = "rgba(255,200,140,.65)"; rr(x, y, w, 17, 8); ctx.stroke();
  text("LIFE " + life + " / " + MAX_LIFE, x + w / 2, y + 9, 14, "#ffffff", "center", 900, 1);
}

// ---------- duel scene ----------
function drawDuel(t) {
  // --- top HUD: rival identity, intent, life, score ---
  panel(8, 8, 1264, 68);
  drawSmithPortrait(52, 42, 0.56);
  text("CALDERA SMITH", 96, 30, 27, "#ffb35c", "left", 900, 1);
  text("RIVAL OF THE FORGE PACT", 97, 56, 14, "#e8c9a0", "left", 800, 2);
  rr(408, 18, 232, 48, 10); ctx.fillStyle = "rgba(120,30,0,.85)"; ctx.fill();
  ctx.lineWidth = 2; ctx.strokeStyle = "#ff8a2a"; ctx.stroke();
  text("INTENT · " + G.intent, 524, 33, 19, "#ffe9a8", "center", 900, 1);
  text(G.intent === "COUNTER" ? "counters your strongest suit" : G.intent === "AGGRESSIVE" ? "slams his biggest card" : "holds back, plays small",
    524, 55, 14, "#ffd9a8");
  text("ROUND " + G.round + " / " + MAX_ROUND, 728, 30, 24, "#ffffff", "center", 900, 1);
  text("rounds won  " + G.player.roundsWon + " — " + G.rival.roundsWon, 728, 56, 15, "#e8c9a0");
  lifeBar(828, 16, 252, G.rival.life, "#ff7a1a");
  text("SCORE " + G.rival.score, 1158, 30, 25, "#ffd23e", "center", 900, 1);
  text("his burn total", 1158, 56, 14, "#e8c9a0");

  // --- left rail: eruption meter + suit triangle ---
  panel(8, 84, 188, 362);
  text("ERUPTION", 102, 108, 21, "#ffb35c", "center", 900, 2);
  text("METER " + G.eruption + " / 3", 102, 134, 20, "#ffffff", "center", 900, 1);
  for (let i = 0; i < 3; i++) {
    const cy = 300 - i * 62, filled = i < G.eruption;
    const pulse = filled ? 1 + Math.sin(t * 5 + i) * 0.06 : 1;
    ctx.save(); ctx.translate(102, cy); ctx.scale(pulse, pulse);
    ctx.beginPath(); ctx.arc(0, 0, 26, 0, 6.29);
    const g = ctx.createRadialGradient(-7, -8, 3, 0, 0, 27);
    if (filled) { g.addColorStop(0, "#fff3c4"); g.addColorStop(0.5, "#ff8a1e"); g.addColorStop(1, "#c23c00"); }
    else { g.addColorStop(0, "#4a3423"); g.addColorStop(1, "#1d0f06"); }
    ctx.fillStyle = g; ctx.fill();
    ctx.lineWidth = 3; ctx.strokeStyle = filled ? "#ffd23e" : "rgba(255,170,90,.45)"; ctx.stroke();
    ctx.restore();
  }
  text("at 3/3 both burn 4", 102, 348, 14.5, "#e8c9a0");
  ctx.strokeStyle = "rgba(255,170,90,.4)"; ctx.lineWidth = 1.4;
  ctx.beginPath(); ctx.moveTo(24, 366); ctx.lineTo(180, 366); ctx.stroke();
  text("EMBER > BASALT", 102, 388, 16.5, "#ff9a4a", "center", 900, 0);
  text("BASALT > ASH", 102, 410, 16.5, "#e8b23a", "center", 900, 0);
  text("ASH > EMBER", 102, 432, 16.5, "#cfd8e6", "center", 900, 0);

  // --- right rail: chain, deck, log ---
  panel(1084, 84, 188, 362);
  text("MAGMA CHAIN", 1178, 108, 20, "#ffb35c", "center", 900, 1);
  text(G.player.streak >= 1 ? "+7 ARMED" : "WIN x2 = +7", 1178, 138, 24,
    G.player.streak >= 1 ? "#ffd23e" : "#e8c9a0", "center", 900, 1);
  text("your streak " + G.player.streak + " · his " + G.rival.streak, 1178, 164, 14.5, "#e8c9a0");
  suitIcon("EMBER", 1178, 206, 0.72);
  text("DECK " + G.deck.length + " · DISCARD " + G.discard.length, 1178, 252, 15, "#ffffff", "center", 800, 0);
  text("11 cards per suit", 1178, 274, 14, "#e8c9a0");
  ctx.strokeStyle = "rgba(255,170,90,.4)"; ctx.lineWidth = 1.4;
  ctx.beginPath(); ctx.moveTo(1100, 292); ctx.lineTo(1256, 292); ctx.stroke();
  text("FORGE LOG", 1178, 312, 15, "#ffb35c", "center", 900, 2);
  G.log.slice(0, 3).forEach((line, i) => {
    const words = line.split(" "); let row = "", rows = [];
    for (const w of words) { if ((row + " " + w).length > 21) { rows.push(row); row = w; } else row = row ? row + " " + w : w; }
    rows.push(row);
    rows.slice(0, 2).forEach((r, k) => text(r, 1178, 336 + i * 40 + k * 17, 13.5, "#f3ddba"));
  });

  // --- rival hand (open) ---
  G.rival.hand.forEach((c, i) => {
    const r = rivalCardRect(i);
    drawCard(c, r.x, r.y + 14, r.w, r.h, { tilt: (i - 2) * 0.022, dim: G.phase === "reveal" });
  });

  // --- center moment ---
  const big = G.phase === "reveal";
  text(G.moment, 640, 252, big ? 44 : 36, big && G.played && G.played.chain ? "#ffd23e" : "#ffffff", "center", 900, 1);
  text(G.momentSub, 640, 282, 17, "#ffe2b8", "center", 800, 0);
  if (G.phase === "reveal" && G.played) {
    const p = G.played, k = Math.min(1, G.revealT / 0.45), ease = 1 - Math.pow(1 - k, 3);
    drawCard(p.r, 452, 302 - (1 - ease) * 60, 104, 126, { highlight: p.winner === "rival" });
    drawCard(p.p, 724, 302 + (1 - ease) * 60, 104, 126, { highlight: p.winner === "player" });
    text("VS", 640, 356, 40, "#ffd23e", "center", 900, 0);
    rr(446, 400, 116, 34, 9); ctx.fillStyle = p.winner === "rival" ? "#c23c00" : "rgba(0,0,0,.7)"; ctx.fill();
    text("POWER " + p.rPow, 504, 418, 18, "#ffffff", "center", 900, 0);
    rr(718, 400, 116, 34, 9); ctx.fillStyle = p.winner === "player" ? "#c23c00" : "rgba(0,0,0,.7)"; ctx.fill();
    text("POWER " + p.pPow, 776, 418, 18, "#ffffff", "center", 900, 0);
    if (p.chain) text("CHAIN +7", 640, 396, 20, "#ffd23e", "center", 900, 1);
    if (!G.frozen) text("click to continue ▸", 640, 300 + 148, 15, "rgba(255,226,184,.85)");
  } else {
    // empty duel slots waiting for the strike
    for (const sx of [452, 724]) {
      rr(sx, 302, 104, 126, 13); ctx.fillStyle = "rgba(0,0,0,.42)"; ctx.fill();
      ctx.lineWidth = 2.4; ctx.setLineDash([9, 7]); ctx.strokeStyle = "rgba(255,190,110,.75)"; ctx.stroke(); ctx.setLineDash([]);
    }
    text("HIS", 504, 352, 20, "rgba(255,217,168,.8)", "center", 900, 2);
    text("CARD", 504, 378, 20, "rgba(255,217,168,.8)", "center", 900, 2);
    text("YOUR", 776, 352, 20, "rgba(255,217,168,.8)", "center", 900, 2);
    text("CARD", 776, 378, 20, "rgba(255,217,168,.8)", "center", 900, 2);
    text("VS", 640, 365, 40, "#ffd23e", "center", 900, 0);
    text("suit advantage = +4 power", 640, 420, 16, "#ffe2b8", "center", 800, 0);
  }

  // --- player hand (open, clickable) ---
  G.player.hand.forEach((c, i) => {
    const r = playerCardRect(i);
    const hovered = G.hover === i && G.phase === "choose";
    drawCard(c, r.x, r.y, r.w, r.h, { lift: hovered ? 20 : 0, highlight: hovered, dim: G.phase === "reveal" });
    if (G.phase === "choose") {
      const beats = G.rival.hand.some((rc) => BEATS[c.suit] === rc.suit);
      if (beats) {
        rr(r.x + 14, r.y - 15 - (hovered ? 20 : 0), r.w - 28, 24, 8);
        ctx.fillStyle = "#c23c00"; ctx.fill();
        ctx.lineWidth = 1.6; ctx.strokeStyle = "#ffd23e"; ctx.stroke();
        text("BEATS SUIT +4", r.x + r.w / 2, r.y - 2 - (hovered ? 20 : 0), 12.5, "#ffffff", "center", 900, 0);
      }
    }
  });

  // --- lower side rails: how-to + ledger (no dead space) ---
  panel(8, 454, 188, 178);
  text("HOW TO WIN", 102, 480, 18, "#ffb35c", "center", 900, 1);
  text("Burn him to 0 life,", 102, 508, 15, "#ffe2b8");
  text("or out-score him", 102, 530, 15, "#ffe2b8");
  text("after round 9.", 102, 552, 15, "#ffe2b8");
  text("Suit win / tie feeds", 102, 584, 15, "#e8c9a0");
  text("the eruption meter.", 102, 606, 15, "#e8c9a0");
  panel(1084, 454, 188, 178);
  text("DUEL LEDGER", 1178, 480, 18, "#ffb35c", "center", 900, 1);
  text("YOU  " + G.player.score, 1178, 514, 22, "#ffd23e", "center", 900, 0);
  text("SMITH  " + G.rival.score, 1178, 546, 22, "#ff9a6a", "center", 900, 0);
  text(G.player.score >= G.rival.score ? "you lead the pact" : "he leads the pact", 1178, 580, 15, "#ffe2b8");
  text("chains " + G.chains + " · eruptions " + G.eruptions, 1178, 606, 15, "#e8c9a0");

  // --- bottom HUD: player ---
  panel(8, 640, 1264, 72);
  text("YOU · EMBERWRIGHT", 26, 664, 24, "#ffb35c", "left", 900, 1);
  text("eleven embers, one caldera — take it", 27, 692, 14.5, "#e8c9a0", "left", 800, 0);
  lifeBar(356, 652, 280, G.player.life, "#ff7a1a");
  text("SCORE " + G.player.score, 726, 664, 26, "#ffd23e", "center", 900, 1);
  text("your burn total", 726, 692, 14, "#e8c9a0");
  text(G.phase === "choose" ? "▶ CLICK A CARD (OR 1-5) TO STRIKE" : "▶ CLICK TO CONTINUE", 1004, 664, 19, "#ffffff", "center", 900, 0);
  drawButton(892, 678, 104, 30, "TITLE", () => { G.scene = "title"; G.frozen = false; }, false, 15);
  drawButton(1006, 678, 104, 30, "RESTART", () => { resetMatch(1); G.scene = "duel"; G.frozen = false; }, false, 15);
  drawButton(1120, 678, 132, 30, "CRISIS R4", () => { crisisState(); G.frozen = false; }, true, 15);
}

// ---------- title / campaign scene ----------
function drawTitle(t) {
  drawSmithPortrait(1052, 300, 2.5);
  text("11 EMBERS, 1 CALDERA", 478, 118, 74, "#ffffff", "center", 900, 1);
  text("F O R G E   P A C T   D U E L", 478, 172, 34, "#ffd23e", "center", 900, 2);
  text("A card duel on a volcano forge table. Both hands open.", 478, 212, 20, "#ffe2b8");
  text("Out-read the Caldera Smith — or burn with his mountain.", 478, 240, 20, "#ffe2b8");
  // suit triangle chips
  const chips = [["EMBER", "beats BASALT"], ["BASALT", "beats ASH"], ["ASH", "beats EMBER"]];
  chips.forEach(([suit, sub], i) => {
    const x = 128 + i * 240;
    panel(x, 276, 216, 118);
    suitIcon(suit, x + 52, 335, 0.95);
    text(suit, x + 138, 318, 24, SUIT_COLOR[suit], "center", 900, 1);
    text(sub, x + 138, 348, 16, "#ffe2b8");
    text("+4 power", x + 138, 372, 15, "#e8c9a0");
  });
  // campaign trail
  text("CAMPAIGN — THE CLIMB TO THE CALDERA", 478, 438, 19, "#ffb35c", "center", 900, 2);
  const nodes = ["ASHEN GATE", "BASALT STAIRS", "CALDERA SMITH"];
  ctx.strokeStyle = "rgba(255,170,90,.65)"; ctx.lineWidth = 4; ctx.setLineDash([12, 9]);
  ctx.beginPath(); ctx.moveTo(208, 492); ctx.lineTo(748, 492); ctx.stroke(); ctx.setLineDash([]);
  nodes.forEach((name, i) => {
    const x = 208 + i * 270, done = i < G.campaignNode, current = i === G.campaignNode;
    ctx.beginPath(); ctx.arc(x, 492, current ? 34 : 28, 0, 6.29);
    const g = ctx.createRadialGradient(x - 8, 482, 4, x, 492, 36);
    if (done || current) { g.addColorStop(0, "#fff3c4"); g.addColorStop(0.55, "#ff8a1e"); g.addColorStop(1, "#c23c00"); }
    else { g.addColorStop(0, "#4a3423"); g.addColorStop(1, "#1d0f06"); }
    ctx.fillStyle = g; ctx.fill();
    ctx.lineWidth = 3; ctx.strokeStyle = current ? "#ffffff" : "#ffd23e"; ctx.stroke();
    text(done ? "✓" : String(i + 1), x, 493, 26, done || current ? "#2b0f02" : "#e8c9a0", "center", 900, 0);
    text(name, x, 544, 17, current ? "#ffffff" : "#e8c9a0", "center", 900, 1);
  });
  text("CALDERA SMITH", 1052, 486, 26, "#ffb35c", "center", 900, 1);
  text("keeper of the eleventh ember", 1052, 514, 16, "#ffe2b8");
  drawButton(278, 584, 400, 66, "▶  START THE DUEL", () => { resetMatch(1); G.scene = "duel"; G.frozen = false; }, true, 28);
  drawButton(700, 584, 252, 66, "CRISIS · ROUND 4", () => { crisisState(); G.frozen = false; }, false, 20);
  text("Win x2 in a row = MAGMA CHAIN +7 · Eruption 3/3 burns both · 9 rounds or burn him to 0",
    640, 688, 17, "#ffe2b8", "center", 800, 0);
}

// ---------- receipt scene ----------
function drawReceipt(t) {
  const win = G.result && G.result.win;
  // both duelists, verdict between them
  drawSmithPortrait(238, 300, 2.1);
  text("CALDERA SMITH", 238, 452, 24, "#ffb35c", "center", 900, 1);
  text(win ? "kneeling in the ash" : "still standing, still smug", 238, 480, 16, "#ffe2b8");
  suitIcon("EMBER", 1042, 288, 2.6);
  text("YOU · EMBERWRIGHT", 1042, 452, 24, "#ffb35c", "center", 900, 1);
  text(win ? "eleven embers, claimed" : "embers banked for next time", 1042, 480, 16, "#ffe2b8");

  panel(404, 66, 472, 578, "rgba(26,11,5,.94)");
  text(win ? "★ VICTORY ★" : "✕ DEFEAT ✕", 640, 140, 52, win ? "#ffd23e" : "#ff7a5c", "center", 900, 2);
  text(G.result.title, 640, 192, 25, "#ffffff", "center", 900, 0);
  const sub = G.result.sub.split(" ");
  let row = "", rows = [];
  for (const w of sub) { if ((row + " " + w).length > 42) { rows.push(row); row = w; } else row = row ? row + " " + w : w; }
  rows.push(row);
  rows.forEach((r, i) => text(r, 640, 228 + i * 24, 17, "#ffe2b8"));
  ctx.strokeStyle = "rgba(255,170,90,.5)"; ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.moveTo(446, 292); ctx.lineTo(834, 292); ctx.stroke();
  const stats = [
    ["FINAL SCORE", G.player.score + "  —  " + G.rival.score],
    ["LIFE REMAINING", G.player.life + "  —  " + G.rival.life],
    ["ROUNDS WON", G.player.roundsWon + "  —  " + G.rival.roundsWon],
    ["MAGMA CHAINS +7", String(G.chains)],
    ["CALDERA ERUPTIONS", String(G.eruptions)],
    ["ROUNDS FOUGHT", String(G.round) + " / " + MAX_ROUND],
  ];
  stats.forEach(([k, v], i) => {
    const y = 322 + i * 37;
    if (i % 2 === 0) { rr(430, y - 18, 420, 36, 8); ctx.fillStyle = "rgba(255,140,50,.10)"; ctx.fill(); }
    text(k, 452, y, 17, "#e8c9a0", "left", 800, 1);
    text(v, 828, y, 21, "#ffffff", "right", 900, 0);
  });
  drawButton(472, 524, 336, 56, "▶  DUEL AGAIN", () => { resetMatch(1); G.scene = "duel"; G.frozen = false; }, true, 25);
  drawButton(522, 590, 236, 42, "TITLE / CAMPAIGN", () => { G.scene = "title"; G.frozen = false; }, false, 17);
}

// ---------- main loop ----------
let lastTs = 0;
function frame(ts) {
  const dt = Math.min(0.05, (ts - lastTs) / 1000 || 0.016); lastTs = ts;
  if (!G.frozen) {
    G.time += dt;
    if (G.shake > 0) G.shake = Math.max(0, G.shake - dt * 26);
    if (G.flash > 0) G.flash = Math.max(0, G.flash - dt * 1.4);
    if (G.scene === "duel" && G.phase === "reveal") {
      G.revealT += dt;
      if (G.revealT > 2.1) nextRound();
    }
  }
  buttons.length = 0;
  ctx.save();
  if (G.shake > 0) ctx.translate((rnd() - 0.5) * G.shake, (rnd() - 0.5) * G.shake);
  paintBackground(G.time);
  if (G.scene === "title") drawTitle(G.time);
  else if (G.scene === "receipt") drawReceipt(G.time);
  else drawDuel(G.time);
  ctx.restore();
  if (G.flash > 0) { ctx.fillStyle = "rgba(255,190,90," + G.flash * 0.55 + ")"; ctx.fillRect(0, 0, W, H); }
  requestAnimationFrame(frame);
}

// ---------- boot: crisis checkpoint by default, scene deep-links supported ----------
(function boot() {
  const scene = new URLSearchParams(window.location.search).get("scene");
  if (scene === "title") { crisisState(); G.scene = "title"; }
  else if (scene === "combo") comboState();
  else if (scene === "receipt") receiptState();
  else if (scene === "loss") { receiptState(); G.player.life = 0; G.rival.life = 14;
    G.player.score = 63; G.rival.score = 88; G.player.roundsWon = 3; G.rival.roundsWon = 6;
    G.result = { win: false, title: "PACT BROKEN — ASHES REMAIN", sub: "The Smith keeps his caldera. Stoke the embers and duel again." }; }
  else crisisState(); // crisis + default: Round 4, both hands open, playable now
  requestAnimationFrame(frame);
})();
