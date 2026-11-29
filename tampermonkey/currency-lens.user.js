// ==UserScript==
// @name         Currency Lens – TWD
// @namespace    https://github.com/jrmzchi
// @version      1.0.1
// @description  外幣換算台幣，不改動原始網頁排版
// @match        http://*/*
// @match        https://*/*
// @noframes
// @run-at       document-idle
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
let cfg=get('settings',{enabled:true,mode:'auto',fee:0,sites:{},blocked:[]});
let cache=get('rates',null), entries=[], dirty=true, pending=false, walker=null;
const host=document.createElement('div');
host.style.cssText='all:initial!important;position:fixed!important;inset:0!important;z-index:2147483646!important;pointer-events:none!important;overflow:hidden!important;';
const root=host.attachShadow({mode:'closed'});
const layer=document.createElement('div'); root.append(layer);
document.documentElement.append(host);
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
 const c=meta||map[region]||(t==='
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
function scan(){
 if(!walker){entries=[];walker=document.createTreeWalker(document.body||document.documentElement,NodeFilter.SHOW_TEXT,{acceptNode(n){
 const p=n.parentElement;
 return !p||!n.data.trim()||p.closest('script,style,noscript,textarea,input,select,option,button,[contenteditable]:not([contenteditable="false"]),svg,canvas,pre,code,[hidden],[aria-hidden="true"]')?NodeFilter.FILTER_REJECT:NodeFilter.FILTER_ACCEPT;
 }});}
 let n,count=0;
 while(count++<1500&&(n=walker.nextNode())){
 re.lastIndex=0;let m;
 while((m=re.exec(n.data))){const c=currency(m[1]||m[4]),v=number(m[2]||m[3]);if(c&&c!=='TWD'&&Number.isFinite(v))entries.push({n,start:m.index,end:m.index+m[0].length,c,v});}
 }
 if(n){requestAnimationFrame(()=>{if(walker)scan();});}else{walker=null;dirty=false;schedule();}
}
function rect(e){try{if(!e.n.isConnected)return null;const r=document.createRange();r.setStart(e.n,e.start);r.setEnd(e.n,e.end);return r.getBoundingClientRect();}catch{return null;}}
function value(e){const rate=cache?.rates?.[e.c];return rate>0?'≈ '+(cfg.mode==='minimal'?'':'NT$')+Math.round(e.v/rate*(1+cfg.fee/100)).toLocaleString('en-US'):null;}
function label(e,r,x,y){const t=document.createElement('span');t.textContent=value(e);t.style.cssText='position:absolute;white-space:nowrap;font:11px/16px system-ui,sans-serif;color:#fff;background:rgba(45,45,45,.85);border-radius:4px;padding:0 4px;pointer-events:none;left:'+x+'px;top:'+y+'px;';layer.append(t);return t;}
function render(){
 layer.replaceChildren();if(!cfg.enabled||cfg.blocked.includes(location.hostname)||!cache?.rates||cfg.mode==='hover')return;
 const used=[];
 for(const e of entries){if(!value(e))continue;const r=rect(e);if(!r||r.width<=0||r.height<=0||r.bottom<0||r.top>innerHeight||r.right<0||r.left>innerWidth)continue;
 const p=e.n.parentElement,style=getComputedStyle(p);if(style.visibility!=='visible'||style.display==='none')continue;
 const t=label(e,r,r.right+4,r.top);const w=t.offsetWidth,h=t.offsetHeight;
 let ok=false;
 for(const [x,y] of [[r.right+4,r.top],[r.left-w-4,r.top]]){
 if(x<0||x+w>innerWidth||y<0||y+h>innerHeight)continue;
 const points=[[x+1,y+1],[x+w/2,y+h/2],[x+w-1,y+h-1]];
 // Conservative: only use space inside the original text element, outside all its text rectangles.
 const block=p.closest('td,li,p,div,section,article')||p; const pr=block.getBoundingClientRect();if(x<pr.left||x+w>pr.right||y<pr.top||y+h>pr.bottom)continue;
 const range=document.createRange();range.selectNodeContents(block);
 const overlaps=b=>x<b.right&&x+w>b.left&&y<b.bottom&&y+h>b.top;
 if([...range.getClientRects()].some(overlaps)||used.some(overlaps))continue;
 if(points.some(([a,b])=>!([p,block].includes(document.elementFromPoint(a,b)))))continue;
 t.style.left=x+'px';t.style.top=y+'px';used.push({left:x,right:x+w,top:y,bottom:y+h});ok=true;break;
 }
 if(!ok)t.remove();if(used.length>=150)break;
 }
}
function schedule(){if(pending)return;pending=true;requestAnimationFrame(()=>{pending=false;if(dirty&&!walker)scan();render();});}
let timer;
new MutationObserver(()=>{clearTimeout(timer);timer=setTimeout(()=>{walker=null;dirty=true;schedule();},250);}).observe(document.body||document.documentElement,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:['class','style','hidden']});
addEventListener('scroll',schedule,{passive:true,capture:true});addEventListener('resize',schedule,{passive:true});
let tip;
function showAt(x,y){if(!cfg.enabled||cfg.blocked.includes(location.hostname))return;tip?.remove();for(const e of entries){const r=rect(e);if(r&&x>=r.left&&x<=r.right&&y>=r.top&&y<=r.bottom&&value(e)){tip=label(e,r,Math.max(0,Math.min(r.left,innerWidth-110)),Math.max(0,r.top-20));break;}}}
addEventListener('pointerup',e=>showAt(e.clientX,e.clientY),{passive:true});
let hoverTimer;addEventListener('pointermove',e=>{if(e.pointerType!=='mouse')return;clearTimeout(hoverTimer);hoverTimer=setTimeout(()=>showAt(e.clientX,e.clientY),350);},{passive:true});
function save(){set('settings',cfg);dirty=true;walker=null;schedule();}
GM_registerMenuCommand('開關換算',()=>{cfg.enabled=!cfg.enabled;save();});
GM_registerMenuCommand('切換顯示模式',()=>{cfg.mode=({auto:'hover',hover:'minimal',minimal:'auto'})[cfg.mode]||'auto';save();});
GM_registerMenuCommand('設定本站貨幣（USD / JPY 等）',()=>{const c=prompt('本站貨幣代碼，留空清除',cfg.sites[location.hostname]||'');if(c===null)return;if(!c.trim())delete cfg.sites[location.hostname];else if(codes.includes(c.trim().toUpperCase()))cfg.sites[location.hostname]=c.trim().toUpperCase();save();});
GM_registerMenuCommand('本站啟用／停用',()=>{const h=location.hostname;cfg.blocked=cfg.blocked.includes(h)?cfg.blocked.filter(x=>x!==h):[...cfg.blocked,h];save();});
GM_registerMenuCommand('海外手續費 %',()=>{const s=prompt('手續費百分比',cfg.fee);if(s!==null&&Number.isFinite(Number(s))&&Number(s)>=0&&Number(s)<=20){cfg.fee=Number(s);save();}});
GM_registerMenuCommand('更新匯率',()=>refresh(true));
GM_registerMenuCommand('查看匯率日期',()=>alert(cache?.updated||'尚未取得匯率'));
refresh();schedule();
})();
&&(region==='com'||region==='net'||region==='org')?'USD':null);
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
function scan(){
 if(!walker){entries=[];walker=document.createTreeWalker(document.body||document.documentElement,NodeFilter.SHOW_TEXT,{acceptNode(n){
 const p=n.parentElement;
 return !p||!n.data.trim()||p.closest('script,style,noscript,textarea,input,select,option,button,[contenteditable]:not([contenteditable="false"]),svg,canvas,pre,code,[hidden],[aria-hidden="true"]')?NodeFilter.FILTER_REJECT:NodeFilter.FILTER_ACCEPT;
 }});}
 let n,count=0;
 while(count++<1500&&(n=walker.nextNode())){
 re.lastIndex=0;let m;
 while((m=re.exec(n.data))){const c=currency(m[1]||m[4]),v=number(m[2]||m[3]);if(c&&c!=='TWD'&&Number.isFinite(v))entries.push({n,start:m.index,end:m.index+m[0].length,c,v});}
 }
 if(n){requestAnimationFrame(()=>{if(walker)scan();});}else{walker=null;dirty=false;schedule();}
}
function rect(e){try{if(!e.n.isConnected)return null;const r=document.createRange();r.setStart(e.n,e.start);r.setEnd(e.n,e.end);return r.getBoundingClientRect();}catch{return null;}}
function value(e){const rate=cache?.rates?.[e.c];return rate>0?'≈ '+(cfg.mode==='minimal'?'':'NT$')+Math.round(e.v/rate*(1+cfg.fee/100)).toLocaleString('en-US'):null;}
function label(e,r,x,y){const t=document.createElement('span');t.textContent=value(e);t.style.cssText='position:absolute;white-space:nowrap;font:11px/16px system-ui,sans-serif;color:#fff;background:rgba(45,45,45,.85);border-radius:4px;padding:0 4px;pointer-events:none;left:'+x+'px;top:'+y+'px;';layer.append(t);return t;}
function render(){
 layer.replaceChildren();if(!cfg.enabled||cfg.blocked.includes(location.hostname)||!cache?.rates||cfg.mode==='hover')return;
 const used=[];
 for(const e of entries){if(!value(e))continue;const r=rect(e);if(!r||r.width<=0||r.height<=0||r.bottom<0||r.top>innerHeight||r.right<0||r.left>innerWidth)continue;
 const p=e.n.parentElement,style=getComputedStyle(p);if(style.visibility!=='visible'||style.display==='none')continue;
 const t=label(e,r,r.right+4,r.top);const w=t.offsetWidth,h=t.offsetHeight;
 let ok=false;
 for(const [x,y] of [[r.right+4,r.top],[r.left-w-4,r.top]]){
 if(x<0||x+w>innerWidth||y<0||y+h>innerHeight)continue;
 const points=[[x+1,y+1],[x+w/2,y+h/2],[x+w-1,y+h-1]];
 // Conservative: only use space inside the original text element, outside all its text rectangles.
 const pr=p.getBoundingClientRect();if(x<pr.left||x+w>pr.right||y<pr.top||y+h>pr.bottom)continue;
 const range=document.createRange();range.selectNodeContents(p);
 const overlaps=b=>x<b.right&&x+w>b.left&&y<b.bottom&&y+h>b.top;
 if([...range.getClientRects()].some(overlaps)||used.some(overlaps))continue;
 if(points.some(([a,b])=>document.elementFromPoint(a,b)!==p))continue;
 t.style.left=x+'px';t.style.top=y+'px';used.push({left:x,right:x+w,top:y,bottom:y+h});ok=true;break;
 }
 if(!ok)t.remove();if(used.length>=150)break;
 }
}
function schedule(){if(pending)return;pending=true;requestAnimationFrame(()=>{pending=false;if(dirty&&!walker)scan();render();});}
let timer;
new MutationObserver(()=>{clearTimeout(timer);timer=setTimeout(()=>{walker=null;dirty=true;schedule();},250);}).observe(document.body||document.documentElement,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:['class','style','hidden']});
addEventListener('scroll',schedule,{passive:true,capture:true});addEventListener('resize',schedule,{passive:true});
let tip;
function showAt(x,y){if(!cfg.enabled||cfg.blocked.includes(location.hostname))return;tip?.remove();for(const e of entries){const r=rect(e);if(r&&x>=r.left&&x<=r.right&&y>=r.top&&y<=r.bottom&&value(e)){tip=label(e,r,Math.max(0,Math.min(r.left,innerWidth-110)),Math.max(0,r.top-20));break;}}}
addEventListener('pointerup',e=>showAt(e.clientX,e.clientY),{passive:true});
let hoverTimer;addEventListener('pointermove',e=>{if(e.pointerType!=='mouse')return;clearTimeout(hoverTimer);hoverTimer=setTimeout(()=>showAt(e.clientX,e.clientY),350);},{passive:true});
function save(){set('settings',cfg);dirty=true;walker=null;schedule();}
GM_registerMenuCommand('開關換算',()=>{cfg.enabled=!cfg.enabled;save();});
GM_registerMenuCommand('切換顯示模式',()=>{cfg.mode=({auto:'hover',hover:'minimal',minimal:'auto'})[cfg.mode]||'auto';save();});
GM_registerMenuCommand('設定本站貨幣（USD / JPY 等）',()=>{const c=prompt('本站貨幣代碼，留空清除',cfg.sites[location.hostname]||'');if(c===null)return;if(!c.trim())delete cfg.sites[location.hostname];else if(codes.includes(c.trim().toUpperCase()))cfg.sites[location.hostname]=c.trim().toUpperCase();save();});
GM_registerMenuCommand('本站啟用／停用',()=>{const h=location.hostname;cfg.blocked=cfg.blocked.includes(h)?cfg.blocked.filter(x=>x!==h):[...cfg.blocked,h];save();});
GM_registerMenuCommand('海外手續費 %',()=>{const s=prompt('手續費百分比',cfg.fee);if(s!==null&&Number.isFinite(Number(s))&&Number(s)>=0&&Number(s)<=20){cfg.fee=Number(s);save();}});
GM_registerMenuCommand('更新匯率',()=>refresh(true));
GM_registerMenuCommand('查看匯率日期',()=>alert(cache?.updated||'尚未取得匯率'));
refresh();schedule();
})();
