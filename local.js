// YAKIN SAVAŞ: aynı ortamdaki 2 oyuncu, QR ile oda, kamerada gerçek insanı hedefleme.
// Mevcut oyundan ayrı çalışır; sadece ses (initAudio/SND/tone) ve titreşimi (vib) ödünç alır.
(function(){
'use strict';
const KILLS=5,MAXHP=5,GAP=.22,COST=12,REGEN=35,RESPAWN=3,INV=2,HIT_GAP=.18,DROP=20,PFX='neonavci-yk-';
const qs=new URLSearchParams(location.search);
// test/kendi sunucusu için: ?peer=host:port ; yoksa PeerJS'in ücretsiz genel sunucusu
const PEER_OPT=(()=>{const p=qs.get('peer');if(!p)return{debug:0};const[h,po]=p.split(':');return{host:h,port:+po||9000,path:'/',secure:location.protocol=='https:'&&h!='localhost',debug:0}})();
const css=`
#lcBtn{background:#3bff8f!important;box-shadow:0 0 28px #3bff8f88!important;color:#05060f!important}
#lc{position:fixed;inset:0;z-index:50;background:#000;display:none;touch-action:none;user-select:none;-webkit-user-select:none}
#lc.on{display:block}
#lcv{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;display:block!important}
#lcc{position:absolute;inset:0;width:100%;height:100%}
#lcTop{position:absolute;left:0;right:0;top:max(10px,env(safe-area-inset-top));display:flex;justify-content:center;gap:14px;align-items:center;pointer-events:none;font:700 15px "Chakra Petch",sans-serif;color:#e8fbff;text-shadow:0 1px 4px #000}
#lcSc{font:900 28px Orbitron,sans-serif;color:#22f0ff;text-shadow:0 0 12px #22f0ff}
#lcSt{position:absolute;left:0;right:0;top:calc(max(10px,env(safe-area-inset-top)) + 40px);text-align:center;font:700 13px "Chakra Petch",sans-serif;color:#ffd23b;text-shadow:0 1px 4px #000;pointer-events:none}
#lcMsg{position:absolute;left:0;right:0;top:34%;text-align:center;font:900 clamp(26px,8vw,46px)/1.1 Orbitron,sans-serif;color:#22f0ff;text-shadow:0 0 18px #22f0ff;pointer-events:none;padding:0 16px}
#lcMsg small{display:block;font:700 15px "Chakra Petch",sans-serif;color:#e8fbff;margin-top:8px;text-shadow:0 1px 4px #000}
#lcFire{position:absolute;right:max(18px,env(safe-area-inset-right));bottom:max(18px,env(safe-area-inset-bottom));width:110px;height:110px;border-radius:50%;border:2px solid #ff2e88;background:#ff2e8833;color:#fff;font:900 16px Orbitron,sans-serif;box-shadow:0 0 26px #ff2e8888}
#lcFire.no{opacity:.35}
#lcEn{position:absolute;right:max(18px,env(safe-area-inset-right));bottom:calc(max(18px,env(safe-area-inset-bottom)) + 122px);width:110px;height:6px;border-radius:3px;background:#ffffff22;overflow:hidden}
#lcEn b{display:block;height:100%;background:#22f0ff}
#lcHp{position:absolute;left:max(16px,env(safe-area-inset-left));bottom:max(22px,env(safe-area-inset-bottom));display:flex;gap:6px}
#lcHp i{width:22px;height:10px;border-radius:3px;background:#3bff8f;box-shadow:0 0 8px #3bff8f}
#lcHp i.off{background:#ffffff22;box-shadow:none}
#lcX{position:absolute;left:max(12px,env(safe-area-inset-left));top:max(10px,env(safe-area-inset-top));width:44px;height:44px;border-radius:12px;border:1px solid #22f0ff66;background:#05060fb0;color:#22f0ff;font:900 18px sans-serif}
#lcL{position:absolute;inset:0;display:grid;padding:20px;background:linear-gradient(#05060fdd,#05060ff4);overflow:auto;z-index:2}
#lcL .card p{margin:6px 0}
#lcL input{font:700 18px "Chakra Petch",sans-serif;background:#0b1024;color:#e8fbff;border:1px solid #22f0ff66;border-radius:12px;padding:12px 14px;width:100%;box-sizing:border-box;text-align:center;margin:6px 0}
#lcL .row{display:flex;gap:8px;align-items:center}
#lcL .row input{flex:1;letter-spacing:4px;text-transform:uppercase}
#lcL .btn{margin:6px 0;width:100%}
#lcL .btn:disabled{opacity:.35;box-shadow:none}
#lcL .btn.small{padding:10px 16px;min-height:44px;font-size:14px;width:auto}
#lcQr{background:#fff;border-radius:12px;padding:10px;display:inline-block;margin:8px auto}
#lcQr canvas{position:static;inset:auto;display:block;width:min(56vw,220px);height:auto;image-rendering:pixelated}
#lcCode{font:900 34px Orbitron,sans-serif;letter-spacing:6px;color:#ffd23b;text-shadow:0 0 14px #ffd23b88}
.lcs{font:700 14px "Chakra Petch",sans-serif;color:#9fb3c8}
.lcs.ok{color:#3bff8f}.lcs.bad{color:#ff3b5c}
.lcwarn{font:600 13px/1.45 "Chakra Petch",sans-serif;color:#ffd23b;background:#ffd23b14;border:1px solid #ffd23b44;border-radius:12px;padding:10px 12px;text-align:left}
`;
const st=document.createElement('style');st.textContent=css;document.head.appendChild(st);
const root=document.createElement('div');root.id='lc';
root.innerHTML=`<video id="lcv" playsinline muted autoplay></video><canvas id="lcc"></canvas>
<div id="lcTop"><span id="lcMe">SEN</span><span id="lcSc">0 - 0</span><span id="lcOp">RAKİP</span></div>
<div id="lcSt"></div><div id="lcMsg"></div>
<div id="lcHp"></div><div id="lcEn"><b></b></div>
<button id="lcFire" aria-label="Ateş et">ATEŞ</button><button id="lcX" aria-label="Çık">✕</button>
<div id="lcL"></div>`;
document.body.appendChild(root);
const $$=id=>document.getElementById(id);
const V=$$('lcv'),C=$$('lcc'),X=C.getContext('2d'),L=$$('lcL');
let W=0,H=0;
function rs(){const r=Math.min(devicePixelRatio||1,2);W=innerWidth;H=innerHeight;C.width=W*r;C.height=H*r;X.setTransform(r,0,0,r,0,0)}
addEventListener('resize',rs);

// ---------- durum ----------
const M={on:false,phase:'lobby',host:false,code:'',name:'',opName:'RAKİP',peer:null,conn:null,stream:null,det:null,detErr:'',boxes:[],
  hp:MAXHP,opHp:MAXHP,myK:0,opK:0,en:100,fireT:0,holding:false,dead:0,inv:0,lastHit:0,beams:[],marks:[],flash:0,tooClose:false,
  ready:false,opReady:false,lastMsg:0,dropT:0,ping:0,t:0,cd:0,detT:0,fps:0,rematch:false,opRematch:false};
window.LC=M; // testler için
function snd(k,...a){try{if(typeof SND!='undefined'&&SND[k])SND[k](...a)}catch(e){}}
function beep(f1,f2,d,ty,v){try{if(typeof tone=='function')tone(f1,f2,d,ty,v)}catch(e){}}
function buzz(p){try{if(typeof vib=='function')vib(p);else navigator.vibrate&&navigator.vibrate(p)}catch(e){}}
function audio(){try{if(typeof initAudio=='function')initAudio();if(typeof AC!='undefined'&&AC)AC.resume()}catch(e){}}

// ---------- yükleyiciler ----------
const loaded={};
function script(src){return loaded[src]||(loaded[src]=new Promise((ok,no)=>{const s=document.createElement('script');s.src=src;s.onload=ok;s.onerror=()=>{delete loaded[src];no(new Error(src+' yüklenemedi'))};document.head.appendChild(s)}))}
let detP=null;
function loadDetector(){
  return detP||(detP=(async()=>{
    const base=new URL('lib/mp/',location.href).href;
    const mp=await import(base+'vision_bundle.mjs');
    const fs=await mp.FilesetResolver.forVisionTasks(base.replace(/\/$/,''));
    const opt=(u,d)=>({baseOptions:{modelAssetPath:u,delegate:d},runningMode:'VIDEO',scoreThreshold:.4,maxResults:4,categoryAllowlist:['person']});
    // önce kendi sunucumuzdaki model, yoksa Google'ın resmi adresi
    const urls=[base+'efficientdet_lite0.tflite','https://storage.googleapis.com/mediapipe-models/object_detector/efficientdet_lite0/float16/1/efficientdet_lite0.tflite'];let err;
    for(const u of urls){for(const d of['GPU','CPU']){try{M.det=await mp.ObjectDetector.createFromOptions(fs,opt(u,d));return M.det}catch(e){err=e}}}
    throw err;
    return M.det})().catch(e=>{detP=null;M.detErr=e.message||String(e);throw e}));
}
async function camOn(){
  if(M.stream)return true;
  try{M.stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:'environment',width:{ideal:1280},height:{ideal:720}},audio:false});V.srcObject=M.stream;await V.play().catch(()=>{});return true}
  catch(e){return false}
}
function camOff(){if(M.stream){M.stream.getTracks().forEach(t=>t.stop());M.stream=null}V.srcObject=null}

