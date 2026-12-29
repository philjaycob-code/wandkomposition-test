// ============================================================
// WANDKOMPOSITION — Our typefaces, drawings and pictures in a PDF
// ============================================================
// pdf-lib embeds font files only with an extra library. Here the PDF gets a
// small Type 3 font built from outlines (WandBrand.pdfFonts(), loaded on demand):
// only the letters used, real text that can be selected and searched.
//
//   const kit = await WandExport.typeKit(pdfDoc);
//   kit.text(page, 'Bohrpunkte', x, y, { size: 24, font: 'serif' });
//   kit.svg(page, '<rect …/>');            // shapes in points, y DOWN from the page top
//   await kit.picture(page, url, x, y, w, h, { round, radius });
//   kit.finish();                          // once, before saving
//
// All y values are points from the TOP of the page (text: the baseline).
// ============================================================

window.WandExport = window.WandExport || {};

WandExport._loadPdfFonts = function () {
  if (window.WandPdfFonts) return Promise.resolve();
  return WandExport._pdfFontsPromise || (WandExport._pdfFontsPromise = new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = WandBrand.pdfFonts(); s.onload = resolve;
    s.onerror = () => { s.remove(); WandExport._pdfFontsPromise = null; reject(new Error('Die Schriften für das PDF konnten nicht geladen werden.')); };
    document.head.append(s);
  }));
};

