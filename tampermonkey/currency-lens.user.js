// ==UserScript==
// @name         Currency Lens – TWD
// @namespace    https://github.com/jrmzchi
// @version      1.2.0
// @description  外幣換算台幣，依原始網頁排版自然顯示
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
function struck(p){for(let q=p;q&&q!==document.body;q=q.parentElement){if(q.matches('del,s,strike')||getComputedStyle(q).textDecorationLine.includes('line-through'))return true;}return false;}
function scan(){
 if(!walker){entries=[];walker=document.createTreeWalker(document.body||document.documentElement,NodeFilter.SHOW_TEXT,{acceptNode(n){
 const p=n.parentElement;
 return !p||!n.data.trim()||p.closest('[data-currency-lens],script,style,noscript,textarea,input,select,option,button,[contenteditable]:not([contenteditable="false"]),svg,canvas,pre,code,[hidden],[aria-hidden="true"]')?NodeFilter.FILTER_REJECT:NodeFilter.FILTER_ACCEPT;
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
function render(){
 for(const [n,t] of inline){if(!n.isConnected||!cfg.enabled||cfg.blocked.includes(location.hostname)||(!dirty&&!entries.some(e=>e.n===n))){t.remove();inline.delete(n);}}
 if(!cfg.enabled||cfg.blocked.includes(location.hostname)||!cache?.rates)return;
 for(const e of entries){
 const v=value(e),anchor=e.endNode||e.n,p=anchor.parentElement;
 if(!v||!p||!anchor.isConnected||p.closest('a,button,input,select,textarea,[contenteditable]'))continue;
 const r=rect(e);if(!r||r.width<=0||r.height<=0||r.bottom<0||r.top>innerHeight)continue;
 let t=inline.get(e.n);if(t?.isConnected){const b=t.firstElementChild;if(b.textContent!==v)b.textContent=v;continue;}
 if(e.end!==anchor.length)continue;
 // Find the price line, including adjacent crossed-out original price.
 let group=p;
 while(group.parentElement&&group.parentElement!==document.body){
 const up=group.parentElement, st=getComputedStyle(up);
 if(up.matches('a,button,td,li')||/flex|grid/.test(st.display))break;
 const raw=up.textContent.trim();
 const own=group.textContent.trim();
 const remainder=raw.startsWith(own)?raw.slice(own.length).trim():'!';
 if(raw===own||(!remainder.includes('!')&&remainder.length<40&&[...up.querySelectorAll('del,s,strike,span')].some(q=>struck(q)&&q.textContent.trim()===remainder))){group=up; if(!getComputedStyle(group).display.startsWith('inline'))break;}else break;
 }
 t=document.createElement('span');t.dataset.currencyLens='1';
 t.style.cssText='display:block!important;width:100%!important;box-sizing:border-box!important;line-height:1.3!important;margin:4px 0 0!important;white-space:normal!important;text-decoration:none!important;';
 const b=document.createElement('span');b.textContent=v;
 const dark=matchMedia('(prefers-color-scheme: dark)').matches;
 b.style.cssText='display:inline-block!important;font:500 0.72em/1.4 system-ui,sans-serif!important;color:'+(dark?'#cbd5e1':'#475569')+'!important;background:'+(dark?'rgba(148,163,184,.18)':'rgba(100,116,139,.12)')+'!important;border-radius:4px!important;padding:2px 6px!important;white-space:nowrap!important;text-decoration:none!important;';
 t.append(b);
 if(getComputedStyle(group).display.startsWith('inline'))group.after(t);else group.append(t);
 inline.set(e.n,t);
 }
}
function schedule(){if(pending)return;pending=true;requestAnimationFrame(()=>{pending=false;if(dirty&&!walker)scan();render();});}
let timer;
new MutationObserver(()=>{clearTimeout(timer);timer=setTimeout(()=>{walker=null;dirty=true;schedule();},250);}).observe(document.body||document.documentElement,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:['class','style','hidden']});
addEventListener('scroll',schedule,{passive:true,capture:true});addEventListener('resize',schedule,{passive:true});
function save(){for(const t of inline.values())t.remove();inline.clear();set('settings',cfg);dirty=true;walker=null;schedule();}
GM_registerMenuCommand('開關換算',()=>{cfg.enabled=!cfg.enabled;save();});
GM_registerMenuCommand('切換 NT$ 前綴',()=>{cfg.mode=cfg.mode==='minimal'?'auto':'minimal';save();});
GM_registerMenuCommand('設定本站貨幣（USD / JPY 等）',()=>{const c=prompt('本站貨幣代碼，留空清除',cfg.sites[location.hostname]||'');if(c===null)return;if(!c.trim())delete cfg.sites[location.hostname];else if(codes.includes(c.trim().toUpperCase()))cfg.sites[location.hostname]=c.trim().toUpperCase();save();});
GM_registerMenuCommand('本站啟用／停用',()=>{const h=location.hostname;cfg.blocked=cfg.blocked.includes(h)?cfg.blocked.filter(x=>x!==h):[...cfg.blocked,h];save();});
GM_registerMenuCommand('海外手續費 %',()=>{const s=prompt('手續費百分比',cfg.fee);if(s!==null&&Number.isFinite(Number(s))&&Number(s)>=0&&Number(s)<=20){cfg.fee=Number(s);save();}});
GM_registerMenuCommand('更新匯率',()=>refresh(true));
GM_registerMenuCommand('查看匯率日期',()=>alert(cache?.updated||'尚未取得匯率'));
refresh();schedule();
})();