// ---------- lobi ----------
const ALPH='ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const mkCode=()=>Array.from({length:5},()=>ALPH[Math.random()*ALPH.length|0]).join('');
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function savedName(){try{return localStorage.getItem('neonAvciName')||''}catch(e){return''}}
function lobby(view,info){
  M.phase='lobby';L.style.display='grid';
  const nm=esc(M.name||savedName());
  if(view=='menu'){
    const pre=esc(info||'');
    L.innerHTML=`<div class="card"><h1>YAKIN <span>SAVAŞ</span></h1>
    <p class="sub">Aynı ortamdaki arkadaşınla 1'e 1. Telefonun kamerası karşındaki gerçek kişiyi tanır: nişangâhı onun üstüne getir ve ateş et.</p>
    <div class="lcwarn">Güvenlik: Etraftaki eşyaları kaldırın, koşmayın ve birbirinize 2 metreden fazla yaklaşmayın. Çok yakınsanız ateş kilitlenir. Sadece tanıdığın ve oynamayı kabul eden kişilere nişan al.</div>
    <input id="lcName" maxlength="12" placeholder="Adın" value="${nm}">
    <button class="btn" id="lcHost">ODA KUR</button>
    <div class="row"><input id="lcJoinCode" maxlength="5" placeholder="KOD" value="${pre}"><button class="btn small" id="lcJoin">KATIL</button></div>
    <p class="lcs" id="lcMs"></p>
    <button class="btn alt" id="lcBack">GERİ</button>
    <p class="note">İki telefon da internete bağlı olmalı; en iyi aynı Wi-Fi'de çalışır. Kişi tanıma ilk açılışta yaklaşık 22 MB indirir.</p></div>`;
    $$('lcHost').onclick=()=>{if(grabName())host()};
    $$('lcJoin').onclick=()=>{const c=$$('lcJoinCode').value.trim().toUpperCase();if(c.length!=5){ms('Kod 5 karakter olmalı','bad');return}if(grabName())join(c)};
    $$('lcBack').onclick=exit;
    if(pre)$$('lcJoin').focus();
  }else if(view=='host'){
    L.innerHTML=`<div class="card"><h1>ODA <span>KURULDU</span></h1>
    <p class="sub">Arkadaşın telefon kamerasıyla bu QR'ı okutsun ya da kodu girsin.</p>
    <div id="lcQr"></div><div id="lcCode">${M.code}</div>
    <p class="lcs" id="lcMs">Rakip bekleniyor…</p><p class="lcs" id="lcDs"></p>
    <button class="btn" id="lcRdy" disabled>HAZIRIM</button><button class="btn alt" id="lcBack">İPTAL</button></div>`;
    drawQr();$$('lcRdy').onclick=setReady;$$('lcBack').onclick=exit;detStatus();
  }else if(view=='join'){
    L.innerHTML=`<div class="card"><h1>ODAYA <span>KATIL</span></h1><div id="lcCode">${M.code}</div>
    <p class="lcs" id="lcMs">Bağlanılıyor…</p><p class="lcs" id="lcDs"></p>
    <button class="btn" id="lcRdy" disabled>HAZIRIM</button><button class="btn alt" id="lcBack">İPTAL</button></div>`;
    $$('lcRdy').onclick=setReady;$$('lcBack').onclick=exit;detStatus();
  }else if(view=='end'){
    const win=M.myK>=KILLS;
    L.innerHTML=`<div class="card"><h1>${win?'KAZAN<span>DIN</span>':'KAYBET<span>TİN</span>'}</h1>
    <div class="num">${M.myK} - ${M.opK}</div><p class="sub">${esc(M.name)} vs ${esc(M.opName)}</p>
    <p class="lcs" id="lcMs">${esc(info||'')}</p>
    ${M.conn?'<button class="btn" id="lcRe">RÖVANŞ</button>':''}<button class="btn alt" id="lcBack">ÇIK</button></div>`;
    if($$('lcRe'))$$('lcRe').onclick=()=>{M.rematch=true;send({t:'re'});ms('Rakibin cevabı bekleniyor…');checkRematch()};
    $$('lcBack').onclick=exit;
  }
}
function grabName(){const v=($$('lcName').value||'').trim().slice(0,12);if(!v){ms('Önce adını yaz','bad');return false}M.name=v;try{localStorage.setItem('neonAvciName',v)}catch(e){}return true}
function ms(t,c){const e=$$('lcMs');if(e){e.textContent=t;e.className='lcs'+(c?' '+c:'')}}
function detStatus(){
  const e=$$('lcDs');if(!e)return;
  if(M.det){e.textContent='Kamera ve kişi tanıma hazır ✓';e.className='lcs ok'}
  else if(M.detErr){e.textContent='Kişi tanıma açılamadı: '+M.detErr;e.className='lcs bad'}
  else{e.textContent='Kişi tanıma yükleniyor…';e.className='lcs'}
  const r=$$('lcRdy');if(r)r.disabled=!(M.det&&M.conn&&M.stream)||M.ready;
}
function drawQr(){
  const url=location.origin+location.pathname+location.search+'#oda='+M.code;M.url=url;
  try{const q=qrcode(0,'M');q.addData(url);q.make();const n=q.getModuleCount(),s=6,c=document.createElement('canvas');c.width=c.height=n*s;const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,n*s,n*s);x.fillStyle='#000';
    for(let r=0;r<n;r++)for(let k=0;k<n;k++)if(q.isDark(r,k))x.fillRect(k*s,r*s,s,s);$$('lcQr').appendChild(c)}catch(e){$$('lcQr').textContent='QR oluşturulamadı'}
}
async function prep(){
  // kamera ve kişi tanımayı arkada hazırla
  const ok=await camOn();if(!ok){M.detErr='Kamera izni verilmedi';detStatus();return}
  detStatus();try{await loadDetector()}catch(e){}detStatus();
}

