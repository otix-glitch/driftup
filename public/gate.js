// On our own site, sign-in follows the studio logo. This runs before the game's code has arrived and gets
// everything sign-in needs, so it is ready the moment the logo ends.
'use strict';
{ const n = 1 + Math.floor(Math.random() * 3); document.querySelector('#intro .hero').style.backgroundImage = `url(assets/hero-${n}.webp)`; } // the picture behind the loading bar: one of our own roads
if (document.querySelector('meta[name="driftup-server"]')) {
  let known = false; try { known = localStorage.getItem('riviera.signed') === '1'; } catch {}
  self.ME = fetch('/api/me').then(r => r.json()); self.ME.catch(() => {});
  if (!known && !self.DriftApp) { self.GSI = new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'https://accounts.google.com/gsi/client'; s.async = true; s.onload = ok; s.onerror = () => no(new Error('gsi')); document.head.append(s); }); self.GSI.catch(() => {}); }
}
