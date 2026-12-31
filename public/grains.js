// Granular engines, on the audio thread. The recordings are cut into grains two engine pulses long, each centred
// on a pulse (one turn of the bike's engine is four of its pulses, the high recording's is two), and laid down again at the rate the engine is really turning. Revs change the spacing of the
// pulses, not the speed of the recording, so an engine climbs and falls like an engine and not like a tape.
class Grains extends AudioWorkletProcessor {
  constructor() {
    super(); this.banks = {}; this.seed = 7; this.v = Array.from({ length: 3 }, () => ({ on: 0, hz: 40, to: 40, load: 0, want: 0, kind: 0, ph: 0, n: 0, at: [0, 0], g: [], pop: 0, popT: 0, fire: [1] }));
    this.port.onmessage = ({ data: d }) => {
      if (d.bank) { this.banks[d.bank] = { x: d.x, ...this.marks(d.x, d.hz) }; return; }
      if (d.fire) { this.v[d.i].fire = d.fire; this.v[d.i].kind = d.kind; return; }
      const s = d; for (let i = 0; i < 3; i++) { const v = this.v[i]; v.on = s[i * 4]; v.to = s[i * 4 + 1]; v.want = s[i * 4 + 2]; v.pop += s[i * 4 + 3]; }
    };
  }
  rnd() { this.seed = (this.seed * 16807) % 2147483647; return this.seed / 2147483647; }
  marks(x, hz) { // find every pulse: the true period near the one we expect, then the loudest point of each turn
    const P0 = sampleRate / hz, A = Math.round(P0 * .86), B = Math.round(P0 * 1.16), n = Math.min(x.length, sampleRate) - B; let best = -1, P = Math.round(P0); for (let l = A; l <= B; l++) { let c = 0; for (let i = 0; i < n; i += 3) c += x[i] * x[i + l]; if (c > best) { best = c; P = l; } }
    const M = [], e = (i, w = 24) => { let s = 0; for (let k = -w; k <= w; k += 4) s += Math.abs(x[i + k] || 0); return s; }; let at = P * 2, top = -1; for (let i = P * 2; i < P * 3; i += 4) { const q = e(i); if (q > top) { top = q; at = i; } }
    while (at < x.length - P * 2) { let b = -1, m = at; for (let i = at - (P * .12 | 0); i <= at + P * .12; i += 3) { const q = e(i | 0); if (q > b) { b = q; m = i | 0; } } M.push(m); at = m + P; }
    let p = 0; for (let i = 0; i < x.length; i++) p += x[i] * x[i]; return { P, M, k: .19 / Math.sqrt(p / x.length + 1e-9) };
  }
  spawn(v, bank, slot, gain, hz) {
    const B = this.banks[bank]; if (!B || !B.M.length || gain < .004) return; let m = v.at[slot] + 1; if (m >= B.M.length || this.rnd() < .06) m = (this.rnd() * B.M.length) | 0; v.at[slot] = m; // carry on through the recording, now and then jumping, so it never sounds looped
    const f = sampleRate / B.P, r = Math.pow(hz / f, .42) * (1 + (this.rnd() - .5) * .012), len = 2 * B.P / r, every = sampleRate / hz; v.g.push({ x: B.x, p: B.M[m] - B.P, r, i: 0, n: len, a: gain * B.k * Math.min(1, Math.sqrt(every * r / B.P)) });
  }
  process(_, outs) {
    for (let k = 0; k < 3; k++) {
      const v = this.v[k], o = outs[k] && outs[k][0]; if (!o) continue; if (!v.on && !v.g.length) { continue; } const N = o.length, s = 1 - Math.exp(-N / sampleRate / .035); v.hz += (v.to - v.hz) * s; v.load += (v.want - v.load) * s;
      for (let i = 0; i < N; i++) { if (!v.on) break; v.ph += v.hz / sampleRate; if (v.ph < 1) continue; v.ph -= 1 + (this.rnd() - .5) * .02; const a = v.fire[v.n++ % v.fire.length] * (.94 + this.rnd() * .12), q = v.hz, mix = Math.max(0, Math.min(1, (q - 78) / 90)), push = .62 + v.load * .38, at = v.g.length;
        if (v.kind === 1) { if (v.n % 4 === 0) this.spawn(v, 'bike', 0, a * push * 2.3, q * .25); } else { this.spawn(v, 'low', 0, a * push * Math.max(.34, Math.cos(mix * 1.571)), q); if (v.n % 2) this.spawn(v, 'high', 1, (.5 + a * .5) * push * Math.sin(mix * 1.571) * (.55 + v.load * .55), q * .5); } for (let g = at; g < v.g.length; g++) v.g[g].i = -i;
        if (v.pop > 0 && this.rnd() < .45) { v.pop--; v.g.push({ pop: 1, i: -i, n: sampleRate * (.012 + this.rnd() * .02), a: .2 + this.rnd() * .3, z: 0, w: .12 + this.rnd() * .3 }); } } // unburnt fuel cracking in the pipe when the throttle shuts
      for (const g of v.g) { const from = g.i < 0 ? -g.i : 0; if (g.pop) { for (let i = from; i < N; i++) { const t = g.i + i; if (t >= g.n) break; g.z += ((this.rnd() * 2 - 1) - g.z) * g.w; o[i] += g.z * g.a * 2.2 * Math.exp(-t / g.n * 5); } } else for (let i = from; i < N; i++) { const t = g.i + i; if (t >= g.n) break; const p = g.p + t * g.r, j = p | 0, u = p - j; o[i] += ((g.x[j] || 0) * (1 - u) + (g.x[j + 1] || 0) * u) * g.a * (.5 - .5 * Math.cos(6.28319 * t / g.n)); } g.i += N; }
      v.g = v.g.filter(g => g.i < g.n);
    } return true;
  }
}
registerProcessor('grains', Grains);