// ---------- ağ ----------
async function host(){
  audio();
  try{await Promise.all([script('lib/peerjs.min.js'),script('lib/qrcode.js')])}catch(e){ms('Bağlantı kütüphanesi yüklenemedi','bad');return}
  ms('Oda açılıyor…');
  const tryOpen=n=>{
    M.code=mkCode();const p=new Peer(PFX+M.code,PEER_OPT);M.peer=p;M.host=true;
    p.on('open',()=>{lobby('host');prep()});
    p.on('connection',c=>{
      if(M.conn&&M.conn.open&&M.phase!='drop'){c.on('open',()=>{c.send({t:'full'});setTimeout(()=>c.close(),300)});return}
      bind(c)});
    p.on('disconnected',()=>{if(M.on&&!p.destroyed)setTimeout(()=>{try{p.reconnect()}catch(e){}},1000)});
    p.on('error',e=>{if(e.type=='unavailable-id'&&n<4){p.destroy();tryOpen(n+1)}else if(M.phase=='lobby')ms('Bağlantı hatası: '+(e.type||e.message),'bad')});
  };
  tryOpen(0);
}
async function join(code){
  audio();M.code=code;M.host=false;
  try{await script('lib/peerjs.min.js')}catch(e){ms('Bağlantı kütüphanesi yüklenemedi','bad');return}
  lobby('join');prep();
  const p=new Peer(PEER_OPT);M.peer=p;
  p.on('open',()=>dial());
  p.on('disconnected',()=>{if(M.on&&!p.destroyed)setTimeout(()=>{try{p.reconnect()}catch(e){}},1000)});
  p.on('error',e=>{if(e.type=='peer-unavailable'){if(M.phase=='lobby')ms('Oda bulunamadı. Kodu kontrol et.','bad')}else if(M.phase=='lobby')ms('Bağlantı hatası: '+(e.type||e.message),'bad')});
}
function dial(){if(!M.peer||M.peer.destroyed||!M.peer.open)return;const c=M.peer.connect(PFX+M.code,{reliable:true,serialization:'json'});bind(c)}
function bind(c){
  c.on('open',()=>{
    const re=M.phase=='drop';M.conn=c;M.lastMsg=performance.now();
    send({t:'hi',name:M.name,re});
    if(re){resync();M.phase='play';status('');msg('BAĞLANTI GERİ GELDİ',1.2)}
    else{ms('Bağlandı ✓','ok');detStatus()}
  });
  c.on('data',onMsg);
  c.on('close',()=>{if(M.conn===c)lost()});
  c.on('error',()=>{if(M.conn===c)lost()});
}
function send(o){try{if(M.conn&&M.conn.open)M.conn.send(o)}catch(e){}}
function lost(){
  if(!M.on)return;
  if(M.phase=='lobby'){M.conn=null;M.ready=false;M.opReady=false;ms(M.host?'Rakip ayrıldı. Yeni rakip bekleniyor…':'Bağlantı koptu','bad');detStatus();return}
  if(M.phase=='play'||M.phase=='count'){M.phase='drop';M.dropT=DROP;M.conn=null;M.holding=false;status('Bağlantı koptu · yeniden bağlanılıyor…')}
  else if(M.phase=='end'){M.conn=null;const b=$$('lcRe');if(b)b.remove();ms('Rakip ayrıldı')}
}
function resync(){send({t:'sync',hp:M.hp,myK:M.myK,opK:M.opK})}
function onMsg(d){
  if(!d||typeof d!='object')return;M.lastMsg=performance.now();
  switch(d.t){
    case 'hi':M.opName=String(d.name||'RAKİP').slice(0,12);$$('lcOp').textContent=M.opName.toUpperCase();
      // sayfayı yenileyip geri dönen oyuncu: maça kaldığı yerden devam eder
      if(d.re&&!M.host&&M.phase=='lobby'){startMatch();M.phase='play';msg('MAÇA DÖNDÜN',1.2)}if(M.phase=='lobby'){ms('Rakip: '+M.opName+' ✓','ok');detStatus()}break;
    case 'full':ms('Bu oda dolu','bad');break;
    case 'rdy':M.opReady=true;tryGo();break;
    case 'go':startMatch();break;
    case 'shot':takeShot(d);break;
    case 'hp':M.opHp=clamp(+d.hp,0,MAXHP);break;
    case 'dead':M.myK++;M.opHp=0;score();msg('İNDİRDİN!',1.4);snd('clear');buzz([30,30,60]);if(M.myK>=KILLS)finish();break;
    case 'sync':M.opHp=clamp(+d.hp,0,MAXHP);M.myK=Math.max(M.myK,+d.opK||0);M.opK=Math.max(M.opK,+d.myK||0);score();break;
    case 'ping':send({t:'pong',ts:d.ts});break;
    case 'pong':M.ping=Math.round(performance.now()-d.ts);break;
    case 're':M.opRematch=true;checkRematch();break;
    case 'bye':M.conn=null;if(M.phase=='end'){const b=$$('lcRe');if(b)b.remove();ms('Rakip ayrıldı')}else{M.phase='play';finish('Rakip oyundan çıktı')}break;
  }
}
const clamp=(v,a,b)=>Math.max(a,Math.min(b,isNaN(v)?a:v));
function setReady(){audio();M.ready=true;send({t:'rdy'});ms('Rakip bekleniyor…');detStatus();tryGo()}
function tryGo(){if(M.host&&M.ready&&M.opReady&&M.phase=='lobby'){send({t:'go'});startMatch()}}
function checkRematch(){if(M.rematch&&M.opRematch){M.rematch=M.opRematch=false;M.ready=M.opReady=true;M.phase='lobby';if(M.host){send({t:'go'});startMatch()}}}

