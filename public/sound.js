// Sound: recorded effects, two recorded engine loops blended by revs, wind and tyres that follow the
// car, and a music track per road that speeds up on the final lap. Files are mp3 inside JSON; looped
// ones carry a tenth of a second of spare audio at both ends, so the join is clean in every browser.
'use strict';
const SOUND = (() => {
  let ac, post, out, fx, mus, voice, wind, duckF, bank = {}, ready = false, wanted = null, current = null, token = 0, lastVoice = -99;
  const PAD = .1, tunes = new Map(), last = {}, set = { mute: false, music: 2, effects: 3, voice: 1 }, VOL = [0, .3, .55, .85], eng = [];
  const bytes = s => { const b = atob(s), a = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) a[i] = b.charCodeAt(i); return a.buffer; };
  const decode = d => new Promise((ok, no) => { const p = ac.decodeAudioData(d, ok, no); if (p && p.then) p.then(ok, no); });
  const gain = (v, to) => { const g = ac.createGain(); g.gain.value = v; g.connect(to); return g; };
  const files = fetch('assets/sounds.json').then(r => r.ok ? r.json() : null).catch(() => null);
  function start() {
    if (ac) { if (ac.state === 'suspended' && !document.hidden) ac.resume().catch(() => {}); return; }
    try { ac = new (self.AudioContext || self.webkitAudioContext)(); } catch { return; }
    const lim = ac.createDynamicsCompressor(); lim.threshold.value = -12; lim.knee.value = 8; lim.ratio.value = 8; lim.attack.value = .004; lim.release.value = .18; post = gain(.62, ac.destination); lim.connect(post);
    out = gain(0, lim); fx = gain(1, out); voice = gain(1, out); duckF = ac.createBiquadFilter(); duckF.type = 'lowpass'; duckF.frequency.value = 20000; duckF.connect(out); mus = gain(0, duckF); apply();
    files.then(async f => { if (!f) return; await Promise.all(Object.entries(f).map(async ([k, v]) => { try { const b = await decode(bytes(v.mp3)); let from = 0; if (!v.loop) { const d = b.getChannelData(0); while (from < d.length && Math.abs(d[from]) < .004) from++; } bank[k] = { b, loop: v.loop, from: from / b.sampleRate }; } catch {} })); build(); ready = true; if (!racingNow) play('go', .5); });
    if (wanted) { const w = wanted; wanted = null; music(w); }
  }
  let racingNow = false;
  function apply() { if (!ac) return; const t = ac.currentTime; out.gain.setTargetAtTime(set.mute ? 0 : 1, t, .03); mus.gain.setTargetAtTime(VOL[set.music] * .8, t, .08); fx.gain.setTargetAtTime(VOL[set.effects] * .8, t, .05); voice.gain.setTargetAtTime(set.voice ? .9 * Math.max(.4, VOL[set.effects]) : 0, t, .05); }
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
    const n = ac.createBufferSource(); n.buffer = nb; n.loop = true; const f = ac.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = .7; f.frequency.value = 500; n.connect(f); const g = gain(0, fx); f.connect(g); n.start(); wind = { f, g };
  }
  // how each vehicle sounds: pitch, bass, brightness, electric whine
  const VOICES = { ferrari: [1.22, 0, 1.25], porsche: [1.12, 2, 1.1], bugatti: [.86, 6, 1.05], lamborghini: [1.16, 3, 1.25], mclaren: [1.06, 1, 1.15], dodge: [.72, 9, .9], toyota: [.95, 3, .95], audi: [.7, 0, .5, 1], bmw: [.93, 4, 1], nissan: [.98, 3, 1], honda: [1.1, -2, 1.1], keke: [1.34, -8, .7], bike: [1.55, -5, 1.4] };
  const CARS = VEHICLES.map(v => VOICES[v.id] || (v.elec ? [.7, 0, .5, 1] : [{ micro: 1.18, hatch: 1.12, bubble: 1.2, classic: 1.02, roadster: 1.12, sedan: .96, coupe: 1, muscle: .74, boxy: .8, pickup: .74, suv: .84, sports: .92, rear: 1.12, mid: 1.12, wedge: 1.16, hyper: 1.08 }[v.tag] + (v.i % 5 - 2) * .025, { muscle: 8, pickup: 7, boxy: 6, suv: 5, sports: 4, sedan: 3, micro: -6, bubble: -4 }[v.tag] || 1, { hyper: 1.25, mid: 1.2, wedge: 1.2, micro: .75, bubble: .7 }[v.tag] || 1]));
  function engine(e, c, t, vol, own, dt) {
    if (e.kit !== c.kit && bank.bike) { const bike = VEHICLES[c.kit]?.id === 'bike' || VEHICLES[c.kit]?.id === 'keke'; if (!!e.bike !== bike) { e.bike = bike; e.a.stop(); e.a = source(bike ? 'bike' : 'low', e.lo); e.a.start(0, PAD); } e.kit = c.kit; }
    const v = CARS[c.kit] || CARS[1], s = Math.max(0, Math.hypot(c.vx || 0, c.vz || 0)), gear = Math.min(5, Math.floor(s / 12.5)); if (gear > e.gear && s > 4) { e.cut = .1; if (own) play('swish', .16, { rate: .7, gap: .3 }); } if (e.gear - gear !== 0) e.gear = gear; e.cut = Math.max(0, e.cut - dt);
    let rev = gear < 5 ? .3 + (s - gear * 12.5) / 12.5 * .62 + gear * .04 : .62 + Math.min(1, (s - 62.5) / 46) * .5; if (s < 2) rev = .06; if (c.air) rev += .16; if (c.drift) rev += .06; if (c.braking) rev -= .08; if (c.boost) rev += .08; if (e.cut) rev -= .14; if (c.crash) rev = .1;
    const hz = 62 + Math.max(0, rev) * 175, mix = Math.max(0, Math.min(1, (hz - 95) / 75)); e.hz = hz; e.a.playbackRate.setTargetAtTime(hz / 95 * v[0], t, .05); e.b.playbackRate.setTargetAtTime(hz / 161 * v[0], t, .05); // both recordings meet at the same note e.lo.gain.setTargetAtTime(Math.cos(mix * 1.571), t, .06); e.hi.gain.setTargetAtTime(Math.sin(mix * 1.571), t, .06);
    e.f.frequency.setTargetAtTime((900 + rev * 3600 + (c.boost ? 2500 : 0)) * v[2], t, .06); e.body.gain.value = v[1]; e.g.gain.setTargetAtTime(vol * (e.cut ? .55 : 1) * (v[3] ? .45 : 1), t, .04); if (e.o) { e.o.frequency.setTargetAtTime(180 + s * 16, t, .05); e.hum.gain.setTargetAtTime(v[3] ? vol * .28 * Math.min(1, s / 12) : 0, t, .06); }
  }
  function quiet(t) { for (const e of eng) { e.g.gain.setTargetAtTime(0, t, .08); e.skid?.gain.setTargetAtTime(0, t, .05); e.jet?.gain.setTargetAtTime(0, t, .1); e.hum?.gain.setTargetAtTime(0, t, .08); } wind.g.gain.setTargetAtTime(0, t, .1); }
  function drive({ live, players, cars, cam, over, dt }) {
    racingNow = live; if (!ready || ac.state !== 'running') return; const t = ac.currentTime; if (!live) return quiet(t); let fast = 0;
    for (let i = 0; i < 2; i++) { const e = eng[i], c = players[i]; if (!c) { e.g.gain.setTargetAtTime(0, t, .08); e.skid.gain.setTargetAtTime(0, t, .05); e.jet.gain.setTargetAtTime(0, t, .1); e.hum.gain.setTargetAtTime(0, t, .1); continue; }
      const s = Math.hypot(c.vx, c.vz), two = players.length > 1 ? .75 : 1; fast = Math.max(fast, s); if (e.pan) e.pan.pan.value = players.length > 1 ? (i ? .45 : -.45) : 0; engine(e, c, t, (over ? .16 : .36) * two, true, dt);
      if (c.drift && !e.slid && s > 10) play('bite', .75 * two, { rate: .92 + Math.random() * .2, gap: .5 }); e.slid = c.drift;
      const slip = c.air || c.crash ? 0 : c.drift ? .34 + Math.min(.42, Math.abs(c.l) * .026) : c.braking && s > 12 ? .14 : c.slip > .3 ? .1 : 0; e.skid.gain.setTargetAtTime(slip * two, t, slip ? .05 : .09); e.sq.playbackRate.setTargetAtTime(.82 + Math.min(.3, s / 260) + Math.min(.12, Math.abs(c.ang || 0) * .14), t, .08);
      e.jet.gain.setTargetAtTime(c.boost ? (c.nm === 2 ? .4 : .24) * two : 0, t, c.boost ? .06 : .16); e.jt.playbackRate.setTargetAtTime(c.nm === 2 ? 1.7 : 1.25, t, .15); }
    wind.g.gain.setTargetAtTime(Math.min(.5, (fast / 100) ** 2 * .5), t, .12); wind.f.frequency.setTargetAtTime(280 + fast * 14, t, .12);
    // the nearest rival, heard from the camera, so a car coming past really comes past
    const e = eng[2], p = players[0]; let best = null, near = 45; if (cam && p && players.length < 2) for (const c of cars) { if (c === p || c.gone || c.crash) continue; const d = Math.hypot(c.x - p.x, c.z - p.z); if (d < near) { near = d; best = c; } }
    if (best) { const dx = best.x - p.x, dz = best.z - p.z, side = -(dx * Math.cos(p.yaw) - dz * Math.sin(p.yaw)) / Math.max(4, near); if (e.pan) e.pan.pan.setTargetAtTime(side * .85, t, .06); engine(e, best, t, .24 * (1 - near / 45) ** 1.6, false, dt); } else e.g.gain.setTargetAtTime(0, t, .15);
  }
  async function tune(k) { let p = tunes.get(k); if (!p) { p = fetch('assets/m-' + k + '.json').then(r => { if (!r.ok) throw 0; return r.json(); }).then(async j => ({ b: await decode(bytes(j.mp3)), loop: j.loop })).catch(() => { tunes.delete(k); return null; }); tunes.set(k, p); } return p; }
  const ahead = k => { if (ac && !set.mute && set.music) tune(k); };
  function stop(fade = .5) { token++; wanted = null; if (current) { const c = current, t = ac.currentTime; current = null; c.g.gain.cancelScheduledValues(t); c.g.gain.setTargetAtTime(0, t, fade / 3); c.n.stop(t + fade * 1.6); c.n.onended = () => c.g.disconnect(); } }
  async function music(k, { wait = 0, fade = .5 } = {}) { // decoded music is big, so only what is playing (and the next piece) is kept
    if (wanted === k || (current && current.k === k && !wanted)) return; if (!ac || !set.music || set.mute) { stop(fade); wanted = k; return; } stop(fade); wanted = k; const mine = token, due = ac.currentTime + wait, q = await tune(k); if (mine !== token) return; wanted = null; if (!q) return;
    const g = gain(0, mus), n = ac.createBufferSource(), t = Math.max(ac.currentTime + .02, due); n.buffer = q.b; n.loop = true; n.loopStart = PAD; n.loopEnd = PAD + q.loop; n.connect(g); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(1, t + .06); n.start(t, PAD); n.playbackRate.value = speed; current = { k, g, n }; for (const o of [...tunes.keys()]) if (o !== k && o !== k + 'x' && o !== 'menu') tunes.delete(o);
  }
  let speed = 1; const pace = v => { speed = v; if (current) current.n.playbackRate.setTargetAtTime(v, ac.currentTime, .4); }, on = k => current?.k === k || wanted === k;
  let ducked = '';
  function duck(on, deep) { const k = '' + !!on + !!deep; if (!ac || k === ducked) return; ducked = k; const t = ac.currentTime; duckF.frequency.setTargetAtTime(on ? deep ? 320 : 900 : 20000, t, on ? .05 : .25); }
  function change(k, v) { const was = current?.k || wanted; set[k] = v; apply(); if ((k === 'music' || k === 'mute') && ac) { if (set.mute || !set.music) { stop(.3); wanted = was || null; } else if (!current && was) { wanted = null; music(was); } } }
  document.addEventListener('visibilitychange', () => { if (ac) (document.hidden ? ac.suspend() : ac.resume()).catch(() => {}); });
  return { pace, on, start, play, say, drive, music, stop, ahead, duck, change, set, state: () => ({ ready, ctx: ac?.state, music: current?.k || null, wanted, bank: Object.keys(bank).length, tunes: [...tunes.keys()], hz: eng.map(e => Math.round(e.hz)), out: post, ac }) };
})();
