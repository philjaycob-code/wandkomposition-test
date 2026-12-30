/* Umschalter nur im Entwurf: Papier wählen und mit bisher vergleichen */
(() => { const u = document.querySelector('#tempo'), A = [['blau', 'Bleistift'], ['aus', 'Bisher']]; const n = u.cloneNode(false); u.replaceWith(n);
n.style.cssText = 'z-index:5;grid-template-columns:1fr 1fr'; n.innerHTML = A.map(([a, t]) => `<button type="button" data-a="${a}" aria-pressed="${SKIZZE.art === a}">${t}</button>`).join('');
n.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; SKIZZE.stelle(b.dataset.a); n.querySelectorAll('button').forEach(q => q.setAttribute('aria-pressed', q === b)); });
if (innerHeight < 500) n.style.top = '7px'; if (innerWidth > 1000) n.style.left = '40%'; })();