// ---------- maç ----------
function startMatch(){
  L.style.display='none';M.phase='count';M.cd=3.2;M.cdEnd=performance.now()+3200;M.hp=MAXHP;M.opHp=MAXHP;M.myK=0;M.opK=0;M.en=100;M.dead=0;M.inv=0;M.ready=M.opReady=false;
  $$('lcMe').textContent=(M.name||'SEN').toUpperCase();$$('lcOp').textContent=M.opName.toUpperCase();score();hpUi();status('');
}
function score(){$$('lcSc').textContent=M.myK+' - '+M.opK}
function hpUi(){$$('lcHp').innerHTML=Array.from({length:MAXHP},(_,i)=>'<i'+(i<M.hp?'':' class="off"')+'></i>').join('')}
function status(t){$$('lcSt').textContent=t}
let msgT=0;function msg(t,d,sub){const e=$$('lcMsg');e.innerHTML=esc(t)+(sub?'<small>'+esc(sub)+'</small>':'');msgT=d}
function finish(why){M.holding=false;snd(M.myK>=KILLS?'win':'over');lobby('end',why||'');M.phase='end'}
function onTarget(){
  const cx=W/2,cy=H/2;
  for(const b of M.boxes){const ix=b.w*.18;if(cx>b.x+ix&&cx<b.x+b.w-ix&&cy>b.y+b.h*.04&&cy<b.y+b.h)return b}
  return null;
}
function fire(){
  if(M.phase!='play'||M.dead>0||M.fireT>0)return;
  if(M.tooClose){if(!M.warnT){msg('ÇOK YAKINSIN',1,'Geri çekil, ateş kilitli');beep(300,200,.15,'square',.08);M.warnT=1}return}
  if(M.en<COST){beep(180,140,.06,'square',.06);return}
  M.en-=COST;M.fireT=GAP;snd('lazer',false);buzz(8);
  const b=onTarget();M.beams.push({life:.13,hit:!!b});
  if(b){send({t:'shot',dmg:1});M.marks.push({life:.3});beep(1900,1300,.05,'triangle',.12)}
}
function takeShot(d){
  if(M.phase!='play')return;
  const now=performance.now()/1000;
  // kurban tarafı doğrulama: ölüyken, dokunulmazken ve silahın ateş hızından sık gelen vuruşları kabul etme
  if(M.dead>0||M.inv>0||now-M.lastHit<HIT_GAP)return;
  M.lastHit=now;M.hp=Math.max(0,M.hp-1);hpUi();M.flash=.35;snd('hurt');buzz([60,30,90]);send({t:'hp',hp:M.hp});
  if(M.hp<=0){M.dead=RESPAWN;M.opK++;score();send({t:'dead'});msg('VURULDUN',RESPAWN,M.opK>=KILLS?'':'Yeniden doğuyorsun…');if(M.opK>=KILLS)setTimeout(()=>{if(M.phase=='play')finish()},900)}
}

