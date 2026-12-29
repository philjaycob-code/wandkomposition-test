// ============================================================
// NOKKOU — Rules that do not go together, as a page of the sheet (job 107; Zuhause and Gratis)
// ============================================================
// What the window "Regeln widersprechen sich" asks in the full app (app.js, data: conflicts.js). A tap on a rule shows on the wall
// what happens when that one gives way; nothing of it is in the plan until "So lassen", and that is one step to undo. Back or
// closing means later: "Hängen", "Offen" and "Finden" lead here again.
//   WandRulePage.open(ids, options, newestId)   false: something lies over the sheet, the window asks instead
//   WandRulePage.close()                        the question is settled (chooseConflictOption)
// ============================================================

window.WandRulePage = window.WandRulePage || {};

(function () {
  if (!window.WandHome || !WandHome.on()) return;
  const R = WandRulePage, svg = document.getElementById('wall-svg'), box = document.getElementById('blatt');
  let ask = null, pick = null, on = false;                         // what is asked, which answer is looked at, is the page there

  const rule = id => state.constraints.find(c => c.id === id);
  const words = id => { const c = rule(id), t = c ? (/[\u2190-\u2193]/.test(c.userLabel || '') ? '' : c.userLabel) || _ruleInWords(c) : '';      // an old label of signs ("B6 down to B3") says less than the words
    return t.charAt(0).toUpperCase() + t.slice(1); };
  /** What an answer does, short: the figures are those of conflicts.js. */
  function does(o) {
    const list = o.consequences.map(k => { const miss = k.text.match(/ wird um (.+) verfehlt$/); return miss ? `Diese Regel ist dann um ${miss[1]} verfehlt` : k.name ? k.text.replace(`${k.name} hängt`, `${WandChecks.called(getFrame(k.frameId) || k.name)} rückt`) : k.text.replace(/\.$/, ''); });
    const rest = list.length - 3;
    return list.length ? `${list.slice(0, 3).join('. ')}.${rest > 0 ? ` ${rest === 1 ? 'Ein weiteres Bild rückt' : `${rest} weitere Bilder rücken`} auch.` : ''}` : 'Alle Bilder bleiben, wo sie sind.';
  }
  const page = () => {
    const now = WandConflicts.current(state);
    if (!ask || now.join() !== ask.ids.join()) { queueMicrotask(R.close); return ' '; }      // a step back, another plan: nothing left to ask
    const { ids, options, newest } = ask, offered = new Set(options.map(o => o.constraintId)), more = ids.filter(id => !offered.has(id));
    const row = (o, i) => `<button type="button" class="rg-row" data-rule="${i}" aria-pressed="${pick === i}"><span>${escHtml(o.kind === 'remove' ? 'Die neue Regel weglassen' : words(o.constraintId))}</span>${o.constraintId === newest && o.kind !== 'remove' ? '<small>neu</small>' : ''}</button>${pick === i ? `<p class="or-say" role="status">${escHtml(does(o))}</p><button type="button" class="rg-go" data-rule-go>So lassen</button>` : ''}`;
    return `<p class="or-say">${ids.length === 2 ? 'Diese zwei Regeln' : `Diese ${ids.length} Regeln`} gehen nicht zusammen. Tipp an, welche nachgibt.</p>${options.map(row).join('')}${more.map(id => `<p class="or-say">${escHtml(words(id))}</p>`).join('')}
      ${WandBlatt.route() === 'haengen' && WandWarn.open_().length ? '<button type="button" class="hf-row" data-rule-open><span>Andere offene Punkte</span></button>' : ''}`;
  };

  // ---- The wall as it would be: drawn, never in the plan ------
  const seen = new MutationObserver(() => draw());                 // whatever draws the wall anew draws the plan: then the answer once more
  function draw() {
    seen.disconnect();
    const o = on && ask && pick !== null ? ask.options[pick] : null;
    if (o && !(state.drag && state.drag.active)) {
      const was = state.frames.map(f => [f, f.x, f.y]);
      try { for (const f of state.frames) if (o.pos[f.id]) { f.x = o.pos[f.id].x; f.y = o.pos[f.id].y; } render(); } finally { for (const [f, x, y] of was) { f.x = x; f.y = y; } }
      seen.observe(svg, { childList: true });
    } else render();
  }

  const there = () => !!box.querySelector('.rg-page')?.checkVisibility();
  const what = () => `<div class="rg-page">${page()}</div>`;
  R.open = function (ids, options, newest) {
    if (WandOrt.covered()) return false;
    ask = { ids, options, newest }; pick = null;
    if (there()) { on = true; WandBlatt.sync(); return true; }
    on = WandBlatt.page(WandBlatt.route(), WandBlatt.route() === 'haengen' ? 'Zu klären' : 'Welche Regel gilt?', what, { over: true, stays: true });
    return on;
  };
  R.close = function () { ask = null; if (there()) WandBlatt.back(); };

  document.addEventListener('blatt', () => {
    if (!on || there()) return;
    on = false;
    if (pick !== null) { pick = null; draw(); }                    // left without an answer: the wall as it is
  });
  box.addEventListener('click', e => {
    const b = e.target.closest('[data-rule], [data-rule-go], [data-rule-open]');
    if (!b) return;
    if ('ruleOpen' in b.dataset) { WandFind.go('haengen/offen:Offene Punkte'); return; }
    if ('ruleGo' in b.dataset) { const i = pick; pick = null; seen.disconnect(); chooseConflictOption(i); return; }
    pick = Number(b.dataset.rule);
    WandBlatt.sync();
    const now = box.querySelector(`[data-rule="${pick}"]`);
    now.focus({ preventScroll: true });
    const own = now.closest('.bl-own');
    own.scrollTop += now.getBoundingClientRect().top - own.getBoundingClientRect().top - 4;      // what it does and "So lassen" stand under it
    draw();
  });
})();
