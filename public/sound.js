// Sound: recorded effects, engines rebuilt from grains of real recordings (grains.js), landings made of layers,
// wind, road and tyres that follow the car, and music that follows the race. Files are mp3 inside JSON; looped
// ones carry a tenth of a second of spare audio at both ends, so the join is clean in every browser.
'use strict';
const SOUND = (() => {
  let ac, post, out, fx, mus, voice, wind, road, duckF, tone, low, air, drums, kit, grain, bank = {}, ready = false, wanted = null, current = null, token = 0, lastVoice = -99;
  const PAD = .1, tunes = new Map(), last = {}, set = { mute: false, music: 2, effects: 3, voice: 1 }, VOL = [0, .3, .55, .85], eng = [];
  const bytes = s => { const b = atob(s), a = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) a[i] = b.charCodeAt(i); return a.buffer; };
  const decode = d => new Promise((ok, no) => { const p = ac.decodeAudioData(d, ok, no); if (p && p.then) p.then(ok, no); });
  const gain = (v, to) => { const g = ac.createGain(); g.gain.value = v; g.connect(to); return g; };
  let bank0 = null; const files = () => bank0 ||= fetch('assets/sounds.json').then(r => r.ok ? r.json() : null).catch(() => null); // fetched when sound is switched on, or soon after the game is up, never in the way of loading it
  addEventListener('load', () => setTimeout(files, 6000));
  function start() {
    if (ac) { if (ac.state === 'suspended' && !document.hidden) ac.resume().catch(() => {}); return; }
    try { ac = new (self.AudioContext || self.webkitAudioContext)(); } catch { return; }
    const lim = ac.createDynamicsCompressor(); lim.threshold.value = -12; lim.knee.value = 8; lim.ratio.value = 8; lim.attack.value = .004; lim.release.value = .18; post = gain(.62, ac.destination); lim.connect(post);
    out = gain(0, lim); fx = gain(1, out); voice = gain(1, out); duckF = ac.createBiquadFilter(); duckF.type = 'lowpass'; duckF.frequency.value = 20000; duckF.connect(out); air = gain(1, duckF); low = ac.createBiquadFilter(); low.type = 'lowshelf'; low.frequency.value = 160; low.connect(air); tone = ac.createBiquadFilter(); tone.type = 'highshelf'; tone.frequency.value = 2600; tone.connect(low); mus = gain(0, tone); drums = gain(0, duckF); apply(); if (ac.audioWorklet) ac.audioWorklet.addModule('grains.js').then(() => { grain = new AudioWorkletNode(ac, 'grains', { numberOfInputs: 0, numberOfOutputs: 3, outputChannelCount: [1, 1, 1] }); granular(); }).catch(() => { grain = null; }); // without it, engines fall back to the two loops
    files().then(async f => { if (!f) return; await Promise.all(Object.entries(f).map(async ([k, v]) => { try { const b = await decode(bytes(v.mp3)); let from = 0; if (!v.loop) { const d = b.getChannelData(0); while (from < d.length && Math.abs(d[from]) < .004) from++; } bank[k] = { b, loop: v.loop, from: from / b.sampleRate }; } catch {} })); build(); ready = true; granular(); if (!racingNow) play('go', .5); });
    if (wanted) { const w = wanted; wanted = null; music(w); }
  }
  let racingNow = false;
  function apply() { if (!ac) return; const t = ac.currentTime; out.gain.setTargetAtTime(set.mute ? 0 : 1, t, .03); mus.gain.setTargetAtTime(VOL[set.music] * .8, t, .08); drums.gain.setTargetAtTime(VOL[set.music] * .8, t, .08); fx.gain.setTargetAtTime(VOL[set.effects] * .8, t, .05); voice.gain.setTargetAtTime(set.voice ? .9 * Math.max(.4, VOL[set.effects]) : 0, t, .05); }
  function source(k, to, rate = 1) { const q = bank[k], n = ac.createBufferSource(); n.buffer = q.b; n.playbackRate.value = rate; if (q.loop) { n.loop = true; n.loopStart = PAD; n.loopEnd = PAD + q.loop; } n.connect(to); return n; }
  // one-shot: volume, pitch, left-right, delay, and the shortest gap between two of the same
  function play(k, vol = 1, { rate = 1, pan = 0, wait = 0, gap = .04, to } = {}) {
    if (!ready || !bank[k] || ac.state !== 'running') return false; const t = ac.currentTime + wait; if (t - (last[k] ?? -9) < gap) return false; last[k] = t;
    const g = gain(vol, to || fx); let end = g; if (pan && ac.createStereoPanner) { const p = ac.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, pan)); p.connect(g); end = p; }
    const n = source(k, end, rate); n.start(t, bank[k].from); n.onended = () => g.disconnect(); return true;
  }
  function say(k, gap = 6, wait = 0) { if (!ready || !set.voice || ac.currentTime - lastVoice < gap) return; if (play(k, 1, { wait, to: voice })) { lastVoice = ac.currentTime + wait; } }
  function build() { // everything that runs all the time: two players' cars, one passing rival, wind
    for (let i = 0; i < 3; i++) {
      const g = gain(0, fx); let to = g; const pan = ac.createStereoPanner && ac.createStereoPanner(); if (pan) { pan.connect(g); to = pan; }
      const f = ac.createBiquadFilter(), body = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 900; body.type = 'peaking'; body.frequency.value = 130; body.Q.value = .8; f.connect(body); body.connect(to);
      const lo = gain(1, f), hi = gain(0, f), a = source('low', lo), b = source('high', hi), e = { g, f, body, lo, hi, a, b, pan, gear: 0, cut: 0, hz: 67 }; a.start(0, PAD + i * .7); b.start(0, PAD + i * .9);
      if (i < 2) { e.skid = gain(0, fx); e.sq = source('skid', e.skid); e.sq.start(0, PAD); e.jet = gain(0, fx); const hp = ac.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 45; hp.connect(e.jet); e.jt = source('jet', hp); e.jt.start(0, PAD); e.hum = gain(0, fx); e.o = ac.createOscillator(); e.o.type = 'triangle'; e.o.connect(e.hum); e.o.start(); }
      eng.push(e);
    }
    const len = ac.sampleRate * 2, nb = ac.createBuffer(1, len, ac.sampleRate), d = nb.getChannelData(0); let p = 0; for (let i = 0; i < len; i++) { p = p * .94 + (Math.random() * 2 - 1) * .3; d[i] = p; }
    const n = ac.createBufferSource(); n.buffer = nb; n.loop = true; const f = ac.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = .7; f.frequency.value = 500; n.connect(f); const g = gain(0, fx); f.connect(g); n.start(); wind = { f, g }; const rf = ac.createBiquadFilter(); rf.type = 'lowpass'; rf.frequency.value = 210; const rg = gain(0, fx); n.connect(rf); rf.connect(rg); road = { f: rf, g: rg }; noise = nb; makeKit();
  }
  // hand the recordings to the audio thread, then let the plain loops go
  function granular() {
    if (!grain || !ready || grain.fed || !bank.low || !bank.high) return; grain.fed = true; const cut = k => { const q = bank[k], d = q.b.getChannelData(0), a = Math.floor(PAD * q.b.sampleRate); return d.slice(a, a + Math.floor((q.loop || q.b.duration - .2) * q.b.sampleRate)); };
    for (const [k, hz] of [['low', 86], ['high', 73], ['bike', 22]]) if (bank[k]) { const x = cut(k); grain.port.postMessage({ bank: k, x, hz }, [x.buffer]); } eng.forEach((e, i) => { grain.connect(e.f, i); e.lo.gain.value = e.hi.gain.value = 0; e.a.stop(); e.b.stop(); e.grain = true; });
  }
  // firing order: how strong each cylinder's pulse is, which is what makes a V8 burble and a six purr
  const FIRE = { v8: [1, .62, .9, .54, .97, .74, .58, .88], four: [1, .84, .95, .8], six: [1, .92, .97, .9, .95, .93], twelve: [1, .97, .99, .96, .98, .97], one: [1, .3], v4: [1, .78, .4, .7], three: [1, .7, .86] }, fireOf = V => V.id === 'keke' ? 'one' : V.id === 'bike' ? 'v4' : { ferrari: 'six', lamborghini: 'twelve', bugatti: 'twelve', porsche: 'six', mclaren: 'v8', dodge: 'v8', toyota: 'six', bmw: 'six', nissan: 'six', honda: 'four' }[V.id] || { muscle: 'v8', pickup: 'v8', hyper: 'v8', mid: 'v8', wedge: 'twelve', rear: 'six', sports: 'six', coupe: 'six', sedan: 'four', boxy: 'six', suv: 'six', micro: 'three' }[V.tag] || 'four';
  const wire = new Float32Array(12); // on, pulses a second, throttle, cracks: for each of the three engines
  // how each vehicle sounds: pitch, bass, brightness, electric whine
  const VOICES = { ferrari: [1.22, 0, 1.25], porsche: [1.12, 2, 1.1], bugatti: [.86, 6, 1.05], lamborghini: [1.16, 3, 1.25], mclaren: [1.06, 1, 1.15], dodge: [.72, 9, .9], toyota: [.95, 3, .95], audi: [.7, 0, .5, 1], bmw: [.93, 4, 1], nissan: [.98, 3, 1], honda: [1.1, -2, 1.1], keke: [1.34, -8, .7], bike: [1.55, -5, 1.4] };
  const CARS = VEHICLES.map(v => VOICES[v.id] || (v.elec ? [.7, 0, .5, 1] : [{ micro: 1.18, hatch: 1.12, bubble: 1.2, classic: 1.02, roadster: 1.12, sedan: .96, coupe: 1, muscle: .74, boxy: .8, pickup: .74, suv: .84, sports: .92, rear: 1.12, mid: 1.12, wedge: 1.16, hyper: 1.08 }[v.tag] + (v.i % 5 - 2) * .025, { muscle: 8, pickup: 7, boxy: 6, suv: 5, sports: 4, sedan: 3, micro: -6, bubble: -4 }[v.tag] || 1, { hyper: 1.25, mid: 1.2, wedge: 1.2, micro: .75, bubble: .7 }[v.tag] || 1]));
  function engine(e, c, t, vol, own, dt) {
    if (e.grain) { if (e.kit !== c.kit) { e.kit = c.kit; const V = VEHICLES[c.kit] || VEHICLES[1]; grain.port.postMessage({ i: eng.indexOf(e), fire: FIRE[fireOf(V)], kind: V.id === 'bike' || V.id === 'keke' ? 1 : 0 }); } } else if (e.kit !== c.kit && bank.bike) { const bike = VEHICLES[c.kit]?.id === 'bike' || VEHICLES[c.kit]?.id === 'keke'; if (!!e.bike !== bike) { e.bike = bike; e.a.stop(); e.a = source(bike ? 'bike' : 'low', e.lo); e.a.start(0, PAD); } e.kit = c.kit; }
    const v = CARS[c.kit] || CARS[1], s = Math.max(0, Math.hypot(c.vx || 0, c.vz || 0)), gear = Math.min(5, Math.floor(s / 12.5)); if (gear > e.gear && s > 4) { e.cut = .1; if (own) play('swish', .16, { rate: .7, gap: .3 }); } if (e.gear - gear !== 0) e.gear = gear; e.cut = Math.max(0, e.cut - dt);
    let rev = gear < 5 ? .3 + (s - gear * 12.5) / 12.5 * .62 + gear * .04 : .62 + Math.min(1, (s - 62.5) / 46) * .5; if (s < 2) rev = .06; if (c.air) rev += .16; if (c.drift) rev += .06; if (c.braking) rev -= .08; if (c.boost) rev += .08; if (e.cut) rev -= .14; if (c.crash) rev = .1;
    const hz = 62 + Math.max(0, rev) * 175, mix = Math.max(0, Math.min(1, (hz - 95) / 75)); e.hz = hz; if (e.grain) { const i = eng.indexOf(e) * 4, on = c.gone || v[3] === 1 && s < 0 ? 0 : 1, push = c.crash ? .1 : c.braking ? .12 : c.boost ? 1 : e.cut ? .2 : .72; if (own && (e.push || 0) - push > .3 && rev > .45) wire[i + 3] = 2 + Math.random() * 4; e.push = push; wire[i] = on; wire[i + 1] = hz * v[0] * (c.air ? 1.06 : 1); wire[i + 2] = push; } else { e.a.playbackRate.setTargetAtTime(hz / 95 * v[0], t, .05); e.b.playbackRate.setTargetAtTime(hz / 161 * v[0], t, .05); } // both recordings meet at the same note
    if (!e.grain) { e.lo.gain.setTargetAtTime(Math.cos(mix * 1.571), t, .06); e.hi.gain.setTargetAtTime(Math.sin(mix * 1.571), t, .06); }
    e.f.frequency.setTargetAtTime((900 + rev * 3600 + (c.boost ? 2500 : 0)) * v[2], t, .06); e.body.gain.value = v[1]; e.g.gain.setTargetAtTime(vol * (e.cut ? .55 : 1) * (v[3] ? .45 : 1), t, .04); if (e.o) { e.o.frequency.setTargetAtTime(180 + s * 16, t, .05); e.hum.gain.setTargetAtTime(v[3] ? vol * .28 * Math.min(1, s / 12) : 0, t, .06); }
  }
  const flush = () => { if (grain?.fed) { grain.port.postMessage(wire); wire[3] = wire[7] = wire[11] = 0; } };
  function quiet(t) { if (grain?.fed && (wire[0] || wire[4] || wire[8])) { wire.fill(0); flush(); } road?.g.gain.setTargetAtTime(0, t, .1); for (const e of eng) { e.g.gain.setTargetAtTime(0, t, .08); e.skid?.gain.setTargetAtTime(0, t, .05); e.jet?.gain.setTargetAtTime(0, t, .1); e.hum?.gain.setTargetAtTime(0, t, .08); } wind.g.gain.setTargetAtTime(0, t, .1); }
  function drive({ live, players, cars, cam, over, dt }) {
    racingNow = live; if (!ready || ac.state !== 'running') return; const t = ac.currentTime; if (!live) return quiet(t); let fast = 0;
    for (let i = 0; i < 2; i++) { const e = eng[i], c = players[i]; if (!c) { e.g.gain.setTargetAtTime(0, t, .08); e.skid.gain.setTargetAtTime(0, t, .05); e.jet.gain.setTargetAtTime(0, t, .1); e.hum.gain.setTargetAtTime(0, t, .1); continue; }
      const s = Math.hypot(c.vx, c.vz), two = players.length > 1 ? .75 : 1; fast = Math.max(fast, s); if (e.pan) e.pan.pan.value = players.length > 1 ? (i ? .45 : -.45) : 0; engine(e, c, t, (over ? .16 : .36) * two, true, dt);
      if (c.drift && !e.slid && s > 10) play('bite', .75 * two, { rate: .92 + Math.random() * .2, gap: .5 }); e.slid = c.drift;
      const slip = c.air || c.crash ? 0 : c.drift ? .34 + Math.min(.42, Math.abs(c.l) * .026) : c.braking && s > 12 ? .14 : c.slip > .3 ? .1 : 0; e.skid.gain.setTargetAtTime(slip * two, t, slip ? .05 : .09); e.sq.playbackRate.setTargetAtTime(.82 + Math.min(.3, s / 260) + Math.min(.12, Math.abs(c.ang || 0) * .14), t, .08);
      e.jet.gain.setTargetAtTime(c.boost ? (c.nm === 2 ? .4 : .24) * two : 0, t, c.boost ? .06 : .16); e.jt.playbackRate.setTargetAtTime(c.nm === 2 ? 1.7 : 1.25, t, .15); }
    wind.g.gain.setTargetAtTime(Math.min(.5, (fast / 100) ** 2 * .5), t, .12); wind.f.frequency.setTargetAtTime(280 + fast * 14, t, .12);
    { const c = players[0], up = !c || c.air; road.g.gain.setTargetAtTime(up ? 0 : Math.min(.62, fast / 90 * .62), t, up ? .03 : .05); road.f.frequency.setTargetAtTime(120 + fast * 2.6, t, .1); } // the road goes quiet the moment the wheels leave it
    // the nearest rival, heard from the camera, so a car coming past really comes past
    const e = eng[2], p = players[0]; let best = null, near = 45; if (cam && p && players.length < 2) for (const c of cars) { if (c === p || c.gone || c.crash) continue; const d = Math.hypot(c.x - p.x, c.z - p.z); if (d < near) { near = d; best = c; } }
    if (best) { const dx = best.x - p.x, dz = best.z - p.z, side = -(dx * Math.cos(p.yaw) - dz * Math.sin(p.yaw)) / Math.max(4, near); if (e.pan) e.pan.pan.setTargetAtTime(side * .85, t, .06); engine(e, best, t, .24 * (1 - near / 45) ** 1.6, false, dt); } else { e.g.gain.setTargetAtTime(0, t, .15); wire[8] = 0; } if (players.length < 2) wire[4] = 0; flush();
  }
  // ---- landings, built from layers: rear tyres, springs, front tyres, body, loose metal, grit. How hard, how
  // heavy the car is and what it lands on decide how much of each there is
  let noise = null; const burst = (type, hz, q, vol, len, wait = 0, to = fx) => { const n = ac.createBufferSource(), f = ac.createBiquadFilter(), t = ac.currentTime + wait, g = gain(0, to); n.buffer = noise; f.type = type; f.frequency.value = hz; f.Q.value = q; n.connect(f); f.connect(g); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .004); g.gain.exponentialRampToValueAtTime(.0008, t + len); n.start(t, Math.random() * 1.2); n.stop(t + len + .02); n.onended = () => g.disconnect(); };
  const thump = (from, to, vol, len, wait = 0, dest = fx) => { const o = ac.createOscillator(), t = ac.currentTime + wait, g = gain(0, dest); o.frequency.setValueAtTime(from, t); o.frequency.exponentialRampToValueAtTime(to, t + len * .6); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .005); g.gain.exponentialRampToValueAtTime(.0008, t + len); o.connect(g); o.start(t); o.stop(t + len + .02); o.onended = () => g.disconnect(); };
  const HEAVY = { pickup: 1, boxy: .95, suv: .85, muscle: .6, sedan: .5, wagon: .55, micro: .15, hatch: .3, bubble: .3, roadster: .2 };
  function land({ v, kit = 0, tilt = 0, soft = false, bad = false }) {
    if (!ready || ac.state !== 'running') return; const V = VEHICLES[kit] || {}, k = Math.min(1, Math.max(0, (v - 2) / 15)), m = V.id === 'bike' ? 0 : V.id === 'keke' ? .1 : HEAVY[V.tag] ?? .42, gap = .035 + Math.min(.09, Math.abs(tilt) * .22) + (1 - k) * .02, on = soft ? .35 : 1; if (k < .03) return;
    play('bite', (.3 + .5 * k) * on, { rate: 1.22 - m * .2, gap: 0 }); play('bite', (.26 + .5 * k) * on, { rate: 1.08 - m * .2, wait: gap, gap: 0 });                      // rubber, back then front
    thump(118 - m * 34, 40 - m * 8, .35 + .65 * k, .16 + .14 * k + m * .08); thump(150 - m * 40, 52 - m * 10, .25 + .45 * k, .13 + .1 * k, gap);                              // springs taking the weight
    play('bump2', .3 + .7 * k, { rate: 1.12 - m * .42, wait: gap * .6, gap: 0 }); if (k > .25) play('door', .35 * k + m * .2, { rate: .82 - m * .3, wait: gap + .012, gap: 0 }); // the shell
    if (k > .3) { play('plate2', .16 * k + m * .1, { rate: .7 - m * .15, wait: gap + .05, gap: 0 }); play('plate', .1 * k, { rate: 1.3 - m * .3, wait: gap + .11, gap: 0 }); }              // things rattling
    burst('bandpass', soft ? 700 : 1900, .6, (.1 + .26 * k) * (soft ? 1.5 : 1), .18 + .3 * k, .01); burst('lowpass', 420, .3, .2 + .3 * k, .35 + .35 * k, .02);                             // grit and air pushed out
    if (k > .62 && !soft) burst('highpass', 3600, .8, .2 * k, .26, gap * .5); if (bad) { play('crunch', .7, { wait: gap, rate: .9 }); play('shards', .35, { wait: .16 }); }            // the floor pan touching down
    if (eng[0]) eng[0].cut = .06; bang = ac.currentTime; air.gain.cancelScheduledValues(ac.currentTime); air.gain.setTargetAtTime(1 - .35 * k, ac.currentTime, .008); air.gain.setTargetAtTime(1, ac.currentTime + .12, .16); // the music gives way for a moment
  }
  // ---- a score that follows the race. Each song's own beat was measured, so extra percussion can join it in time;
  // tone and weight move with how tense things are; in the air it holds its breath
  const BEAT = { bad: [95, .026], best: [145, .024], birds: [140, .278], delela: [112, .32], dub: [122, .297], good: [110, .297], henny: [114, .136], kasi: [111, .052], lagos: [130, .224], madido: [113, .209], night: [118, .15], shimmer: [170, .227], skyline: [121, .11] };
  let bang = 0, heat = 0, step = -1, level = 0, high = 0; const mood = { heat: 0, level: 0 };
  function makeKit() { const sr = ac.sampleRate, buf = (len, f) => { const b = ac.createBuffer(1, sr * len, sr), d = b.getChannelData(0); let z = 0; for (let i = 0; i < d.length; i++) d[i] = f(i / sr, Math.random() * 2 - 1); return b; }; let a = 0, h = 0;
    kit = { kick: buf(.26, t => Math.sin(6.283 * (46 * t + 9 * (1 - Math.exp(-t * 34)))) * Math.exp(-t * 13) * .95), clap: buf(.2, (t, n) => { a += (n - a) * .5; const q = n - a; return q * .8 * (Math.exp(-t * 26) * .8 + (t < .03 ? Math.exp(-((t * 1000) % 10) * .5) * .5 : 0)); }), hat: buf(.06, (t, n) => { h += (n - h) * .3; return (n - h) * .45 * Math.exp(-t * 85); }), shake: buf(.09, (t, n) => { h += (n - h) * .22; return (n - h) * .3 * Math.sin(Math.min(1, t / .02) * 1.57) * Math.exp(-t * 42); }), tom: buf(.3, t => Math.sin(6.283 * (92 * t + 5 * (1 - Math.exp(-t * 22)))) * Math.exp(-t * 11) * .7) }; }
  const strike = (k, vol, at, rate = 1) => { if (vol < .01) return; const n = ac.createBufferSource(), g = gain(vol, drums); n.buffer = kit[k]; n.playbackRate.value = rate; n.connect(g); n.start(Math.max(at, ac.currentTime)); n.onended = () => g.disconnect(); };
  function score({ live, speed = 0, close = 0, boost = 0, slide = false, flying = false, last = false, fight = 0, down = false, dt = .016 }) { // called every frame
    if (!ready || !kit || ac.state !== 'running') return; const t = ac.currentTime, want = !live ? .5 : Math.min(1, .08 + .34 * speed * speed + .16 * Math.min(2, close) + (boost > 1 ? .4 : boost ? .2 : 0) + (slide ? .1 : 0) + (last ? .14 : 0) + .1 * fight) * (down ? .2 : 1); heat += (want - heat) * Math.min(1, dt / (want > heat ? .7 : 2.6)); mood.heat = heat; mood.level = level;
    const h = live ? heat : .5; tone.gain.setTargetAtTime(live ? -9 + h * 12 : 0, t, .12); low.gain.setTargetAtTime(live ? -5 + h * 8 : 0, t, .15); if (flying !== !!high) { high = flying ? 1 : 0; if (t - bang > .3 || flying) { tone.gain.setTargetAtTime(flying ? -22 : 0, t, flying ? .05 : .03); air.gain.setTargetAtTime(flying ? .62 : 1, t, flying ? .08 : .05); } } else if (flying) tone.gain.setTargetAtTime(-22, t, .05);
    const B = current && BEAT[current.k]; if (!B || !live || !current.t0) { step = -1; return; } const six = 60 / B[0] / 4, pos = current.p0 + (t - current.t0) * speed0; let n = Math.ceil((pos - B[1]) / six); if (step < 0 || Math.abs(n - step) > 8) step = n; // sixteenths since the song began
    const ahead = pos + .12 * speed0; while (B[1] + step * six < ahead) { const at = t + (B[1] + step * six - pos) / speed0, q = ((step % 16) + 16) % 16, bar = Math.floor(step / 16), wraps = (B[1] + step * six) % current.loop; if (q === 0) level = heat > .74 ? 3 : heat > .5 ? 2 : heat > .3 ? 1 : 0; const inLoop = wraps + six < current.loop; step++; if (flying || down || !inLoop) continue;
      if (level > 0 && q % 2) strike('shake', .22 + .1 * level, at, q % 4 === 3 ? 1.1 : 1); if (level > 1) { if (q % 4 === 0) strike('kick', .34 + .12 * (level - 1), at); if (q === 4 || q === 12) strike('clap', .2 + .1 * (level - 1), at); } if (level > 2) { strike('hat', q % 4 === 2 ? .34 : .16, at, 1 + (q % 3) * .04); if (q === 10 || q === 7 && bar % 2) strike('kick', .34, at); if (bar % 4 === 3 && q > 11) strike('tom', .42, at, 1.5 - (q - 12) * .14); } }
    if (current.loop && pos > current.loop) { const over = Math.floor(pos / current.loop) * current.loop; current.t0 = t; current.p0 = pos - over; step = -1; } // the beat starts again where the song does
  }
  async function tune(k) { let p = tunes.get(k); if (!p) { p = fetch('assets/m-' + k + '.json').then(r => { if (!r.ok) throw 0; return r.json(); }).then(async j => ({ b: await decode(bytes(j.mp3)), loop: j.loop })).catch(() => { tunes.delete(k); return null; }); tunes.set(k, p); } return p; }
  const ahead = k => { if (ac && !set.mute && set.music) tune(k); };
  function stop(fade = .5) { token++; wanted = null; if (current) { const c = current, t = ac.currentTime; current = null; c.g.gain.cancelScheduledValues(t); c.g.gain.setTargetAtTime(0, t, fade / 3); c.n.stop(t + fade * 1.6); c.n.onended = () => c.g.disconnect(); } }
  async function music(k, { wait = 0, fade = .5 } = {}) { // decoded music is big, so only what is playing (and the next piece) is kept
    if (wanted === k || (current && current.k === k && !wanted)) return; if (!ac || !set.music || set.mute) { stop(fade); wanted = k; return; } stop(fade); wanted = k; const mine = token, due = ac.currentTime + wait, q = await tune(k); if (mine !== token) return; wanted = null; if (!q) return;
    const g = gain(0, mus), n = ac.createBufferSource(), t = Math.max(ac.currentTime + .02, due); n.buffer = q.b; n.loop = true; n.loopStart = PAD; n.loopEnd = PAD + q.loop; n.connect(g); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(1, t + .06); n.start(t, PAD); n.playbackRate.value = speed; current = { k, g, n, t0: t, p0: 0, loop: q.loop }; step = -1; for (const o of [...tunes.keys()]) if (o !== k && o !== k + 'x' && o !== 'menu') tunes.delete(o);
  }
  let speed = 1, speed0 = 1; const pace = v => { if (v === speed0 && v === speed) return; if (current && ac) { const t = ac.currentTime; current.p0 += (t - current.t0) * speed0; current.t0 = t; current.n.playbackRate.setValueAtTime(v, t); } speed = speed0 = v; }, on = k => current?.k === k || wanted === k;
  let ducked = '';
  function duck(on, deep) { const k = '' + !!on + !!deep; if (!ac || k === ducked) return; ducked = k; const t = ac.currentTime; duckF.frequency.setTargetAtTime(on ? deep ? 320 : 900 : 20000, t, on ? .05 : .25); }
  function change(k, v) { const was = current?.k || wanted; set[k] = v; apply(); if ((k === 'music' || k === 'mute') && ac) { if (set.mute || !set.music) { stop(.3); wanted = was || null; } else if (!current && was) { wanted = null; music(was); } } }
  document.addEventListener('visibilitychange', () => { if (ac) (document.hidden ? ac.suspend() : ac.resume()).catch(() => {}); });
  return { land, score, mood, pace, on, start, play, say, drive, music, stop, ahead, duck, change, set, state: () => ({ ready, ctx: ac?.state, music: current?.k || null, wanted, bank: Object.keys(bank).length, tunes: [...tunes.keys()], hz: eng.map(e => Math.round(e.hz)), out: post, ac }) };
})();
