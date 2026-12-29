// Entwurf: Böden für 3D. Eine Kachel ist 160 cm (in den Raum) x 320 cm (der Wand entlang), wie textures/oak.jpg.
window.Boden3D = (() => {
  const S = 2048, KX = S / 160, KY = S / 320;
  const ART = {
    Dielen: { rauh: 0.55, env: 0.8, bump: 0.12, toene: [['Eiche hell', null], ['Honig', '#b39270'], ['Nussbaum', '#735a48'], ['Grau', '#a39b90']] },
    Fischgrat: { rauh: 0.5, env: 0.8, bump: 0.12, toene: [['Eiche hell', '#c9ad86'], ['Honig', '#b39270'], ['Nussbaum', '#735a48'], ['Grau', '#a39b90']] },
    Fliesen: { rauh: 0.32, env: 1, bump: 0.25, toene: [['Weiss', '#e6e3db'], ['Sand', '#cdc1ab'], ['Grau', '#9b9d99'], ['Anthrazit', '#4c5150']] },
    Teppich: { rauh: 1, env: 0, bump: 0.9, toene: [['Wolle', '#ddd3c2'], ['Taupe', '#a59b8a'], ['Salbei', '#959b8c'], ['Blau', '#646d7c']] },
    Beton: { rauh: 0.62, env: 0.7, bump: 0.05, toene: [['Hell', '#c8c6c1'], ['Mittel', '#a5a39d'], ['Warm', '#b3a898'], ['Dunkel', '#6f6d69']] },
  };
  const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  const zufall = s => () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), s | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const leer = () => { const c = document.createElement('canvas'); c.width = c.height = S; return c; };
  // Zufallswolke, die an den Rändern zusammenpasst: nx mal ny Felder über die Kachel.
  const wolke = (nx, ny, r) => { const a = Array.from({ length: nx * ny }, r), f = t => t * t * (3 - 2 * t);
    return (x, y) => { const u = x / S * nx, v = y / S * ny, i = Math.floor(u), j = Math.floor(v), p = f(u - i), q = f(v - j), i2 = (i + 1) % nx, j2 = (j + 1) % ny;
      return (a[j * nx + i] * (1 - p) + a[j * nx + i2] * p) * (1 - q) + (a[j2 * nx + i] * (1 - p) + a[j2 * nx + i2] * p) * q; }; };
  const je = (c, fn) => { const g = c.getContext('2d'), d = g.getImageData(0, 0, S, S), a = d.data; for (let y = 0, i = 0; y < S; y++) for (let x = 0; x < S; x++, i += 4) fn(a, i, x, y); g.putImageData(d, 0, 0); return c; };
  // Holz umfärben: Maserung und Unterschiede der Bretter bleiben.
  const faerben = (c, ton) => { const t = rgb(ton), M = [201, 173, 138];
    return je(c, (a, i) => { const l = (a[i] * 0.3 + a[i + 1] * 0.59 + a[i + 2] * 0.11) / 178; for (let k = 0; k < 3; k++) a[i + k] = t[k] * (l * 0.65 + a[i + k] / M[k] * 0.35); }); };
  const holz = oak => { const c = leer(); c.getContext('2d').drawImage(oak, 0, 0, S, S); return c; };
  // saubere Stücke der acht Bretter (cm der Wand entlang, ohne Stossfuge)
  const STUECK = [[52, 220], [77, 209], [160, 318], [112, 275], [107, 266], [20, 163], [86, 248], [11, 157]];
  const grat = oak => {
    const c = leer(), g = c.getContext('2d'), r = zufall(7), w = 16 / Math.SQRT2, n = 5, L = w * n, q = Math.SQRT1_2;
    g.fillStyle = '#4b3b2a'; g.fillRect(0, 0, S, S);
    const wahl = new Map(), nimm = (typ, k, m) => { // gleiche Stücke an den Rändern: nach der Lage in der Kachel benannt
      const x = typ ? k + n + 2 * n * m : k + 2 * n * m, y = typ ? k - n + 1 : k, U = (x + y) * q * w, V = (x - y) * q * w;
      const id = typ + ':' + Math.round((((U % 160) + 160) % 160) * 10) % 1600 + ':' + Math.round((((V % 320) + 320) % 320) * 10) % 3200;
      if (!wahl.has(id)) { const b = Math.floor(r() * 8), [a, e] = STUECK[b]; wahl.set(id, [b * 20 + 0.6 + r() * (18.8 - w), a + 2 + r() * (e - a - 4 - L), r() > 0.5]); }
      return [x * w, y * w, wahl.get(id)]; };
    for (let k = -60; k < 60; k++) for (let m = -8; m < 8; m++) for (const typ of [0, 1]) {
      const [x, y, [sx, sy, um]] = nimm(typ, k, m), W = typ ? w : L, H = typ ? L : w;
      const U = (x + W / 2 + y + H / 2) * q, V = (x + W / 2 - y - H / 2) * q; if (U < -45 || U > 205 || V < -45 || V > 365) continue;
      g.setTransform(KX * q, KY * q, KX * q, -KY * q, 0, 0);
      g.translate(x + W / 2, y + H / 2); if (!typ) g.rotate(Math.PI / 2); if (um) g.rotate(Math.PI);
      const f = 0.09, k1 = oak.naturalWidth / 160, k2 = oak.naturalHeight / 320;
      g.drawImage(oak, sx * k1, sy * k2, w * k1, L * k2, -w / 2 + f, -L / 2 + f, w - 2 * f, L - 2 * f);
    }
    return c; };
  const fliesen = ton => { const t = rgb(ton), r = zufall(3), a1 = wolke(12, 24, r), a2 = wolke(60, 120, r), F = 80, fu = 0.2, he = Array.from({ length: 8 }, () => 1 + (r() - 0.5) * 0.035), dunkel = t[0] < 120;
    return je(leer(), (a, i, x, y) => { const u = x / KX, v = y / KY, du = Math.min(u % F, F - u % F), dv = Math.min(v % F, F - v % F), z = he[Math.floor(u / F) * 4 + Math.floor(v / F)];
      const k = du < fu || dv < fu ? (dunkel ? 0.62 : 0.74) : z * (0.96 + a1(x, y) * 0.05 + a2(x, y) * 0.03); for (let j = 0; j < 3; j++) a[i + j] = Math.min(255, t[j] * k); a[i + 3] = 255; }); };
  const teppich = ton => { const t = rgb(ton), r = zufall(5), a1 = wolke(256, 512, r), a2 = wolke(16, 32, r);
    return je(leer(), (a, i, x, y) => { const k = 0.93 + a1(x, y) * 0.07 + r() * 0.05 + a2(x, y) * 0.03; for (let j = 0; j < 3; j++) a[i + j] = Math.min(255, t[j] * k); a[i + 3] = 255; }); };
  const beton = ton => { const t = rgb(ton), r = zufall(11), w = [[3, 6, .045], [8, 16, .04], [23, 46, .035]].map(([p, q, s]) => [wolke(p, q, r), s]);
    return je(leer(), (a, i, x, y) => { let k = 0.93; for (const [f, s] of w) k += f(x, y) * s; k += (r() - 0.5) * 0.015; for (let j = 0; j < 3; j++) a[i + j] = Math.min(255, t[j] * k); a[i + 3] = 255; }); };
  const bild = (art, ton, oak) => art === 'Dielen' ? (ton ? faerben(holz(oak), ton) : holz(oak)) : art === 'Fischgrat' ? faerben(grat(oak), ton) : art === 'Fliesen' ? fliesen(ton) : art === 'Teppich' ? teppich(ton) : beton(ton);
  return { ART, bild, wahl: { art: 'Dielen', ton: null } };
})();
