// ==UserScript==
// @name         Currency Lens – TWD
// @namespace    https://github.com/jrmzchi
// @version      2.2.0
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
const get=(k,d)=>GM_getValue(k,d), set=(k,v)=>GM_setValue(k,v);
let cfg=get('settings',{enabled:true,mode:'auto',fee:0,sites:{},blocked:[]});if(cfg.mode==='hover')cfg.mode='auto';
const inline=new Map();
let cache=get('rates',null), entries=[], dirty=true, pending=false, walker=null;
const symbols={'US$':'USD','HK$':'HKD','AU$':'AUD','A$':'AUD','CA$':'CAD','C$':'CAD','S$':'SGD','SG$':'SGD','NZ$':'NZD','JP¥':'JPY','CN¥':'CNY','€':'EUR','£':'GBP','₩':'KRW','₺':'TRY','₽':'RUB','₹':'INR','฿':'THB','₫':'VND','Rp':'IDR','RM':'MYR','RMB':'CNY','円':'JPY','TL':'TRY','NT$':'TWD','新台幣':'TWD','台幣':'TWD','人民币':'CNY','人民幣':'CNY'};
const codes='USD EUR GBP JPY CNY HKD KRW TRY RUB INR AUD CAD SGD THB VND IDR MYR NZD CHF SEK NOK DKK PLN CZK HUF BRL MXN ZAR AED SAR PHP TWD ILS UAH CLP COP ARS PEN BHD KWD QAR OMR EGP PKR BDT LKR KZT RON BGN ISK'.split(' ');
const esc=s=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
const tokens=[...Object.keys(symbols),...codes,'$','¥','￥'].sort((a,b)=>b.length-a.length).map(esc).join('|');
const token='(?:'+tokens+')', num='(?:\\d{1,3}(?:[ ,\\u00a0\\u202f.]\\d{3})+(?:[.,]\\d{1,2})?|\\d+(?:[.,]\\d{1,2})?)';
const re=new RegExp('(?<![\\p{N}])(?:('+token+')\\s*('+num+')|('+num+')\\s*('+token+'))(?![\\p{L}\\p{N}.,])','gu');
function currency(t){
 if(symbols[t])return symbols[t]; if(codes.includes(t))return t;
 const override=cfg.sites?.[location.hostname]; if(override)return override;
 const meta=document.querySelector('meta[property="product:price:currency"],meta[itemprop="priceCurrency"]')?.content;
 const map={us:'USD',ca:'CAD',au:'AUD',nz:'NZD',hk:'HKD',sg:'SGD',tw:'TWD',jp:'JPY',cn:'CNY'};
 const region=location.hostname.split('.').pop();
 const c=meta||map[region]||(t==='$'&&['com','net','org'].includes(region)?'USD':null);
 return t==='$'?(['USD','CAD','AUD','NZD','HKD','SGD','TWD'].includes(c)?c:null):(['JPY','CNY'].includes(c)?c:null);
}
function number(s){
 s=s.replace(/[\s\u00a0\u202f]/g,'');
 const last=Math.max(s.lastIndexOf(','),s.lastIndexOf('.'));
 if(last>=0 && s.length-last-1<=2) return Number(s.slice(0,last).replace(/[.,]/g,'')+'.'+s.slice(last+1));
 return Number(s.replace(/[.,]/g,''));
}
function refresh(force=false){
 if(!force&&cache?.rates&&Date.now()-cache.saved<86400000)return;
 GM_xmlhttpRequest({method:'GET',url:'https://open.er-api.com/v6/latest/TWD',timeout:15000,onload:r=>{
 try{const d=JSON.parse(r.responseText);if(d.result!=='success'||d.base_code!=='TWD'||!d.rates) return;
 cache={rates:d.rates,saved:Date.now(),updated:d.time_last_update_utc};set('rates',cache);schedule();}catch(e){}
 }});
}
function customStrike(q){
 if(/(?:^|[-_\s])(old[-_]?price|original[-_]?price|regular[-_]?price|strikethrough|strikeout|crossed[-_]?out)(?:$|[-_\s])/i.test(q.getAttribute('class')||''))return true;
 const saved=re.lastIndex;const only=priceOnly(q);re.lastIndex=saved;if(!only)return false;
 for(const pseudo of ['::before','::after']){const st=getComputedStyle(q,pseudo);if(st.content==='none'||st.content==='normal')continue;
 const w=parseFloat(st.width),h=parseFloat(st.height);
 if(st.position==='absolute'&&w>=q.getBoundingClientRect().width*.65&&h<=4&&h>=0&&st.transform!=='none'&&(st.backgroundColor!=='rgba(0, 0, 0, 0)'||parseFloat(st.borderTopWidth)>0))return true;
 }return false;
}
function struck(p){for(let q=p;q&&q!==document.body;q=q.parentElement){if(q.matches('del,s,strike')||getComputedStyle(q).textDecorationLine.includes('line-through')||customStrike(q))return true;}return false;}
function scan(){
 if(!walker){entries=[];walker=document.createTreeWalker(document.body||document.documentElement,NodeFilter.SHOW_TEXT,{acceptNode(n){
 const p=n.parentElement;
 return !p||!n.data.trim()||p.closest('[data-currency-lens],script,style,noscript,textarea,input,select,option,[contenteditable]:not([contenteditable="false"]),svg,canvas,pre,code,[hidden],[aria-hidden="true"]')?NodeFilter.FILTER_REJECT:NodeFilter.FILTER_ACCEPT;
 }});}
 let n,count=0;
 while(count++<1500&&(n=walker.nextNode())){
 re.lastIndex=0;let m;
 while((m=re.exec(n.data))){const c=currency(m[1]||m[4]);let v=number(m[2]||m[3]),endNode=n,endOffset=m.index+m[0].length;if(m[1]&&endOffset===n.length&&!/[.,]/.test(m[2])){const next=n.nextSibling||n.parentElement.nextSibling;const d=(next?.textContent||'').match(/^([.,]\d{1,2})(?!\d)/);if(d){const nn=next.nodeType===3?next:next.firstChild;if(nn?.nodeType===3){v=number(m[2]+d[1]);endNode=nn;endOffset=d[1].length;}}}if(c&&c!=='TWD'&&Number.isFinite(v)&&!struck(n.parentElement))entries.push({n,start:m.index,end:endOffset,endNode,c,v});}
 }
 if(n){requestAnimationFrame(()=>{if(walker)scan();});}else{walker=null;dirty=false;schedule();}
}
function rect(e){try{if(!e.n.isConnected)return null;const r=document.createRange();r.setStart(e.n,e.start);r.setEnd(e.endNode||e.n,e.end);return r.getBoundingClientRect();}catch{return null;}}
function value(e){const rate=cache?.rates?.[e.c];return rate>0?'≈ '+(cfg.mode==='minimal'?'':'NT$')+Math.round(e.v/rate*(1+cfg.fee/100)).toLocaleString('en-US'):null;}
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
 for(const [n,t] of inline){if(!n.isConnected||!entries.some(e=>e.n===n)){removeLabel(t);inline.delete(n);}}
 const groups=new Set();
 for(const e of entries){
 const v=value(e),p=e.n.parentElement;if(!v||!p||p.closest('input,select,textarea,[contenteditable]'))continue;
 const control=p.closest('a,button,[role="button"]');if(control&&!priceOnly(control))continue;
 const r=rect(e);if(!r||r.width<=0||r.height<=0)continue;
 let t=inline.get(e.n);if(t?.isConnected){if(t.firstElementChild.textContent!==v)t.firstElementChild.textContent=v;continue;}
 const detected=control||groupFor(e);let g=detected||p;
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
}if(groups.has(g))continue;groups.add(g);
 const st=getComputedStyle(g),parent=g.parentElement;if(!parent)continue;
 const dark=darkBackground(g),fs=Math.max(11,Math.min(14,parseFloat(getComputedStyle(p).fontSize)*.65));
 t=document.createElement('span');t.dataset.currencyLens='1';
 t.style.cssText='display:block!important;box-sizing:border-box!important;width:auto!important;line-height:1!important;margin:3px 0 0!important;text-align:'+st.textAlign+'!important;';
 const b=document.createElement('span');b.textContent=v;
 b.style.cssText='display:inline-block!important;font:500 '+fs+'px/1.3 system-ui,-apple-system,sans-serif!important;font-variant-numeric:tabular-nums!important;color:'+(dark?'#e9ecef':'#343a40')+'!important;background:'+(dark?'#30343b':'#f1f3f5')+'!important;border-radius:4px!important;padding:2px 6px!important;white-space:nowrap!important;opacity:1!important;text-decoration:none!important;';
 t.append(b);
 const ancestors=[];for(let q=g;q&&q!==document.body&&ancestors.length<8;q=q.parentElement)ancestors.push({q,h:q.clientHeight,w:q.clientWidth,sh:q.scrollHeight,sw:q.scrollWidth,box:q.getBoundingClientRect().height,tail:q.lastElementChild,tailBottom:q.lastElementChild?.getBoundingClientRect().bottom,bottom:q.getBoundingClientRect().bottom});
 // Keep the complete price group intact; use a sibling for flex/grid groups.
 const position=cfg.position||'auto'; const side=position==='left'||position==='right'||(position==='auto'&&!detected&&!boundary);
 if(control){
 t.style.setProperty('pointer-events','none','important');
 const wrap=document.createElement('span');wrap.dataset.currencyLensWrapper='1';
 wrap.style.cssText='display:inline-flex;flex-direction:'+(side?'row':'column')+';align-items:center;max-width:100%;vertical-align:middle;';
 control.before(wrap);wrap.append(control,t);
 if(side&&position==='left'){wrap.style.flexDirection='row-reverse';}
 }else if(side){t.style.setProperty('display','inline-block','important');t.style.setProperty('margin','0 4px','important');if(position==='left')g.before(t);else g.after(t);}
 else if(boundary){boundary.before(t);t.style.setProperty('display','block','important');t.style.setProperty('line-height','1','important');t.style.setProperty('margin','3px 0 4px','important');t._lensBreak=boundary;t._lensBreakDisplay=[boundary.style.getPropertyValue('display'),boundary.style.getPropertyPriority('display')];boundary.style.setProperty('display','none','important');}
 else if(/flex|grid/.test(st.display)||st.display.startsWith('inline')){
 const wrap=document.createElement('span');wrap.dataset.currencyLensWrapper='1';wrap.style.cssText='display:inline-flex;flex-direction:column;align-items:inherit;max-width:100%;vertical-align:middle;';g.before(wrap);wrap.append(g,t);
 }else g.append(t);
 inline.set(e.n,t);
 for(const a of ancestors){const q=a.q,cs=getComputedStyle(q);const lost=a.tail&&a.tail!==t&&a.tail.isConnected?Math.max(0,(a.bottom-a.tailBottom)-(q.getBoundingClientRect().bottom-a.tail.getBoundingClientRect().bottom)):0; if(/hidden|clip/.test(cs.overflowY)&&(q.scrollHeight>q.clientHeight+2&&q.scrollHeight-a.sh>2||lost>3)){patch(q,'height','auto');patch(q,'min-height',Math.ceil(a.box+lost)+'px');patch(q,'max-height','none');}}
 if(ancestors.some(a=>a.q.clientWidth>0&&a.q.scrollWidth>a.q.clientWidth+3&&a.q.scrollWidth-a.sw>3)){removeLabel(t);inline.delete(e.n);if(position==='auto'&&!side&&!control){t.style.setProperty('display','inline-block','important');t.style.setProperty('margin','0 4px','important');g.after(t);if(ancestors.some(a=>a.q.clientWidth>0&&a.q.scrollWidth>a.q.clientWidth+3&&a.q.scrollWidth-a.sw>3)){t.remove();g.before(t);}if(ancestors.some(a=>a.q.clientWidth>0&&a.q.scrollWidth>a.q.clientWidth+3&&a.q.scrollWidth-a.sw>3))t.remove();else inline.set(e.n,t);}}
 }
}
function removeLabel(t){if(t._lensBreak){const [v,p]=t._lensBreakDisplay;if(v)t._lensBreak.style.setProperty('display',v,p);else t._lensBreak.style.removeProperty('display');delete t._lensBreak;}const w=t.parentElement;if(w?.dataset.currencyLensWrapper){const g=[...w.children].find(x=>x!==t);if(g)w.before(g);w.remove();}else t.remove();}
function schedule(){if(pending)return;pending=true;requestAnimationFrame(()=>{pending=false;if(dirty&&!walker)scan();render();});}
let timer;
new MutationObserver(records=>{if(records.every(r=>r.target.parentElement?.closest('[data-currency-lens]')||r.target.closest?.('[data-currency-lens]')||(r.type==='childList'&&[...r.addedNodes,...r.removedNodes].every(n=>n.nodeType===1&&n.matches('[data-currency-lens]')))))return;clearTimeout(timer);timer=setTimeout(()=>{walker=null;dirty=true;schedule();},250);}).observe(document.body||document.documentElement,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:['class','style','hidden']});
addEventListener('scroll',schedule,{passive:true,capture:true});addEventListener('resize',schedule,{passive:true});
function save(){for(const t of inline.values())removeLabel(t);inline.clear();restore();set('settings',cfg);dirty=true;walker=null;schedule();}
GM_registerMenuCommand('顯示位置 Auto / Bottom / Right / Left',()=>{const v=prompt('auto / bottom / right / left',cfg.position||'auto');if(v&&['auto','bottom','right','left'].includes(v.toLowerCase().trim())){cfg.position=v.toLowerCase().trim();save();}});
GM_registerMenuCommand('開關換算',()=>{cfg.enabled=!cfg.enabled;save();});
GM_registerMenuCommand('切換 NT$ 前綴',()=>{cfg.mode=cfg.mode==='minimal'?'auto':'minimal';save();});
GM_registerMenuCommand('設定本站貨幣（USD / JPY 等）',()=>{const c=prompt('本站貨幣代碼，留空清除',cfg.sites[location.hostname]||'');if(c===null)return;if(!c.trim())delete cfg.sites[location.hostname];else if(codes.includes(c.trim().toUpperCase()))cfg.sites[location.hostname]=c.trim().toUpperCase();save();});
GM_registerMenuCommand('本站啟用／停用',()=>{const h=location.hostname;cfg.blocked=cfg.blocked.includes(h)?cfg.blocked.filter(x=>x!==h):[...cfg.blocked,h];save();});
GM_registerMenuCommand('海外手續費 %',()=>{const s=prompt('手續費百分比',cfg.fee);if(s!==null&&Number.isFinite(Number(s))&&Number(s)>=0&&Number(s)<=20){cfg.fee=Number(s);save();}});
GM_registerMenuCommand('更新匯率',()=>refresh(true));
GM_registerMenuCommand('查看匯率日期',()=>alert(cache?.updated||'尚未取得匯率'));
function report(){
 const rows=[];const seen=new Set();const tw=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);let n;
 while((n=tw.nextNode())&&rows.length<100){
 const p=n.parentElement;if(!p||p.closest('[data-currency-lens],script,style,noscript,input,textarea,[contenteditable],svg,pre,code,[hidden]'))continue;
 re.lastIndex=0;let m;while((m=re.exec(n.data))&&rows.length<100){
 const c=currency(m[1]||m[4]);if(c==='TWD')continue;
 const el=p.closest('a,button,[role="button"]')||p;if(!el.getClientRects().length)continue;
 const key=el;if(seen.has(key))continue;seen.add(key);
 const st=getComputedStyle(el),r=el.getBoundingClientRect();
 const describe=q=>({tag:q.tagName,classes:(q.getAttribute('class')||'').slice(0,180),display:getComputedStyle(q).display,overflow:getComputedStyle(q).overflow,rect:{w:Math.round(q.getBoundingClientRect().width),h:Math.round(q.getBoundingClientRect().height)},children:[...q.children].slice(0,12).map(x=>({tag:x.tagName,classes:(x.getAttribute('class')||'').slice(0,100)}))});
 const entry=entries.find(e=>e.n===n);const label=inline.get(n);
 rows.push({price:m[0],currency:c,detectedAmount:entry?.v??null,converted:label?.textContent||null,struck:struck(p),control:el.matches('a,button,[role="button"]'),element:describe(el),parent:el.parentElement?describe(el.parentElement):null,style:{fontSize:st.fontSize,textDecoration:st.textDecorationLine},pseudo:['::before','::after'].map(k=>{const x=getComputedStyle(p,k);return {type:k,content:x.content==='none'?'none':'present',transform:x.transform,width:x.width,height:x.height,position:x.position,background:x.backgroundColor};})});
 }}
 const data=JSON.stringify({version:'2.2.0',page:location.origin+location.pathname,viewport:{width:innerWidth,height:innerHeight,dpr:devicePixelRatio},browser:navigator.userAgent,position:cfg.position||'auto',enabled:cfg.enabled,fee:cfg.fee,rateDate:cache?.updated,counts:{detected:entries.length,labels:inline.size},prices:rows},null,2);
 if(!confirm('複製診斷報告？包含網頁路徑、價格、元素類別、排版及瀏覽器資訊；不包含完整 HTML、Cookie、表單值或網址查詢參數。請分享前檢查內容。'))return;
 try{GM_setClipboard(data,'text');alert('診斷報告已要求複製，請貼到 ChatGPT。');}catch{prompt('請複製診斷報告',data);}
}
GM_registerMenuCommand('產生診斷報告（複製 JSON）',report);
refresh();schedule();
})();
