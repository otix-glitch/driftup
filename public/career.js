// Career: eight main levels, each a tour of the world with forty levels in it. Events are worth two to five stars, and some can only
// be entered in one of two cars: turn up in one and your rival drives the other. Stars open seasons, coins buy cars. Everything about what an event
// asks for, how it is scored and what it pays is here; main.js draws it and runs the race.
'use strict';
const PRICE = {}; for (const [k, lo, hi] of [['D', 1200, 5000], ['C', 5600, 12500], ['B', 13500, 25000], ['A', 27000, 47000], ['S', 52000, 160000]]) VEHICLES.filter(V => V.cls === k).sort((a, b) => RATING(a) - RATING(b)).map(V => V.i).forEach((i, n, all) => { const p = lo * (hi / lo) ** (n / (all.length - 1)), q = p < 10000 ? 100 : p < 50000 ? 500 : 1000; PRICE[VEHICLES[i].id] = Math.round(p / q) * q; }); PRICE.keke = 0;
const RANK = { D: 0, C: 1, B: 2, A: 3, S: 4 }, KEKE = 11, GARAGE = CLS.flatMap(inClass); // every car, from the slowest class to the fastest
const KINDS = {
  race: { name: 'Race', what: 'Finish as high as you can', ask: n => 'Finish ' + ['', '1st', '2nd', '3rd'][n], low: true },
  drift: { name: 'Drift', what: 'Slide as far as you can before the finish', ask: n => 'Drift ' + n.toLocaleString() + ' m' },
  stunt: { name: 'Stunts', what: 'Score with flips, rolls, big air and smashing things', ask: n => n.toLocaleString() + ' points' },
  knock: { name: 'Knockdown', what: 'Ram rivals in super nitro. The nitro refills by itself here', ask: n => 'Knock out ' + n },
  duel: { name: 'Duel', what: 'One rival, one road. Just beat them', ask: n => n <= 1 ? 'Win the duel' : 'Win by ' + n + ' m' },
  time: { name: 'Time attack', what: 'One lap, just you and the clock', ask: n => 'Under ' + Math.floor(n / 60) + ':' + String((n % 60).toFixed(0)).padStart(2, '0'), low: true },
  out: { name: 'Elimination', what: 'Every 16 seconds the last car is out', ask: n => n === 1 ? 'Be the last one left' : 'Reach the last ' + n, low: true },
};
const SEASONS = [
  { name: 'Lagos hustle', track: 6, need: 0, cls: 'D', pay: 2000, pace: .975, corner: .84, rival: 'Okoro' }, { name: 'Cairo heat', track: 10, need: 30, cls: 'D', pay: 3000, pace: .98, corner: .85, rival: 'Reyes' },
  { name: 'Roman road', track: 11, need: 65, cls: 'C', pay: 4400, pace: 1.0, corner: .88, rival: 'Bianchi' }, { name: 'Paris to London', track: 7, need: 105, cls: 'C', pay: 6200, pace: 1.02, corner: .9, rival: 'Marlow' },
  { name: 'Rio nights', track: 15, need: 150, cls: 'B', pay: 8600, pace: 1.045, corner: .94, rival: 'Castro' }, { name: 'New York rush', track: 8, need: 200, cls: 'B', pay: 11500, pace: 1.06, corner: .95, rival: 'Walker' },
  { name: 'Tokyo drift', track: 13, need: 255, cls: 'A', pay: 15000, pace: 1.075, corner: .97, rival: 'Sato' }, { name: 'Dubai masters', track: 12, need: 315, cls: 'S', pay: 20000, pace: 1.075, corner: .97, rival: 'Lindqvist' },
];
const PLACES5 = [5, 4, 3, 2, 1], CARD = [ // per event: kind, name, track, goals, extras. need: cars that may enter
  [['race', 'Lekki sprint', 6, [3, 2, 1]], ['duel', 'Keke or Beetle', 6, [1, 120], { need: ['keke', 'beetle'] }], ['drift', 'Smoke school', 0, [350, 750, 1300]], ['stunt', 'Learn to fly', 0, [1200, 3000, 5500, 8500]]],
  [['race', 'Pyramid run', 10, [3, 2, 1]], ['knock', 'Street fight', 2, [1, 3], { need: ['swift', 'mini'], bots: 1 }], ['out', 'Last one standing', 2, [5, 3, 2, 1]], ['time', 'Desert crossing', 10, 3, { need: ['jimny'] }]],
  [['race', 'Through the arches', 11, [3, 2, 1]], ['duel', 'Hot hatch duel', 11, [1, 150], { need: ['golf', 'focus'] }], ['drift', 'Sea breeze', 1, [400, 900, 1400, 2000]], ['knock', 'Gladiators', 11, [1, 2, 4, 6]]],
  [['time', 'Eiffel dash', 7, 3], ['duel', 'Muscle on the Seine', 7, [1, 150], { need: ['mustang', 'camaro'] }], ['stunt', 'Tower Bridge leap', 9, [2500, 5500, 9000, 13000]], ['out', 'Paris cuts', 7, [5, 3, 2, 1]]],
  [['race', 'Under the Redeemer', 15, [3, 2, 1]], ['knock', 'Rio brawl', 15, [1, 3], { need: ['m2', 'rs3'], bots: 1 }], ['drift', 'Ice dance', 4, [500, 1100, 1700, 2400]], ['time', 'Beach lap', 15, 3]],
  [['out', 'Brooklyn cuts', 8, [5, 3, 2, 1]], ['duel', 'Shelby or AMG', 8, [1, 180], { need: ['gt500', 'c63'] }], ['knock', 'Golden Gate crush', 14, [1, 3, 5, 7]], ['stunt', 'Over the hills', 14, [4000, 8000, 13000, 18000]]],
  [['race', 'Red gates', 13, [3, 2, 1]], ['duel', 'Godzilla or Supra', 13, [1, 200], { need: ['gtr', 'toyota'] }], ['drift', 'Midnight touge', 3, [600, 1100, 1700, 2300, 3000]], ['knock', 'Supercar scrap', 13, [1, 3], { need: ['r8', 'huracan'], bots: 1 }]],
  [['race', 'Burj sprint', 12, [3, 2, 1]], ['duel', 'Horse or bull', 12, [1, 220], { need: ['roma', 'lamborghini'] }], ['out', 'Sudden death', 12, [4, 3, 2, 1]], ['knock', 'Avalanche', 5, [2, 4, 6, 8, 10]]],
], BOSS = [6, 10, 11, 9, 15, 14, 13, 12];
const kitOf = id => VEHICLES.findIndex(v => v.id === id);
const PER_TOUR = 40, HOMES = [[6, 0, 15, 2], [10, 2, 12, 3], [11, 1, 7, 0], [7, 9, 4, 11], [15, 4, 6, 14], [8, 14, 9, 13], [13, 3, 8, 5], [12, 5, 10, 7]]; // where each tour goes, its home first
const WORDS = { race: ['sprint', 'dash', 'rush', 'blast', 'charge', 'run', 'flyer', 'scramble'], drift: ['slide', 'smoke', 'sideways', 'burnout', 'drift night'], stunt: ['big air', 'leap', 'freestyle', 'sky show', 'flips'], knock: ['brawl', 'crush', 'smash', 'takedown'], time: ['clock', 'hot lap', 'countdown', 'flat out'], out: ['cut', 'last call', 'survivor', 'sudden death'] }, RIVALS = ['Dubois', 'Haddad', 'Marlow', 'Reyes', 'Bianchi', 'Okoro', 'Sato', 'Walker'];
function tourLevels(s, q) { // levels 1 to 4 and 10 are drawn up by hand; the rest follow a pattern that gets harder. The same every time, for everyone
  const R = rng(q * 97 + 13), cars = inClass(s.cls), two = SEASONS.filter(o => o.cls === s.cls).length > 1, pool = two ? q % 2 ? cars.slice(10) : cars.slice(0, 10) : cars, H = HOMES[q], names = new Set(), out = [], round = (v, k) => Math.round(v / k) * k; let pair = 0, alone = 0, last = -1;
  const hand = (i, n) => { const [kind, name, track, goals, x = {}] = i < 4 ? CARD[q][i] : ['race', s.rival + "'s challenge", BOSS[q], PLACES5, { boss: true, laps: q > 3 ? 2 : 1, bots: 7 }], need = x.need?.map(kitOf); names.add(name); return { id: 's' + q + 'abcde'[i], kind, name, track, cls: need ? CLASS(VEHICLES[need[0]]) : s.cls, laps: kind === 'out' ? 99 : 1, bots: kind === 'duel' ? 1 : kind === 'out' || kind === 'knock' ? 7 : 5, goals: Array.isArray(goals) ? goals : null, stars: Array.isArray(goals) ? goals.length : goals, ...x, need, n }; };
  for (let n = 1; n <= PER_TOUR; n++) {
    if (n < 5) { out.push(hand(n - 1, n)); continue; } if (n === 10) { out.push(hand(4, n)); continue; }
    const t = (n - 1) / (PER_TOUR - 1), boss = n % 10 === 0, versus = n % 5 === 2, solo = n % 10 === 4, place = boss ? n === 40 ? BOSS[q] : H[(n / 10) % 4] : (() => { let k; do k = R() < .4 ? H[0] : H[1 + Math.floor(R() * 3)]; while (k === last && R() < .75); return k; })(); last = place;
    let kind = boss ? 'race' : versus ? pair % 2 ? 'knock' : 'duel' : solo ? alone % 2 ? 'stunt' : 'time' : ['race', 'drift', 'out', 'stunt', 'race', 'time', 'knock', 'drift'][Math.floor(n * 1.37 + q * 3) % 8], need, name;
    if (versus) { const a = pair * 2 % (pool.length - 1); need = [pool[a], pool[a + 1]]; pair++; name = need.map(i => VEHICLES[i].model).join(' or '); } else if (solo) { need = [pool[(alone++ * 3 + 2) % pool.length]]; name = VEHICLES[need[0]].model + (kind === 'time' ? ' against the clock' : ' air show'); }
    else if (boss) name = n === 40 ? s.rival + ': the final' : s.rival + (n === 20 ? ' again' : ' wants revenge'); const w = WORDS[kind] || WORDS.race; for (let k = 0; !name || names.has(name); k++) name = TRACKS[place].name + ' ' + w[Math.floor(R() * w.length)] + (k > 9 ? ' ' + (k - 8) : ''); names.add(name);
    const one = versus && kind === 'knock', d = 380 + q * 35 + t * 230, f = 1200 + q * 420 + t * 1300, b = 1 + Math.floor(q / 3 + t * 1.4), goals = boss ? PLACES5 : { race: n % 3 ? [3, 2, 1] : PLACES5, duel: [1, round(100 + q * 14 + t * 120, 10)], knock: one ? [1, t > .6 ? 4 : 3] : [b, b + 1, b + 3, b + 5], drift: [1, 2, 3.1, 4.2].slice(0, n % 2 ? 3 : 4).map(k => round(d * k, 50)), stunt: [1, 2.3, 3.9, 5.500].slice(0, need ? 3 : 4).map(k => round(f * k, 100)), out: [5, 3, 2, 1], time: null }[kind];
    out.push({ id: 's' + q + '_' + n, n, kind, name, track: place, cls: s.cls, need, boss, goals, stars: goals ? goals.length : 3, laps: kind === 'out' ? 99 : n === 40 ? 2 : 1, bots: kind === 'duel' || one ? 1 : boss || kind === 'out' || kind === 'knock' || goals?.length === 5 ? 7 : 5, q: { pace: s.pace + t * .018, corner: s.corner + t * .012, rival: boss ? s.rival : RIVALS[(n + q) % 8] } });
  }
  return out.map(e => ({ ...e, season: q }));
}
const EVENTS = SEASONS.flatMap(tourLevels), tourOf = q => EVENTS.slice(q * PER_TOUR, (q + 1) * PER_TOUR), payOf = e => Math.round(SEASONS[e.season].pay * (e.boss ? e.n === 40 ? 2.5 : 1.5 : e.id.includes('_') ? .5 + e.n / PER_TOUR * .4 : 1) / 10) * 10;
const ALLSTARS = EVENTS.reduce((n, e) => n + e.stars, 0);
function eventGoals(e) { // time targets come from the length of the road and how quick this season's cars are
  if (e.goals) return e.goals; const len = sampleTrack(TRACKS[e.track]).len, v = [66, 67, 69, 71, 73, 75, 78, 81][e.season]; return [.78, .89, 1].map(k => Math.ceil(len / (v * k)));
}
const PAINT_COST = 250, gearPay = p => Math.round(p.total * .35 / 10) * 10; // upgrade coins come with every win, beside the car coins
const blankCareer = () => ({ v: 1, era: 0, coins: 0, gears: 600, globes: 0, paints: [], bolts: 0, guns: ['mini'], gun: 'mini', open: 0, car: KEKE, owned: [KEKE], stars: {}, runs: 0, up: {}, best: 0, run: null });
function cleanSave(c) { const b = blankCareer(); if (!c || c.v !== 1) return b; const had = [...new Set([KEKE, ...(Array.isArray(c.owned) ? c.owned : [])])].filter(i => VEHICLES[i]), own = had.filter(i => !VEHICLES[i].gone), paid = [...new Set((Array.isArray(c.paid) ? c.paid : []).filter(k => typeof k === 'string'))], due = had.filter(i => VEHICLES[i].gone && !paid.includes(VEHICLES[i].id)), back = due.reduce((n, i) => n + (PRICE[VEHICLES[i].id] || 0), 0); /* a removed car is paid back in car coins, once: paid remembers which */ for (const i of due) paid.push(VEHICLES[i].id); c = { ...c, coins: (c.coins | 0) + back, car: VEHICLES[c.car]?.gone ? KEKE : c.car }; const st = {}; for (const e of EVENTS) { const n = clamp(c.stars?.[e.id] | 0, 0, e.stars); if (n) st[e.id] = n; } const up = {}; for (const i of own) if (Array.isArray(c.up?.[i])) up[i] = PARTS.map((_, k) => clamp(c.up[i][k] | 0, 0, MAXUP)); let run = null; const r = c.run; if (r && r.stage > 0 && r.lives > 0) { run = { stage: Math.min(999, r.stage | 0), lives: clamp(r.lives | 0, 1, 3), seed: Math.abs(r.seed | 0), won: Math.max(0, r.won | 0), used: Array.isArray(r.used) ? r.used.filter(i => own.includes(i)) : [], live: false }; if (r.live && --run.lives < 1) run = null; } // walking out of a stage costs a life
  const was = Object.entries(c.stars || {}).reduce((n, [k, v]) => n + (/^s\d[a-e]$/.test(k) ? v | 0 : 0), 0), open = c.open === undefined ? [0, 6, 15, 25, 36, 48, 62, 78].filter(v => was >= v).length - 1 : clamp(c.open | 0, 0, 7); // tours opened when they were shorter stay open
  return { ...(paid.length ? { paid } : {}), era: c.era | 0, open, up, best: Math.max(0, c.best | 0), run, v: 1, coins: Math.max(0, Math.floor(+c.coins || 0)), gears: Math.max(0, Math.floor(c.gears === undefined ? 600 + Math.min(20000, (+c.coins || 0) * .35) : +c.gears || 0)), globes: Math.max(0, Math.floor(+c.globes || 0)), bolts: Math.max(0, Math.floor(+c.bolts || 0)), guns: ['mini', ...(Array.isArray(c.guns) ? c.guns : []).filter(g => g !== 'mini' && WEAPONS.some(w => w.id === g))], gun: Array.isArray(c.guns) && c.guns.includes(c.gun) ? c.gun : 'mini', paints: (Array.isArray(c.paints) ? c.paints : []).filter(i => i > 7 && i < COLORS.length), owned: own, car: own.includes(c.car) ? c.car : KEKE, stars: st, runs: c.runs | 0 }; }