// ---------- döngü ----------
let last=0,pingT=0;
function loop(now){
  if(!M.on)return;requestAnimationFrame(loop);
  const dt=Math.min(.1,(now-last)/1000||0);last=now;M.t+=dt;
  detect(now);
  if(M.phase=='count'){M.cd=(M.cdEnd-now)/1000;const n=Math.ceil(M.cd);if(n!=M.cdn&&n>0){M.cdn=n;msg(String(n),.9);beep(660,660,.12,'square',.08)}if(M.cd<=0){M.phase='play';M.cdn=0;msg('SAVAŞ!',1);beep(990,1320,.25,'square',.1)}}
  if(M.phase=='play'){
    M.en=Math.min(100,M.en+REGEN*dt);M.fireT=Math.max(0,M.fireT-dt);if(M.holding)fire();
    if(M.dead>0){M.dead-=dt;if(M.dead<=0){M.hp=MAXHP;hpUi();M.inv=INV;send({t:'hp',hp:M.hp});msg('',0)}}
    M.inv=Math.max(0,M.inv-dt);
    if(M.conn&&now-M.lastMsg>6000)lost();
  }
  if(M.phase=='drop'){M.dropT-=dt;status('Bağlantı koptu · yeniden bağlanılıyor… '+Math.ceil(M.dropT)+' sn');
    if(!M.host&&(M.redial=(M.redial||0)-dt)<=0){M.redial=2;if(M.peer&&M.peer.disconnected)try{M.peer.reconnect()}catch(e){}dial()}
    if(M.dropT<=0){status('');finish('Rakibin bağlantısı geri gelmedi')}}
  if(M.conn&&now-pingT>1000){pingT=now;send({t:'ping',ts:now})}
  M.warnT=Math.max(0,(M.warnT||0)-dt);M.flash=Math.max(0,M.flash-dt);
  if(msgT>0){msgT-=dt;if(msgT<=0)$$('lcMsg').innerHTML=''}
  $$('lcEn').firstChild.style.width=M.en+'%';$$('lcFire').classList.toggle('no',M.phase!='play'||M.dead>0||M.tooClose);
  if(M.phase=='play'&&M.conn)status(M.ping?'Gecikme '+M.ping+' ms'+(M.fps?' · tanıma '+M.fps+' fps':''):'');
  draw(dt);
}
let dn=0,dc=0,dcT=0;
function detect(now){
  if(!M.det||V.readyState<2||!V.videoWidth)return;
  // yavaş cihazda tanıma sıklığı kendini ayarlar (oyun akıcı kalsın)
  if(now-M.detT<Math.max(66,(M.detMs||0)*2.5))return;M.detT=now;
  let r;const t0=performance.now();try{r=M.det.detectForVideo(V,now)}catch(e){return}M.detMs=(M.detMs||0)*.8+(performance.now()-t0)*.2;
  dc++;if(now-dcT>1000){M.fps=dc;dc=0;dcT=now}
  const vw=V.videoWidth,vh=V.videoHeight,s=Math.max(W/vw,H/vh),ox=(W-vw*s)/2,oy=(H-vh*s)/2;
  M.boxes=(r.detections||[]).map(d=>{const b=d.boundingBox;return{x:ox+b.originX*s,y:oy+b.originY*s,w:b.width*s,h:b.height*s,sc:d.categories[0]?d.categories[0].score:0}});
  // ekranı kaplayan kişi = çok yakın (gerçek mesafe değil, görüntüdeki boyut)
  M.tooClose=M.boxes.some(b=>Math.min(b.y+b.h,H)-Math.max(b.y,0)>H*.95);
}
function draw(dt){
  X.clearRect(0,0,W,H);
  const tg=M.phase=='play'?onTarget():null,cx=W/2,cy=H/2;
  for(const b0 of M.boxes){
    const x0=Math.max(6,b0.x),y0=Math.max(6,b0.y),b={x:x0,y:y0,w:Math.min(W-6,b0.x+b0.w)-x0,h:Math.min(H-6,b0.y+b0.h)-y0};
    const c=b0===tg?'#ff3b30':'#ff2e88',k=Math.min(b.w,b.h)*.18;X.strokeStyle=c;X.lineWidth=3;X.shadowColor=c;X.shadowBlur=10;X.beginPath();
    for(const[px,py,sx,sy]of[[b.x,b.y,1,1],[b.x+b.w,b.y,-1,1],[b.x,b.y+b.h,1,-1],[b.x+b.w,b.y+b.h,-1,-1]]){X.moveTo(px+sx*k,py);X.lineTo(px,py);X.lineTo(px,py+sy*k)}
    X.stroke();X.shadowBlur=0;
    if(M.phase=='play'||M.phase=='count'){
      // rakibin adı ve canı gerçek kişinin tepesinde
      const ty=Math.max(70,b.y-14),pw=Math.min(120,b.w*.8),px=b.x+b.w/2-pw/2;
      X.font='700 14px "Chakra Petch",sans-serif';X.textAlign='center';X.fillStyle='#fff';X.fillText(M.opName.toUpperCase(),b.x+b.w/2,ty-10);
      X.fillStyle='#ffffff33';X.fillRect(px,ty-4,pw,6);X.fillStyle=M.opHp>2?'#3bff8f':'#ff3b5c';X.fillRect(px,ty-4,pw*M.opHp/MAXHP,6);
    }
  }
  for(const be of M.beams){be.life-=dt;const k=be.life/.13;X.strokeStyle=be.hit?'#ff2e88':'#22f0ff';X.globalAlpha=Math.max(0,k);X.lineWidth=6*k+1;X.shadowColor=X.strokeStyle;X.shadowBlur=14;X.beginPath();X.moveTo(W*.82,H*1.02);X.lineTo(cx,cy);X.stroke();X.shadowBlur=0;X.globalAlpha=1}
  M.beams=M.beams.filter(b=>b.life>0);
  const cc=tg?'#ff3b30':'#e8fbff';X.strokeStyle=cc;X.lineWidth=2;X.beginPath();X.arc(cx,cy,18,0,6.29);X.moveTo(cx-30,cy);X.lineTo(cx-10,cy);X.moveTo(cx+10,cy);X.lineTo(cx+30,cy);X.moveTo(cx,cy-30);X.lineTo(cx,cy-10);X.moveTo(cx,cy+10);X.lineTo(cx,cy+30);X.stroke();
  for(const m of M.marks){m.life-=dt;X.strokeStyle='rgba(255,255,255,'+Math.max(0,m.life/.3)+')';X.lineWidth=3;X.beginPath();for(const[a,b2]of[[1,1],[1,-1],[-1,1],[-1,-1]]){X.moveTo(cx+a*8,cy+b2*8);X.lineTo(cx+a*18,cy+b2*18)}X.stroke()}
  M.marks=M.marks.filter(m=>m.life>0);
  if(M.inv>0&&M.phase=='play'){X.strokeStyle='rgba(34,240,255,'+(.35+.25*Math.sin(M.t*12))+')';X.lineWidth=10;X.strokeRect(5,5,W-10,H-10)}
  if(M.flash>0||M.dead>0){const a=M.dead>0?.45:M.flash*1.6;const g=X.createRadialGradient(cx,cy,Math.min(W,H)*.25,cx,cy,Math.max(W,H)*.75);g.addColorStop(0,'rgba(255,0,40,0)');g.addColorStop(1,'rgba(255,0,40,'+Math.min(.8,a)+')');X.fillStyle=g;X.fillRect(0,0,W,H)}
  if(M.phase=='play'&&!M.det)msgT<=0&&($$('lcMsg').innerHTML='<small>Kişi tanıma yok</small>');
}

