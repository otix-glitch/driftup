// Career: six seasons of five events. Stars open seasons, coins buy cars. Everything about what an event
// asks for, how it is scored and what it pays is here; main.js draws it and runs the race.
'use strict';
const PRICE = {}; for (const [k, lo, hi] of [['D', 1200, 5000], ['C', 5600, 12500], ['B', 13500, 25000], ['A', 27000, 47000], ['S', 52000, 160000]]) inClass(k).forEach((i, n, all) => { const p = lo * (hi / lo) ** (n / (all.length - 1)), q = p < 10000 ? 100 : p < 50000 ? 500 : 1000; PRICE[VEHICLES[i].id] = Math.round(p / q) * q; }); PRICE.keke = 0;
const RANK = { D: 0, C: 1, B: 2, A: 3, S: 4 }, KEKE = 11, GARAGE = CLS.flatMap(inClass); // every car, from the slowest class to the fastest
const KINDS = {
  race: { name: 'Race', what: 'Finish as high as you can', ask: n => 'Finish ' + ['', '1st', '2nd', '3rd'][n], low: true },
  drift: { name: 'Drift', what: 'Slide as far as you can before the finish', ask: n => 'Drift ' + n.toLocaleString() + ' m' },
  stunt: { name: 'Stunts', what: 'Score with flips, rolls, big air and smashing things', ask: n => n.toLocaleString() + ' points' },
  knock: { name: 'Knockdown', what: 'Ram rivals in super nitro. The nitro refills by itself here', ask: n => 'Knock out ' + n },
  time: { name: 'Time attack', what: 'One lap, just you and the clock', ask: n => 'Under ' + Math.floor(n / 60) + ':' + String((n % 60).toFixed(0)).padStart(2, '0'), low: true },
  out: { name: 'Elimination', what: 'Every 14 seconds the last car is out', ask: n => n === 1 ? 'Be the last one left' : 'Reach the last ' + n, low: true },
};
const SEASONS = [
  { name: 'Harbour rookies', track: 0, need: 0, cls: 'D', pay: 2000, pace: .975, corner: .84, rival: 'Marlow' }, { name: 'Red mesa run', track: 2, need: 6, cls: 'D', pay: 3200, pace: .98, corner: .85, rival: 'Reyes' },
  { name: 'Sunset coast', track: 1, need: 15, cls: 'C', pay: 5000, pace: 1.01, corner: .89, rival: 'Bianchi' }, { name: 'Snow pass', track: 4, need: 25, cls: 'B', pay: 7800, pace: 1.06, corner: .95, rival: 'Lindqvist' },
  { name: 'Dusk canyon', track: 3, need: 36, cls: 'A', pay: 11500, pace: 1.07, corner: .97, rival: 'Okoro' }, { name: 'Glacier masters', track: 5, need: 48, cls: 'S', pay: 17000, pace: 1.09, corner: .98, rival: 'Sato' },
];
const EVENTS = SEASONS.flatMap((s, q) => {
  const k = q / 5, r = v => Math.round(v / 50) * 50, other = SEASONS[(q + 5) % 6].track, base = { season: q, cls: s.cls, track: s.track, laps: 1, bots: 5 }, sprint = { ...base, id: 's' + q + 'a', kind: 'race', name: 'Opening sprint', goals: [3, 2, 1] };
  const extra = [
    [{ kind: 'drift', name: 'Smoke school', goals: [250, 550, 900] }, { kind: 'stunt', name: 'Learn to fly', goals: [800, 2000, 3600] }, { kind: 'time', name: 'Clean lap' }],
    [{ kind: 'stunt', name: 'Desert flight', goals: [1400, 3200, 5200] }, { kind: 'out', name: 'Last one standing', goals: [4, 2, 1], bots: 7, laps: 99 }, { kind: 'drift', name: 'Sand slides', goals: [400, 750, 1100] }],
    [{ kind: 'knock', name: 'Coast brawl', goals: [1, 2, 4], laps: 2, bots: 7 }, { kind: 'time', name: 'Beat the sunset' }, { kind: 'drift', name: 'Sea breeze', goals: [450, 850, 1250] }],
    [{ kind: 'out', name: 'Cold cuts', goals: [4, 2, 1], bots: 7, laps: 99 }, { kind: 'drift', name: 'Ice dance', goals: [500, 900, 1350] }, { kind: 'stunt', name: 'Ski jump', goals: [2400, 5000, 8000] }],
    [{ kind: 'knock', name: 'Canyon crush', goals: [1, 3, 5], laps: 2, bots: 7 }, { kind: 'stunt', name: 'Over the edge', goals: [4000, 8000, 13000], laps: 2 }, { kind: 'time', name: 'Dusk dash' }],
    [{ kind: 'out', name: 'Sudden death', goals: [3, 2, 1], bots: 7, laps: 99 }, { kind: 'knock', name: 'Avalanche', goals: [2, 4, 6], laps: 2, bots: 7 }, { kind: 'time', name: 'Golden lap' }],
  ][q];
  return [sprint, ...extra.map((e, i) => ({ ...base, id: 's' + q + 'bcd'[i], ...e })), { ...base, id: 's' + q + 'e', kind: 'race', name: s.rival + "'s challenge", goals: [3, 2, 1], laps: 2, bots: 7, boss: true }];
});
function eventGoals(e) { // time targets come from the length of the road and how quick this season's cars are
  if (e.goals) return e.goals; const len = sampleTrack(TRACKS[e.track]).len, v = [60.5, 0, 58, 0, 62.5, 62.5][e.season]; return [.78, .89, 1].map(k => Math.ceil(len / (v * k)));
}
const blankCareer = () => ({ v: 1, coins: 0, car: KEKE, owned: [KEKE], stars: {}, runs: 0, up: {}, best: 0, run: null });
function cleanSave(c) { const b = blankCareer(); if (!c || c.v !== 1) return b; const own = [...new Set([KEKE, ...(Array.isArray(c.owned) ? c.owned : [])])].filter(i => VEHICLES[i]), st = {}; for (const e of EVENTS) { const n = clamp(c.stars?.[e.id] | 0, 0, 3); if (n) st[e.id] = n; } const up = {}; for (const i of own) if (Array.isArray(c.up?.[i])) up[i] = PARTS.map((_, k) => clamp(c.up[i][k] | 0, 0, MAXUP)); let run = null; const r = c.run; if (r && r.stage > 0 && r.lives > 0) { run = { stage: Math.min(999, r.stage | 0), lives: clamp(r.lives | 0, 1, 3), seed: Math.abs(r.seed | 0), won: Math.max(0, r.won | 0), used: Array.isArray(r.used) ? r.used.filter(i => own.includes(i)) : [], live: false }; if (r.live && --run.lives < 1) run = null; } // walking out of a stage costs a life
  return { up, best: Math.max(0, c.best | 0), run, v: 1, coins: Math.max(0, Math.floor(+c.coins || 0)), owned: own, car: own.includes(c.car) ? c.car : KEKE, stars: st, runs: c.runs | 0 }; }
