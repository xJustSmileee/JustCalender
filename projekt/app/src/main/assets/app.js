"use strict";
const NAT=window.JustCalenderNative||null;
const API="https://kgzhgajipjyuberpptdg.supabase.co/rest/v1/rpc/";
// Öffentlicher Schlüssel: darf im Code stehen. Zugriff auf Daten gibt es nur mit dem Familien-Code.
const KEY="sb_publishable_LwnpcbtXKqfTH3PrjupApw_aTY9o203";
const VERSION=document.querySelector('meta[name="app-version"]').content;
const LS="justcalender_";

/* ---------- Helfer ---------- */
const $=s=>document.querySelector(s);
const val=s=>{const e=$(s);return e?e.value.trim():""};
const esc=s=>String(s==null?"":s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,10);
const pad=n=>String(n).padStart(2,"0");
const today=()=>{const d=new Date();return Math.floor(Date.UTC(d.getFullYear(),d.getMonth(),d.getDate())/864e5)};
const iso=n=>new Date(n*864e5).toISOString().slice(0,10);
const num=s=>Math.floor(Date.parse(s+"T00:00:00Z")/864e5);
const wday=n=>(new Date(n*864e5).getUTCDay()+6)%7; // Montag = 0
const okDate=s=>typeof s==="string"&&/^\d{4}-\d\d-\d\d$/.test(s)&&!isNaN(Date.parse(s));
const okTime=s=>typeof s==="string"&&/^([01]\d|2[0-3]):[0-5]\d$/.test(s);
const fmt=(n,o)=>new Date(n*864e5).toLocaleDateString("de-DE",{timeZone:"UTC",...o});
const dShort=n=>fmt(n,{weekday:"short",day:"numeric",month:"short"});
const dLong=n=>{const t=today(),d=fmt(n,{weekday:"long",day:"numeric",month:"long"});return n===t?"Heute, "+d:n===t+1?"Morgen, "+d:n===t-1?"Gestern, "+d:d};
const localMs=(n,t)=>{const d=new Date(n*864e5),p=t.split(":");return new Date(d.getUTCFullYear(),d.getUTCMonth(),d.getUTCDate(),+p[0],+p[1]).getTime()};
const str=(x,m)=>x==null?"":String(x).slice(0,m||200);
const int=(x,lo,hi,d)=>{const n=Math.round(+x);return Number.isFinite(n)?Math.min(hi,Math.max(lo,n)):d};
const ids=x=>Array.isArray(x)?x.filter(i=>typeof i==="string").slice(0,500):[];
const pl=n=>n+(Math.abs(n)===1?" Punkt":" Punkte");
const byName=(a,b)=>a.name.localeCompare(b.name,"de");

const P={
cal:'<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 3v4M16 3v4"/>',
task:'<rect x="3" y="3" width="18" height="18" rx="5"/><path d="M8 12.3l3 3 5-6"/>',
gift:'<rect x="3" y="8" width="18" height="5" rx="1.5"/><path d="M5 13v8h14v-8M12 8v13M12 8c-1.500-4-6-4.500-6-1.800S9 8 12 8zM12 8c1.500-4 6-4.500 6-1.800S15 8 12 8z"/>',
list:'<path d="M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01"/>',
fam:'<circle cx="9" cy="8" r="3.200"/><path d="M3 20c0-3.300 2.700-6 6-6s6 2.700 6 6"/><circle cx="17" cy="9" r="2.500"/><path d="M16 14.200c2.800.1 5 2.500 5 5.800"/>',
plus:'<path d="M12 5v14M5 12h14"/>',left:'<path d="M15 5l-7 7 7 7"/>',right:'<path d="M9 5l7 7-7 7"/>',x:'<path d="M6 6l12 12M18 6L6 18"/>',
neu:'<path d="M20 11a8 8 0 0 0-14.500-3.500L3 10M4 13a8 8 0 0 0 14.500 3.500L21 14M3 4.500V10h5.500M21 19.500V14h-5.500"/>',
cloud:'<path d="M7 18.500h10a4 4 0 0 0 .5-8A6 6 0 0 0 6 10a4.300 4.300 0 0 0 1 8.500z"/>',
edit:'<path d="M4 20h4L19 9l-4-4L4 16z"/>',check:'<path d="M5 12.500l4.500 4.500L19 7"/>',
star:'<path d="M12 3l2.700 5.600 6.100.9-4.400 4.300 1 6.100L12 17l-5.400 2.900 1-6.100-4.400-4.300 6.100-.9z"/>',
lock:'<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
voll:'<path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5"/>',klein:'<path d="M9 4v5H4M20 9h-5V4M15 20v-5h5M4 15h5v5"/>',
trash:'<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>'};
const I=n=>'<svg viewBox="0 0 24 24" aria-hidden="true">'+P[n]+"</svg>";
// Gemaltes Bild aus bilder.js
const B=(n,c)=>`<i class="pic ${c||""}" style="background-image:var(--b-s-${n})" aria-hidden="true"></i>`;
const COLORS=["#d9483b","#d9730d","#b58900","#3f8f3a","#0e8f7e","#1c7ed6","#4b5bd6","#8a4fc7","#c2458f","#6b7280"];
const FACES=["👩","👨","👧","👦","👶","🧑","👵","👴","🦄","🐻","🐱","🐶","🦊","🐸","🦖","🚀","⚽","🌸"];
// Reihenfolge wie in den Bildern aufgaben-1 bis -3. Gespeichert wird immer das Zeichen, gezeigt das gemalte Bild
const TASKS=["🧹","🛏️","🪥","🍽️","🧺","🗑️","📚","🎒","🐕","🌱","🎹","🚿","👕","🧸","🥕","⭐",
  "🧽","🧼","🛁","🚽","🧦","👟","💇","🌙","✏️","📖","🧮","🎨","🐈","🐹","🐟","🔌",
  "🛒","📬","🥪","🥣","💧","🍎","🍳","⚽","🚲","🎸","💊","⏰","📱","🍼","🧩","❤️"];
const tb=e=>{const i=TASKS.indexOf(e||"⭐");return i>=0&&BILD["a-"+i]?`<span class="tb" style="background-image:var(--b-a-${i})"></span>`:esc(e)};
const GIFTS=["🎁","🍦","🎬","🎮","📱","🍕","🏊","🎡","🧸","📖","🍿","🛝","💶","🌙","🎨","🍫"];
const LISTS=["🛒","🧳","📝","🎂","🎄","🔧","💊","🏖️"];
const WD=["Mo","Di","Mi","Do","Fr","Sa","So"];
const REPS=[["n","Nie"],["d","Täglich"],["w","Wöchentlich"],["2w","Alle 2 Wochen"],["m","Monatlich"],["y","Jährlich"]];
const PARTS=[["m","Morgens"],["t","Mittags"],["a","Abends"],["","Jederzeit"]];