WandExport.typeKit = async function (doc) {
  await WandExport.ensurePdfLib();
  await WandExport._loadPdfFonts();
  const L = PDFLib, ctx = doc.context, fonts = {};
  const rgb = hex => { if (hex.length === 4) hex = hex.replace(/[^#]/g, '$&$&'); const n = parseInt(hex.slice(1), 16); return L.rgb((n >> 16) / 255, (n >> 8 & 255) / 255, (n & 255) / 255); };
  const face = name => fonts[name] || (fonts[name] = { name, data: WandPdfFonts[name], key: 'Wk' + name, ref: ctx.nextRef(), codes: new Map(), next: 33 });

  // A letter the font lacks becomes its base letter, else "?".
  const known = (f, ch) => { if (f.data.glyphs[ch]) return ch; const b = ch.normalize('NFD')[0]; return f.data.glyphs[b] ? b : '?'; };
  const letters = (f, str) => Array.from(String(str == null ? '' : str).replace(/\s+/g, ' ')).map(ch => known(f, ch));
  const code = (f, ch) => {
    if (ch === ' ') { f.codes.set(' ', 32); return 32; }
    if (!f.codes.has(ch)) { if (f.next > 255) return 32; f.codes.set(ch, f.next++); }
    return f.codes.get(ch);
  };
  const advance = (f, list, track) => list.reduce((w, ch, i) => w + f.data.glyphs[ch][0] + track + (i + 1 < list.length ? f.data.kern[ch + list[i + 1]] || 0 : 0), 0);

  const kit = { rgb };
  kit.width = (str, { size = 10, font = 'text', track = 0 } = {}) => { const f = face(font), l = letters(f, str); return advance(f, l, track * 1000) * size / 1000; };

  /** Shorten with "…" to fit. */
  kit.fit = (str, max, opts) => { let s = String(str == null ? '' : str); if (kit.width(s, opts) <= max) return s; while (s && kit.width(s + '…', opts) > max) s = s.slice(0, -1); return s.trimEnd() + '…'; };
  kit.wrap = (str, max, opts) => {
    const lines = []; let line = '';
    for (const word of String(str).split(' ')) { const t = line ? line + ' ' + word : word; if (line && kit.width(t, opts) > max) { lines.push(line); line = word; } else line = t; }
    return line ? [...lines, line] : lines;
  };

  kit.text = (page, str, x, y, { size = 10, font = 'text', color = '#0c0c0f', track = 0, align = 'left' } = {}) => {
    const f = face(font), list = letters(f, str), w = advance(f, list, track * 1000) * size / 1000;
    if (!list.length) return 0;
    if (align === 'right') x -= w; else if (align === 'center') x -= w / 2;
    page.node.setFontDictionary(L.PDFName.of(f.key), f.ref);
    const run = ctx.obj([]);
    list.forEach((ch, i) => {
      run.push(L.PDFHexString.of(code(f, ch).toString(16).padStart(2, '0')));
      const move = track * 1000 + (i + 1 < list.length ? f.data.kern[ch + list[i + 1]] || 0 : 0);
      if (move) run.push(L.PDFNumber.of(Math.round(-move)));
    });
    page.pushOperators(L.pushGraphicsState(), L.setFillingColor(rgb(color)), L.beginText(), L.setFontAndSize(f.key, size),
      L.setTextMatrix(1, 0, 0, 1, x, page.getHeight() - y), L.PDFOperator.of(L.PDFOperatorNames.ShowTextAdjusted, [run]), L.endText(), L.popGraphicsState());
    return w;
  };

  /** Draw simple SVG shapes (rect, circle, line, path, g), as WandFurniture.frontSvg makes them. */
  kit.svg = (page, markup) => {
    const root = new DOMParser().parseFromString(`<svg xmlns="http://www.w3.org/2000/svg">${markup}</svg>`, 'image/svg+xml').documentElement;
    const colour = v => { if (!v || v === 'none') return null; if (v[0] === '#') return { c: rgb(v), a: 1 }; const m = v.match(/[\d.]+/g).map(Number); return { c: L.rgb(m[0] / 255, m[1] / 255, m[2] / 255), a: m[3] == null ? 1 : m[3] }; };
    const draw = (e, up) => {
      const at = k => e.getAttribute(k), num = k => parseFloat(at(k)) || 0;
      const st = { fill: at('fill') || up.fill, stroke: at('stroke') || up.stroke, width: at('stroke-width') ? num('stroke-width') : up.width, opacity: (at('opacity') ? num('opacity') : 1) * up.opacity, dash: at('stroke-dasharray') || up.dash };
      if (e.tagName === 'g' || e.tagName === 'svg') { for (const k of e.children) draw(k, st); return; }
      let d = '';
      if (e.tagName === 'rect') {
        const x = num('x'), y = num('y'), w = num('width'), h = num('height'), r = Math.min(num('rx'), w / 2, h / 2), k = r * 0.4477;
        d = r ? `M${x + r} ${y}L${x + w - r} ${y}C${x + w - k} ${y} ${x + w} ${y + k} ${x + w} ${y + r}L${x + w} ${y + h - r}C${x + w} ${y + h - k} ${x + w - k} ${y + h} ${x + w - r} ${y + h}L${x + r} ${y + h}C${x + k} ${y + h} ${x} ${y + h - k} ${x} ${y + h - r}L${x} ${y + r}C${x} ${y + k} ${x + k} ${y} ${x + r} ${y}Z`
          : `M${x} ${y}L${x + w} ${y}L${x + w} ${y + h}L${x} ${y + h}Z`;
      } else if (e.tagName === 'circle' || e.tagName === 'ellipse') {
        const cx = num('cx'), cy = num('cy'), rx = num('r') || num('rx'), ry = num('r') || num('ry'), a = rx * 0.5523, b = ry * 0.5523;
        d = `M${cx - rx} ${cy}C${cx - rx} ${cy - b} ${cx - a} ${cy - ry} ${cx} ${cy - ry}C${cx + a} ${cy - ry} ${cx + rx} ${cy - b} ${cx + rx} ${cy}C${cx + rx} ${cy + b} ${cx + a} ${cy + ry} ${cx} ${cy + ry}C${cx - a} ${cy + ry} ${cx - rx} ${cy + b} ${cx - rx} ${cy}Z`;
      } else if (e.tagName === 'line') d = `M${num('x1')} ${num('y1')}L${num('x2')} ${num('y2')}`;
      else if (e.tagName === 'path') d = at('d');
      const fill = e.tagName === 'line' ? null : colour(st.fill), stroke = colour(st.stroke);
      if (!d || (!fill && !stroke)) return;
      page.drawSvgPath(d, { x: 0, y: page.getHeight(), ...(fill ? { color: fill.c, opacity: fill.a * st.opacity } : {}),
        ...(stroke ? { borderColor: stroke.c, borderWidth: st.width, borderOpacity: stroke.a * st.opacity, ...(st.dash ? { borderDashArray: st.dash.split(/[ ,]+/).map(Number) } : {}) } : {}) });
    };
    draw(root, { fill: '#000000', stroke: null, width: 1, opacity: 1, dash: null });
  };
  kit.box = (page, x, y, w, h, fill, r = 0, extra = '') => kit.svg(page, `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}" ${extra}/>`);

  /** A picture cropped to w × h like object-fit: cover, or to its own part (`crop`, crop.js); about 300 dpi. False when it cannot be read. */
  kit.picture = async (page, url, x, y, w, h, { round = false, radius = 0, dpi = 300, crop = null } = {}) => {
    try {
      const img = new Image(); img.src = url; await img.decode();
      const k = dpi / 72, c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w * k)); c.height = Math.max(1, Math.round(h * k));
      const g = c.getContext('2d'), s = Math.max(c.width / img.naturalWidth, c.height / img.naturalHeight), iw = img.naturalWidth * s, ih = img.naturalHeight * s, clear = round || radius || /\.svg$/.test(url);
      if (round) { g.beginPath(); g.ellipse(c.width / 2, c.height / 2, c.width / 2, c.height / 2, 0, 0, Math.PI * 2); g.clip(); }
      else if (radius) { g.beginPath(); g.roundRect(0, 0, c.width, c.height, radius * k); g.clip(); }
      else if (!clear) { g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); }
      g.imageSmoothingQuality = 'high';
      const at = crop ? WandCrop.box(crop, 0, 0, c.width, c.height) : { x: (c.width - iw) / 2, y: (c.height - ih) / 2, width: iw, height: ih };
      g.drawImage(img, at.x, at.y, at.width, at.height);
      const bytes = await new Promise(done => c.toBlob(b => b.arrayBuffer().then(done), clear ? 'image/png' : 'image/jpeg', 0.88));
      const pic = clear ? await doc.embedPng(bytes) : await doc.embedJpg(bytes);
      page.drawImage(pic, { x, y: page.getHeight() - y - h, width: w, height: h });
      return true;
    } catch (_) { return false; }
  };

  /** Write the fonts: one small drawing per used letter, plus a table back to Unicode. */
  kit.finish = () => {
    for (const f of Object.values(fonts)) {
      const used = [...f.codes].sort((a, b) => a[1] - b[1]);
      if (!used.length) { ctx.assign(f.ref, ctx.obj({})); continue; }
      const first = used[0][1], last = used[used.length - 1][1], widths = Array(last - first + 1).fill(0), procs = {}, diff = [];
      for (const [ch, n] of used) {
        const [adv, path] = f.data.glyphs[ch];
        widths[n - first] = adv;
        procs['g' + n] = ctx.register(ctx.flateStream(`${adv} 0 -300 -400 2200 1300 d1\n${path ? path + ' f' : ''}`));
        diff.push(L.PDFNumber.of(n), L.PDFName.of('g' + n));
      }
      const hex = (n, l) => n.toString(16).toUpperCase().padStart(l, '0');
      const rows = used.map(([ch, n]) => `<${hex(n, 2)}> <${Array.from({ length: ch.length }, (_, i) => hex(ch.charCodeAt(i), 4)).join('')}>`), blocks = [];
      for (let i = 0; i < rows.length; i += 100) blocks.push(`${rows.slice(i, i + 100).length} beginbfchar\n${rows.slice(i, i + 100).join('\n')}\nendbfchar`);
      const map = `/CIDInit /ProcSet findresource begin\n12 dict begin\nbegincmap\n/CMapName /Wk def\n/CMapType 2 def\n1 begincodespacerange\n<00> <FF>\nendcodespacerange\n${blocks.join('\n')}\nendcmap\nCMapName currentdict /CMap defineresource pop\nend\nend`;
      ctx.assign(f.ref, ctx.obj({ Type: 'Font', Subtype: 'Type3', Name: f.key, FontBBox: [-300, -400, 2200, 1300], FontMatrix: [0.001, 0, 0, 0.001, 0, 0],
        CharProcs: procs, Encoding: { Type: 'Encoding', Differences: diff }, FirstChar: first, LastChar: last, Widths: widths,
        ToUnicode: ctx.register(ctx.flateStream(map)), Resources: {},
        ...(f.data.name ? { FontDescriptor: ctx.register(ctx.obj({ Type: 'FontDescriptor', FontName: f.data.name, Flags: f.name === 'serif' ? 98 : 32, ItalicAngle: f.name === 'serif' ? -12 : 0 })) } : {}) }));      // the name a PDF reader shows
    }
  };
  return kit;
};
