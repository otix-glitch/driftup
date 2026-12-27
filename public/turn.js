// Phones always play sideways. Held upright (or with rotation locked), the whole page is drawn turned a
// quarter, so you simply tip the phone; if the phone turns the page itself, nothing is turned here.
// Small phones also get a slightly wider page, scaled to fit, so every menu keeps its landscape layout.
'use strict';
const TURN = (() => {
  const phone = matchMedia('(pointer:coarse)').matches && Math.min(screen.width, screen.height) < 700, WIDE = 880, link = document.querySelector('link[href$="style.css"]');
  let on = false, k = 1, w = innerWidth, h = innerHeight, key = '', base = null; const own = document.createElement('style'); if (phone) document.head.append(own);
  function rules() { // the same style sheet, with its screen sizes measured along the turned, scaled page
    try { base ??= [...link.sheet.cssRules].map(r => r.cssText).join('\n'); } catch { base = ''; } if (!base) return '';
    return base.replace(/@media[^{]+/g, m => m.replace(/(min|max)-(width|height):\s*([\d.]+)px/g, (_, a, b, n) => `${a}-${on ? b === 'width' ? 'height' : 'width' : b}: ${(n * k).toFixed(2)}px`)).replace(/(-?\d*\.?\d+)v([wh])\b/g, (_, n, u) => (n / k).toFixed(3) + 'v' + (on ? u === 'w' ? 'h' : 'w' : u));
  }
  function fit() {
    const W = innerWidth, H = innerHeight; if (!phone) { w = W; h = H; return; } if (document.activeElement?.matches?.('input') && key) return; // the keyboard is up: hold still
    const long = Math.max(W, H), short = Math.min(W, H); on = H > W; k = Math.min(1, long / WIDE); w = Math.round(long / k); h = Math.round(short / k); const now = [on, long, short].join(); if (now === key) return; key = now;
    const css = rules(); own.textContent = css + `\nhtml{overflow:hidden}body{position:fixed!important;left:0;top:0;width:${w}px!important;height:${h}px!important;transform-origin:0 0;transform:${on ? `translateX(${short}px) rotate(90deg) ` : ''}scale(${k})}`; if (css) link.disabled = true; document.documentElement.classList.toggle('turned', on);
  }
  fit(); addEventListener('resize', fit); addEventListener('focusout', () => setTimeout(() => { fit(); dispatchEvent(new Event('resize')); }, 250));
  return { get w() { return w; }, get h() { return h; }, get on() { return on; }, phone, x: e => (on ? e.clientY : e.clientX) / k, y: e => (on ? innerWidth - e.clientX : e.clientY) / k };
})();
