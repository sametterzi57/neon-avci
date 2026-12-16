// YAKIN SAVAŞ: aynı ortamdaki 2 oyuncu, QR ile oda, kamerada gerçek insanı hedefleme.
// Mevcut oyundan ayrı çalışır; sadece ses (initAudio/SND/tone) ve titreşimi (vib) ödünç alır.
(function(){
'use strict';
const KILLS=5,MAXHP=5,GAP=.2,MAG=12,RELOAD=1.7,SIM_TH=.72,RESPAWN=3,INV=2,HIT_GAP=.18,DROP=20,PFX='neonavci-yk-';
const qs=new URLSearchParams(location.search);
// test/kendi sunucusu için: ?peer=host:port ; yoksa PeerJS'in ücretsiz genel sunucusu
const PEER_OPT=(()=>{const p=qs.get('peer');if(!p)return{debug:0};const[h,po]=p.split(':');return{host:h,port:+po||9000,path:'/',secure:location.protocol=='https:'&&h!='localhost',debug:0}})();
const css=`
#lcBtn{background:#3bff8f!important;box-shadow:0 0 28px #3bff8f88!important;color:#05060f!important}
#lc{position:fixed;inset:0;z-index:50;background:#000;display:none;touch-action:none;user-select:none;-webkit-user-select:none}
#lc.on{display:block}
#lcv{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;display:block!important}
#lcc,#lcg{position:absolute;inset:0;width:100%;height:100%;pointer-events:none}
#lcAm{position:absolute;left:max(16px,env(safe-area-inset-left));bottom:calc(max(22px,env(safe-area-inset-bottom)) + 20px);font:900 24px Orbitron,sans-serif;color:#fff;text-shadow:0 1px 6px #000;pointer-events:none}
#lcAm small{display:block;font:700 12px "Chakra Petch",sans-serif;color:#ffd23b}
#lcRl{position:absolute;right:calc(max(18px,env(safe-area-inset-right)) + 122px);bottom:max(30px,env(safe-area-inset-bottom));width:58px;height:58px;border-radius:50%;border:1px solid #ffffff55;background:#05060fa0;color:#fff;font:900 11px Orbitron,sans-serif}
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
<canvas id="lcg"></canvas><div id="lcHp"></div><div id="lcAm"></div>
<button id="lcFire" aria-label="Ateş et">ATEŞ</button><button id="lcRl" aria-label="Şarjör değiştir">DOLDUR</button><button id="lcX" aria-label="Çık">✕</button>
<div id="lcL"></div>`;
document.body.appendChild(root);
const $$=id=>document.getElementById(id);
const V=$$('lcv'),C=$$('lcc'),X=C.getContext('2d'),L=$$('lcL');
let W=0,H=0;
function rs(){const r=Math.min(devicePixelRatio||1,2);W=innerWidth;H=innerHeight;C.width=W*r;C.height=H*r;X.setTransform(r,0,0,r,0,0)}
addEventListener('resize',rs);

// ---------- durum ----------
const M={on:false,phase:'lobby',host:false,code:'',name:'',opName:'RAKİP',peer:null,conn:null,stream:null,det:null,detErr:'',boxes:[],
  hp:MAXHP,opHp:MAXHP,myK:0,opK:0,ammo:MAG,rl:0,sig:null,scan:null,enemyT:0,fireT:0,holding:false,dead:0,inv:0,lastHit:0,beams:[],marks:[],flash:0,tooClose:false,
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
    <p class="lcs" id="lcMs">Rakip bekleniyor…</p><p class="lcs" id="lcDs"></p><p class="lcs" id="lcSs"></p>
    <button class="btn alt" id="lcScan" disabled>RAKİBİNİ TARA</button><button class="btn" id="lcRdy" disabled>HAZIRIM</button><button class="btn alt" id="lcBack">İPTAL</button></div>`;
    drawQr();bindLobby();
  }else if(view=='join'){
    L.innerHTML=`<div class="card"><h1>ODAYA <span>KATIL</span></h1><div id="lcCode">${M.code}</div>
    <p class="lcs" id="lcMs">Bağlanılıyor…</p><p class="lcs" id="lcDs"></p><p class="lcs" id="lcSs"></p>
    <button class="btn alt" id="lcScan" disabled>RAKİBİNİ TARA</button><button class="btn" id="lcRdy" disabled>HAZIRIM</button><button class="btn alt" id="lcBack">İPTAL</button></div>`;
    bindLobby();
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
function bindLobby(){$$('lcRdy').onclick=setReady;$$('lcScan').onclick=startScan;$$('lcBack').onclick=exit;detStatus()}
function grabName(){const v=($$('lcName').value||'').trim().slice(0,12);if(!v){ms('Önce adını yaz','bad');return false}M.name=v;try{localStorage.setItem('neonAvciName',v)}catch(e){}return true}
function ms(t,c){const e=$$('lcMs');if(e){e.textContent=t;e.className='lcs'+(c?' '+c:'')}}
function detStatus(){
  const e=$$('lcDs');if(!e)return;
  if(M.det){e.textContent='Kamera ve kişi tanıma hazır ✓';e.className='lcs ok'}
  else if(M.detErr){e.textContent='Kişi tanıma açılamadı: '+M.detErr;e.className='lcs bad'}
  else{e.textContent='Kişi tanıma yükleniyor…';e.className='lcs'}
  const can=!!(M.det&&M.conn&&M.stream),sc=$$('lcScan'),ss=$$('lcSs');
  if(sc){sc.disabled=!can||M.ready;sc.textContent=M.sig?'TEKRAR TARA':'RAKİBİNİ TARA'}
  if(ss){ss.textContent=M.sig?'Rakip tarandı ✓ Odadaki diğer kişiler sivil sayılır.':can?'Şimdi rakibini tara: kamerayı ona çevir. İpucu: rakip canlı renkli bir üst giyerse tanıma çok daha iyi olur.':'';ss.className='lcs'+(M.sig?' ok':'')}
  const r=$$('lcRdy');if(r)r.disabled=!(can&&M.sig)||M.ready;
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
  if(M.phase=='scan'){M.scan=null;M.phase='lobby';L.style.display='grid'}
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
  L.style.display='none';M.phase='count';M.cd=3.2;M.cdEnd=performance.now()+3200;M.hp=MAXHP;M.opHp=MAXHP;M.myK=0;M.opK=0;M.ammo=MAG;M.rl=0;amUi();M.dead=0;M.inv=0;M.ready=M.opReady=false;
  $$('lcMe').textContent=(M.name||'SEN').toUpperCase();$$('lcOp').textContent=M.opName.toUpperCase();score();hpUi();status('');
}
function score(){$$('lcSc').textContent=M.myK+' - '+M.opK}
function hpUi(){$$('lcHp').innerHTML=Array.from({length:MAXHP},(_,i)=>'<i'+(i<M.hp?'':' class="off"')+'></i>').join('')}
function status(t){$$('lcSt').textContent=t}
let msgT=0;function msg(t,d,sub){const e=$$('lcMsg');e.innerHTML=esc(t)+(sub?'<small>'+esc(sub)+'</small>':'');msgT=d}
function finish(why){M.holding=false;snd(M.myK>=KILLS?'win':'over');lobby('end',why||'');M.phase='end'}
function onTarget(){
  const cx=W/2,cy=H/2;
  for(const b of M.boxes){if(!b.enemy)continue;const ix=b.w*.18;if(cx>b.x+ix&&cx<b.x+b.w-ix&&cy>b.y+b.h*.04&&cy<b.y+b.h)return b}
  return null;
}
function underCross(){const cx=W/2,cy=H/2;return M.boxes.find(b=>cx>b.x&&cx<b.x+b.w&&cy>b.y&&cy<b.y+b.h)||null
}
function fire(){
  if(M.phase!='play'||M.dead>0||M.fireT>0||M.rl>0)return;
  if(M.tooClose){if(!M.warnT){msg('ÇOK YAKINSIN',1,'Geri çekil, ateş kilitli');beep(300,200,.15,'square',.08);M.warnT=1}return}
  if(M.ammo<=0){M.fireT=.25;FX.dry();reload();return}
  M.ammo--;amUi();M.fireT=GAP;FX.shot();GUN.fire(M.ammo<=0);buzz(25);M.bloom=1;M.mf=.06;
  const b=onTarget();
  if(b){send({t:'shot',dmg:1});M.marks.push({life:.3});FX.hit();sparks(W/2,H/2,'#ffb347',14)}
  else{const c=underCross();if(c&&!c.enemy)M.civT=1.2;sparks(W/2,H/2,'#bbb',6,.5)}
  if(M.ammo<=0)setTimeout(()=>{if(M.phase=='play'&&M.ammo<=0)reload()},350);
}
function reload(){if(M.rl>0||M.ammo>=MAG||M.phase!='play')return;M.rl=RELOAD;FX.reload();GUN.reload();amUi()}
function amUi(){$$('lcAm').innerHTML=(M.rl>0?'<small>DOLDURULUYOR…</small>':'')+M.ammo+' <span style="opacity:.5;font-size:15px">/ '+MAG+'</span>'}
const SP=[];function sparks(x,y,c,n,sp){for(let i=0;i<n;i++){const a=Math.random()*6.28,v=(60+Math.random()*260)*(sp||1);SP.push({x,y,vx:Math.cos(a)*v,vy:Math.sin(a)*v-60,life:.25+Math.random()*.25,c})}}
function takeShot(d){
  if(M.phase!='play')return;
  const now=performance.now()/1000;
  // kurban tarafı doğrulama: ölüyken, dokunulmazken ve silahın ateş hızından sık gelen vuruşları kabul etme
  if(M.dead>0||M.inv>0||now-M.lastHit<HIT_GAP)return;
  M.lastHit=now;M.hp=Math.max(0,M.hp-1);hpUi();M.flash=.45;FX.hurt();buzz([80,30,120]);send({t:'hp',hp:M.hp});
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
    M.fireT=Math.max(0,M.fireT-dt);if(M.rl>0){M.rl-=dt;if(M.rl<=0){M.rl=0;M.ammo=MAG;amUi()}}if(M.holding)fire();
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
  $$('lcFire').classList.toggle('no',M.phase!='play'||M.dead>0||M.tooClose||M.rl>0);M.civT=Math.max(0,(M.civT||0)-dt);M.bloom=Math.max(0,(M.bloom||0)-dt*5);M.mf=Math.max(0,(M.mf||0)-dt);
  if(M.phase=='scan')scanStep(now);
  GUN.render(dt);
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
  const dets=r.detections||[];if(dets.length)grab(vw,vh);
  M.boxes=dets.map(d=>{const b=d.boundingBox;const o={x:ox+b.originX*s,y:oy+b.originY*s,w:b.width*s,h:b.height*s,sc:d.categories[0]?d.categories[0].score:0,sig:sigOf(b,vw,vh)};o.sim=M.sig&&o.sig?bhat(o.sig,M.sig):0;return o});
  // en çok benzeyen ve eşiği geçen kişi rakip, diğerleri sivil (bir önceki karede rakip bulunduysa eşik biraz gevşer)
  let best=null,second=0;for(const b of M.boxes){if(!best||b.sim>best.sim){if(best)second=best.sim;best=b}else second=Math.max(second,b.sim)}
  // eşik + ikinci en benzer kişiden belirgin fark (benzer giyinen sivil yanlışlıkla rakip sayılmasın)
  const th=M.enemyT>0?SIM_TH-.06:SIM_TH;if(best&&M.sig&&best.sim>=th&&best.sim-second>=.08){best.enemy=true;M.enemyT=.6}else M.enemyT=Math.max(0,M.enemyT-.07);
  // ekranı kaplayan kişi = çok yakın (gerçek mesafe değil, görüntüdeki boyut)
  M.tooClose=M.boxes.some(b=>Math.min(b.y+b.h,H)-Math.max(b.y,0)>H*.95);
}
function draw(dt){
  X.clearRect(0,0,W,H);
  const tg=M.phase=='play'?onTarget():null,cx=W/2,cy=H/2;
  for(const b0 of M.boxes){
    const x0=Math.max(6,b0.x),y0=Math.max(6,b0.y),b={x:x0,y:y0,w:Math.min(W-6,b0.x+b0.w)-x0,h:Math.min(H-6,b0.y+b0.h)-y0};
    const play=M.phase=='play'||M.phase=='count';
    if(play&&!b0.enemy){X.strokeStyle='rgba(200,200,200,.45)';X.setLineDash([6,6]);X.lineWidth=1.5;X.strokeRect(b.x,b.y,b.w,b.h);X.setLineDash([]);X.font='700 12px "Chakra Petch",sans-serif';X.textAlign='center';X.fillStyle='rgba(220,220,220,.8)';X.fillText('SİVİL',b.x+b.w/2,Math.max(64,b.y-8));continue}
    const c=b0===tg?'#ff3b30':M.phase=='scan'?'#22f0ff':'#ff2e88',k=Math.min(b.w,b.h)*.18;X.strokeStyle=c;X.lineWidth=3;X.shadowColor=c;X.shadowBlur=10;X.beginPath();
    for(const[px,py,sx,sy]of[[b.x,b.y,1,1],[b.x+b.w,b.y,-1,1],[b.x,b.y+b.h,1,-1],[b.x+b.w,b.y+b.h,-1,-1]]){X.moveTo(px+sx*k,py);X.lineTo(px,py);X.lineTo(px,py+sy*k)}
    X.stroke();X.shadowBlur=0;
    if(play){
      // rakibin adı ve canı gerçek kişinin tepesinde
      const ty=Math.max(70,b.y-14),pw=Math.min(120,b.w*.8),px=b.x+b.w/2-pw/2;
      X.font='700 14px "Chakra Petch",sans-serif';X.textAlign='center';X.fillStyle='#fff';X.fillText(M.opName.toUpperCase(),b.x+b.w/2,ty-10);
      X.fillStyle='#ffffff33';X.fillRect(px,ty-4,pw,6);X.fillStyle=M.opHp>2?'#3bff8f':'#ff3b5c';X.fillRect(px,ty-4,pw*M.opHp/MAXHP,6);
    }
  }
  if(M.mf>0){const g=X.createRadialGradient(W*.8,H*.85,0,W*.8,H*.85,Math.max(W,H)*.7);g.addColorStop(0,'rgba(255,190,90,'+M.mf*3+')');g.addColorStop(1,'rgba(255,150,50,0)');X.fillStyle=g;X.fillRect(0,0,W,H)}
  for(const p of SP){p.life-=dt;p.x+=p.vx*dt;p.y+=p.vy*dt;p.vy+=500*dt;X.fillStyle=p.c;X.globalAlpha=Math.max(0,Math.min(1,p.life*4));X.fillRect(p.x-1.5,p.y-1.5,3,3)}X.globalAlpha=1;
  for(let i=SP.length-1;i>=0;i--)if(SP[i].life<=0)SP.splice(i,1);
  const cc=tg?'#ff3b30':'#e8fbff',gp=10+(M.bloom||0)*14;X.strokeStyle='rgba(0,0,0,.5)';X.lineWidth=4;
  for(const k of[0,1]){if(k){X.strokeStyle=cc;X.lineWidth=2}X.beginPath();X.moveTo(cx-gp-16,cy);X.lineTo(cx-gp,cy);X.moveTo(cx+gp,cy);X.lineTo(cx+gp+16,cy);X.moveTo(cx,cy-gp-16);X.lineTo(cx,cy-gp);X.moveTo(cx,cy+gp);X.lineTo(cx,cy+gp+16);X.stroke()}
  X.fillStyle=cc;X.fillRect(cx-1.5,cy-1.5,3,3);
  if(M.civT>0){X.font='700 14px "Chakra Petch",sans-serif';X.textAlign='center';X.fillStyle='#ffd23b';X.fillText('SİVİL – vurma!',cx,cy+50)}
  if(M.phase=='scan'&&M.scan){const k=Math.min(1,M.scan.n/SCAN_N);X.strokeStyle='#22f0ff';X.lineWidth=4;X.beginPath();X.arc(cx,cy,34,-Math.PI/2,-Math.PI/2+k*6.283);X.stroke()}
  for(const m of M.marks){m.life-=dt;X.strokeStyle='rgba(255,255,255,'+Math.max(0,m.life/.3)+')';X.lineWidth=3;X.beginPath();for(const[a,b2]of[[1,1],[1,-1],[-1,1],[-1,-1]]){X.moveTo(cx+a*8,cy+b2*8);X.lineTo(cx+a*18,cy+b2*18)}X.stroke()}
  M.marks=M.marks.filter(m=>m.life>0);
  if(M.inv>0&&M.phase=='play'){X.strokeStyle='rgba(34,240,255,'+(.35+.25*Math.sin(M.t*12))+')';X.lineWidth=10;X.strokeRect(5,5,W-10,H-10)}
  if(M.flash>0||M.dead>0){const a=M.dead>0?.45:M.flash*1.6;const g=X.createRadialGradient(cx,cy,Math.min(W,H)*.25,cx,cy,Math.max(W,H)*.75);g.addColorStop(0,'rgba(255,0,40,0)');g.addColorStop(1,'rgba(255,0,40,'+Math.min(.8,a)+')');X.fillStyle=g;X.fillRect(0,0,W,H)}
  if(M.phase=='play'&&!M.det)msgT<=0&&($$('lcMsg').innerHTML='<small>Kişi tanıma yok</small>');
}

// ---------- rakip tanıma: kıyafet renklerinden görünüm imzası ----------
const SCAN_N=10,SIGN=88,GC=document.createElement('canvas'),GX=GC.getContext('2d',{willReadFrequently:true});let GD=null,GS=1;
function grab(vw,vh){GS=160/vw;GC.width=160;GC.height=Math.round(vh*GS);GX.drawImage(V,0,0,GC.width,GC.height);try{GD=GX.getImageData(0,0,GC.width,GC.height)}catch(e){GD=null}}
function sigOf(b,vw,vh){
  if(!GD)return null;
  // iki bölge: gövde (üst kıyafet) ve bacaklar (alt kıyafet); baş hariç
  const h=new Float32Array(88),d=GD.data;
  const part=(fy0,fy1,o)=>{const x0=Math.max(0,Math.floor((b.originX+b.width*.25)*GS)),x1=Math.min(GD.width,Math.ceil((b.originX+b.width*.75)*GS)),y0=Math.max(0,Math.floor((b.originY+b.height*fy0)*GS)),y1=Math.min(GD.height,Math.ceil((b.originY+b.height*fy1)*GS));
    let n=0;for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++){const i=(y*GD.width+x)*4,r=d[i]/255,g=d[i+1]/255,bb=d[i+2]/255,mx=Math.max(r,g,bb),mn=Math.min(r,g,bb),c=mx-mn,sat=mx?c/mx:0;
      if(sat<.22||mx<.12){h[o+36+Math.min(7,mx*8|0)]++}else{let hu=mx==r?((g-bb)/c+6)%6:mx==g?(bb-r)/c+2:(r-g)/c+4;h[o+(hu/6*18|0)%18*2+(sat>.55?1:0)]++}n++}
    if(n)for(let k=o;k<o+44;k++)h[k]/=n;return n};
  if(part(.2,.55,0)<4)return null;if(!part(.6,.95,44))for(let k=44;k<88;k++)h[k]=h[k-44];
  return h;
}
function bhat(a,b){let s1=0,s2=0;for(let i=0;i<44;i++){s1+=Math.sqrt(a[i]*b[i]);s2+=Math.sqrt(a[i+44]*b[i+44])}return s1*.7+s2*.3}
function startScan(){audio();M.phase='scan';M.scan={n:0,acc:new Float32Array(SIGN),t:0,go:false};L.style.display='none';msg('RAKİBİNİ TARA',99,'Rakibini nişangâhın ortasına al ve TARA\'ya bas');$$('lcFire').textContent='TARA'}
function scanStep(){
  const sc=M.scan;if(!sc||!sc.go)return;const b=underCross();
  if(b&&b.sig&&b.sc>.5&&M.detT!==sc.t){sc.t=M.detT;for(let i=0;i<SIGN;i++)sc.acc[i]+=b.sig[i];sc.n++;beep(880+sc.n*40,880+sc.n*40,.04,'square',.04)}
  if(sc.n>=SCAN_N){M.sig=sc.acc.map(v=>v/sc.n);M.scan=null;M.phase='lobby';msg('',0);$$('lcFire').textContent='ATEŞ';L.style.display='grid';beep(990,1480,.18,'triangle',.1);detStatus();send({t:'scn'})}
}
M._scanFrom=b=>{M.sig=b.sig;detStatus()};

// ---------- sesler: gerçekçi tabanca ----------
const FX={
  on(){return typeof AC!='undefined'&&AC&&typeof nz=='function'},
  shot(){if(!this.on())return;const t=AC.currentTime;
    nz(.03,1.4,{type:'highpass',f:2200});                 // sert patlama
    nz(.22,1.1,{f:7000,f2:350,rev:.25});                  // gaz patlaması
    tone(140,38,.2,'sine',1.1);tone(260,90,.07,'triangle',.5); // göğüse vuran basınç
    nz(.4,.22,{f:1600,f2:180,rev:.9,t0:t+.025});          // oda yansıması
    nz(.018,.35,{type:'bandpass',f:3600,t0:t+.055});nz(.014,.28,{type:'bandpass',f:2300,t0:t+.085}); // sürgü mekanizması
    const k=.42+Math.random()*.12;tone(4300,4200,.06,'sine',.07,k);tone(5700,5600,.05,'sine',.05,k+.07);tone(3900,3880,.05,'sine',.04,k+.16)}, // yere düşen kovan
  dry(){if(!this.on())return;nz(.015,.4,{type:'bandpass',f:3000});tone(1800,1600,.02,'square',.05)},
  reload(){if(!this.on())return;const t=AC.currentTime;
    nz(.02,.4,{type:'bandpass',f:2600,t0:t+.05});nz(.08,.25,{f:900,t0:t+.25});          // şarjör çıkar
    nz(.03,.5,{type:'bandpass',f:1800,t0:t+.85});tone(300,200,.04,'square',.08,.85);      // şarjör tak
    nz(.05,.45,{type:'bandpass',f:3200,t0:t+1.25});nz(.04,.5,{type:'bandpass',f:2400,t0:t+1.42})}, // sürgü çek-bırak
  hit(){if(!this.on())return;nz(.05,.5,{type:'bandpass',f:1200});tone(1900,1200,.05,'triangle',.12)},
  hurt(){if(!this.on())return;tone(90,40,.25,'sine',1);nz(.12,.6,{f:1200,f2:200});snd('hurt')}
};

// ---------- 3D tabanca (three.js, tamamen kodla modellenir) ----------
const GUN=(()=>{
  const T=window.THREE,cv=$$('lcg');if(!T)return{fire(){},reload(){},render(){}};
  let rd=null,sc,cam,G,Sl,flash,fl2,pl,fN=0,kick=0,slide=0,lock=false,rlT=0,t=0;const shells=[],smoke=[];
  function tex(draw,n){const c=document.createElement('canvas');c.width=c.height=n||128;draw(c.getContext('2d'),c.width);const tx=new T.CanvasTexture(c);return tx}
  function init(){
    try{rd=new T.WebGLRenderer({canvas:cv,alpha:true,antialias:true})}catch(e){rd=null;return}
    rd.setPixelRatio(Math.min(devicePixelRatio||1,1.5));rd.outputEncoding=T.sRGBEncoding;rd.setClearColor(0,0);rd.physicallyCorrectLights=false;
    sc=new T.Scene();cam=new T.PerspectiveCamera(50,1,.01,10);
    // basit stüdyo ortamı: metal yansımaları için
    const env=new T.Scene();const sg=new T.SphereGeometry(5,24,12),cols=[];const P=sg.attributes.position;for(let i=0;i<P.count;i++){const y=P.getY(i)/5;const k=y>0?.25+.35*y:.05+.1*(1+y);cols.push(k,k,k*1.04)}
    sg.setAttribute('color',new T.Float32BufferAttribute(cols,3));env.add(new T.Mesh(sg,new T.MeshBasicMaterial({vertexColors:true,side:T.BackSide})));
    const pan=new T.Mesh(new T.PlaneGeometry(3,1.5),new T.MeshBasicMaterial({color:0xffffff}));pan.position.set(-2,2.5,1);pan.lookAt(0,0,0);env.add(pan);
    const pm=new T.PMREMGenerator(rd);sc.environment=pm.fromScene(env,.03).texture;pm.dispose();
    sc.add(new T.HemisphereLight(0xdfe6ff,0x202024,.22));const dl=new T.DirectionalLight(0xffffff,.85);dl.position.set(-1,2,1.5);sc.add(dl);
    pl=new T.PointLight(0xffa040,0,1.2,2);sc.add(pl);
    const stip=tex((x,n)=>{const im=x.createImageData(n,n);for(let i=0;i<im.data.length;i+=4){const v=90+Math.random()*120;im.data[i]=im.data[i+1]=im.data[i+2]=v;im.data[i+3]=255}x.putImageData(im,0,0)},64);stip.wrapS=stip.wrapT=T.RepeatWrapping;stip.repeat.set(3,6);
    const metal=new T.MeshStandardMaterial({color:0x1f2125,metalness:.85,roughness:.36}),dark=new T.MeshStandardMaterial({color:0x0c0c0e,metalness:.5,roughness:.5}),
      poly=new T.MeshStandardMaterial({color:0x101113,metalness:.05,roughness:.85,bumpMap:stip,bumpScale:.0012,envMapIntensity:.35}),polyS=new T.MeshStandardMaterial({color:0x131416,metalness:.05,roughness:.6,envMapIntensity:.45}),
      dot=new T.MeshBasicMaterial({color:0xd8ff9a});
    for(const m of[metal,dark,poly,polyS])m.color.convertSRGBToLinear();
    const box=(w,h,d,m,x,y,z,p)=>{const o=new T.Mesh(new T.BoxGeometry(w,h,d),m);o.position.set(x,y,z);(p||G).add(o);return o};
    G=new T.Group();sc.add(G);
    Sl=new T.Group();G.add(Sl);
    box(.029,.031,.19,metal,0,.016,-.075,Sl);box(.025,.006,.17,metal,0,.034,-.08,Sl);
    for(let i=0;i<7;i++)box(.0295,.024,.0018,dark,0,.016,.012-i*.0045,Sl);                 // tırtıklar
    box(.0025,.012,.034,dark,.0141,.022,-.055,Sl);                                         // kovan çıkış penceresi
    box(.004,.006,.005,dark,0,.04,-.163,Sl);const fd=new T.Mesh(new T.SphereGeometry(.0013,8,6),dot);fd.position.set(0,.041,-.1655);Sl.add(fd);
    box(.006,.007,.006,dark,-.007,.039,.006,Sl);box(.006,.007,.006,dark,.007,.039,.006,Sl);
    for(const sx of[-.0035,.0035]){const d=new T.Mesh(new T.SphereGeometry(.0011,8,6),dot);d.position.set(sx*2.2,.041,.0095);Sl.add(d)}
    const br=new T.Mesh(new T.CylinderGeometry(.0068,.0068,.012,16),metal);br.rotation.x=Math.PI/2;br.position.set(0,.019,-.172);Sl.add(br);
    const bore=new T.Mesh(new T.CircleGeometry(.0042,16),new T.MeshBasicMaterial({color:0}));bore.position.set(0,.019,-.1781);bore.rotation.y=Math.PI;Sl.add(bore);
    box(.027,.019,.155,polyS,0,-.009,-.072);box(.021,.007,.05,polyS,0,-.021,-.12);         // gövde ve ray
    for(let i=0;i<3;i++)box(.022,.002,.006,dark,0,-.0245,-.105-i*.013);
    box(.021,.004,.042,polyS,0,-.043,-.052);box(.021,.028,.005,polyS,0,-.03,-.073);        // tetik korkuluğu
    const tr=box(.005,.017,.004,dark,0,-.025,-.046);tr.rotation.x=.3;
    const gp=box(.028,.105,.047,poly,0,-.062,.006);gp.rotation.x=-.3;                       // kabza
    const mb=box(.031,.009,.05,polyS,0,-.115,.023);mb.rotation.x=-.3;
    box(.03,.012,.022,polyS,0,-.006,.022);                                                  // kabza üstü
    // namlu alevi: yıldız biçimli parlama
    const ftx=tex((x,n)=>{const c=n/2;let g=x.createRadialGradient(c,c,0,c,c,c);g.addColorStop(0,'rgba(255,255,230,1)');g.addColorStop(.15,'rgba(255,220,120,.95)');g.addColorStop(.45,'rgba(255,140,40,.45)');g.addColorStop(1,'rgba(255,80,0,0)');x.fillStyle=g;x.fillRect(0,0,n,n);
      x.globalCompositeOperation='lighter';for(let i=0;i<9;i++){x.save();x.translate(c,c);x.rotate(i/9*6.28+Math.random()*.3);const L=c*(.6+Math.random()*.4);const g2=x.createLinearGradient(0,0,L,0);g2.addColorStop(0,'rgba(255,230,150,.9)');g2.addColorStop(1,'rgba(255,120,20,0)');x.fillStyle=g2;x.beginPath();x.moveTo(0,-c*.05);x.lineTo(L,0);x.lineTo(0,c*.05);x.fill();x.restore()}},128);
    const fm=new T.SpriteMaterial({map:ftx,blending:T.AdditiveBlending,depthWrite:false,transparent:true});
    flash=new T.Sprite(fm);flash.scale.set(.11,.11,1);flash.position.set(0,.019,-.2);flash.visible=false;Sl.add(flash);
    fl2=new T.Sprite(fm.clone());fl2.scale.set(.05,.05,1);fl2.position.set(0,.019,-.24);fl2.visible=false;Sl.add(fl2);
    const stx=tex((x,n)=>{const c=n/2,g=x.createRadialGradient(c,c,0,c,c,c);g.addColorStop(0,'rgba(200,200,200,.55)');g.addColorStop(1,'rgba(200,200,200,0)');x.fillStyle=g;x.fillRect(0,0,n,n)},64);
    G.userData.smokeMat=new T.SpriteMaterial({map:stx,transparent:true,depthWrite:false});
    G.userData.brass=new T.MeshStandardMaterial({color:0xc9a243,metalness:1,roughness:.28});G.userData.brass.color.convertSRGBToLinear();G.userData.shellG=new T.CylinderGeometry(.0046,.0046,.019,10);
  }
  function size(){if(!rd)return;const w=innerWidth,h=innerHeight;rd.setSize(w,h,false);cam.aspect=w/h;
    // yatay ve dikey ekranda silah sağ altta kalsın
    const p=w<h;cam.fov=p?60:42;cam.updateProjectionMatrix();G.userData.base=p?[.075,-.13,-.56]:[.17,-.115,-.42]}
  function fire(empty){if(!rd)return;kick=1;slide=1;lock=empty;fN=2;flash.visible=fl2.visible=true;flash.material.rotation=Math.random()*6.28;const s0=.09+Math.random()*.05;flash.scale.set(s0,s0,1);fl2.scale.set(s0*.5,s0*.5,1);pl.intensity=3.5;
    // kovan fırlat
    const sh=new T.Mesh(G.userData.shellG,G.userData.brass);const p=new T.Vector3(.016,.024,-.055);Sl.localToWorld(p);sh.position.copy(p);sh.rotation.set(Math.random()*3,0,Math.PI/2);sc.add(sh);
    const dir=new T.Vector3(1.1+Math.random()*.4,1.2+Math.random()*.5,.25).applyQuaternion(G.quaternion);shells.push({m:sh,v:dir,w:new T.Vector3(Math.random()*30,Math.random()*30,Math.random()*30),life:.8});
    for(let i=0;i<3;i++){const sm=new T.Sprite(G.userData.smokeMat.clone());const q=new T.Vector3(0,.02,-.2-i*.02);Sl.localToWorld(q);sm.position.copy(q);sm.scale.set(.03,.03,1);sc.add(sm);smoke.push({m:sm,life:.9+i*.2,v:new T.Vector3((Math.random()-.5)*.05,.06+Math.random()*.04,-.05)})}}
  function reload(){rlT=RELOAD;lock=false}
  function render(dt){
    if(!M.on)return;if(!rd&&!G){init();if(rd)size()}if(!rd)return;
    if(G.userData.w!==innerWidth||G.userData.h!==innerHeight){G.userData.w=innerWidth;G.userData.h=innerHeight;size()}
    const vis=M.phase=='play'||M.phase=='count'||M.phase=='drop';cv.style.display=vis?'block':'none';if(!vis)return;
    t+=dt;kick*=Math.exp(-dt*13);slide=lock?1:slide*Math.exp(-dt*28);
    if(fN<=0)flash.visible=fl2.visible=false;pl.intensity=fN>0?3.5:pl.intensity*Math.exp(-dt*40);
    const b=G.userData.base,rl=rlT>0?Math.sin(Math.min(1,(RELOAD-rlT)/RELOAD)*Math.PI):0;if(rlT>0){rlT-=dt;if(rlT<=0)slide=1}
    const dead=M.dead>0?1:0;
    G.position.set(b[0]+Math.sin(t*1.3)*.002,b[1]+Math.sin(t*2.1)*.0025-rl*.05-dead*.12,b[2]+kick*.04);
    G.rotation.set(.04+kick*.24+rl*.6,.32,-.05+rl*.5);
    Sl.position.z=slide*.026;
    pl.position.set(0,.02,-.2);Sl.localToWorld(pl.position);
    for(let i=shells.length-1;i>=0;i--){const s=shells[i];s.life-=dt;s.v.y-=9.8*dt*.5;s.m.position.addScaledVector(s.v,dt*.5);s.m.rotation.x+=s.w.x*dt;s.m.rotation.y+=s.w.y*dt;if(s.life<=0){sc.remove(s.m);shells.splice(i,1)}}
    for(let i=smoke.length-1;i>=0;i--){const s=smoke[i];s.life-=dt;s.m.position.addScaledVector(s.v,dt);const k=1.2-s.life;s.m.scale.set(.03+k*.08,.03+k*.08,1);s.m.material.opacity=Math.max(0,s.life*.6);if(s.life<=0){sc.remove(s.m);s.m.material.dispose();smoke.splice(i,1)}}
    if(M._fh){fN=2;flash.visible=fl2.visible=true}rd.render(sc,cam);fN--;
  }
  addEventListener('resize',()=>{if(rd)size()});
  return{fire,reload,render};
})();

// ---------- giriş / çıkış ----------
const fb=$$('lcFire');
fb.addEventListener('pointerdown',e=>{e.preventDefault();try{fb.setPointerCapture(e.pointerId)}catch(x){}audio();if(M.phase=='scan'){if(M.scan)M.scan.go=true;return}M.holding=true;fire()});
$$('lcRl').addEventListener('click',()=>{audio();reload()});
for(const ev of['pointerup','pointercancel','lostpointercapture'])fb.addEventListener(ev,()=>{M.holding=false});
$$('lcX').addEventListener('click',()=>{if(M.phase=='scan'){M.scan=null;M.phase='lobby';msg('',0);$$('lcFire').textContent='ATEŞ';L.style.display='grid';return}if(M.phase=='play'||M.phase=='count'||M.phase=='drop'){if(confirm('Maçtan çıkılsın mı?'))exit()}else exit()});
function open(code){
  M.on=true;window.LC_ON=true;root.classList.add('on');rs();
  Object.assign(M,{phase:'lobby',conn:null,ready:false,opReady:false,boxes:[],myK:0,opK:0,opName:'RAKİP',sig:null,scan:null});$$('lcFire').textContent='ATEŞ';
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