const starsOf = (c, q) => EVENTS.reduce((n, e) => n + (q === undefined || e.season === q ? c.stars[e.id] || 0 : 0), 0);
const seasonOpen = (c, q) => starsOf(c) >= SEASONS[q].need;
const fits = (e, i) => RANK[CLASS(VEHICLES[i])] >= RANK[e.cls];
function starsFor(e, score) { const g = eventGoals(e); let n = 0; g.forEach((v, i) => { if (KINDS[e.kind].low ? score > 0 && score <= v : score >= v) n = i + 1; }); return n; }
function payout(c, e, stars, tally) { // stars pay in full the first time and a third after that; style adds a little every time
  const pay = SEASONS[e.season].pay * (e.boss ? 1.5 : 1), had = c.stars[e.id] || 0, worth = n => pay * [0, .45, .7, 1][n], first = Math.round((worth(Math.max(stars, had)) - worth(had)) / 10) * 10, again = Math.round(worth(Math.min(stars, had)) * .33 / 10) * 10, style = Math.min(Math.round(pay * .4), Math.round((tally.points / 6 + tally.drift / 3 + tally.ko * 60) / 10) * 10);
  return { first, again, style, total: first + again + style };
}

// ---- upgrades: four parts, five levels each, bought per car. They count in Career and Gauntlet; Time
// trial and Online always use standard cars, so ghosts and races stay fair.
const MAXUP = 5, PARTS = [{ id: 'engine', name: 'Top speed' }, { id: 'turbo', name: 'Launch' }, { id: 'tyres', name: 'Handling' }, { id: 'nitro', name: 'Nitro tank' }];
const upOf = (c, i) => c.up[i] || [0, 0, 0, 0];
function upCost(i, level) { const p = PRICE[VEHICLES[i].id]; return Math.round((350 + p * .045) * [1, 1.7, 2.7, 4, 6][level] / 50) * 50; }
function tuned(i, u) { const V = VEHICLES[i]; return { ...V, speed: V.speed * (1 + .009 * u[0]), push: V.push * (1 + .04 * u[1]), grip: V.grip * (1 + .025 * u[2]), sip: 1 - .07 * u[3] }; }
const upRating = (i, u) => RATING(VEHICLES[i]) + u[0] * 14 + u[1] * 11 + u[2] * 10 + u[3] * 9;
// ---- gauntlet: your whole garage against the field. One run, three lives, and every stage is harder. A
// car that has raced rests until all your others have had a turn, so a bigger garage goes further.
const TEAM = 4, fresh = (c, i) => !c.run?.used.includes(i), rest = (c, i) => { const u = c.run.used; if (!u.includes(i)) u.push(i); if (c.owned.every(k => u.includes(k))) c.run.used = []; };
const newRun = () => ({ stage: 1, lives: 3, seed: Math.floor(Math.random() * 6), won: 0, used: [], live: false });
const stagePay = n => Math.min(3000, 200 + n * 150);
function stageEvent(run, car) {
  const n = run.stage, out = n % 3 === 0, over = !out && n % 4 === 2, top = out ? n < 6 ? 4 : n < 9 ? 3 : n < 15 ? 2 : 1 : n < 2 ? 5 : n < 4 ? 4 : n < 7 ? 3 : n < 13 ? 2 : 1, cls = CLASS(VEHICLES[car]);
  return { id: 'g' + n, gaunt: true, kind: out ? 'out' : 'race', over, name: 'Stage ' + n, track: (run.seed + n * 5) % 6, laps: out ? 99 : 1, bots: 7, cls, season: n, goals: [top], q: { pace: Math.min(1.34, .94 + .028 * n), corner: Math.min(1.1, .82 + .026 * n) } };
}
const stageGoal = e => e.kind === 'out' ? e.goals[0] === 1 ? 'Be the last car left' : 'Reach the last ' + e.goals[0] : e.goals[0] === 1 ? 'Win the race' : 'Finish in the top ' + e.goals[0];