/* ---------- Daten ---------- */
// Einträge: m Person, e Termin, t Aufgabe, d erledigt, r Belohnung, z eingelöst, p Extrapunkte, l Liste, i Listeneintrag, c Familieneinstellung, w Warnung an die Eltern
const CLEAN={
  m:o=>({name:str(o.name,40)||"Ohne Namen",emoji:str(o.emoji,16),color:/^#[0-9a-f]{6}$/i.test(o.color)?o.color:COLORS[9],role:o.role==="k"?"k":"p"}),
  e:o=>okDate(o.date)?{title:str(o.title)||"Termin",date:o.date,end:okDate(o.end)&&o.end>o.date?o.end:"",allDay:!!o.allDay||!okTime(o.start),start:okTime(o.start)?o.start:"",stop:okTime(o.stop)?o.stop:"",who:ids(o.who),rep:REPS.some(r=>r[0]===o.rep)?o.rep:"n",until:okDate(o.until)?o.until:"",ex:Array.isArray(o.ex)?o.ex.filter(okDate):[],rem:int(o.rem,-1,20160,-1),place:str(o.place),note:str(o.note,4000)}:null,
  t:o=>({title:str(o.title)||"Aufgabe",emoji:str(o.emoji,16),who:ids(o.who),pts:int(o.pts,0,1000,0),date:okDate(o.date)?o.date:"",days:Array.isArray(o.days)?o.days.filter(d=>Number.isInteger(d)&&d>=0&&d<7):[],from:okDate(o.from)?o.from:"",part:PARTS.some(p=>p[0]===o.part)?o.part:""}),
  d:o=>okDate(o.day)?{task:str(o.task,80),who:str(o.who,80),day:o.day,pts:int(o.pts,0,1000,0),title:str(o.title),emoji:str(o.emoji,16)}:null,
  r:o=>({title:str(o.title)||"Belohnung",emoji:str(o.emoji,16),cost:int(o.cost,1,100000,1)}),
  z:o=>({who:str(o.who,80),title:str(o.title),emoji:str(o.emoji,16),cost:int(o.cost,0,100000,0),t:int(o.t,0,9e15,0)}),
  p:o=>({who:str(o.who,80),pts:int(o.pts,-100000,100000,0),note:str(o.note),t:int(o.t,0,9e15,0)}),
  l:o=>({name:str(o.name,80)||"Liste",emoji:str(o.emoji,16),who:ids(o.who)}),
  i:o=>({list:str(o.list,80),text:str(o.text,300),done:!!o.done,t:int(o.t,0,9e15,0)}),
  c:o=>({pin:/^\d{4}$/.test(o.pin)?o.pin:"",may:Object.fromEntries(["task","cal","list","gift"].map(k=>[k,!!(o.may&&o.may[k]===true)])),just:Object.fromEntries(["task","cal","list","gift"].map(k=>[k,ids(o.just&&o.just[k])]))}),
  w:o=>({text:str(o.text,300),t:int(o.t,0,9e15,0)})
};
function clean(o){
  if(!o||typeof o!=="object"||typeof o.id!=="string"||!/^[\w-]{1,80}$/.test(o.id)||!Object.prototype.hasOwnProperty.call(CLEAN,o.k))return null;
  const h={id:o.id,k:o.k,u:int(o.u,0,9e15,0)};
  if(o.x)return{...h,x:true};
  const b=CLEAN[o.k](o);
  return b?{...h,...b}:null;
}
// Designs: Name, Grundfarbe hell, Grundfarbe dunkel (wie in index.html)
const LOOKS={std:["Standard","#f5efea","#081b20"],meer:["Meer","#e6f5fb","#02213b"],nord:["Nordsee","#e8f1f6","#11202c"],stern:["Sterne & Mond","#f2edfb","#151039"]};
const fresh=()=>({v:2,me:"",fam:null,seq:0,items:{},dirty:{},local:false,wait:false,theme:"dark",ask:false,gone:false,sortI:"alt",sortL:"az",tries:[],seen:[],aufg:"liste",full:false,look:"std",navweg:false});
function cleanState(d){
  const s=fresh();if(!d||typeof d!=="object"||d.demo)return s; // Beispieldaten aus Version 1.0 verwerfen
  for(const o of Object.values(d.items||{})){const c=clean(o);if(c)s.items[c.id]=c}
  for(const id in d.dirty||{})if(s.items[id])s.dirty[id]=1;
  s.me=str(d.me,80);s.seq=int(d.seq,0,9e15,0);s.local=!!d.local;s.wait=!!d.wait;s.ask=!!d.ask;s.gone=!!d.gone;s.sortI=["alt","neu","az","za"].includes(d.sortI)?d.sortI:"alt";s.sortL=["az","za","offen"].includes(d.sortL)?d.sortL:"az";s.tries=Array.isArray(d.tries)?d.tries.filter(Number.isFinite).slice(-10):[];s.seen=ids(d.seen);s.aufg=d.aufg==="raster"?"raster":"liste";s.full=!!d.full;s.navweg=!!d.navweg;s.look=Object.keys(LOOKS).includes(d.look)?d.look:"std";
  // Bis Version 1.1 war "auto" voreingestellt, seitdem ist es dunkel
  s.theme=["auto","light","dark"].includes(d.theme)&&!(d.v===1&&d.theme==="auto")?d.theme:"dark";
  if(d.fam&&typeof d.fam.code==="string")s.fam={code:str(d.fam.code,20),name:str(d.fam.name,60)};
  return s;
}
let S;
function load(){try{const t=NAT?NAT.load("daten"):localStorage.getItem(LS+"daten");S=cleanState(t?JSON.parse(t):null)}catch(e){S=fresh()}}
function save(){
  try{const t=JSON.stringify(S);if(NAT&&NAT.saveLater)NAT.saveLater("daten",t);else if(NAT){if(!NAT.save("daten",t))throw 0}else localStorage.setItem(LS+"daten",t)}
  catch(e){jcSaveFailed()}
}
window.jcSaveFailed=()=>toast("Speichern fehlgeschlagen. Bitte Speicherplatz prüfen.");
const all=k=>Object.values(S.items).filter(i=>i.k===k&&!i.x);
const get=id=>{const i=S.items[id];return i&&!i.x?i:null};
function put(...list){
  for(const o of list){
    const alt=S.items[o.id],c=clean({...o,u:Math.max(Date.now(),(alt?alt.u:0)+1)});
    if(c){S.items[c.id]=c;S.dirty[c.id]=1}
  }
  save();render();syncSoon();alarms();
}
const del=(...x)=>put(...x.filter(id=>S.items[id]).map(id=>({id,k:S.items[id].k,x:true})));
const members=()=>all("m").sort((a,b)=>a.role===b.role?byName(a,b):a.role==="p"?-1:1);
const kids=()=>members().filter(m=>m.role==="k");
const points=id=>all("d").reduce((s,d)=>s+(d.who===id?d.pts:0),0)+all("p").reduce((s,d)=>s+(d.who===id?d.pts:0),0)-all("z").reduce((s,d)=>s+(d.who===id?d.cost:0),0);
// Auf dem Handy eines Kindes ist nur sichtbar, was das Kind selbst oder die ganze Familie betrifft
const kidMe=()=>{const m=S.me&&get(S.me);return m&&m.role==="k"?m:null};
const mine=o=>{const k=kidMe();return !k||!o.who.length||o.who.includes(k.id)};
const myKids=()=>{const k=kidMe();return k?[k]:kids()};
const pin=()=>{const c=get("cfg");return c?c.pin:""};

/* ---------- Kalender-Logik ---------- */
// Liefert den Starttag des Vorkommens, das auf Tag n fällt, sonst null
function occ(e,n){
  const s=num(e.date),len=e.end?Math.min(60,num(e.end)-s):0,a=new Date(s*864e5);
  for(let k=n;k>=n-len&&k>=s;k--){
    if(e.until&&k>num(e.until))continue;
    const b=new Date(k*864e5),g=k-s;
    const hit=g===0||e.rep==="d"||e.rep==="w"&&g%7===0||e.rep==="2w"&&g%14===0||
      e.rep==="m"&&sameDay(a,b)||e.rep==="y"&&a.getUTCMonth()===b.getUTCMonth()&&sameDay(a,b);
    if(hit&&!e.ex.includes(iso(k)))return k;
  }
  return null;
}
// Der 31. fällt in kurzen Monaten auf den letzten Tag
function sameDay(a,b){const last=new Date(Date.UTC(b.getUTCFullYear(),b.getUTCMonth()+1,0)).getUTCDate();return b.getUTCDate()===Math.min(a.getUTCDate(),last)}
function eventsOn(n,who){
  return all("e").filter(mine).filter(e=>!who||!e.who.length||e.who.includes(who)).map(e=>({e,k:occ(e,n)})).filter(o=>o.k!==null)
    .sort((a,b)=>(a.e.allDay?0:1)-(b.e.allDay?0:1)||a.e.start.localeCompare(b.e.start)||a.e.title.localeCompare(b.e.title));
}
const tasksOn=(kid,n)=>all("t").filter(t=>t.who.includes(kid)&&(t.date?num(t.date)===n:t.days.includes(wday(n))&&(!t.from||num(t.from)<=n)));
const doneId=(t,kid,n)=>"d_"+t+"_"+kid+"_"+iso(n);

/* ---------- Abgleich zwischen den Handys ---------- */
const wait={};let rq=0;
window.jcNet=(id,st,txt)=>{const f=wait[id];if(f){delete wait[id];f(st,txt)}};
function rpc(fn,body){
  const b=JSON.stringify(body);
  const read=(st,txt)=>{let j=null;try{j=JSON.parse(txt)}catch(e){}if(st>=200&&st<300)return j;throw new Error(j&&j.message==="unbekannt"?"unbekannt":"netz")};
  if(NAT)return new Promise((ok,no)=>{const id=++rq;wait[id]=(st,txt)=>{try{ok(read(st,txt))}catch(e){no(e)}};NAT.net(id,fn,b)});
  return fetch(API+fn,{method:"POST",headers:{apikey:KEY,"Content-Type":"application/json"},body:b}).then(async r=>read(r.status,await r.text()));
}
// Wann zuletzt nachgefragt wurde und wann hier zuletzt etwas los war
let gefragt=0,aktiv=Date.now();
let syncing=false,net="ok",syncT=0,lastFull=0,stale=false;
const syncSoon=()=>{clearTimeout(syncT);if(S.fam)syncT=setTimeout(sync,300)};
async function sync(){
  if(!S.fam||syncing)return;
  syncing=true;gefragt=Date.now();
  const fam=S.fam,full=Date.now()-lastFull>6e5;let cur=full?0:S.seq,changed=false,ok=false,gesendet=false;
  try{
    for(let n=0;n<200;n++){
      const send=Object.keys(S.dirty).slice(0,200).map(id=>S.items[id]).filter(Boolean);
      const r=await rpc("jc_sync",{p_code:fam.code,p_since:cur,p_items:send});
      if(S.fam!==fam)return;
      if(!r||!Array.isArray(r.items))throw new Error("netz");
      if(send.length)gesendet=true;
      for(const o of send)if(S.items[o.id]===o)delete S.dirty[o.id];
      for(const roh of r.items){
        const o=clean(roh);if(!o)continue;
        const l=S.items[o.id];
        if(l&&l.u>=o.u)continue;
        S.items[o.id]=o;delete S.dirty[o.id];changed=true;
      }
      cur=int(r.seq,0,9e15,cur);
      if(r.name&&r.name!==fam.name){fam.name=str(r.name,60);changed=true}
      if(!r.more&&!Object.keys(S.dirty).length)break;
    }
    if(S.wait){S.wait=false;changed=true}if(S.gone){S.gone=false;changed=true}
    // Meistens gibt es nichts Neues, dann muss auch nichts gespeichert werden
    const neues=changed||gesendet||cur!==S.seq;S.seq=cur;if(full)lastFull=Date.now();ok=true;
    if(neues){aktiv=Date.now();save();warnings();watch()}
  }catch(e){
    if(e.message==="unbekannt"&&S.fam===fam&&!S.gone){S.gone=true;S.wait=false;changed=true;save()}
  }finally{
    syncing=false;
    const neu=ok?"ok":"off",status=neu!==net;net=neu;
    if(changed){alarms();refresh()}else if(status)refresh();
  }
}
// Neu zeichnen, ohne jemanden beim Tippen zu stören
function refresh(){
  const a=document.activeElement;
  if(!$("#ov").hidden||a&&/INPUT|TEXTAREA|SELECT/.test(a.tagName))stale=true;else render();
}
// Offene App: alle 3 Sekunden nachfragen, nach 10 ruhigen Minuten alle 8, ohne Verbindung alle 15
const pause=()=>net==="off"?15e3:Date.now()-aktiv>6e5?8e3:3e3;
document.addEventListener("pointerdown",()=>aktiv=Date.now(),true);
setInterval(()=>{if(!document.hidden&&!S.gone&&Date.now()-gefragt>=pause()-200)sync()},1000);
setInterval(()=>{if(stale)refresh()},5000);
// Um 0 Uhr springt die offene App auf den neuen Tag. Wer gerade einen anderen Tag ansieht, bleibt dort
function neuerTag(){
  const t=today();if(t===lastDay)return;
  const ruhig=Date.now()-aktiv>6e4,a=document.activeElement;
  if(ruhig||day===lastDay)day=t;
  if(ruhig||sel===lastDay&&(!mon||mon.join()===monat(lastDay).join())){sel=t;mon=null}
  lastDay=t;
  if(ruhig&&a&&a.tagName==="SELECT")a.blur();
  alarms();refresh();
}
const monat=n=>{const d=new Date(n*864e5);return [d.getUTCFullYear(),d.getUTCMonth()]};
setInterval(()=>{if(!document.hidden)neuerTag()},1000);
document.addEventListener("visibilitychange",()=>{if(!document.hidden){neuerTag();aktiv=Date.now();refresh();sync()}else if(Object.keys(S.dirty).length&&!S.gone)sync()}); // Beim Verlassen noch schnell abschicken

/* ---------- Erinnerungen ---------- */
let alT=0;
function alarms(){
  if(!NAT)return;
  clearTimeout(alT);
  alT=setTimeout(()=>{
    const now=Date.now(),out=[],t0=today();
    for(let n=t0;n<=t0+21;n++)for(const {e,k} of eventsOn(n,S.me)){
      if(e.rem<0||k!==n)continue;
      const t=localMs(n,e.allDay?"08:00":e.start)-e.rem*6e4;
      if(t>now)out.push({t,title:e.title,text:dShort(n)+(e.allDay?"":", "+e.start+" Uhr")+(e.place?" · "+e.place:"")});
    }
    NAT.alarms(JSON.stringify(out.sort((a,b)=>a.t-b.t).slice(0,50)));
  },500);
}
window.jcRemDenied=()=>toast("Für Erinnerungen bitte Benachrichtigungen in den Handy-Einstellungen erlauben.");

/* ---------- Oberfläche ---------- */
let tab="cal",mode="month",filter="",lastDay=today(),sel=today(),mon=null,day=today(),kid="",openList="",updReady=false;
const TABS=[["cal","Kalender","cal"],["task","Aufgaben","task"],["gift","Punkte","gift"],["list","Listen","list"],["fam","Familie","fam"]];
const av=(m,c)=>`<span class="av ${c||""}" style="--c:${m.color}">${esc(m.emoji||m.name.slice(0,1))}</span>`;
const people=w=>w.map(get).filter(Boolean);
const empty=(e,t)=>`<div class="empty"><div class="e">${e}</div>${t}</div>`;
let toastT=0;
function toast(t){const e=$("#toast");e.textContent=t;e.hidden=false;clearTimeout(toastT);toastT=setTimeout(()=>e.hidden=true,3500)}
// Tablet quer: gleiche Grenze wie in index.html
const quer=matchMedia("(min-width:960px) and (min-height:560px) and (orientation:landscape)");
quer.addEventListener("change",()=>refresh());
// Vollbild: die App blendet die Leisten des Geräts aus. Im Browser übernimmt das der Browser.
const kannVoll=()=>NAT?!!NAT.full:document.fullscreenEnabled;
const istVoll=()=>NAT?S.full:!!document.fullscreenElement;
document.addEventListener("fullscreenchange",()=>refresh());
const geraet=()=>(kannVoll()?`<button class="item" data-a="full" role="switch" aria-checked="${istVoll()}"><span class="grow"><span class="b">Vollbild</span><br><span class="sm dim">Blendet Uhrzeit und Leisten des Geräts aus</span></span><span class="sw ${istVoll()?"on":""}"></span></button>`:"")+
  (NAT&&NAT.widget?`<button class="item" data-a="widget" data-id="task">${B("task","m")}<span class="grow"><span class="b">Widget für Aufgaben</span><br><span class="sm dim">Auf den Startbildschirm legen</span></span>${I("plus")}</button><button class="item" data-a="widget" data-id="cal">${B("cal","m")}<span class="grow"><span class="b">Widget für Termine</span><br><span class="sm dim">Auf den Startbildschirm legen</span></span>${I("plus")}</button>`:"")+
  (NAT&&!NAT.terminwache?`<div class="item"><span class="sm dim">Damit du auch an Termine erinnert wirst, die andere eintragen, während die App geschlossen ist, installiere bitte einmal die neue APK.</span></div>`:"");
function head(t,mehr){
  const s=S.fam?Object.keys(S.dirty).length&&net==="ok"?["busy","Wird übertragen"]:net==="ok"?["ok","Alles abgeglichen"]:["off","Keine Verbindung"]:null;
  return `<div class="head">${B(TABS.find(x=>x[0]===tab)[2],"m")}<div class="${tab==="cal"?"ttl":"grow"}"><h1>${t}</h1>${s?`<button class="sub sync ${s[0]}" data-a="sync" aria-label="${s[1]}">${I("cloud")}<span>${esc(S.fam.name)}</span></button>`:""}</div>${tab==="cal"?`<div class="spr"><span id="spr">${esc(spruch())}</span></div><button class="sprb" data-a="spr" aria-label="Neuer Spruch">${I("neu")}</button>`:""}${mehr||""}${kannVoll()?`<button class="ic vb" data-a="full" aria-label="${istVoll()?"Vollbild beenden":"Vollbild"}">${I(istVoll()?"klein":"voll")}</button>`:""}</div>`+
  (S.gone?`<div class="box" style="margin-bottom:1rem"><p class="b">Diese Familie gibt es nicht mehr.</p><p class="sm dim" style="margin-top:.3rem">Sie wurde gelöscht, deshalb wird nichts mehr abgeglichen.${kidMe()?"":" Du kannst sie mit den Daten von diesem Handy neu anlegen. Die anderen Handys treten dann mit dem neuen Code bei."}</p><div class="btns">${kidMe()?"":`<button class="btn p" data-a="renew">Neu anlegen</button>`}<button class="btn" data-a="leave">Verlassen</button></div></div>`:"")+
  (!pin()&&isParent()&&kids().length?`<div class="banner"><span class="grow sm">Lege eine Eltern-PIN fest, damit Kinder nichts verändern können.</span><button class="btn s p" data-a="safe">Festlegen</button></div>`:"")+
  (updReady?`<div class="banner"><span class="grow sm">Eine neue Version ist da.</span><button class="btn s p" data-a="applyUpd">Jetzt laden</button></div>`:"");
}
// Familiensprüche: erst kommen alle einmal dran, bevor sich einer wiederholt
let spr="",sprT=0,stapel=[];
function spruch(neu){
  if(neu||!spr||Date.now()-sprT>=3e5){
    if(!stapel.length){stapel=SPRUECHE.filter(x=>x!==spr);for(let i=stapel.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[stapel[i],stapel[j]]=[stapel[j],stapel[i]]}}
    spr=stapel.pop();sprT=Date.now();
    const e=$("#spr");if(e)e.textContent=spr;
  }
  return spr;
}
setInterval(()=>{if(!document.hidden)spruch()},5000);
const ready=()=>S.fam||S.local;
function render(){
  stale=false;
  if(!ready()){$("#nav").hidden=true;$("#app").innerHTML=welcome();return}
  if(S.wait){$("#nav").hidden=true;$("#app").innerHTML=`<div class="hero">${B("sonne","xl")}<h1>Daten werden geladen</h1><p class="dim" style="margin:.4rem 0 1rem">${esc(S.fam.name)}</p></div><button class="btn" data-a="sync">Erneut versuchen</button>`;return}
  if(!members().length){$("#nav").hidden=true;$("#app").innerHTML=firstMember();return}
  if(S.me&&!get(S.me))S.me="";
  $("#nav").hidden=false;
  $("#nav div").innerHTML=TABS.map(t=>`<button class="${tab===t[0]?"on":""}" data-a="tab" data-id="${t[0]}">${B(t[2])}${t[1]}</button>`).join("");
  const seit=$(".raster")?$(".raster").scrollLeft:0;
  $("#app").innerHTML={cal:vCal,task:vTask,gift:vGift,list:vList,fam:vFam}[tab]();
  if(seit&&$(".raster"))$(".raster").scrollLeft=seit;
}
function welcome(){return `<div class="hero"><img class="fam" src="${BILD.familie}" alt=""><h1>JustCalender</h1><p class="dim" style="margin-top:.4rem">Termine, Aufgaben und Belohnungen für die ganze Familie</p></div>
<div class="btns" style="flex-direction:column"><button class="btn p" data-a="newFam">Neue Familie anlegen</button><button class="btn" data-a="joinFam">Mit Familien-Code beitreten</button></div>`}
function firstMember(){return `<div class="hero">${B("fam","xl")}<h1>Wer gehört dazu?</h1><p class="dim" style="margin-top:.4rem">Fang mit dir selbst an. Weitere Personen kannst du danach unter „Familie“ hinzufügen.</p></div><button class="btn p" data-a="editM">Erste Person anlegen</button>`}

/* Kalender */
const who=()=>`<div class="chips"><button class="chip ${filter?"":"on"}" data-a="filter" data-id="">Alle</button>${members().map(m=>`<button class="chip pc ${filter===m.id?"on":""}" style="--c:${m.color}" data-a="filter" data-id="${m.id}">${av(m)}${esc(m.name)}</button>`).join("")}</div>`;
const evColor=e=>{const p=people(e.who);return p.length?p[0].color:"var(--main)"};
function evRow({e,k},n){
  const p=people(e.who),multi=e.end?`Tag ${n-k+1} von ${num(e.end)-num(e.date)+1}`:"";
  return `<button class="ev" data-a="editE" data-id="${e.id}" data-n="${k}"><span class="bar" style="--c:${evColor(e)}"></span><span class="tm">${e.allDay?"ganz-<br>tägig":e.start+(e.stop?"<br>"+e.stop:"")}</span><span class="grow"><span class="t">${esc(e.title)}</span>${multi||e.place?`<br><span class="sm dim">${esc([multi,e.place].filter(Boolean).join(" · "))}</span>`:""}</span><span class="stack">${p.map(m=>av(m,"s")).join("")}</span></button>`;
}
function vCal(){
  if(filter&&(kidMe()||!get(filter)))filter="";
  let h=head("Kalender")+`<p class="von">Mit Liebe gemacht von Laura, der besten Nichte der Welt</p><div class="tools"><div class="chips"><button class="chip ${mode==="month"?"on":""}" data-a="mode" data-id="month">Monat</button><button class="chip ${mode==="list"?"on":""}" data-a="mode" data-id="list">Nächste 30 Tage</button></div>`+(kidMe()?"":who())+"</div>";
  if(mode==="month"){
    if(!mon){mon=monat(sel)}
    const first=Date.UTC(mon[0],mon[1],1)/864e5,start=first-wday(first),t=today();
    h+=`<div class="cal2"><div><div class="mhead"><button class="ic" data-a="mon" data-id="-1" aria-label="Vorheriger Monat">${I("left")}</button><h2>${fmt(first,{month:"long",year:"numeric"})}</h2><button class="ic" data-a="mon" data-id="1" aria-label="Nächster Monat">${I("right")}</button></div><div class="grid" id="grid">${WD.map(d=>`<div class="wd">${d}</div>`).join("")}`;
    const last=Date.UTC(mon[0],mon[1]+1,0)/864e5,cells=Math.ceil((last-start+1)/7)*7;
    for(let i=0;i<cells;i++){
      const n=start+i,d=new Date(n*864e5),ev=eventsOn(n,filter),show=ev.length>3?ev.slice(0,2):ev;
      h+=`<button class="day ${d.getUTCMonth()!==mon[1]?"out":""} ${wday(n)>4?"we":""} ${n===t?"td":""} ${n===sel?"sel":""}" data-a="day" data-id="${n}" aria-label="${esc(dLong(n)+(ev.length?": "+ev.map(o=>o.e.title).join(", "):""))}"><span>${d.getUTCDate()}</span>${show.map(o=>`<i class="${ev.length>2?"one":""}" style="--c:${evColor(o.e)}">${esc(o.e.title)}</i>`).join("")}${ev.length>show.length?`<small>+${ev.length-show.length} mehr</small>`:""}</button>`;
    }
    const ev=eventsOn(sel,filter);
    h+=`</div></div><div class="tag"><div class="row" style="margin-top:1.200rem"><h2 class="grow" style="margin:0">${dLong(sel)}</h2>${sel!==t?`<button class="btn s" data-a="day" data-id="${t}">Heute</button>`:""}</div><div class="list" style="margin-top:.6rem">${ev.length?ev.map(o=>evRow(o,sel)).join(""):empty(B("sonne"),"Keine Termine")}</div></div></div>`;
  }else{
    let any=false;
    for(let n=today();n<today()+30;n++){const ev=eventsOn(n,filter);if(!ev.length)continue;any=true;h+=`<div class="agd ${n===today()?"td":""}">${dLong(n)}</div><div class="list">${ev.map(o=>evRow(o,n)).join("")}</div>`}
    if(!any)h+=`<div class="box">${empty(B("sonne"),"In den nächsten 30 Tagen steht nichts an")}</div>`;
  }
  return h+`<button class="fab" data-a="editE" aria-label="Termin hinzufügen">${I("plus")}</button>`;
}

/* Aufgaben */
function vTask(){
  const ks=myKids();
  const raster=quer.matches&&S.aufg==="raster";
  const tage=`<div class="mhead"><button class="ic" data-a="tday" data-id="-1" aria-label="Tag zurück">${I("left")}</button><h2>${dLong(day)}</h2><button class="ic" data-a="tday" data-id="1" aria-label="Tag vor">${I("right")}</button></div>`;
  // Tablet quer: alles in einer schmalen Zeile, damit mehr Aufgaben zu sehen sind
  let h=head("Aufgaben",quer.matches&&ks.length?`<div class="eng">${tage}</div><div class="chips um"><button class="chip ${raster?"":"on"}" data-a="aufg" data-id="liste">Liste</button><button class="chip ${raster?"on":""}" data-a="aufg" data-id="raster">Raster</button></div>`:"")+(quer.matches&&ks.length?"":tage);
  if(!ks.length)return h+`<div class="box">${empty(B("task"),"Lege zuerst ein Kind an, dann kannst du Aufgaben verteilen.")}<button class="btn p" data-a="editM" data-role="k">Kind anlegen</button></div>`;
  const kopf=(k,ts)=>{const dn=ts.filter(t=>get(doneId(t.id,k.id,day))).length;return `<div class="kh">${av(k)}<div class="grow"><div class="b">${esc(k.name)}</div>${ts.length?`<div class="xs dim">${dn} von ${ts.length} erledigt</div><div class="prog"><i style="width:${dn/ts.length*100}%"></i></div>`:""}</div><span class="pts">${B("star")}${points(k.id)}</span></div>`};
  if(raster)h+=vRaster(ks,kopf);else{
  h+=`<div class="kids">`;
  for(const k of ks){
    const ts=tasksOn(k.id,day);
    h+=`<div class="kid" style="--c:${k.color}">${kopf(k,ts)}`;
    if(!ts.length)h+=`<div class="empty sm">Heute frei</div>`.replace("Heute frei",day===today()?"Heute keine Aufgaben":"Keine Aufgaben an diesem Tag");
    for(const p of PARTS){
      const g=ts.filter(t=>t.part===p[0]);if(!g.length)continue;
      h+=`<div class="part">${p[1]}</div>`+g.map(t=>{const d=get(doneId(t.id,k.id,day));return `<div class="task ${d?"done":""}"><button class="row grow" data-a="editT" data-id="${t.id}"><span class="em">${tb(t.emoji)}</span><span class="grow"><span class="t b">${esc(t.title)}</span><br><span class="xs dim">${pl(t.pts)}</span></span></button><button class="chk" data-a="done" data-id="${t.id}" data-kid="${k.id}" aria-label="${d?"Nicht erledigt":"Erledigt"}">${I("check")}</button></div>`}).join("");
    }
    h+="</div>";
  }
  h+="</div>";
  }
  return h+(kidMe()?"":`<button class="btn" data-a="allT">Alle Aufgaben verwalten</button>`)+`<button class="fab" data-a="editT" aria-label="Aufgabe hinzufügen">${I("plus")}</button>`;
}

// Raster: Kinder nebeneinander, Tageszeiten untereinander, jede Aufgabe als große Kachel
function vRaster(ks,kopf){
  const all=ks.map(k=>tasksOn(k.id,day)),teile=PARTS.filter(p=>all.some(ts=>ts.some(t=>t.part===p[0])));
  return `<div class="raster" style="--n:${ks.length}">${ks.map((k,i)=>`<div class="rk" style="--c:${k.color}">${kopf(k,all[i])}</div>`).join("")}`+
    (teile.length?teile.map(p=>`<div class="rt">${p[1]}</div>`+ks.map((k,i)=>`<div class="rz">${all[i].filter(t=>t.part===p[0]).map(t=>{const d=get(doneId(t.id,k.id,day));return `<button class="kachel ${d?"done":""}" data-a="done" data-id="${t.id}" data-kid="${k.id}" aria-pressed="${!!d}" aria-label="${esc(t.title+", "+k.name+(d?", erledigt":", offen"))}"><span class="em">${tb(t.emoji)}</span><span class="t">${esc(t.title)}</span><span class="xs dim">${pl(t.pts)}</span><span class="hk">${I("check")}</span></button>`}).join("")}</div>`).join("")).join(""):`<div class="box re">${empty(B("sonne"),day===today()?"Heute keine Aufgaben":"Keine Aufgaben an diesem Tag")}</div>`)+"</div>";
}

/* Punkte und Belohnungen */
function vGift(){
  const ks=myKids();let h=head("Punkte & Belohnungen");
  if(!ks.length)return h+`<div class="box">${empty(B("gift"),"Lege zuerst ein Kind an, dann kann es Punkte sammeln.")}<button class="btn p" data-a="editM" data-role="k">Kind anlegen</button></div>`;
  if(!ks.some(k=>k.id===kid))kid=ks.some(k=>k.id===S.me)?S.me:ks[0].id;
  const k=get(kid),pt=points(kid);
  h+=(kidMe()?"":`<div class="chips">${ks.map(m=>`<button class="chip pc ${kid===m.id?"on":""}" style="--c:${m.color}" data-a="kid" data-id="${m.id}">${av(m)}${esc(m.name)}</button>`).join("")}</div>`)+`<div class="zwei"><div>
  <div class="box row">${av(k,"l")}<div class="grow"><div class="big">${pt}</div><div class="dim sm">Punkte zum Einlösen</div></div><button class="btn s" data-a="bonus">Punkte ändern</button></div>
  <h2>Belohnungen</h2>`;
  const rs=all("r").sort((a,b)=>a.cost-b.cost);
  h+=rs.length?`<div class="rw">${rs.map(r=>`<div class="rcard"><button data-a="editR" data-id="${r.id}" style="text-align:center"><div class="em">${esc(r.emoji||"🎁")}</div><div class="b">${esc(r.title)}</div></button><span class="pts">${B("star")}${r.cost}</span><button class="btn ${pt>=r.cost?"p":""}" data-a="redeem" data-id="${r.id}" ${pt>=r.cost?"":"disabled"}>${pt>=r.cost?"Einlösen":"Noch "+(r.cost-pt)}</button></div>`).join("")}</div>`:`<div class="box">${empty(B("gift"),"Noch keine Belohnungen. Was wünscht sich "+esc(k.name)+"?")}</div>`;
  const hist=[...all("d").filter(d=>d.who===kid&&d.pts).map(d=>({t:num(d.day)*864e5,n:num(d.day),a:d.pts,b:1,e:d.emoji,s:d.title})),...all("p").filter(d=>d.who===kid).map(d=>({t:d.t,n:tNum(d.t),a:d.pts,e:d.pts<0?"➖":"✨",s:d.note||"Extrapunkte",id:d.id})),...all("z").filter(d=>d.who===kid).map(d=>({t:d.t,n:tNum(d.t),a:-d.cost,e:d.emoji,s:d.title,id:d.id}))].sort((a,b)=>b.n-a.n||b.t-a.t).slice(0,30);
  h+="</div><div>";
  if(hist.length)h+=`<h2>Verlauf</h2><div class="list hist">${hist.map(x=>`<${x.id?`button data-a="undo" data-id="${x.id}"`:"div"} class="item"><span>${x.b?tb(x.e):esc(x.e||"⭐")}</span><span class="grow">${esc(x.s)}<br><span class="xs dim">${dShort(x.n)}</span></span><span class="${x.a<0?"minus":"plus"}">${x.a>0?"+":""}${x.a}</span></${x.id?"button":"div"}>`).join("")}</div>`;
  return h+`</div></div><button class="fab" data-a="editR" aria-label="Belohnung hinzufügen">${I("plus")}</button>`;
}
const tNum=t=>{const d=new Date(t);return Math.floor(Date.UTC(d.getFullYear(),d.getMonth(),d.getDate())/864e5)};

/* Listen */
// Die Sortierung gilt nur auf diesem Handy. Erledigtes steht immer unten.
const abc=(a,b)=>a.localeCompare(b,"de",{numeric:true,sensitivity:"base"});
const SORT={alt:(a,b)=>a.t-b.t,neu:(a,b)=>b.t-a.t,az:(a,b)=>abc(a.text,b.text)||a.t-b.t,za:(a,b)=>abc(b.text,a.text)||a.t-b.t};
const entries=l=>all("i").filter(i=>i.list===l).sort((a,b)=>a.done-b.done||SORT[S.sortI](a,b));
const nOpen=l=>entries(l.id).filter(i=>!i.done).length;
const sortBar=(k,o)=>`<label class="sort"><span>Sortieren</span><select id="sort" data-s="${k}">${o.map(x=>`<option value="${x[0]}" ${S[k]===x[0]?"selected":""}>${x[1]}</option>`).join("")}</select></label>`;
function vList(){
  let l=openList&&get(openList);if(l&&!mine(l))l=null;
  if(!l){
    openList="";const ls=all("l").filter(mine).sort((a,b)=>S.sortL==="za"?abc(b.name,a.name):S.sortL==="offen"?nOpen(b)-nOpen(a)||abc(a.name,b.name):abc(a.name,b.name));
    return head("Listen")+(ls.length>1?sortBar("sortL",[["az","Von A bis Z"],["za","Von Z bis A"],["offen","Am meisten offen"]]):"")+(ls.length?`<div class="list karten">${ls.map(x=>{const e=entries(x.id),o=e.filter(i=>!i.done).length;return `<button class="item" data-a="openL" data-id="${x.id}"><span style="font-size:1.500rem">${esc(x.emoji||"📝")}</span><span class="grow"><span class="b">${esc(x.name)}</span><br><span class="sm dim">${e.length?o?o+" offen":"Alles erledigt":"Leer"}</span></span><span class="stack">${people(x.who).map(m=>av(m,"s")).join("")}</span>${I("right")}</button>`}).join("")}</div>`:`<div class="box">${empty(B("korb"),"Noch keine Listen")}</div>`)+`<button class="fab" data-a="editL" aria-label="Liste hinzufügen">${I("plus")}</button>`;
  }
  const e=entries(l.id);
  return `<div class="head"><button class="ic" data-a="closeL" aria-label="Zurück">${I("left")}</button><h1 class="grow">${esc(l.emoji)} ${esc(l.name)}</h1><button class="ic" data-a="editL" data-id="${l.id}" aria-label="Liste bearbeiten">${I("edit")}</button></div>
  <form class="add" data-f="addI" style="margin:0 0 .8rem"><input id="iText" maxlength="300" placeholder="Hinzufügen …" autocomplete="off" enterkeyhint="done"><button class="btn p" aria-label="Hinzufügen">${I("plus")}</button></form>
  ${e.length>1?sortBar("sortI",[["az","Von A bis Z"],["za","Von Z bis A"],["neu","Neueste zuerst"],["alt","Älteste zuerst"]]):""}${e.length?`<div class="list">${e.map(i=>`<div class="li ${i.done?"done":""}"><button class="row grow" data-a="tick" data-id="${i.id}"><span class="box2">${I("check")}</span><span class="t grow">${esc(i.text)}</span></button><button class="ic dim" data-a="delI" data-id="${i.id}" aria-label="Löschen">${I("x")}</button></div>`).join("")}</div>`:`<div class="box">${empty(B("list"),"Schreib oben etwas auf die Liste")}</div>`}
  ${e.some(i=>i.done)?`<button class="btn" style="margin-top:1rem" data-a="clearL">Erledigte entfernen</button>`:""}`;
}

/* Familie */
const code=()=>S.fam.code.replace(/(.{4})(?=.)/g,"$1-");
function vFam(){
  const me=S.me&&get(S.me);
  if(kidMe())return head("Familie")+`<div class="box row">${av(me,"l")}<div class="grow"><div class="b">${esc(me.name)}</div><div class="sm dim">${pl(points(me.id))}</div></div></div>
  <h2>Für Eltern</h2><div class="list">${lookItem()}<button class="item" data-a="safe">${B("lock","m")}<span class="grow b">Kindersicherung</span></button><button class="item" data-a="pickMe"><span class="grow b">Wer benutzt dieses Handy?</span></button>${geraet()}${NAT?`<button class="item" data-a="checkUpd"><span class="grow b">Nach neuer Version suchen</span></button>`:""}<button class="item" data-a="leave" style="color:var(--bad)"><span class="grow b">Familie auf diesem Gerät verlassen</span></button></div>
  <p class="dim xs" style="text-align:center;margin-top:1rem">JustCalender ${esc(VERSION)}</p>`;
  return head("Familie")+`<div class="zwei"><div><h2 class="nurbreit">Personen</h2><div class="list">${members().map(m=>`<button class="item" data-a="editM" data-id="${m.id}">${av(m)}<span class="grow"><span class="b">${esc(m.name)}</span><br><span class="sm dim">${m.role==="k"?"Kind · "+pl(points(m.id)):"Elternteil"}</span></span>${I("edit")}</button>`).join("")}<button class="item b" style="color:var(--main)" data-a="editM">${I("plus")}Person hinzufügen</button></div>
  <h2>Gemeinsam nutzen</h2>${S.fam?`<div class="box"><p class="sm dim" style="margin-bottom:.6rem">Mit diesem Code treten andere Handys bei. Gib ihn nur deiner Familie, denn wer ihn hat, sieht und ändert alles.</p>${locked()?`<div class="btns"><button class="btn" data-a="showCode">${I("lock")}Code zeigen</button></div>`:`<div class="code">${esc(code())}</div><div class="btns"><button class="btn p" data-a="share">Code teilen</button><button class="btn" data-a="renameF">Name ändern</button></div>`}</div>`:`<div class="box"><p class="sm dim">Zurzeit liegen alle Daten nur auf diesem Handy.</p><div class="btns"><button class="btn p" data-a="newFam">Familie anlegen</button><button class="btn" data-a="joinFam">Beitreten</button></div></div>`}
  </div><div><h2>Dieses Gerät</h2><div class="list"><button class="item" data-a="pickMe"><span class="grow"><span class="b">Wer benutzt es?</span><br><span class="sm dim">Erinnerungen kommen nur für eigene Termine und Termine der ganzen Familie</span></span>${me?av(me):`<span class="dim">Alle</span>`}</button>
  <button class="item" data-a="safe">${B("lock","m")}<span class="grow"><span class="b">Kindersicherung</span><br><span class="sm dim">Was Kinder dürfen, Eltern-PIN und Warnungen</span></span><span class="dim">${pin()?"An":"Aus"}</span></button>
  ${lookItem()}<div class="item"><span class="grow b">Hell oder dunkel</span><select id="theme" style="width:auto" aria-label="Hell oder dunkel">${[["dark","Dunkel"],["light","Hell"],["auto","Wie Handy"]].map(t=>`<option value="${t[0]}" ${S.theme===t[0]?"selected":""}>${t[1]}</option>`).join("")}</select></div>${geraet()}</div>
  <h2>Daten</h2><div class="list"><button class="item" data-a="backup"><span class="grow b">Sicherung speichern</span></button><button class="item" data-a="restore"><span class="grow b">Sicherung laden</span></button>${NAT?`<button class="item" data-a="checkUpd"><span class="grow b">Nach neuer Version suchen</span></button>`:""}<button class="item" data-a="leave" style="color:var(--bad)"><span class="grow b">${S.fam?"Familie auf diesem Gerät verlassen":"Alle Daten löschen"}</span></button></div></div></div>
  <p class="dim xs" style="text-align:center;margin-top:1rem">JustCalender ${esc(VERSION)}</p>`;
}

const lookItem=()=>`<button class="item" data-a="looks"><span class="grow"><span class="b">Design</span><br><span class="sm dim">${esc(LOOKS[S.look][0])}</span></span>${I("right")}</button>`;
/* ---------- Fenster ---------- */
function lookSheet(){
  const d=isDark();
  sheet("Design wählen",`<div class="looks">${Object.entries(LOOKS).map(([k,l])=>{const g=bilderVon(k,d);return `<button class="look ${S.look===k?"on":""}" data-a="look" data-id="${k}" aria-pressed="${S.look===k}" style="--lb:${l[d?2:1]};--lt:${d?"#fff":"#1d2a2c"};--ll:${g.tl};--lr:${g.tr};--lu:${g.tu}"><i></i><b>${esc(l[0])}</b>${S.look===k?I("check"):""}</button>`}).join("")}</div><p class="sm dim" style="margin-top:.8rem">Das Design gilt nur auf diesem Gerät. Auf jedem Gerät kann ein anderes eingestellt sein.</p>`);
}
let pickOk=false;
function pickSheet(ok){pickOk=ok||!locked();sheet("Wer benutzt dieses Handy?",`<p class="sm dim" style="margin-bottom:.8rem">Auf Handys von Kindern und auf gemeinsamen Geräten braucht jede Änderung die Eltern-PIN.</p><div class="list">${members().map(m=>`<button class="item" data-a="me" data-id="${m.id}">${av(m)}<span class="grow"><span class="b">${esc(m.name)}</span><br><span class="sm dim">${m.role==="k"?"Kind":"Elternteil"}</span></span>${S.me===m.id?I("check"):""}</button>`).join("")}<button class="item" data-a="me" data-id=""><span class="grow b">Gemeinsames Gerät</span>${S.me?"":I("check")}</button></div>`)}
function safeSheet(){
  if(!pin())return newPin(safeSheet);
  const sw=(on,a,t,k)=>`<button class="item" data-a="${a}" data-k="${k||""}" role="switch" aria-checked="${!!on}"><span class="grow b">${t}</span><span class="sw ${on?"on":""}"></span></button>`,ws=isParent()?all("w").sort((a,b)=>b.t-a.t).slice(0,5):[];
  sheet("Kindersicherung",`<p class="sm dim">Kinder sehen auf ihrem Handy nur, was für sie oder die ganze Familie ist. Aufgaben abhaken, Haken entfernen, anlegen, ändern oder löschen geht nur mit PIN. Tippe an, wer noch etwas ohne PIN darf:</p>${MAY.map(([k,t])=>{const none=!may()[k]&&!just(k).some(get);return `${lab(t)}<div class="chips w"><button class="chip ${none?"on":""}" data-a="perm" data-k="${k}" data-id="none" aria-pressed="${none}">Niemand</button><button class="chip ${may()[k]?"on":""}" data-a="perm" data-k="${k}" data-id="" aria-pressed="${!!may()[k]}">Alle</button>${kids().map(m=>{const on=!may()[k]&&just(k).includes(m.id);return `<button class="chip pc ${on?"on":""}" style="--c:${m.color}" data-a="perm" data-k="${k}" data-id="${m.id}" aria-pressed="${on}">${av(m)}${esc(m.name)}</button>`}).join("")}</div>`}).join("")}
  ${isParent()?`${lab("Dieses Handy")}<div class="list">${sw(S.ask,"askHere","Auch hier nach der PIN fragen")}</div>`:""}
  ${isParent()?`<div class="btns"><button class="btn" data-a="setPin">PIN ändern</button></div>`:""}
  ${isParent()?`${lab("Warnungen")}<p class="sm dim">Wird die PIN mehr als 5-mal in 10 Minuten falsch eingegeben, bekommen Eltern eine Nachricht. Das Kind sieht davon nichts.</p>${NAT&&!NAT.watch?`<p class="sm" style="margin-top:.5rem">Damit die Warnung auch bei geschlossener App kommt, installiere bitte einmal die neue APK.</p>`:""}${ws.length?`<div class="list" style="margin-top:.6rem">${ws.map(w=>`<div class="item sm"><span class="grow">${dShort(tNum(w.t))}: ${esc(w.text)}</span></div>`).join("")}</div>`:""}`:""}`);
}
let F=null; // Zustand des offenen Formulars
function sheet(title,body){const y=$(".sheet")?$(".sheet").scrollTop:0,g=$(".emo.gr"),gy=g?g.scrollTop:0,o=$("#ov");o.innerHTML=`<div class="sheet" role="dialog" aria-label="${esc(title)}"><div class="sh"><h2>${esc(title)}</h2><button class="ic" data-a="close" aria-label="Schließen">${I("x")}</button></div>${body}</div>`;o.hidden=false;document.body.classList.add("lock");$(".sheet").scrollTop=y;if($(".emo.gr"))$(".emo.gr").scrollTop=gy}
function close(){$("#ov").hidden=true;$("#ov").innerHTML="";document.body.classList.remove("lock");F=null;if(stale)render()}
let yes=null;
function ask(title,text,btn,fn,danger){yes=fn;sheet(title,`<p>${text}</p><div class="btns"><button class="btn" data-a="close">Abbrechen</button><button class="btn ${danger?"d":"p"}" data-a="yes">${btn}</button></div>`)}
const lab=t=>`<div class="lab">${t}</div>`;
const emos=(set,cur)=>`<div class="emo ${set===TASKS?"gr":""}">${set.map(e=>`<button type="button" class="${cur===e?"on":""}" data-a="fs" data-k="emoji" data-val="${e}" aria-label="${e}">${set===TASKS?tb(e):e}</button>`).join("")}</div>`;
const pick=(k,opts,cur)=>`<div class="chips w">${opts.map(o=>`<button type="button" class="chip ${cur===o[0]?"on":""}" data-a="fs" data-k="${k}" data-val="${o[0]}">${o[1]}</button>`).join("")}</div>`;
const whoPick=ms=>`<div class="chips w">${ms.map(m=>`<button type="button" class="chip pc ${F.who.includes(m.id)?"on":""}" style="--c:${m.color}" data-a="fw" data-id="${m.id}">${av(m)}${esc(m.name)}</button>`).join("")}</div>`;
const inp=(k,t,a)=>`<input data-k="${k}" type="${t}" value="${esc(F[k])}" ${a||""}>`;
const opts=(k,list)=>`<select data-k="${k}">${list.map(o=>`<option value="${o[0]}" ${String(F[k])===String(o[0])?"selected":""}>${o[1]}</option>`).join("")}</select>`;
const foot=(delA)=>`<div class="btns">${F.id&&delA?`<button type="button" class="btn d" data-a="${delA}">Löschen</button>`:""}<button class="btn p">Speichern</button></div></form>`;
const DRAW={
  e(){
    const rem=F.allDay?[[-1,"Keine"],[0,"Am Tag um 8 Uhr"],[1440,"Am Tag davor um 8 Uhr"]]:[[-1,"Keine"],[0,"Zum Beginn"],[10,"10 Minuten vorher"],[30,"30 Minuten vorher"],[60,"1 Stunde vorher"],[120,"2 Stunden vorher"],[1440,"1 Tag vorher"]];
    if(!rem.some(r=>r[0]===+F.rem))F.rem=-1;
    sheet(F.id?"Termin bearbeiten":"Neuer Termin",`<form data-f="e">${lab("Titel")}${inp("title","text",'maxlength="200" placeholder="z. B. Zahnarzt"')}${lab("Für wen? (niemand ausgewählt = ganze Familie)")}${whoPick(members())}
    <button type="button" class="tg" data-a="ft" data-k="allDay"><span class="grow b">Ganztägig</span><span class="sw ${F.allDay?"on":""}"></span></button>
    <div class="two"><div>${lab("Datum")}${inp("date","date","required")}</div><div>${lab("Bis (mehrere Tage)")}${inp("end","date")}</div>${F.allDay?"":`<div>${lab("Beginn")}${inp("start","time","required")}</div><div>${lab("Ende")}${inp("stop","time")}</div>`}</div>
    <div class="two"><div>${lab("Wiederholen")}${opts("rep",REPS)}</div><div>${F.rep!=="n"?lab("Letzter Tag (freiwillig)")+inp("until","date"):""}</div></div>
    ${lab("Erinnerung")}${opts("rem",rem)}${lab("Ort")}${inp("place","text",'maxlength="200"')}${lab("Notiz")}<textarea data-k="note" maxlength="4000">${esc(F.note)}</textarea>${foot("delE")}`);
  },
  t(){sheet(F.id?"Aufgabe bearbeiten":"Neue Aufgabe",`<form data-f="t">${lab("Aufgabe")}${inp("title","text",'maxlength="200" placeholder="z. B. Zimmer aufräumen"')}${lab("Symbol")}${emos(TASKS,F.emoji)}${lab("Für wen?")}${whoPick(kids())}${lab("Punkte")}${inp("pts","number",'min="0" max="1000" inputmode="numeric"')}${lab("Wann?")}${pick("once",[["0","Regelmäßig"],["1","Einmalig"]],F.once)}
    ${F.once==="1"?inp("date","date","required"):`<div class="chips w">${WD.map((d,i)=>`<button type="button" class="chip ${F.days.includes(i)?"on":""}" data-a="fd" data-id="${i}">${d}</button>`).join("")}</div>`}${lab("Tageszeit")}${pick("part",PARTS,F.part)}${foot("delT")}`)},
  r(){sheet(F.id?"Belohnung bearbeiten":"Neue Belohnung",`<form data-f="r">${lab("Belohnung")}${inp("title","text",'maxlength="200" placeholder="z. B. Eis essen gehen"')}${lab("Symbol")}${emos(GIFTS,F.emoji)}${lab("Kostet Punkte")}${inp("cost","number",'min="1" max="100000" inputmode="numeric" required')}${foot("delR")}`)},
  m(){sheet(F.id?"Person bearbeiten":"Neue Person",`<form data-f="m">${lab("Name")}${inp("name","text",'maxlength="40"')}${lab("Rolle")}${pick("role",[["p","Elternteil"],["k","Kind"]],F.role)}${lab("Bild")}${emos(FACES,F.emoji)}${lab("Farbe")}<div class="cols">${COLORS.map((c,i)=>`<button type="button" class="${F.color===c?"on":""}" style="--c:${c}" data-a="fs" data-k="color" data-val="${c}" aria-label="Farbe ${i+1}"></button>`).join("")}</div>${foot("delM")}`)},
  l(){sheet(F.id?"Liste bearbeiten":"Neue Liste",`<form data-f="l">${lab("Name")}${inp("name","text",'maxlength="80" placeholder="z. B. Einkauf"')}${lab("Symbol")}${emos(LISTS,F.emoji)}${lab("Für wen? (niemand ausgewählt = ganze Familie)")}${whoPick(members())}<p class="sm dim" style="margin-top:.5rem">Kinder sehen auf ihrem Handy nur Listen, die für sie oder die ganze Familie sind.</p>${foot("delL")}`)},
  p(){sheet("Punkte ändern",`<form data-f="p">${pick("sign",[["1","Dazugeben"],["-1","Abziehen"]],F.sign)}${lab("Wie viele Punkte?")}${inp("pts","number",'min="1" max="100000" inputmode="numeric" required')}${lab("Wofür?")}${inp("note","text",'maxlength="200"')}${foot()}`)},
  nf(){sheet("Neue Familie",`<form data-f="nf">${lab("Name der Familie")}${inp("name","text",'maxlength="60" placeholder="z. B. Familie Sommer"')}${pin()?"":`<div class="two"><div>${lab("Eltern-PIN (4 Ziffern)")}${inp("p1","text",PINA)}</div><div>${lab("PIN wiederholen")}${inp("p2","text",PINA)}</div></div><p class="sm dim" style="margin-top:.5rem">Damit schützt du die App vor Änderungen durch Kinder. Verrate sie ihnen nicht.</p>`}<p class="sm dim" style="margin-top:.8rem">Die Daten werden auf einem Server in Frankfurt gespeichert, damit alle Handys sie sehen.</p>${busyBtn("Anlegen")}</form>`)},
  jf(){sheet("Familie beitreten",`<form data-f="jf">${lab("Familien-Code")}${inp("code","text",'maxlength="20" autocapitalize="characters" autocomplete="off" placeholder="XXXX-XXXX-XXXX"')}<p class="sm dim" style="margin-top:.8rem">Den Code findet ihr auf dem ersten Handy unter „Familie“.</p>${busyBtn("Beitreten")}</form>`)},
  rf(){sheet("Name der Familie",`<form data-f="rf">${lab("Name")}${inp("name","text",'maxlength="60"')}${busyBtn("Speichern")}</form>`)}
};
const PINA='class="geheim" inputmode="numeric" maxlength="4" autocomplete="off"';
const busyBtn=t=>`<div class="btns"><button class="btn p" ${F.busy?"disabled":""}>${F.busy?"Einen Moment …":t}</button></div>`;
function form(kind,o){F={kind,...o};DRAW[kind]()}
const redraw=()=>DRAW[F.kind]();

/* ---------- Kindersicherung ---------- */
// Gesperrt sind Handys von Kindern und gemeinsame Geräte. Eltern-Handys nur, wenn sie es selbst einschalten.
const MAY=[["cal","Termine eintragen und ändern"],["list","Listen bearbeiten"],["gift","Belohnungen einlösen"]];
// Aufgaben abhaken, Haken entfernen, anlegen, ändern und löschen geht für Kinder nie ohne PIN.
// may gilt für alle Kinder und gemeinsame Geräte, just nur für einzelne Kinder
const may=()=>{const c=get("cfg");return c?c.may:{}};
const just=k=>{const c=get("cfg");return c&&c.just&&c.just[k]||[]};
const isParent=()=>{const m=S.me&&get(S.me);return !!m&&m.role==="p"};
// Solange noch niemand angelegt ist, gibt es nichts zu schützen
const locked=()=>members().length>0&&(!!kidMe()||!!pin()&&(!isParent()||S.ask));
const can=p=>!locked()||!!may()[p]||!!kidMe()&&just(p).includes(S.me);
const setCfg=ch=>put({id:"cfg",k:"c",pin:pin(),may:may(),just:(get("cfg")||{}).just,...ch});
// Jede PIN-Eingabe gilt nur für die eine Aktion
function guard(fn){if(!locked())return fn();if(!pin())return toast("Gesperrt. Zuerst muss auf einem Eltern-Handy eine Eltern-PIN festgelegt werden.");pinPad("Eltern-PIN eingeben",p=>{if(p!==pin()){wrong();toast("Falsche PIN");return false}S.tries=[];save();close();fn();return true})}
const allow=(p,fn)=>can(p)?fn():guard(fn);
// Mehr als 5 falsche Eingaben in 10 Minuten: Eltern werden gewarnt, hier ist davon nichts zu sehen
function wrong(){
  const now=Date.now();S.tries=S.tries.filter(t=>t<=now&&now-t<6e5);S.tries.push(now);
  if(S.tries.length<=5)return save();
  S.tries=[];const m=S.me&&get(S.me),d=new Date(now);
  put({id:uid(),k:"w",t:now,text:(m?"Auf dem Handy von "+m.name:"Auf einem gemeinsamen Gerät")+" wurde um "+pad(d.getHours())+":"+pad(d.getMinutes())+" Uhr mehrmals eine falsche Eltern-PIN eingegeben."});
}
// Eltern-Handys: neue Warnungen melden und im Hintergrund weiter danach schauen
function warnings(){
  if(!isParent())return;
  const neu=all("w").filter(w=>!S.seen.includes(w.id));if(!neu.length)return;
  S.seen=all("w").map(w=>w.id);save();
  for(const w of neu)if(NAT&&NAT.warn)NAT.warn(w.id,w.text);else toast(w.text);
}
function watch(){if(NAT&&NAT.watch)NAT.watch(S.fam&&isParent()?JSON.stringify({code:S.fam.code,seq:S.seq}):"")}
function newPin(fn){if(!isParent())return toast("Die Eltern-PIN kann nur auf einem Eltern-Handy festgelegt werden.");pinPad("Neue Eltern-PIN (4 Ziffern)",a=>{pinPad("PIN wiederholen",b=>{if(a!==b){toast("Die PINs sind verschieden.");return false}close();setCfg({pin:a});toast("PIN gespeichert");if(fn)fn();return true});return true})}
let PINF=null;
function pinPad(title,fn){PINF={title,fn,v:""};drawPin()}
function drawPin(){sheet(PINF.title,`<div style="text-align:center">${B("lock","xl")}</div><div class="pin">${[0,1,2,3].map(i=>`<i class="${i<PINF.v.length?"f":""}"></i>`).join("")}</div><div class="keys">${[1,2,3,4,5,6,7,8,9].map(n=>`<button data-a="key" data-id="${n}">${n}</button>`).join("")}<span></span><button data-a="key" data-id="0">0</button><button data-a="key" data-id="x" aria-label="Zurück">⌫</button></div>`)}

/* ---------- Aktionen ---------- */
function wipe(){const {theme:t,aufg,full,look,navweg}=S;S=fresh();Object.assign(S,{theme:t,aufg,full,look,navweg});lastFull=0;net="ok";filter=kid=openList="";tab="cal"}
const A={
  close,yes(){const f=yes;close();f()},
  tab(d){tab=d.id;openList="";if(tab==="task")day=today();render();scrollTo(0,0)},
  sync(){lastFull=0;sync().then(()=>toast(S.gone?"Diese Familie gibt es nicht mehr.":net==="ok"?"Alles ist auf dem neuesten Stand.":"Keine Verbindung. Änderungen werden später übertragen."))},
  spr(){spruch(true)},
  looks(){guard(lookSheet)},look(d){if(!LOOKS[d.id])return;S.look=d.id;save();theme();render();lookSheet()},
  aufg(d){S.aufg=d.id;save();render()},
  leiste(){leiste(false)},
  full(){
    if(NAT){S.full=!S.full;NAT.full(S.full);save();render();toast(S.full?"Vollbild an. Vom Rand wischen zeigt die Leisten kurz.":"Vollbild aus.")}
    else(document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen()).catch(()=>toast("Vollbild geht hier nicht."));
  },
  widget(d){if(!NAT.widget(d.id))sheet("Widget hinzufügen",`<p>So geht es auf diesem Gerät:</p><p style="margin-top:.6rem">1. Auf dem Startbildschirm lange auf eine freie Stelle drücken.<br>2. „Widgets“ antippen.<br>3. JustCalender suchen und das Widget auf den Startbildschirm ziehen.</p>`)},
  mode(d){mode=d.id;render()},filter(d){filter=d.id;render()},
  day(d){sel=+d.id;mon=null;render()},
  mon(d){const x=new Date(Date.UTC(mon[0],mon[1]+ +d.id,1));mon=[x.getUTCFullYear(),x.getUTCMonth()];render()},
  tday(d){day+= +d.id;render()},kid(d){kid=d.id;render()},
  fs(d){F[d.k]=d.val;redraw()},ft(d){F[d.k]=!F[d.k];if(F.kind==="e"&&!F.allDay&&!F.start)F.start="09:00";redraw()},
  fw(d){F.who=F.who.includes(d.id)?F.who.filter(x=>x!==d.id):[...F.who,d.id];redraw()},
  fd(d){const n=+d.id;F.days=F.days.includes(n)?F.days.filter(x=>x!==n):[...F.days,n].sort();redraw()},
  editE(d){
    const e=d.id&&get(d.id);if(!e||can("cal"))return allow("cal",()=>A.openE(d));
    const p=people(e.who),zeit=e.allDay?"Ganztägig":e.start+(e.stop?" bis "+e.stop:"")+" Uhr";
    sheet(e.title,`<p class="b">${dLong(+d.n)}</p><p>${zeit}</p>${e.place?`<p style="margin-top:.6rem">📍 ${esc(e.place)}</p>`:""}${e.note?`<p class="pre" style="margin-top:.6rem">${esc(e.note)}</p>`:""}<p class="dim" style="margin-top:.6rem">${p.length?esc(p.map(m=>m.name).join(", ")):"Ganze Familie"}</p><div class="btns"><button class="btn" data-a="askE" data-id="${e.id}" data-n="${+d.n}">${I("lock")}Ändern</button></div>`);
  },
  askE(d){guard(()=>A.openE(d))},
  openE(d){const e=d.id&&get(d.id);form("e",e?{...e,occN:+d.n}:{title:"",date:iso(mode==="month"?sel:today()),end:"",allDay:false,start:"09:00",stop:"",who:filter?[filter]:kidMe()?[S.me]:[],rep:"n",until:"",ex:[],rem:-1,place:"",note:""})},
  delE(){
    const e=get(F.id),n=F.occN;if(!e)return close();
    if(e.rep==="n")return ask("Termin löschen?",esc(e.title),"Löschen",()=>del(e.id),true);
    sheet("Termin löschen?",`<p>„${esc(e.title)}“ wiederholt sich.</p><div class="btns" style="flex-direction:column"><button class="btn" data-a="delOne" data-id="${e.id}" data-n="${n}">Nur am ${dShort(n)}</button><button class="btn d" data-a="delAll" data-id="${e.id}">Alle Wiederholungen</button></div>`);
  },
  delOne(d){const e=get(d.id);close();if(e)put({...e,ex:[...e.ex,iso(+d.n)]})},delAll(d){close();del(d.id)},
  editT(d){guard(()=>{
    if(!kids().length)return toast("Lege zuerst unter „Familie“ ein Kind an.");
    const t=d.id&&get(d.id);form("t",t?{...t,once:t.date?"1":"0",date:t.date||iso(day),days:t.days}:{title:"",emoji:"⭐",who:kids().length===1?[kids()[0].id]:[],pts:5,once:"0",date:iso(day),days:[0,1,2,3,4,5,6],part:"",from:iso(Math.min(day,today()))})})},
  delT(){const id=F.id;ask("Aufgabe löschen?","Bereits gesammelte Punkte bleiben erhalten.","Löschen",()=>del(id),true)},
  allT(){const ts=all("t").sort((a,b)=>a.title.localeCompare(b.title,"de"));sheet("Alle Aufgaben",ts.length?`<div class="list">${ts.map(t=>`<button class="item" data-a="editT" data-id="${t.id}"><span class="em">${tb(t.emoji)}</span><span class="grow"><span class="b">${esc(t.title)}</span><br><span class="sm dim">${pl(t.pts)} · ${t.date?dShort(num(t.date)):t.days.length===7?"Täglich":t.days.map(i=>WD[i]).join(", ")}</span></span><span class="stack">${people(t.who).map(m=>av(m,"s")).join("")}</span></button>`).join("")}</div>`:empty(B("task"),"Noch keine Aufgaben"))},
  done(d){
    const t=get(d.id),id=doneId(d.id,d.kid,day);if(!t)return;
    if(day>today())return toast("Dieser Tag kommt erst noch.");
    const undo=()=>del(id),mark=()=>{put({id,k:"d",task:t.id,who:d.kid,day:iso(day),pts:t.pts,title:t.title,emoji:t.emoji});if(t.pts)toast("Super! +"+pl(t.pts))};
    guard(get(id)?undo:mark);
  },
  editR(d){guard(()=>{const r=d.id&&get(d.id);form("r",r?{...r}:{title:"",emoji:"🎁",cost:50})})},
  delR(){const id=F.id;ask("Belohnung löschen?","Bereits eingelöste Belohnungen bleiben im Verlauf.","Löschen",()=>del(id),true)},
  redeem(d){const r=get(d.id),k=get(kid);if(!r||!k)return;(S.me&&S.me!==k.id?guard:f=>allow("gift",f))(()=>ask("Einlösen?",`${esc(k.name)} bekommt „${esc(r.title)}“ für ${pl(r.cost)}.`,"Einlösen",()=>{if(points(k.id)<r.cost)return toast("Dafür reichen die Punkte nicht mehr.");put({id:uid(),k:"z",who:k.id,title:r.title,emoji:r.emoji,cost:r.cost,t:Date.now()});toast("Viel Spaß, "+k.name+"! 🎉")}))},
  bonus(){guard(()=>form("p",{sign:"1",pts:5,note:""}))},
  undo(d){guard(()=>ask("Eintrag zurücknehmen?","Die Punkte werden entsprechend angepasst.","Zurücknehmen",()=>del(d.id),true))},
  openL(d){openList=d.id;render();scrollTo(0,0)},closeL(){openList="";render()},
  editL(d){allow("list",()=>{const l=d.id&&get(d.id);form("l",l?{...l,who:l.who.filter(get)}:{name:"",emoji:"🛒",who:kidMe()?[S.me]:[]})})},
  delL(){const id=F.id;ask("Liste löschen?","Alle Einträge darauf werden mitgelöscht.","Löschen",()=>{openList="";del(id,...entries(id).map(i=>i.id))},true)},
  tick(d){allow("list",()=>{const i=get(d.id);if(i)put({...i,done:!i.done})})},delI(d){allow("list",()=>del(d.id))},
  clearL(){allow("list",()=>del(...entries(openList).filter(i=>i.done).map(i=>i.id)))},
  editM(d){guard(()=>{const m=d.id&&get(d.id),used=members().map(x=>x.color);form("m",m?{...m}:{name:"",emoji:d.role==="k"?"👧":"👩",role:d.role||"p",color:COLORS.find(c=>!used.includes(c))||COLORS[0]})})},
  delM(){const m=get(F.id);if(members().length<2)return toast("Mindestens eine Person muss bleiben.");
    ask("Person entfernen?",`${esc(m.name)} wird aus Terminen und Aufgaben entfernt. Aufgaben und Termine nur für diese Person werden gelöscht.`,"Entfernen",()=>{
      const ch=[{id:m.id,k:"m",x:true}];
      for(const o of [...all("e"),...all("t")])if(o.who.includes(m.id)){const w=o.who.filter(x=>x!==m.id);ch.push(w.length?{...o,who:w}:{id:o.id,k:o.k,x:true})}
      for(const o of all("l"))if(o.who.includes(m.id)&&o.who.length>1)ch.push({...o,who:o.who.filter(x=>x!==m.id)});
      put(...ch)},true)},
  pickMe(){if(S.me)guard(()=>pickSheet(true));else pickSheet(false)},
  me(d){
    const m=d.id&&get(d.id),set=()=>{S.me=d.id;filter=openList=kid="";S.seen=all("w").map(w=>w.id);save();close();render();alarms();watch()};
    if(m&&m.role==="k"){if(!pin())return newPin(set);return set()}
    if(pickOk)set();else guard(set);
  },
  setPin(){guard(()=>newPin())},
  safe(){guard(safeSheet)},
  perm(d){
    const alle=!!may()[d.k],l=just(d.k).filter(get),neu=!d.id||d.id==="none"?[]:alle?[d.id]:l.includes(d.id)?l.filter(x=>x!==d.id):[...l,d.id];
    setCfg({may:{...may(),[d.k]:!d.id&&!alle},just:{...(get("cfg")||{}).just,[d.k]:neu}});safeSheet();
  },
  askHere(){S.ask=!S.ask;save();safeSheet()},
  showCode(){guard(()=>sheet("Familien-Code",`<div class="code">${esc(code())}</div><div class="btns"><button class="btn p" data-a="shareNow">Code teilen</button></div>`))},
  key(d){
    if(d.id==="x")PINF.v=PINF.v.slice(0,-1);else if(PINF.v.length<4)PINF.v+=d.id;
    if(PINF.v.length<4)return drawPin();
    const p=PINF;if(!p.fn(p.v)&&PINF===p){p.v="";drawPin()}
  },
  newFam(){form("nf",{name:"",p1:"",p2:""})},joinFam(){form("jf",{code:""})},renameF(){guard(()=>form("rf",{name:S.fam.name}))},
  share(){guard(A.shareNow)},
  shareNow(){const t="Komm in unsere Familie bei JustCalender! Unser Familien-Code: "+code();if(NAT)NAT.share(t);else if(navigator.clipboard)navigator.clipboard.writeText(t).then(()=>toast("Code kopiert"),()=>toast("Bitte den Code abschreiben."))},
  backup(){guard(A.backupNow)},
  backupNow(){
    const n="JustCalender-"+iso(today())+".json",t=JSON.stringify({app:"JustCalender",items:Object.values(S.items).filter(i=>!i.x&&i.k!=="c"&&i.k!=="w")});
    if(NAT){const p=NAT.backup(n,t);return toast(p?"Gespeichert: "+p:"Sicherung fehlgeschlagen")}
    const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([t],{type:"application/json"}));a.download=n;a.click()},
  restore(){guard(()=>$("#file").click())},
  renew(){guard(()=>A.newFam())},
  leave(){(S.gone&&!pin()?f=>f():guard)(()=>{const offen=S.fam&&Object.keys(S.dirty).length;ask(S.fam?"Familie verlassen?":"Alle Daten löschen?",S.gone?"Alle Daten dieser Familie verschwinden von diesem Handy. Das geht nicht rückgängig.":S.fam?(offen?"Achtung: Einige Änderungen sind noch nicht übertragen und gehen verloren. ":"")+"Die Daten verschwinden nur von diesem Handy. Zum Zurückkommen brauchst du den Code "+esc(code())+".":"Alles auf diesem Handy wird gelöscht. Das geht nicht rückgängig.",S.fam?"Verlassen":"Löschen",()=>{wipe();save();render();alarms()},true)})},
  checkUpd(){toast("Suche läuft …");NAT.checkUpdate()},applyUpd(){NAT.applyUpdate()}
};
const SAVE={
  e(){if(!F.title.trim())return toast("Bitte einen Titel eintragen.");if(!okDate(F.date))return toast("Bitte ein Datum wählen.");
    if(!F.allDay&&!okTime(F.start))return toast("Bitte einen Beginn wählen.");
    if(F.end&&F.end<F.date)return toast("Das Ende liegt vor dem Beginn.");
    if(F.until&&F.until<F.date)return toast("Der letzte Tag liegt vor dem ersten.");
    if(!F.allDay&&F.stop&&F.stop<F.start&&!(F.end>F.date))return toast("Die Endzeit liegt vor dem Beginn.");
    fin("e")},
  t(){if(!F.title.trim())return toast("Bitte die Aufgabe benennen.");if(!F.who.length)return toast("Bitte mindestens ein Kind auswählen.");
    if(F.once==="1"){if(!okDate(F.date))return toast("Bitte ein Datum wählen.");F.days=[]}else{if(!F.days.length)return toast("Bitte mindestens einen Wochentag auswählen.");F.date=""}fin("t")},
  r(){if(!F.title.trim())return toast("Bitte die Belohnung benennen.");if(!(+F.cost>0))return toast("Bitte die Punkte eintragen.");fin("r")},
  m(){if(!F.name.trim())return toast("Bitte einen Namen eintragen.");const first=!members().length;fin("m");if(first&&!S.me){S.me=members()[0].id;save();render();watch()}},
  l(){if(!F.name.trim())return toast("Bitte einen Namen eintragen.");const neu=!F.id,id=fin("l");if(neu){openList=id;render()}},
  p(){if(!(+F.pts>0))return toast("Bitte die Punkte eintragen.");const o={id:uid(),k:"p",who:kid,pts:F.pts*F.sign,note:F.note.trim(),t:Date.now()};close();put(o)},
  addI(){const t=val("#iText");if(!t)return;const frei=can("list");allow("list",()=>{put({id:uid(),k:"i",list:openList,text:t,done:false,t:Date.now()});if(frei)$("#iText").focus()})},
  nf(){
    if(!pin()){if(!/^\d{4}$/.test(F.p1))return toast("Bitte eine PIN mit 4 Ziffern festlegen.");if(F.p1!==F.p2)return toast("Die PINs sind verschieden.")}
    const p=pin()||F.p1;net_(async()=>{const name=F.name.trim()||"Familie",r=await rpc("jc_create",{p_name:name});if(!r||!r.code)throw new Error("netz");enter(r.code,name);setCfg({pin:p});sync()})},
  jf(){const c=F.code.toUpperCase().replace(/[^A-Z0-9]/g,"");if(c.length!==12)return toast("Der Code hat 12 Zeichen.");
    net_(async()=>{const r=await rpc("jc_join",{p_code:c});if(!r||!r.name)throw new Error("unbekannt");enter(c,r.name,true);await sync();if(members().length){S.me="";A.pickMe()}})},
  rf(){const n=F.name.trim();if(!n)return toast("Bitte einen Namen eintragen.");net_(async()=>{await rpc("jc_rename",{p_code:S.fam.code,p_name:n});S.fam.name=n;save();close();render()})}
};
function fin(k){const o={...F,k,id:F.id||uid()};if(o.title)o.title=o.title.trim();if(o.name)o.name=o.name.trim();close();put(o);return o.id}
async function net_(fn){
  if(F.busy)return;F.busy=true;redraw();
  try{await fn()}catch(e){if(F){F.busy=false;redraw()}toast(e.message==="unbekannt"?"Diesen Code gibt es nicht. Bitte prüfen.":"Keine Verbindung zum Internet. Bitte später noch einmal versuchen.")}
}
// Verbindet dieses Handy mit einer Familie. Lokale Einträge werden mitgenommen.
function enter(c,name,join){
  if(join)delete S.items.cfg; // Es gilt die PIN der Familie
  S.fam={code:c,name};S.gone=false;S.wait=!!join;S.local=false;S.seq=0;lastFull=0;for(const id in S.items)S.dirty[id]=1;
  save();close();render();
}

/* ---------- Ereignisse ---------- */
const act=b=>{if(b&&!b.disabled&&A[b.dataset.a])A[b.dataset.a](b.dataset)};
// Feste Knöpfe reagieren schon beim Berühren. Alles, was man beim Wischen treffen kann, erst beim Loslassen.
const SOFORT=["tab","key","spr"];
let schluck=false,druck=null;
const los=()=>{if(druck)druck.classList.remove("druck");druck=null};
document.addEventListener("pointerdown",ev=>{
  if(ev.button)return;
  schluck=false;los();
  const b=ev.target.closest("button");if(!b||b.disabled)return;
  druck=b;b.classList.add("druck");
  // Auf der wegwischbaren Leiste erst beim Loslassen, sonst wechselt das Wischen die Seite
  if(quer.matches&&b.closest("#nav"))return;
  if(SOFORT.includes(b.dataset.a)||b.classList.contains("fab")){schluck=true;act(b)}
});
document.addEventListener("pointerup",los);document.addEventListener("pointercancel",los);
// Das Loslassen danach darf nichts treffen, was inzwischen unter dem Finger liegt
document.addEventListener("mousedown",ev=>{if(schluck)ev.preventDefault()},true);
document.addEventListener("click",ev=>{if(schluck&&ev.detail){schluck=false;ev.preventDefault();ev.stopPropagation()}},true);
document.addEventListener("click",ev=>{
  if(ev.target.id==="ov")return close();
  act(ev.target.closest("[data-a]"));
});
document.addEventListener("submit",ev=>{ev.preventDefault();const f=ev.target.dataset.f;if(SAVE[f])SAVE[f]()});
document.addEventListener("input",ev=>{const k=ev.target.dataset.k;if(k&&F)F[k]=ev.target.value});
document.addEventListener("change",ev=>{
  const t=ev.target;
  if(t.id==="sort"){S[t.dataset.s]=t.value;save();t.blur();render()}
  if(t.id==="theme"){const w=t.value;t.value=S.theme;t.blur();guard(()=>{S.theme=w;save();theme();render()})}
  else if(t.dataset.k==="rep"&&F)redraw();
  else if(t.id==="file"&&t.files[0]){
    const r=new FileReader();r.onload=()=>{t.value="";
      let list=null;try{const j=JSON.parse(r.result);if(j.app==="JustCalender"&&Array.isArray(j.items))list=j.items.map(clean).filter(o=>o&&o.k!=="c"&&o.k!=="w")}catch(e){}
      if(!list)return toast("Das ist keine Sicherung von JustCalender.");
      ask("Sicherung laden?",`${list.length} Einträge werden wiederhergestellt${S.fam?", auch auf den anderen Handys":""}. Neuere Fassungen derselben Einträge werden überschrieben.`,"Laden",()=>{put(...list);toast("Sicherung geladen")})};
    r.readAsText(t.files[0]);
  }
});
let tx=0,ty=0;
// Leiste auf dem Tablet (quer) weg- und wieder herwischen
const navKlasse=()=>document.body.classList.toggle("navweg",S.navweg);
const navFehlt=()=>S.navweg&&quer.matches&&!$("#nav").hidden;
function leiste(weg){
  if(S.navweg===weg)return;
  S.navweg=weg;save();navKlasse();
  if(weg)toast("Leiste ausgeblendet. Nach rechts wischen holt sie zurück.");
}
// true, wenn die Wischbewegung der Leiste galt
function navWisch(t,dx,dy){
  if(!quer.matches||$("#nav").hidden||!$("#ov").hidden||Math.abs(dx)<50||Math.abs(dx)<2*Math.abs(dy))return false;
  if(!S.navweg){if(dx<0&&t.closest("#nav")){leiste(true);return true}return false}
  if(dx<0||tx>innerWidth*.4||tx>40&&t.closest("#grid"))return false;
  for(let e=t;e&&e!==document.body;e=e.parentElement)if(e.scrollLeft>0)return false;
  leiste(false);return true;
}
document.addEventListener("touchstart",e=>{tx=e.touches[0].clientX;ty=e.touches[0].clientY},{passive:true});
document.addEventListener("touchend",e=>{const g=e.target.closest&&e.target.closest("#grid"),dx=e.changedTouches[0].clientX-tx,dy=e.changedTouches[0].clientY-ty;if(e.target.closest&&navWisch(e.target,dx,dy))return;if(g&&Math.abs(dx)>60&&Math.abs(dx)>2*Math.abs(dy))A.mon({id:dx<0?1:-1})});
const dark=matchMedia("(prefers-color-scheme:dark)");
const isDark=()=>S.theme==="dark"||S.theme==="auto"&&dark.matches;
// Hintergrundbilder eines Designs: t.. für Tablets, o./u. für Handys
function bilderVon(k,d){
  const v=n=>`var(--b-${n})`,h=d?"d":"h",t="t"+h;
  if(k==="std")return {ol:v(h+"ol"),or:v(h+"or"),ul:v(h+"ul"),ur:v(h+"ur"),tl:v(t+"l"),tr:v(t+"r"),tu:v(t+"u")};
  const p=k+"-"+h,l=v(p+"l"),r=v(p+"r");return {ol:l,or:r,tl:l,tr:r,tu:v(p+"u")};
}
function theme(){
  const d=isDark(),r=document.documentElement,g=bilderVon(S.look,d);
  r.classList.toggle("dark",d);if(S.look==="std")delete r.dataset.look;else r.dataset.look=S.look;
  for(const n in g)r.style.setProperty("--g-"+n,g[n]);
  if(NAT)NAT.color(d,LOOKS[S.look][d?2:1]);
}
dark.addEventListener("change",theme);
window.jcBack=()=>{if(!$("#ov").hidden){close();return true}if(navFehlt()){leiste(false);return true}if(openList){A.closeL();return true}if(ready()&&tab!=="cal"){A.tab({id:"cal"});return true}return false};
// Von einem Widget aus geöffnet. Ein offenes Fenster bleibt dabei stehen.
window.jcOpen=t=>{if(ready()&&members().length&&$("#ov").hidden&&TABS.some(x=>x[0]===t))A.tab({id:t})};
window.jcUpdate=(r,hand)=>{
  if(r==="neu"){updReady=true;refresh();if(hand)toast("Neue Version geladen.")}
  else if(hand)toast(r==="aktuell"?"Du hast schon die neueste Version.":"Updates sind gerade nicht erreichbar.");
};

load();theme();navKlasse();if(NAT&&NAT.full)NAT.full(S.full);render();alarms();watch();sync();
if(NAT)NAT.ready();