const starsOf = (c, q) => EVENTS.reduce((n, e) => n + (q === undefined || e.season === q ? c.stars[e.id] || 0 : 0), 0);
const seasonOpen = (c, q) => q <= (c.open || 0) || starsOf(c) >= SEASONS[q].need;
const cleared = (c, q) => tourOf(q).reduce((n, e) => n + (c.stars[e.id] ? 1 : 0), 0), AHEAD = 8, levelOpen = (c, e) => seasonOpen(c, e.season) && (!!c.stars[e.id] || e.n <= cleared(c, e.season) + AHEAD); // always eight to choose from, so one car you can't afford never blocks the way
const fits = (e, i) => e.need ? e.need.includes(i) : RANK[CLASS(VEHICLES[i])] >= RANK[e.cls];
function starsFor(e, score) { const g = eventGoals(e); let n = 0; g.forEach((v, i) => { if (KINDS[e.kind].low ? score > 0 && score <= v : score >= v) n = i + 1; }); return n; }
function payout(c, e, stars, tally) { // stars pay in full the first time and a third after that; style adds a little every time
  const pay = payOf(e), had = c.stars[e.id] || 0, worth = n => n ? pay * (.4 + .6 * (n - 1) / Math.max(1, e.stars - 1)) : 0, first = Math.round((worth(Math.max(stars, had)) - worth(had)) / 10) * 10, again = Math.round(worth(Math.min(stars, had)) * .33 / 10) * 10, style = Math.min(Math.round(pay * .4), Math.round((tally.points / 6 + tally.drift / 3 + tally.ko * 60) / 10) * 10);
  return { first, again, style, total: first + again + style };
}

