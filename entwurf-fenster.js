/* Entwurf Auftrag 87: Was man antippt, wächst zur Seite oder zum Fenster und geht dorthin zurück. Läuft über der echten App. */
(()=>{
const q=s=>[...document.querySelectorAll(s)].find(e=>e.checkVisibility({visibilityProperty:true})),R=e=>{const r=e.getBoundingClientRect();return{x:r.x,y:r.y,w:r.width,h:r.height}},ruhig=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
const EASE='cubic-bezier(.32,.72,0,1)';let art='neu';const T=ms=>art==='langsam'?ms*6:ms;
const FEN='.print-overlay > .print-content, .wand-quicklook, #find-overlay > *, dialog[open]';
const inhalt=b=>b&&[...b.children].filter(e=>e.checkVisibility()&&!e.matches('.bl-top,header')&&R(e).h>40).sort((a,b)=>R(b).h-R(a).h)[0];
const lage=()=>{const f=q(FEN),b=q('#blatt')||q('#home-sheet');return{f,fr:f&&R(f),b,br:b&&R(b),i:inhalt(b),t:b?(b.querySelector('.bl-top,h2,h3')?.textContent.trim()||'')+'|'+b.id:''}};
const wort=e=>(e.getAttribute('aria-label')||e.textContent).trim();
const farbe=e=>{const c=getComputedStyle(e).backgroundColor;return/, 0\)$/.test(c)?'var(--quiet,#f1efe9)':c};
const weg=[];                                             // woher jede Seite kam: {ziel, wort}
let lebt=[];const ende=()=>{for(const s of lebt.splice(0))s()};
const box=(r,css,in_=document.body)=>{const d=document.createElement('div');d.setAttribute('aria-hidden','true');d.inert=true;d.style.cssText=`position:fixed;left:0;top:0;width:${r.w}px;height:${r.h}px;pointer-events:none;box-sizing:border-box;${css}`;in_.append(d);const o=d.getBoundingClientRect();d.style.left=r.x-o.x+'px';d.style.top=r.y-o.y+'px';lebt.push(()=>d.remove());return d};
const ein=(k,g,rk)=>`inset(${Math.max(0,k.y-g.y)}px ${Math.max(0,g.x+g.w-k.x-k.w)}px ${Math.max(0,g.y+g.h-k.y-k.h)}px ${Math.max(0,k.x-g.x)}px round ${rk}px)`;
const an=(e,f,o)=>{const a=e.animate(f,{fill:'both',...o});lebt.push(()=>a.cancel());return a};
/** vor: der Knopf wird zur Fläche. zurück: die Fläche wird wieder zum Knopf. */
function wachse(el,gross,klein,c,rk,rg,z,in_,vor,alt){
 const ms=T(vor?280:220),g=box(gross,`background:${c};z-index:${z};will-change:clip-path`,in_);
 const zu=ein(klein,gross,rk),auf=`inset(0px 0px 0px 0px round ${rg}px)`;
 an(g,vor?[{clipPath:zu,opacity:1},{opacity:1,offset:.45},{clipPath:auf,opacity:0}]:[{clipPath:auf,opacity:alt?1:.0},{opacity:1,offset:.25},{opacity:1,offset:.8},{clipPath:zu,opacity:0}],{duration:ms,easing:EASE});
 if(el){for(const a of el.getAnimations())if(a.constructor.name==='Animation')a.cancel();if(!in_||in_===document.body)an(el,vor?[{opacity:0},{opacity:0,offset:.25},{opacity:1}]:[{opacity:0},{opacity:1,offset:.6},{opacity:1}],{duration:ms,easing:'linear'})}
 return ms}
function blatt(b,r0,r1,ms){                                // das Blatt selbst: seine Höhe geht mit
 const d=r0.y-r1.y;if(Math.abs(d)<1)return;const s=getComputedStyle(b);
 const u=box({...r1,y:Math.min(r0.y,r1.y),h:r1.y+r1.h-Math.min(r0.y,r1.y)},'z-index:75');const f=document.createElement('div');f.style.cssText=`position:absolute;inset:auto 0 0 0;background:${s.backgroundColor};box-shadow:${s.boxShadow};border-radius:${s.borderRadius}`;u.append(f);
 an(f,[{height:r0.h+'px'},{height:r1.h+'px'}],{duration:ms,easing:EASE});
 const bg=b.style.background,sh=b.style.boxShadow;b.style.background='none';b.style.boxShadow='none';lebt.push(()=>{b.style.background=bg;b.style.boxShadow=sh});
 const k=b.querySelector('.bl-top');if(k)an(k,d>0?[{transform:`translateY(${d}px)`},{transform:'none'}]:[{opacity:0},{opacity:1}],{duration:d>0?ms:ms*.6,easing:d>0?EASE:'ease'})}
function nachher(v,k){
 let n=0;const seh=()=>{const j=lage();
  if(j.t===v.t&&!!j.f===!!v.f){if(++n<14)requestAnimationFrame(seh);return}
  ende();
  if(ruhig()){const e=j.f&&!v.f?j.f:j.i;if(e)an(e,[{opacity:0},{opacity:1}],{duration:160});return}
  let ms=0;
  if(j.f&&!v.f){                                           // ein Fenster geht auf
   const o=j.f.parentElement,c=k&&k.r?k:{r:{x:j.fr.x+j.fr.w*.2,y:j.fr.y+j.fr.h*.2,w:j.fr.w*.6,h:j.fr.h*.6},c:'#fcfbf8',rk:20};weg.push({t:'F',w:k&&k.w});
   ms=wachse(j.f,j.fr,c.r,c.c,c.rk,parseFloat(getComputedStyle(j.f).borderTopLeftRadius)||0,1001,o,true);
   const bg=getComputedStyle(o).backgroundColor;an(o,[{backgroundColor:'rgba(20,26,22,0)'},{backgroundColor:bg}],{duration:ms,easing:'ease'});
   const s=j.f.style.boxShadow,h=j.f.style.background;j.f.style.boxShadow='none'; j.f.style.background=h;lebt.push(()=>j.f.style.boxShadow=s);
   an(j.f,[{clipPath:ein(c.r,j.fr,c.rk)},{clipPath:'inset(0px 0px 0px 0px round '+getComputedStyle(j.f).borderTopLeftRadius+')'}],{duration:ms,easing:EASE});
  }else if(v.f&&!j.f){                                     // es geht zu: zurück in den Knopf
   const w=weg.at(-1)?.t==='F'?weg.pop().w:null,b=w&&[...document.querySelectorAll('button')].find(e=>e.checkVisibility()&&wort(e)===w);
   const r=b?R(b):{x:v.fr.x+v.fr.w*.2,y:v.fr.y+v.fr.h*.2,w:v.fr.w*.6,h:v.fr.h*.6};
   const s=box({x:0,y:0,w:innerWidth,h:innerHeight},'background:rgba(20,26,22,.42);z-index:999');ms=T(220);an(s,[{opacity:1},{opacity:0}],{duration:ms,easing:'ease'});
   wachse(null,v.fr,r,'var(--sheet,#fff)',12,26,1000,document.body,false,true);
  }else if(j.b&&v.b&&j.i&&(k&&k.im||j.t!==v.t)){           // eine Seite im Blatt
   const da=weg.findLastIndex(x=>x.t===j.t),back=da>=0||(k&&k.back);
   if(back){const x=weg[da]||{};weg.length=Math.max(0,da);const b=x.w&&[...j.b.querySelectorAll('button')].find(e=>e.checkVisibility()&&wort(e)===x.w);
    if(b){const g=R(j.i);ms=wachse(j.i,{...g,x:j.br.x,w:j.br.w},R(b),farbe(b),parseFloat(getComputedStyle(b).borderTopLeftRadius)||12,0,77,document.body,false)}else{ms=T(180);an(j.i,[{opacity:0},{opacity:1}],{duration:ms})}
   }else if(k&&k.im){weg.push({t:v.t,w:k.w});const g=R(j.i);ms=wachse(j.i,{...g,x:j.br.x,w:j.br.w},k.r,k.c,k.rk,0,77,document.body,true)}
   else return;
   blatt(j.b,v.br,j.br,ms);
  }else{if(!j.b)weg.length=0;return}
  setTimeout(()=>{if(lauf===meins)ende()},ms+20);const meins=lauf=Symbol();
 };requestAnimationFrame(seh)}
let lauf;
addEventListener('click',e=>{const b=e.target.closest?.('button,[role=button],.hf-row');if(!b||art==='heute'||b.closest('#efu'))return;
 ende();const v=lage(),im=!!(v.b&&v.b.contains(b)),dock=b.closest('#home-dock,.app-header');
 if(dock&&!v.f){const n=()=>{const j=lage();if(!j.b)weg.length=0};setTimeout(n,300);if(!v.b||b.id==='btn-ort')weg.length=0}
 nachher(v,{r:dock&&!v.f&&false?null:R(b),c:farbe(b),rk:parseFloat(getComputedStyle(b).borderTopLeftRadius)||12,w:wort(b),im,back:b.matches('.bl-back')})},true);
addEventListener('keydown',e=>{if(e.key!=='Escape'||art==='heute')return;ende();nachher(lage(),null)},true);
addEventListener('pointerdown',()=>ende(),true);           // eine Berührung beendet jede Bewegung sofort
const u=document.createElement('div');u.id='efu';u.setAttribute('role','group');u.setAttribute('aria-label','Entwurf: Bewegung');u.innerHTML='<style>#efu{position:fixed;z-index:70;left:50%;translate:-50% 0;top:calc(var(--header-h,56px) + 10px + env(safe-area-inset-top));display:grid;grid-template-columns:repeat(3,1fr);gap:3px;padding:3px;background:#141a16;border-radius:12px;font:600 14px "Instrument Sans",system-ui}#efu button{min-height:38px;padding:0 14px;border:0;border-radius:9px;background:none;color:#f3eee1;font:inherit;white-space:nowrap}#efu [aria-pressed=true]{background:#f3eee1;color:#141a16}</style>'+[['neu','Neu'],['langsam','Langsam'],['heute','Heute']].map(([k,t])=>`<button type="button" data-a="${k}" aria-pressed="${k==='neu'}">${t}</button>`).join('');
u.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;e.stopPropagation();art=b.dataset.a;u.querySelectorAll('button').forEach(x=>x.setAttribute('aria-pressed',x===b))});document.body.append(u);
/* Etwas zum Anfassen: drei Bilder, zwei Ideen. Eigener Speicher, deine Projekte bleiben unberührt. */
const los=async()=>{if(!window.WandHome||document.readyState!=='complete')return setTimeout(los,80);await new Promise(r=>setTimeout(r,600));if(state.frames.length)return;for(const m of ['monet-seerosen','redon-vase','hokusai-welle'])await WandMotifs.ensureAsset(m).catch(()=>{});state.wall={...state.wall,width:360,height:250};state.wall.widthConfirmed=360;const t=createFrameType({name:'50 × 70',shortSide:50,longSide:70,outerWidthCm:70,outerHeightCm:50});state.frameTypes.push(t);state.frames=[55,145,235].map((x,i)=>{const f=createFrame({name:['Seerosen','Vase','Welle'][i],x,y:80,width:70,height:50,frameTypeId:t.id});f.imageAssetId=(state.imageAssets[i]||{}).id;return f});applyAndCommit([]);saveToHistory();createVariant();refreshUI();WandHome.step('design');fitView()};los();
})();
