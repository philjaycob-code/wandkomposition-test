/* Entwurf: Linien an der Wand in unserer Sprache. Ersetzt nur das Zeichnen (renderGuideSvg), läuft über der echten App. */
(()=>{
const alt=window.renderGuideSvg;let neu=true,oben='';
const hell=()=>{const m=(getComputedStyle(document.querySelector('.wall-board')||document.body).fill.match(/[\d.]+/g)||[255,255,255]).map(Number);return(m[0]*.3+m[1]*.59+m[2]*.11)>120};
const offen=()=>!!document.querySelector('#hc-lines')?.checkVisibility();
window.renderGuideSvg=function(){
 oben='';if(!neu)return alt();
 ensureGuideState();if(!state.showGuides)return'';
 const L=state.guides.filter(g=>g.visible);if(!L.length)return'';
 const W=state.wall.width,H=state.wall.height,o=toSvg(0,0),e=toSvg(W,H),f=hell()?'#12472f':'#f3eee1',zug=state._guideDrag?.guideId,zeig=offen()&&!zug;
 let h='<g class="guide-lines-layer">',chips='';
 const chip=(x,y,t)=>{const w=t.length*7.1+16;x=Math.max(o.x+w/2+6,Math.min(e.x-w/2-6,x));y=Math.max(o.y+17,Math.min(e.y-17,y));chips+=`<g pointer-events="none" style="filter:drop-shadow(0 1px 2px #0003)"><rect x="${x-w/2}" y="${y-11}" width="${w}" height="22" rx="7" fill="#fcfbf8"/><text x="${x}" y="${y+4.5}" text-anchor="middle" font-size="13" font-weight="500" fill="#141a16" style="font-variant-numeric:tabular-nums">${escHtml(t)}</text></g>`};
 const z=v=>WandUnits.formatValue(v).replace(/\.0$/,'');
 const griff=(g,x1,y1,x2,y2)=>`<line data-guide-id="${escHtml(g.id)}" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="transparent" stroke-width="24" style="cursor:${g.locked?'default':g.orientation==='vertical'?'ew-resize':'ns-resize'};pointer-events:stroke"/>`;
 const rand=L.filter(g=>g.type==='safe-zone');
 if(rand.length===4){const cm=WandCard._rimCm()??Math.min(...rand.map(g=>g.position)),a=toSvg(cm,cm),b=toSvg(W-cm,H-cm);
  h+=`<rect x="${a.x}" y="${a.y}" width="${b.x-a.x}" height="${b.y-a.y}" rx="3" fill="none" stroke="${f}" stroke-width="1" opacity="${zeig?.5:.22}" pointer-events="none"/>`;if(zeig)chip(b.x-34,b.y,`Rand ${z(cm)}`)}
 for(const g of L){if(g.type==='safe-zone'&&rand.length===4)continue;
  const v=g.orientation==='vertical',mitte=g.type==='wall-center',auge=g.type==='eye-level',p=mitte?(v?W:H)/2:g.position,q=v?toSvg(p,0).x:toSvg(0,p).y,an=g.id===zug||g.id===state.selectedGuideId,st=an||zeig;
  const x1=v?q:o.x,x2=v?q:e.x,y1=v?o.y:q,y2=v?e.y:q;h+=griff(g,x1,y1,x2,y2);
  h+=`<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${f}" stroke-width="${an?2:1}" ${mitte?'stroke-dasharray="1 6" stroke-linecap="round" stroke-width="2"':''} opacity="${an?1:st?.7:mitte?.45:.35}" pointer-events="none"/>`;
  if(an&&!mitte&&!auge){if(v){chip((o.x+q)/2,e.y-18,z(p));chip((q+e.x)/2,e.y-18,z(W-p))}else chip(e.x,q,z(H-p))}
  else if(st)chip(v?q:mitte?o.x:e.x,v?o.y+18:q,mitte?'Mitte':auge?`Augenhöhe ${z(H-p)}`:z(v?p:H-p))}
 if(state._activeGuideSnap)h+=renderGuideSnapHighlight(state._activeGuideSnap);
 oben=chips;return h+'</g>'};
/* Schilder liegen immer über den Bildern */
const svg=document.getElementById('wall-svg');new MutationObserver(()=>{const da=svg.querySelector('#ef-schilder');if(da&&da===svg.lastElementChild&&da._t===oben)return;da?.remove();if(!oben)return;const g=document.createElementNS('http://www.w3.org/2000/svg','g');g.id='ef-schilder';g._t=oben;g.innerHTML=oben;svg.append(g)}).observe(svg,{childList:true});
let war=null;setInterval(()=>{const n=offen()+'|'+neu;if(n!==war){war=n;try{render()}catch(e){refreshUI()}}},120);
const u=document.createElement('div');u.id='efu';u.setAttribute('role','group');u.setAttribute('aria-label','Entwurf');u.innerHTML='<style>#efu{position:fixed;z-index:70;left:50%;translate:-50% 0;top:calc(var(--header-h,56px) + 8px + env(safe-area-inset-top));display:grid;grid-template-columns:1fr 1fr;gap:3px;padding:3px;background:#141a16;border-radius:12px;font:600 14px "Instrument Sans",system-ui}#efu button{min-height:34px;padding:0 16px;border:0;border-radius:9px;background:none;color:#f3eee1;font:inherit;white-space:nowrap}#efu [aria-pressed=true]{background:#f3eee1;color:#141a16}</style><button type="button" aria-pressed="true">Neu</button><button type="button" aria-pressed="false">Heute</button>';
u.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;e.stopPropagation();neu=b.textContent==='Neu';u.querySelectorAll('button').forEach(x=>x.setAttribute('aria-pressed',x===b))});document.body.append(u);
const los=async()=>{if(!window.WandHome||document.readyState!=='complete')return setTimeout(los,80);await new Promise(r=>setTimeout(r,600));if(state.frames.length)return;for(const m of ['monet-pourville','hokusai-welle'])await WandMotifs.ensureAsset(m).catch(()=>{});state.wall={...state.wall,width:405,height:242};state.wall.widthConfirmed=405;state.frames=[[60,97,54,74],[172,120,61,43]].map(([x,y,width,height],i)=>{const f=createFrame({name:['Küste','Welle'][i],x,y,width,height});f.imageAssetId=(state.imageAssets[i]||{}).id;return f});for(const k of ['eye','rim','mid-v','mid-h'])WandCard.LINES.find(l=>l[0]===k)[3]();applyAndCommit([]);saveToHistory();refreshUI();WandHome.step('design');fitView()};los();
})();
