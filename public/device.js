// What is this being played on? Reads what the browser is willing to say about the machine: graphics chip,
// processor cores, memory, screen and refresh rate. That gives a first guess at how much it can draw; the
// game then times itself on the real thing, and keeps adjusting while you race.
'use strict';
const DEVICE = (() => {
  const touch = matchMedia('(pointer:coarse)').matches, cores = navigator.hardwareConcurrency || 4, told = navigator.deviceMemory, apple = /iPhone|iPad|Macintosh/.test(navigator.userAgent), dpr = devicePixelRatio || 1; let gpu = '';
  try { const c = document.createElement('canvas'), gl = c.getContext('webgl'), e = gl.getExtension('WEBGL_debug_renderer_info'); gpu = String(gl.getParameter(e ? e.UNMASKED_RENDERER_WEBGL : gl.RENDERER)); gl.getExtension('WEBGL_lose_context')?.loseContext(); } catch {}
  const is = r => r.test(gpu), software = is(/swiftshader|llvmpipe|softpipe|basic render|software/i), num = r => +(r.exec(gpu)?.[1] || 0), adreno = num(/Adreno[^\d]*(\d{3})/i), mali = num(/Mali-G(\d{2,3})/i);
  let rank = 2; // 0 entry, 1 basic, 2 good, 3 strong, 4 top
  if (software || is(/Mali-(4|T)|PowerVR|Vivante|VideoCore|GMA/i)) rank = 0; else if (is(/RTX (30|40|50)|RTX 20[78]|RX (6[6-9]|7[6-9]|9\d)\d\d|M\d (Pro|Max|Ultra)|Arc.*[AB][57]\d\d/i)) rank = 4; else if (is(/RTX|GTX (10[678]|16)|RX 5[5-9]\d\d|RX 6\d\d\d|Apple M\d|Immortalis/i) || adreno >= 730) rank = 3; else if (adreno) rank = adreno >= 640 ? 2 : adreno >= 612 ? 1 : 0; else if (mali) rank = mali >= 100 ? (mali >= 610 ? 3 : 2) : mali >= 76 ? 2 : mali >= 57 ? 1 : 0; else if (is(/Intel.*(HD Graphics|UHD Graphics [456]|UHD Graphics$)/i)) rank = 1; else if (is(/Apple GPU/i)) rank = touch ? 2 : 3;
  const mem = told || (apple ? 4 : 0); if (mem && mem <= 2 || cores <= 2) rank = Math.min(rank, 0); else if (mem && mem <= 3 || cores <= 4 && touch) rank = Math.min(rank, 1); if (navigator.connection?.saveData) rank = Math.min(rank, 1);
  const name = gpu.replace(/^ANGLE \((.*)\)$/, '$1').replace(/^[^,]*, /, '').replace(/ANGLE Metal Renderer: /, '').replace(/ ?(Direct3D|OpenGL|vs_|\(0x).*$/i, '').replace(/, .*$/, '').replace(/\(TM\)|\(R\)/gi, '').trim() || 'Graphics chip not shown by this browser';
  const D = { touch, cores, mem: told, gpu: name, software, rank, few: rank < 2, half: rank < 2 || touch && mem && mem <= 4, hz: 60, label: ['Entry level', 'Basic', 'Good', 'Strong', 'Top end'][rank], screen: Math.round(screen.width * dpr) + ' × ' + Math.round(screen.height * dpr) };
  let last = 0; const gaps = [], see = t => { if (last) gaps.push(t - last); last = t; if (gaps.length < 40) requestAnimationFrame(see); else { gaps.sort((a, b) => a - b); const g = gaps[8]; D.hz = g < 4.8 ? 240 : g < 6.5 ? 165 : g < 7.6 ? 144 : g < 9.5 ? 120 : g < 12.4 ? 90 : 60; } }; requestAnimationFrame(see); return D;
})();
