(()=>{
const pr=document.getElementById('probe'),tx=document.getElementById('probe-text');
pr.querySelector('.wahl').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;
pr.dataset.ort=b.dataset.ort;pr.querySelectorAll('.wahl button').forEach(k=>k.setAttribute('aria-pressed',k===b));
tx.innerHTML=b.dataset.ort==='sofa'?'Von der Lehne bis zum Rahmen<span class="sr-only">: 20 cm</span>':'Vom Boden bis zur Mitte des Bildes<span class="sr-only">: 145 cm</span>'});
const f=document.getElementById('rechner'),erg=document.getElementById('erg'),z=document.getElementById('z');
const zahl=s=>{const m=s.trim().replace(',','.').replace(/\s*cm$/i,'');return /^\d+(\.\d+)?$/.test(m)?+m:NaN},r=v=>String(Math.round(v*10)/10);
function los(){const m=zahl(f.m.value),h=zahl(f.h.value),a=zahl(f.a.value);
const sag=t=>{erg.textContent=t;z.style.opacity=.25};
if(!(m>0&&h>0&&a>=0))return sag('Trag drei Zahlen ein, zum Beispiel 145, 60 und 6.');
if(a>=h)return sag('Der Aufhänger sitzt so unter dem Bild. Miss von der Oberkante aus.');
if(m<h/2)return sag('So hoch ist das Bild: Es stünde im Boden. Setz die Mitte höher.');
const l=m+h/2-a;erg.innerHTML=`<strong>${r(l)} cm</strong>über dem Boden kommt das Loch hin.`;
z.style.opacity=1;const k=Math.min(1,205/(m+h/2)),y=v=>226-v*k,w=Math.min(110,Math.max(24,h*k*1.2)),x=60+(130-w)/2,cx=x+w/2,t=y(m+h/2),L=y(l);
z.innerHTML=`<rect x="${x}" y="${t}" width="${w}" height="${h*k}" fill="#f8d3df" stroke="#12472f" stroke-width="2"/><path d="M${x} ${y(m)}h${w}" stroke="#12472f" stroke-width="1.5" stroke-dasharray="4 4"/><path d="M24 ${L}V226M18 ${L}h12M30 ${L}H${cx}" stroke="#f25232" stroke-width="2" fill="none"/><circle cx="${cx}" cy="${L}" r="5" fill="#f25232"/>`}
f.addEventListener('input',los);f.addEventListener('submit',e=>e.preventDefault());los()})();