// ---------- giriş / çıkış ----------
const fb=$$('lcFire');
fb.addEventListener('pointerdown',e=>{e.preventDefault();try{fb.setPointerCapture(e.pointerId)}catch(x){}audio();M.holding=true;fire()});
for(const ev of['pointerup','pointercancel','lostpointercapture'])fb.addEventListener(ev,()=>{M.holding=false});
$$('lcX').addEventListener('click',()=>{if(M.phase=='play'||M.phase=='count'||M.phase=='drop'){if(confirm('Maçtan çıkılsın mı?'))exit()}else exit()});
function open(code){
  M.on=true;window.LC_ON=true;root.classList.add('on');rs();
  Object.assign(M,{phase:'lobby',conn:null,ready:false,opReady:false,boxes:[],myK:0,opK:0,opName:'RAKİP'});
  lobby('menu',code);last=performance.now();requestAnimationFrame(loop);
  const s=document.getElementById('start');if(s)s.style.display='none';
}
function exit(){
  send({t:'bye'});
  const p=M.peer;M.peer=null;M.conn=null;setTimeout(()=>{try{p&&p.destroy()}catch(e){}},200);
  camOff();M.on=false;window.LC_ON=false;root.classList.remove('on');M.phase='lobby';M.boxes=[];
  if(location.hash.startsWith('#oda='))history.replaceState(null,'',location.pathname+location.search);
  const s=document.getElementById('start');if(s)s.style.display='grid';
}
window.openLocal=open;
const hm=location.hash.match(/^#oda=([A-Z0-9]{5})$/i);
if(hm)setTimeout(()=>open(hm[1].toUpperCase()),300);
})();