// ---- upgrades: four parts, five levels each, bought per car. They count in Career and Gauntlet; Time
// trial and Online always use standard cars, so ghosts and races stay fair.
const MAXUP = 5, PARTS = [{ id: 'engine', name: 'Top speed' }, { id: 'turbo', name: 'Launch' }, { id: 'tyres', name: 'Handling' }, { id: 'nitro', name: 'Nitro tank' }];
const upOf = (c, i) => c.up[i] || [0, 0, 0, 0];
function upCost(i, level) { const p = PRICE[VEHICLES[i].id]; return Math.round((350 + p * .045) * [1, 1.7, 2.7, 4, 6][level] / 50) * 50; }
function tuned(i, u) { const V = VEHICLES[i]; return { ...V, speed: V.speed * (1 + .009 * u[0]), push: V.push * (1 + .04 * u[1]), grip: V.grip * (1 + .025 * u[2]), sip: 1 - .07 * u[3] }; }
const upRating = (i, u) => RATING(VEHICLES[i]) + u[0] * 14 + u[1] * 11 + u[2] * 10 + u[3] * 9;
// ---- gauntlet: your whole garage in one race. Every RELAY metres the car changes under you, at speed, to
// the next in the line-up. One run, three lives, and every stage is harder.
const TEAM = 4, RELAY = 1250, fresh = (c, i) => !c.run?.used.includes(i);
function lineup(c) { // up to eight cars: those that haven't raced in this run come first, so all of them get a turn
  const by = [...c.owned].sort((a, b) => GARAGE.indexOf(a) - GARAGE.indexOf(b)), l = [...by.filter(i => fresh(c, i)), ...by.filter(i => !fresh(c, i))].slice(0, 8); return c.owned.includes(c.car) ? [c.car, ...l.filter(i => i !== c.car)].slice(0, 8) : l;
}
const rest = (c, i) => { const u = c.run.used; if (!u.includes(i)) u.push(i); if (c.owned.every(k => u.includes(k))) c.run.used = []; };
const newRun = () => ({ stage: 1, lives: 3, seed: Math.floor(Math.random() * 6), won: 0, used: [], live: false });
const stagePay = n => Math.min(3000, 200 + n * 150);
function stageEvent(run, team) { const car = [...team].sort((a, b) => RATING(VEHICLES[a]) - RATING(VEHICLES[b]))[team.length >> 1];
  const n = run.stage, out = n % 3 === 0, over = !out && n % 4 === 2, top = out ? n < 6 ? 4 : n < 9 ? 3 : n < 15 ? 2 : 1 : n < 2 ? 5 : n < 4 ? 4 : n < 7 ? 3 : n < 13 ? 2 : 1, cls = CLASS(VEHICLES[car]);
  return { id: 'g' + n, gaunt: true, kind: out ? 'out' : 'race', over, name: 'Stage ' + n, track: (run.seed * 3 + n * 5) % TRACKS.length, laps: out ? 99 : 1, bots: 7, cls, season: n, stars: 1, goals: [top], q: { pace: Math.min(1.34, .94 + .028 * n), corner: Math.min(1.1, .82 + .026 * n) } };
}
const stageGoal = e => e.kind === 'out' ? e.goals[0] === 1 ? 'Be the last car left' : 'Reach the last ' + e.goals[0] : e.goals[0] === 1 ? 'Win the race' : 'Finish in the top ' + e.goals[0];
