// ==UserScript==
// @name         Currency Lens – TWD
// @namespace    https://github.com/jrmzchi
// @version      2.2.7
// @description  外幣換算台幣，依原始網頁排版自然顯示
// @match        http://*/*
// @match        https://*/*
// @noframes
// @run-at       document-idle
// @grant        GM_setClipboard
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM_xmlhttpRequest
// @grant        GM_registerMenuCommand
// @connect      open.er-api.com
// @updateURL    https://raw.githubusercontent.com/jrmzchi/assets/main/tampermonkey/currency-lens.user.js
// @downloadURL  https://raw.githubusercontent.com/jrmzchi/assets/main/tampermonkey/currency-lens.user.js
// ==/UserScript==
(function(){
'use strict';

const diagnostics={errors:[],state:'starting'};
function report(){
 let data={version:'2.2.7',page:location.origin+location.pathname,browser:navigator.userAgent,viewport:[innerWidth,innerHeight],state:diagnostics.state,errors:diagnostics.errors};
 try{Object.assign(data,{position:cfg.position||'auto',enabled:cfg.enabled,rateDate:cache?.updated,detected:entries.length,labels:inline.size});}catch(e){data.detailError=String(e);}
 try{const rows=[];const w=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);let n;while((n=w.nextNode())&&rows.length<100){const p=n.parentElement;if(!p||p.closest('script,style,noscript,textarea,input,[contenteditable],[data-currency-lens],svg'))continue;const m=n.data.match(/(?:[$€£¥]\s*\d[\d.,]*|\d[\d.,]*\s*(?:€|USD|EUR|GBP|JPY))/g);if(!m||!p.getClientRects().length)continue;const el=p.closest('a,button,[role="button"]')||p;const describe=q=>({tag:q.tagName,classes:(q.getAttribute('class')||'').slice(0,160),display:getComputedStyle(q).display,decoration:getComputedStyle(q).textDecorationLine,width:q.clientWidth,height:q.clientHeight});rows.push({prices:m,element:describe(el),parent:el.parentElement?describe(el.parentElement):null});}data.layout=[...inline.values()].map(t=>t._lensLayout).filter(Boolean);data.prices=rows;data.controls=[...document.querySelectorAll('button,a,label,input[type="button"],input[type="submit"],input[type="reset"],[role="button"],[data-price]')].filter(q=>q.getClientRects().length).map(q=>({tag:q.tagName,classes:q.className?.toString().slice(0,120),text:(q instanceof HTMLInputElement?q.value:q.textContent.trim()).slice(0,80),before:getComputedStyle(q,'::before').content,after:getComputedStyle(q,'::after').content,price:q.getAttribute('data-price')})).filter(q=>/[€$£¥]|\d/.test([q.text,q.before,q.after,q.price].join(' '))).slice(0,150);}catch(e){data.scanError=String(e);}
 const t=JSON.stringify(data,null,2);
 const toast=document.createElement('span');toast.dataset.currencyLens='1';toast.style.cssText='position:fixed;bottom:120px;left:50%;transform:translateX(-50%);background:#343a40;color:white;padding:8px 14px;border-radius:8px;z-index:2147483647;font:14px system-ui;pointer-events:none';const notify=msg=>{toast.textContent=msg;document.body.append(toast);setTimeout(()=>toast.remove(),1500);};const fallback=()=>{const area=document.createElement('textarea');area.dataset.currencyLens='1';area.value=t;area.readOnly=true;area.style.cssText='position:fixed;left:0;top:0;width:1px;height:1px;opacity:0;font-size:16px;';document.body.append(area);const active=document.activeElement;let ok=false;try{area.focus({preventScroll:true});area.select();area.setSelectionRange(0,t.length);ok=document.execCommand('copy');}catch(e){recordError(e);}finally{area.remove();try{active?.focus({preventScroll:true});}catch{}}return ok;};try{if(navigator.clipboard?.writeText){navigator.clipboard.writeText(t).then(()=>notify('已複製'),()=>notify(fallback()?'已複製':'複製失敗，請再試一次'));}else notify(fallback()?'已複製':'複製失敗');}catch(e){notify(fallback()?'已複製':'複製失敗');}
}
GM_registerMenuCommand('產生診斷報告',report);
function recordError(e){diagnostics.errors.push(String(e));if(diagnostics.errors.length>10)diagnostics.errors.shift();}


function mountReportButton(){
 if(document.querySelector('[data-lens-report-button]')||!GM_getValue('reportButton',true))return;
 const b=document.createElement('button');b.type='button';b.dataset.lensReportButton='1';b.dataset.currencyLens='1';b.setAttribute('aria-label','Currency Lens 診斷報告');b.title='診斷報告（長按拖曳）';b.textContent='☷';
 b.style.cssText='all:initial;position:fixed;right:12px;bottom:calc(80px + env(safe-area-inset-bottom, 0px));width:36px;height:36px;display:grid;place-items:center;background:#343a40;color:white;border-radius:50%;font:24px system-ui;opacity:.6;z-index:2147483646;touch-action:none;cursor:pointer;';
 document.body.append(b);
 const clamp=(x,y)=>{b.style.left=Math.max(0,Math.min(innerWidth-36,x))+'px';b.style.top=Math.max(0,Math.min(innerHeight-36,y))+'px';b.style.right='auto';b.style.bottom='auto';};
 const pos=GM_getValue('reportButtonPos',null);if(pos)clamp(pos.x,pos.y);
 let start=null,drag=false;
 b.addEventListener('pointerdown',e=>{const r=b.getBoundingClientRect();start={x:e.clientX,y:e.clientY,l:r.left,t:r.top,time:Date.now()};drag=false;b.setPointerCapture(e.pointerId);});
 b.addEventListener('pointermove',e=>{if(!start)return;if(Date.now()-start.time>350&&Math.hypot(e.clientX-start.x,e.clientY-start.y)>5)drag=true;if(drag)clamp(start.l+e.clientX-start.x,start.t+e.clientY-start.y);});
 b.addEventListener('pointerup',()=>{if(drag){const r=b.getBoundingClientRect();GM_setValue('reportButtonPos',{x:r.left,y:r.top});}start=null;});
 b.addEventListener('pointercancel',()=>{start=null;drag=false;});
 b.addEventListener('click',e=>{e.preventDefault();e.stopPropagation();if(!drag)report();drag=false;});
 addEventListener('resize',()=>{if(b.style.left){const r=b.getBoundingClientRect();clamp(r.left,r.top);}});
}
GM_registerMenuCommand('顯示／隱藏網頁報告鍵',()=>{const on=!GM_getValue('reportButton',true);GM_setValue('reportButton',on);if(on)mountReportButton();else document.querySelector('[data-lens-report-button]')?.remove();});
try{mountReportButton();}catch(e){recordError(e);}

const get=(k,d)=>GM_getValue(k,d), set=(k,v)=>GM_setValue(k,v);
let cfg=get('settings',{enabled:true,mode:'auto',fee:0,sites:{},blocked:[]});if(cfg.mode==='hover')cfg.mode='auto';
const inline=new Map();
const nodeIds=new WeakMap();let nextId=0;function keyFor(n,i){if(!nodeIds.has(n))nodeIds.set(n,++nextId);return nodeIds.get(n)+':'+i;}
let cache=get('rates',null), entries=[], dirty=true, pending=false, walker=null;
const symbols={'US$':'USD','HK$':'HKD','AU$':'AUD','A$':'AUD','CA$':'CAD','C$':'CAD','S$':'SGD','SG$':'SGD','NZ$':'NZD','JP¥':'JPY','CN¥':'CNY','€':'EUR','£':'GBP','₩':'KRW','₺':'TRY','₽':'RUB','₹':'INR','฿':'THB','₫':'VND','Rp':'IDR','RM':'MYR','RMB':'CNY','円':'JPY','TL':'TRY','NT$':'TWD','新台幣':'TWD','台幣':'TWD','人民币':'CNY','人民幣':'CNY'};
const codes='USD EUR GBP JPY CNY HKD KRW TRY RUB INR AUD CAD SGD THB VND IDR MYR NZD CHF SEK NOK DKK PLN CZK HUF BRL MXN ZAR AED SAR PHP TWD ILS UAH CLP COP ARS PEN BHD KWD QAR OMR EGP PKR BDT LKR KZT RON BGN ISK'.split(' ');
const esc=s=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
const tokens=[...Object.keys(symbols),...codes,'$','¥','￥'].sort((a,b)=>b.length-a.length).map(esc).join('|');
const token='(?:'+tokens+')', num='(?:\\d{1,3}(?:[, \\u00a0\\u202f]\\d{3})+(?:\\.\\d+)?|\\d{1,3}(?:\\.\\d{3})+,\\d+|\\d+(?:[.,]\\d+)?)';
const re=new RegExp('(?<![\\p{N}])(?:('+token+')\\s*('+num+')|('+num+')\\s*('+token+'))(?![\\p{L}\\p{N}.,])','gu');
function currency(t){
 if(symbols[t])return symbols[t]; if(codes.includes(t))return t;
 const override=cfg.sites?.[location.hostname]; if(override)return override;
 const meta=document.querySelector('meta[property="product:price:currency"],meta[itemprop="priceCurrency"]')?.content;
 const map={us:'USD',ca:'CAD',au:'AUD',nz:'NZD',hk:'HKD',sg:'SGD',tw:'TWD',jp:'JPY',cn:'CNY'};
 const region=location.hostname.split('.').pop();
 const c=meta||map[region]||(t==='$'&&['com','net','org','ai','io','app'].includes(region)?'USD':null);
 return t==='$'?(['USD','CAD','AUD','NZD','HKD','SGD','TWD'].includes(c)?c:null):(['JPY','CNY'].includes(c)?c:null);
}
function number(s){
 s=s.replace(/[\s\u00a0\u202f]/g,'');
 if(s.includes('.')&&s.includes(',')){const decimal=s.lastIndexOf('.')>s.lastIndexOf(',')?'.':',';return Number(decimal==='.'?s.replace(/,/g,''):s.replace(/\./g,'').replace(',','.'));}
 if(s.includes(','))return Number(/^\d{1,3}(,\d{3})+$/.test(s)?s.replace(/,/g,''):s.replace(',','.'));
 return Number(s);
}
function refresh(force=false){
 if(!force&&cache?.rates&&Date.now()-cache.saved<86400000)return;
 GM_xmlhttpRequest({method:'GET',url:'https://open.er-api.com/v6/latest/TWD',timeout:15000,onload:r=>{
 try{const d=JSON.parse(r.responseText);if(d.result!=='success'||d.base_code!=='TWD'||!d.rates) return;
 cache={rates:d.rates,saved:Date.now(),updated:d.time_last_update_utc};set('rates',cache);schedule();}catch(e){}
 }});
}
function struck(p){for(let q=p;q&&q!==document.body;q=q.parentElement){if(q.matches('del,s,strike,.originalPrice,.original-price,.oldPrice,.old-price')||getComputedStyle(q).textDecorationLine.includes('line-through'))return true;}return false;}
function scan(){
 if(!walker){entries=[];walker=document.createTreeWalker(document.body||document.documentElement,NodeFilter.SHOW_TEXT,{acceptNode(n){
 const p=n.parentElement;
 return !p||!n.data.trim()||p.closest('[data-currency-lens],script,style,noscript,textarea,input,select,option,[contenteditable]:not([contenteditable="false"]),svg,canvas,pre,code,[hidden],[aria-hidden="true"]')?NodeFilter.FILTER_REJECT:NodeFilter.FILTER_ACCEPT;
 }});}
 let n,count=0;
 while(count++<1500&&(n=walker.nextNode())){
 re.lastIndex=0;let m;
 while((m=re.exec(n.data))){const c=currency(m[1]||m[4]);let v=number(m[2]||m[3]),endNode=n,endOffset=m.index+m[0].length;if(m[1]&&endOffset===n.length&&!/[.,]/.test(m[2])){const next=n.nextSibling||n.parentElement.nextSibling;const d=(next?.textContent||'').match(/^([.,]\d{1,2})(?!\d)/);if(d){const nn=next.nodeType===3?next:next.firstChild;if(nn?.nodeType===3){v=number(m[2]+d[1]);endNode=nn;endOffset=d[1].length;}}}if(c&&c!=='TWD'&&Number.isFinite(v)&&!struck(n.parentElement))entries.push({key:keyFor(n,m.index),n,start:m.index,end:endOffset,endNode,c,v});}
 }
 if(n){requestAnimationFrame(()=>{if(walker)scan();});}else{walker=null;scanControls();dirty=false;schedule();}
}

function scanControls(){
 for(const el of document.querySelectorAll('button,a,label,input[type="button"],input[type="submit"],input[type="reset"],[role="button"],[data-price]')){
 if(!visible(el)||!el.getClientRects().length||el.closest('[data-currency-lens],[contenteditable]')||struck(el))continue;
 const raw=el.textContent.trim();const candidates=[raw,el instanceof HTMLInputElement?el.value:null,el.getAttribute('data-price'),el.getAttribute('aria-label'),getComputedStyle(el,'::before').content,getComputedStyle(el,'::after').content].filter(Boolean);
 for(let str of candidates){
 str=str.trim().replace(/^["']|["']$/g,'').trim();
 const rx=new RegExp(re.source,'u');const m=rx.exec(str);if(!m||m[0]!==str)continue;
 const c=currency(m[1]||m[4]),v=number(m[2]||m[3]);if(!c||c==='TWD'||!Number.isFinite(v))continue;
 const w=document.createTreeWalker(el,NodeFilter.SHOW_TEXT);const n=w.nextNode()||el;
 entries=entries.filter(e=>!el.contains(e.n));entries.push({key:keyFor(n,0),n,control:el,c,v});break;
 }
 }
}
function visible(el){for(let q=el;q&&q!==document.documentElement;q=q.parentElement){const st=getComputedStyle(q);if(q.hidden||q.getAttribute('aria-hidden')==='true'||st.display==='none'||st.visibility==='hidden'||st.visibility==='collapse'||Number(st.opacity)===0||st.contentVisibility==='hidden')return false;}return true;}
function rect(e){try{if(e.control)return e.control.getBoundingClientRect();if(!e.n.isConnected)return null;const r=document.createRange();r.setStart(e.n,e.start);r.setEnd(e.endNode||e.n,e.end);return r.getBoundingClientRect();}catch{return null;}}
function formatTWD(v){return v.toLocaleString('en-US',{maximumFractionDigits:v>=1?0:v===0?0:Math.min(12,Math.max(2,Math.ceil(-Math.log10(v))+2))});}
function value(e){const rate=cache?.rates?.[e.c];return rate>0?'≈ '+(cfg.mode==='minimal'?'':'NT$')+formatTWD(e.v/rate*(1+(cfg.fee||0)/100)):null;}
const changes=new Map();
function patch(el,key,val){let m=changes.get(el);if(!m){m=new Map();changes.set(el,m);}if(!m.has(key))m.set(key,[el.style.getPropertyValue(key),el.style.getPropertyPriority(key)]);el.style.setProperty(key,val,'important');}
function restore(){for(const [el,m] of changes)for(const [k,[v,p]] of m){if(v)el.style.setProperty(k,v,p);else el.style.removeProperty(k);}changes.clear();}
function priceOnly(el){
 const copy=el.cloneNode(true);copy.querySelectorAll('[data-currency-lens]').forEach(n=>n.remove());
 const raw=copy.textContent.trim().replace(/\s*([.,])\s*(?=\d)/g,'$1').replace(/(\d)(?=[$€£¥])/g,'$1 ');if(!raw||raw.length>100)return false;
 re.lastIndex=0;const rest=raw.replace(re,'').replace(/[\s()/–—-]/g,'');re.lastIndex=0;
 return !rest;
}
function groupFor(e){
 let g=e.n.parentElement;const end=(e.endNode||e.n).parentElement;
 while(g&&!g.contains(end))g=g.parentElement;
 if(!g)return null;
 while(g.parentElement&&g.parentElement!==document.body&&!g.parentElement.dataset.currencyLensWrapper&&priceOnly(g.parentElement)&&!g.parentElement.matches('a,button,td,li'))g=g.parentElement;
 return priceOnly(g)?g:null;
}
function darkBackground(el){
 for(let p=el;p;p=p.parentElement){const st=getComputedStyle(p);if(st.backgroundImage!=='none')return false;
 const m=st.backgroundColor.match(/[\d.]+/g)?.map(Number);if(m&&m.length>=3&&(m.length===3||m[3]>=0.8))return (m[0]*.2126+m[1]*.7152+m[2]*.0722)<115;}
 return false;
}
function render(){
 if(dirty||walker)return;
 if(!cfg.enabled||cfg.blocked.includes(location.hostname)){for(const t of inline.values())removeLabel(t);inline.clear();restore();return;}
 if(!cache?.rates)return;
 for(const [n,t] of inline){if(!entries.some(e=>e.key===n&&e.n.isConnected)){removeLabel(t);inline.delete(n);}}
 const groups=new Set();
 for(const e of entries){
 const v=value(e),p=e.control||e.n.parentElement;if(!v||!p||(!e.control&&p.closest('input,select,textarea,[contenteditable]')))continue;
 const r=rect(e);if(!visible(p)||!r||r.width<=0||r.height<=0){const old=inline.get(e.key);if(old){removeLabel(old);inline.delete(e.key);}continue;}
 let t=inline.get(e.key);if(t?.isConnected){if(t.firstElementChild.textContent!==v)t.firstElementChild.textContent=v;if(t._lensSide)placeSide(t,e);continue;}
 const detected=e.control||groupFor(e);let g=detected||p;
// For mixed price/description containers, locate the first line break after the price.
let boundary=null;
if(!detected){
 const end=e.endNode||e.n;
 const rr=rect(e);
 for(const br of g.querySelectorAll('br')){
 if(!(end.compareDocumentPosition(br)&Node.DOCUMENT_POSITION_FOLLOWING))continue;
 const before=document.createRange();before.setStart(e.n,e.start);before.setEndBefore(br);
 const raw=before.toString().trim().replace(/\s*([.,])\s*(?=\d)/g,'$1').replace(/(\d)(?=[$€£¥])/g,'$1 ');
 re.lastIndex=0;const rest=raw.replace(re,'').replace(/[\s()/–—-]/g,'');re.lastIndex=0;
 if(!rest){boundary=br;break;}
 }
}
 const st=getComputedStyle(g),parent=g.parentElement;if(!parent)continue;
 const dark=darkBackground(g),fs=Math.max(11,Math.min(14,parseFloat(getComputedStyle(p).fontSize)*.65));
 t=document.createElement('span');t.dataset.currencyLens='1';
 t.style.cssText='display:block!important;box-sizing:border-box!important;width:auto!important;line-height:1!important;margin:3px 0 0!important;text-align:'+st.textAlign+'!important;';
 const b=document.createElement('span');b.textContent=v;
 b.style.cssText='display:inline-block!important;font:500 '+fs+'px/1.3 system-ui,-apple-system,sans-serif!important;font-variant-numeric:tabular-nums!important;color:'+(dark?'#e9ecef':'#343a40')+'!important;background:'+(dark?'#30343b':'#f1f3f5')+'!important;border-radius:4px!important;padding:2px 6px!important;white-space:nowrap!important;opacity:1!important;text-decoration:none!important;';
 t.append(b);
 const ancestors=[];for(let q=g;q&&q!==document.body&&ancestors.length<8;q=q.parentElement)ancestors.push({q,h:q.clientHeight,w:q.clientWidth,sh:q.scrollHeight,sw:q.scrollWidth,box:q.getBoundingClientRect().height,tail:q.lastElementChild,tailBottom:q.lastElementChild?.getBoundingClientRect().bottom,bottom:q.getBoundingClientRect().bottom});
 // Keep the complete price group intact; use a sibling for flex/grid groups.
 const position=cfg.position||'auto';
 const gr=r;let host=g;while(host.parentElement&&host.parentElement!==document.body&&host.getBoundingClientRect().width<r.width+110&&!host.matches('td,th,button,a'))host=host.parentElement;const pr=host.getBoundingClientRect(), ps=getComputedStyle(host);
 const leftEdge=Math.max(0,pr.left+(parseFloat(ps.paddingLeft)||0)),rightEdge=Math.min(innerWidth,pr.right-(parseFloat(ps.paddingRight)||0));
 let leftSpace=Math.max(0,gr.left-leftEdge),rightSpace=Math.max(0,rightEdge-gr.right);
 for(const sibling of host.children){if(sibling===g||sibling.contains(g)||sibling.contains(e.n))continue;const sr=sibling.getBoundingClientRect();if(sr.bottom<=gr.top||sr.top>=gr.bottom||!sr.width)continue;if(sr.right<=gr.left+1)leftSpace=Math.min(leftSpace,Math.max(0,gr.left-sr.right));if(sr.left>=gr.right-1)rightSpace=Math.min(rightSpace,Math.max(0,sr.left-gr.right));}
 const probe=document.createElement('span');probe.dataset.currencyLens='1';probe.style.cssText='position:absolute;visibility:hidden;white-space:nowrap;';probe.append(b.cloneNode(true));document.body.append(probe);const labelWidth=probe.getBoundingClientRect().width;probe.remove();
 const order=position==='bottom'?[]:position==='left'?['left','right']:['right','left'];
 const chosen=order.find(k=>(k==='left'?leftSpace:rightSpace)>=labelWidth+6)||'bottom';
 const side=chosen!=='bottom';
 t._lensLayout={price:e.v,currency:e.c,leftSpace,rightSpace,labelWidth,actualPosition:chosen,fallbackReason:side?null:position==='bottom'?'manual':'insufficient-space'};

 if(side){t.style.setProperty('position','fixed','important');t.style.setProperty('margin','0','important');t.style.setProperty('pointer-events','none','important');document.body.append(t);t._lensEntry=e;t._lensSide=chosen;placeSide(t,e);}else if(boundary){boundary.before(t);}else if(e.control){g.after(t);}else if(!detected||['inline','inline-block'].includes(st.display)||['flex','inline-flex','grid','inline-grid'].includes(getComputedStyle(parent).display)){let anchor=g;while(anchor.parentElement&&anchor.parentElement!==document.body&&(['inline','inline-block','inline-flex'].includes(getComputedStyle(anchor).display)||['flex','inline-flex','grid','inline-grid'].includes(getComputedStyle(anchor.parentElement).display))&&!anchor.matches('td,th,li'))anchor=anchor.parentElement;if(anchor.matches('td,th,li'))anchor.append(t);else anchor.after(t);}else{g.append(t);}
 inline.set(e.key,t);

 }
}
function placeSide(t,e){const r=rect(e),p=e.control||e.n.parentElement;if(!r||!p||!visible(p)||r.width<=0||r.height<=0||r.bottom<0||r.top>innerHeight||r.right<0||r.left>innerWidth){t.style.setProperty('visibility','hidden','important');return;}t.style.setProperty('visibility','visible','important');const w=t.getBoundingClientRect().width,h=t.getBoundingClientRect().height;t.style.setProperty('left',((t._lensSide==='left'?r.left-w-6:r.right+6))+'px','important');t.style.setProperty('top',(r.top+(r.height-h)/2)+'px','important');}
function removeLabel(t){if(t._lensBreak){const [v,p]=t._lensBreakDisplay;if(v)t._lensBreak.style.setProperty('display',v,p);else t._lensBreak.style.removeProperty('display');delete t._lensBreak;}const w=t.parentElement;if(w?.dataset.currencyLensWrapper){const g=[...w.children].find(x=>x!==t);if(g)w.before(g);w.remove();}else t.remove();}
function schedule(){if(pending)return;pending=true;requestAnimationFrame(()=>{pending=false;try{if(dirty&&!walker)scan();render();diagnostics.state='running';}catch(e){recordError(e);diagnostics.state='error';walker=null;}});}
let timer;
new MutationObserver(records=>{if(records.every(r=>r.target.parentElement?.closest('[data-currency-lens]')||r.target.closest?.('[data-currency-lens]')||(r.type==='childList'&&[...r.addedNodes,...r.removedNodes].every(n=>n.nodeType===1&&n.matches('[data-currency-lens]')))))return;clearTimeout(timer);timer=setTimeout(()=>{walker=null;dirty=true;schedule();},250);}).observe(document.body||document.documentElement,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:['class','style','hidden','aria-hidden']});
addEventListener('scroll',schedule,{passive:true,capture:true});let resizeTimer;addEventListener('resize',()=>{clearTimeout(resizeTimer);resizeTimer=setTimeout(()=>{for(const t of inline.values())removeLabel(t);inline.clear();restore();dirty=true;walker=null;schedule();},200);},{passive:true});
function save(){for(const t of inline.values())removeLabel(t);inline.clear();restore();set('settings',cfg);dirty=true;walker=null;schedule();}
GM_registerMenuCommand('顯示位置 Auto / Bottom / Right / Left',()=>{const v=prompt('auto / bottom / right / left',cfg.position||'auto');if(v&&['auto','bottom','right','left'].includes(v.toLowerCase().trim())){cfg.position=v.toLowerCase().trim();save();}});
GM_registerMenuCommand('開關換算',()=>{cfg.enabled=!cfg.enabled;save();});
GM_registerMenuCommand('切換 NT$ 前綴',()=>{cfg.mode=cfg.mode==='minimal'?'auto':'minimal';save();});
GM_registerMenuCommand('設定本站貨幣（USD / JPY 等）',()=>{const c=prompt('本站貨幣代碼，留空清除',cfg.sites[location.hostname]||'');if(c===null)return;if(!c.trim())delete cfg.sites[location.hostname];else if(codes.includes(c.trim().toUpperCase()))cfg.sites[location.hostname]=c.trim().toUpperCase();save();});
GM_registerMenuCommand('本站啟用／停用',()=>{const h=location.hostname;cfg.blocked=cfg.blocked.includes(h)?cfg.blocked.filter(x=>x!==h):[...cfg.blocked,h];save();});
GM_registerMenuCommand('海外手續費 %',()=>{const s=prompt('手續費百分比',cfg.fee);if(s!==null&&Number.isFinite(Number(s))&&Number(s)>=0&&Number(s)<=20){cfg.fee=Number(s);save();}});
GM_registerMenuCommand('更新匯率',()=>refresh(true));
GM_registerMenuCommand('查看匯率日期',()=>alert(cache?.updated||'尚未取得匯率'));
diagnostics.state='initialized';refresh();schedule();
})();
