// YAKIN SAVAŞ: aynı ortamdaki 2 oyuncu, QR ile oda, kamerada gerçek insanı hedefleme.
// Mevcut oyundan ayrı çalışır; sadece ses (initAudio/SND/tone) ve titreşimi (vib) ödünç alır.
(function(){
'use strict';
const KILLS=5,MAXHP=10,GAP=.2,MAG=12,RELOAD=1.7,SIM_TH=.72,RESPAWN=3,INV=2,HIT_GAP=.18,DROP=20,PFX='neonavci-yk-';
// Silahlar: gap = atış arası (sn), sp/bl = saçılma (ekranın kısa kenarına oran), pel = saçma sayısı, max = tek atışta en fazla hasar
const WPN={p:{n:'TABANCA',gap:.2,mag:12,rl:1.7,dmg:2,hd:4,sp:0,bl:0,pel:1,max:4},
  r:{n:'TARAMALI',gap:.1,mag:30,rl:2.3,dmg:1,hd:2,sp:.012,bl:.045,pel:1,max:2},
  s:{n:'POMPALI',gap:.85,mag:6,rl:0,dmg:1,hd:2,sp:.075,bl:0,pel:8,max:9}};
// bomba: nişangâhın çevresindeki rakiplere hasar; sis: atanı birkaç saniye rakiplerin gözünden gizler
const NADES=2,SMOKES=1,SMOKE=7,NADE={n:'BOMBA',gap:1.2,max:6};
// grup maçı: ölen 5 sn sonra doğar, herkesin 5 ölüm hakkı var; hakkı biten elenir, takımı tamamen elenen kaybeder
const LIVES=5,RESPAWN_G=5,TLIM=120; // maç süresi: 2 dakika
const out=p=>!!p&&((p.d|0)>=LIVES);
const fullAmmo=()=>({p:WPN.p.mag,r:WPN.r.mag,s:WPN.s.mag});
// arayüz simgeleri (silah siluetleri ve düğme simgeleri)
const IC={
  p:'<svg viewBox="0 0 64 40"><path d="M7 7h49l3 2v8H33l-1 3h-5l-1 2-4 15H10l5-18H8L6 16z"/><path d="M24 20q0 6 7 6h2v-3h-2q-3 0-3-3" opacity=".8"/><rect x="50" y="4" width="4" height="3"/></svg>',
  r:'<svg viewBox="0 0 120 40"><path d="M2 13l22-1v-2h50v2h26v3h18v3h-18v3H74v1H58l4 14-8 1-4-15h-8l-3 11h-7l3-12h-6v-1L7 28l-5-2z"/><rect x="38" y="5" width="14" height="5" rx="1"/></svg>',
  s:'<svg viewBox="0 0 120 40"><path d="M2 15l29-4h24v2h63v3H86v4H66v-4H55v5H40l-1 2h-5l-3 0-22 7-7-1z"/><path d="M34 21q0 6 6 6h3v-3h-3q-3 0-3-3" opacity=".8"/></svg>',
  rl:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M20 12a8 8 0 1 1-2.4-5.7"/><path d="M20 4v5h-5"/></svg>',
  zm:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="12" r="8"/><path d="M12 2v6M12 16v6M2 12h6M16 12h6"/><circle cx="12" cy="12" r="1" fill="currentColor"/></svg>',
  fire:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="2.2" fill="currentColor"/><path d="M12 1.5v5M12 17.5v5M1.5 12h5M17.5 12h5"/></svg>'};
// silah kartı istatistikleri (0-1)
const WST={p:{h:.45,z:.5,m:.4,r:.7,t:'Dengeli, kafadan 4 hasar'},r:{h:.25,z:1,m:1,r:.85,t:'Seri atış, uzun şarjör'},s:{h:1,z:.15,m:.2,r:.3,t:'Yakında tek atışta çok hasar'}};
function wpPick(){return `<div class="lcwp"><h3>SİLAHIN</h3><div class="lcwpg">${['p','r','s'].map(k=>`<button class="lcwc${k==M.w?' on':''}" data-pw="${k}">${IC[k]}<b>${WPN[k].n}</b>
  ${[['HASAR','h'],['HIZ','z'],['ŞARJÖR','m'],['MENZİL','r']].map(([n,q])=>`<span class="st"><em>${n}</em><i><u style="width:${WST[k][q]*100}%"></u></i></span>`).join('')}</button>`).join('')}</div><p class="note">${WST[M.w].t} · Maçta silah sadece başta ve ölünce değişir</p></div>`}
function wpBind(){L.querySelectorAll('[data-pw]').forEach(b=>b.onclick=()=>{const k=b.dataset.pw;M.w=k;M.ammo=WPN[k].mag;saveW(k);beep(700,900,.05,'square',.04);L.querySelectorAll('[data-pw]').forEach(x=>x.classList.toggle('on',x.dataset.pw==k));const n=L.querySelector('.lcwp .note');if(n)n.textContent=WST[k].t+' · Maçta silah sadece başta ve ölünce değişir'})}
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
#lcZm{position:absolute;right:calc(max(18px,env(safe-area-inset-right)) + 26px);bottom:calc(max(18px,env(safe-area-inset-bottom)) + 124px);width:58px;height:58px;border-radius:50%;border:1px solid #22f0ff88;background:#05060fa0;color:#22f0ff;font:900 9px Orbitron,sans-serif;padding:0}
#lcZm.on{background:#22f0ff33;border-color:#22f0ff;box-shadow:0 0 16px #22f0ff88;color:#fff}
#lcNd,#lcSm{position:absolute;bottom:calc(max(18px,env(safe-area-inset-bottom)) + 128px);width:52px;height:52px;border-radius:50%;border:1px solid #ffb34788;background:#05060fa0;color:#ffb347;font:900 7.5px Orbitron,sans-serif;padding:0;line-height:1.25}
#lcNd{right:calc(max(18px,env(safe-area-inset-right)) + 94px)}#lcSm{right:calc(max(18px,env(safe-area-inset-right)) + 150px);border-color:#cfd8e088;color:#cfd8e0}
#lcNd img,#lcSm img{height:34px;display:block;margin:0 auto;pointer-events:none}#lcNd b,#lcSm b{position:absolute;right:-3px;top:-3px;min-width:18px;height:18px;border-radius:9px;background:#ffb347;color:#05060f;font:900 11px/18px Orbitron,sans-serif}#lcSm b{background:#cfd8e0}
#lcNd{right:calc(max(18px,env(safe-area-inset-right)) + 92px)!important}#lcSm{right:calc(max(18px,env(safe-area-inset-right)) + 152px)!important}#lcNd.no,#lcSm.no{opacity:.35}
#lcTop{position:absolute;left:0;right:0;top:max(10px,env(safe-area-inset-top));display:flex;justify-content:center;gap:14px;align-items:center;pointer-events:none;font:700 15px "Chakra Petch",sans-serif;color:#e8fbff;text-shadow:0 1px 4px #000}
#lcSc{font:900 28px Orbitron,sans-serif;color:#e8fbff;text-shadow:0 1px 3px #000,0 0 10px #22f0ffaa}
#lcSt{position:absolute;left:0;right:0;top:calc(max(10px,env(safe-area-inset-top)) + 62px);text-align:center;font:700 13px "Chakra Petch",sans-serif;color:#ffd23b;text-shadow:0 1px 4px #000;pointer-events:none}
#lcGoal{position:absolute;left:0;right:0;top:calc(max(10px,env(safe-area-inset-top)) + 38px);text-align:center;font:700 11px "Chakra Petch",sans-serif;color:#e8fbffaa;text-shadow:0 1px 3px #000;pointer-events:none}
#lcTop #lcMe,#lcTop #lcOp{font:900 13px Orbitron,sans-serif;letter-spacing:1px}
#lcFeed{position:absolute;right:max(10px,env(safe-area-inset-right));top:calc(max(10px,env(safe-area-inset-top)) + 80px);text-align:right;font:700 13px "Chakra Petch",sans-serif;color:#e8fbff;text-shadow:0 1px 3px #000;pointer-events:none}
#lcFeed div{background:#05060f99;border-radius:8px;padding:3px 8px;margin:3px 0;display:inline-block;clear:both;float:right}
#lcRos{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin:8px 0;text-align:left}
.lct h3{margin:2px 0 4px;font:900 13px Orbitron,sans-serif}.lct h3 small{opacity:.6;font-size:11px}
.lcp{display:flex;align-items:center;gap:4px;background:#0b1024;border:1px solid #ffffff1a;border-radius:10px;padding:5px 6px;margin:4px 0;min-height:44px}
.lcp .n{flex:1;min-width:0;display:flex;flex-direction:column}
.lcp b{font:700 13px "Chakra Petch",sans-serif;color:#e8fbff;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.lcp i{font:600 11px "Chakra Petch",sans-serif;font-style:normal;color:#9fb3c8}.lcp i.ok{color:#3bff8f}
.lcp button{font:900 11px Orbitron,sans-serif;padding:0 7px;min-width:36px;height:34px;border-radius:8px;border:1px solid #22f0ff88;background:#22f0ff22;color:#e8fbff}
.lcp button:disabled{opacity:.35}
.lcp.off{opacity:.45}
.lcTab{width:100%;border-collapse:collapse;margin:8px 0;font:700 13px "Chakra Petch",sans-serif;color:#e8fbff}
.lcTab th{font:900 10px Orbitron,sans-serif;color:#9fb3c8;padding:4px}.lcTab td{padding:5px 4px;border-top:1px solid #ffffff14;text-align:center}.lcTab td:first-child,.lcTab th:first-child{text-align:left}
#lcW{position:absolute;left:max(12px,env(safe-area-inset-left));bottom:calc(max(22px,env(safe-area-inset-bottom)) + 74px);display:none;gap:6px}
#lcW button{font:900 10px Orbitron,sans-serif;color:#e8fbff;background:#05060fa0;border:1px solid #ffffff44;border-radius:10px;padding:0 9px;height:40px}
#lcW button.on{border-color:#ffd23b;color:#ffd23b;box-shadow:0 0 12px #ffd23b66}
#lcGr{position:absolute;inset:-50%;pointer-events:none;opacity:.1;mix-blend-mode:overlay;background-size:160px;animation:lcgr .45s steps(4) infinite}
@keyframes lcgr{0%{transform:translate(0,0)}25%{transform:translate(-6%,4%)}50%{transform:translate(5%,-7%)}75%{transform:translate(-8%,-3%)}100%{transform:translate(0,0)}}
#lcVg{position:absolute;inset:0;pointer-events:none;background:radial-gradient(ellipse at center,transparent 55%,rgba(0,0,0,.38) 100%)}
#lcErr{position:absolute;left:8px;right:8px;bottom:calc(max(18px,env(safe-area-inset-bottom)) + 120px);font:600 11px/1.3 "Chakra Petch",sans-serif;color:#ff8a9a;text-shadow:0 1px 3px #000;pointer-events:none;text-align:left}
#lcMsg{position:absolute;left:0;right:0;top:34%;text-align:center;font:900 clamp(26px,8vw,46px)/1.1 Orbitron,sans-serif;color:#22f0ff;text-shadow:0 0 18px #22f0ff;pointer-events:none;padding:0 16px}
#lcMsg small{display:block;font:700 15px "Chakra Petch",sans-serif;color:#e8fbff;margin-top:8px;text-shadow:0 1px 4px #000}
#lcFire{position:absolute;right:max(18px,env(safe-area-inset-right));bottom:max(18px,env(safe-area-inset-bottom));width:110px;height:110px;border-radius:50%;border:2px solid #ff2e88;background:#ff2e8833;color:#fff;font:900 16px Orbitron,sans-serif;box-shadow:0 0 26px #ff2e8888}
#lcFire.no{opacity:.35}
#lcEn{position:absolute;right:max(18px,env(safe-area-inset-right));bottom:calc(max(18px,env(safe-area-inset-bottom)) + 122px);width:110px;height:6px;border-radius:3px;background:#ffffff22;overflow:hidden}
#lcEn b{display:block;height:100%;background:#22f0ff}
#lcHp{position:absolute;left:max(16px,env(safe-area-inset-left));bottom:max(22px,env(safe-area-inset-bottom));display:flex;gap:6px}
#lcHp{gap:4px!important}#lcHp i{width:12px;height:10px;border-radius:3px;background:#3bff8f;box-shadow:0 0 8px #3bff8f}
#lcHp i.off{background:#ffffff22;box-shadow:none}
#lcX{position:absolute;left:max(12px,env(safe-area-inset-left));top:max(10px,env(safe-area-inset-top));width:44px;height:44px;border-radius:12px;border:1px solid #22f0ff66;background:#05060fb0;color:#22f0ff;font:900 18px sans-serif}
#lcL{position:absolute;inset:0;display:grid;padding:20px;background:linear-gradient(#05060fdd,#05060ff4);overflow:auto;z-index:2}
#lcL{place-items:start center}#lcL>.card{margin:auto}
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
/* ===== taktik arayüz ===== */
#lc svg{display:block;fill:currentColor}#lc svg[fill="none"]{fill:none}
#lc button{-webkit-tap-highlight-color:transparent;transition:transform .08s,background .15s}
#lc button:active{transform:scale(.93)}
#lcTop{left:50%;right:auto;transform:translateX(-50%);gap:0;white-space:nowrap;width:max-content;background:linear-gradient(180deg,rgba(8,10,14,.72),rgba(8,10,14,.5));border:1px solid rgba(255,255,255,.14);border-radius:12px;padding:0;overflow:hidden;box-shadow:0 4px 18px rgba(0,0,0,.35);backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px)}
#lcTop #lcMe,#lcTop #lcOp{font:800 11px Orbitron,sans-serif;letter-spacing:1.5px;padding:10px 12px;text-shadow:none}
#lcTop #lcMe{border-right:1px solid rgba(255,255,255,.1)}#lcTop #lcOp{border-left:1px solid rgba(255,255,255,.1)}
#lcSc{font:900 22px Orbitron,sans-serif;text-shadow:0 1px 2px #000;padding:4px 14px;letter-spacing:1px}
#lcGoal{top:calc(max(10px,env(safe-area-inset-top)) + 46px);color:#d9e2ea}
#lcSt{top:calc(max(10px,env(safe-area-inset-top)) + 68px);font-size:12px;color:#ffd166}
#lcX{width:42px;height:42px;border-radius:12px;border:1px solid rgba(255,255,255,.2);background:rgba(8,10,14,.6);color:#fff;font-size:16px;backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px)}
#lcAm{bottom:calc(max(16px,env(safe-area-inset-bottom)) + 26px);font:inherit;text-shadow:none;background:linear-gradient(90deg,rgba(8,10,14,.7),rgba(8,10,14,.25));border-left:3px solid #ffd166;border-radius:4px 10px 10px 4px;padding:6px 14px 6px 10px;min-width:118px}
#lcAm .wn{display:flex;align-items:center;gap:7px;color:#cfd8e0;font:800 10px Orbitron,sans-serif;letter-spacing:1px}
#lcAm .wn svg{height:15px;width:auto;opacity:.9}
#lcAm .ac{display:flex;align-items:baseline;gap:5px;margin-top:1px}
#lcAm .ac b{font:900 28px/1 Orbitron,sans-serif;color:#fff;text-shadow:0 1px 3px #000}
#lcAm .ac span{font:700 13px Orbitron,sans-serif;color:#ffffff88}
#lcAm .ac.low b{color:#ff5a4f}
#lcAm small{display:block;position:absolute;left:10px;top:-18px;font:800 11px "Chakra Petch",sans-serif;color:#ffd166;text-shadow:0 1px 3px #000;white-space:nowrap}
#lcHp{bottom:max(16px,env(safe-area-inset-bottom));align-items:center;gap:8px!important}
#lcHp b{font:900 12px Orbitron,sans-serif;color:#fff;text-shadow:0 1px 3px #000;min-width:34px}
#lcHp div{display:flex;gap:2px;padding:3px;background:rgba(8,10,14,.55);border-radius:4px;border:1px solid rgba(255,255,255,.12)}
#lcHp i{width:11px!important;height:7px!important;border-radius:1px!important;background:#e9f2f7!important;box-shadow:none!important}
#lcHp i.off{background:rgba(255,255,255,.12)!important}
#lcHp.low i:not(.off){background:#ff4b3e!important;animation:lchp .8s infinite}#lcHp.low b{color:#ff6b5e}
@keyframes lchp{50%{opacity:.45}}
#lcFire{width:104px;height:104px;border:2px solid rgba(255,255,255,.55);background:radial-gradient(circle at 50% 40%,rgba(255,80,60,.35),rgba(120,10,10,.35) 60%,rgba(10,10,14,.45));box-shadow:0 0 0 6px rgba(255,255,255,.06),0 6px 20px rgba(0,0,0,.45);color:#fff;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:3px;padding:0}
#lcFire svg{width:42px;height:42px}#lcFire span{font:800 10px Orbitron,sans-serif;letter-spacing:2px}
#lcRl,#lcZm{width:58px;height:58px;border:1.5px solid rgba(255,255,255,.4);background:rgba(8,10,14,.55);color:#fff;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;padding:0;box-shadow:0 4px 14px rgba(0,0,0,.35);backdrop-filter:blur(4px);-webkit-backdrop-filter:blur(4px)}
#lcRl svg,#lcZm svg{width:24px;height:24px}#lcRl span,#lcZm span{font:800 7.5px Orbitron,sans-serif;letter-spacing:.5px}
#lcRl{right:calc(max(18px,env(safe-area-inset-right)) + 116px);bottom:calc(max(18px,env(safe-area-inset-bottom)) + 6px)}
#lcZm.on{background:rgba(255,209,102,.25);border-color:#ffd166;color:#ffd166;box-shadow:0 0 14px rgba(255,209,102,.4)}
#lcNd,#lcSm{border:1.5px solid rgba(255,255,255,.35);background:rgba(8,10,14,.55);box-shadow:0 4px 14px rgba(0,0,0,.35)}
#lcNd b{background:#ffd166!important}#lcSm b{background:#dfe6ec!important}
#lcW{bottom:calc(max(16px,env(safe-area-inset-bottom)) + 96px);gap:6px;align-items:flex-end}
#lcW em{display:none}
#lcW button{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;height:48px;min-width:72px;padding:3px 8px;border-radius:8px;border:1px solid rgba(255,255,255,.22);background:rgba(8,10,14,.6);color:#cfd8e0}
#lcW button svg{height:17px;width:auto}#lcW button span{font:800 8.5px Orbitron,sans-serif;letter-spacing:.5px}
#lcW button.on{border-color:#ffd166;color:#ffd166;background:rgba(255,209,102,.14);box-shadow:0 0 12px rgba(255,209,102,.3)}
/* ölünce: ortada büyük silah seçimi */
#lcW.pick{left:50%;transform:translateX(-50%);bottom:auto;top:56%;flex-wrap:wrap;justify-content:center;width:min(92vw,380px);background:rgba(8,10,14,.72);border:1px solid rgba(255,255,255,.16);border-radius:14px;padding:10px;z-index:3}
#lcW.pick em{display:block;width:100%;text-align:center;font:800 11px Orbitron,sans-serif;letter-spacing:2px;color:#ffd166;font-style:normal;margin-bottom:4px}
#lcW.pick button{height:66px;flex:1}#lcW.pick button svg{height:24px}
#lcMsg{font-weight:900;color:#fff;text-shadow:0 2px 12px rgba(0,0,0,.8),0 0 2px #000;letter-spacing:1px}
#lcMsg small{font-weight:700;color:#e3eaf0}
#lcFeed div{background:rgba(8,10,14,.62);border-left:2px solid rgba(255,255,255,.35);border-radius:4px}
#lcVg{background:radial-gradient(ellipse at center,transparent 58%,rgba(0,0,0,.42) 100%)}
/* lobi: silah kartları */
.lcwp{margin:10px 0 6px;text-align:left}.lcwp h3{margin:0 0 6px;font:900 12px Orbitron,sans-serif;letter-spacing:2px;color:#9fb3c8}
.lcwpg{display:grid;grid-template-columns:repeat(3,1fr);gap:6px}
.lcwc{display:flex;flex-direction:column;align-items:stretch;gap:3px;padding:8px 7px;border-radius:12px;border:1px solid #ffffff22;background:#0b1024;color:#cfd8e0;font:inherit;text-align:left}
.lcwc svg{height:24px;width:100%;fill:currentColor;margin-bottom:2px}
.lcwc b{font:900 10px Orbitron,sans-serif;letter-spacing:.5px;text-align:center;margin-bottom:2px}
.lcwc .st{display:flex;align-items:center;gap:4px}.lcwc .st em{font:700 8px "Chakra Petch",sans-serif;font-style:normal;width:36px;color:#9fb3c8}
.lcwc .st i{flex:1;height:4px;background:#ffffff18;border-radius:2px;overflow:hidden}.lcwc .st u{display:block;height:100%;background:#9fb3c8}
.lcwc.on{border-color:#ffd166;color:#ffd166;background:#ffd16614;box-shadow:0 0 14px #ffd16633}.lcwc.on .st u{background:#ffd166}
.lcwp .note{font:600 11px "Chakra Petch",sans-serif;color:#9fb3c8;margin:6px 0 0;text-align:center}
`;
const st=document.createElement('style');st.textContent=css;document.head.appendChild(st);
const root=document.createElement('div');root.id='lc';
root.innerHTML=`<video id="lcv" playsinline muted autoplay></video><canvas id="lcc"></canvas>
<div id="lcTop"><span id="lcMe">MAVİ</span><span id="lcSc">0 - 0</span><span id="lcOp">KIRMIZI</span></div><div id="lcGoal"></div><div id="lcFeed"></div>
<div id="lcSt"></div><div id="lcErr"></div><div id="lcMsg"></div>
<canvas id="lcg"></canvas><div id="lcGr"></div><div id="lcVg"></div><div id="lcHp"></div><div id="lcAm"></div><div id="lcW"><em>SİLAH SEÇ</em><button data-w="p">${IC.p}<span>TABANCA</span></button><button data-w="r">${IC.r}<span>TARAMALI</span></button><button data-w="s">${IC.s}<span>POMPALI</span></button></div>
<button id="lcFire" aria-label="Ateş et">${IC.fire}<span>ATEŞ</span></button><button id="lcRl" aria-label="Şarjör değiştir">${IC.rl}<span>DOLDUR</span></button><button id="lcZm" aria-label="Dürbün">${IC.zm}<span>DÜRBÜN</span></button><button id="lcNd" aria-label="Bomba at">BOMBA<b>2</b></button><button id="lcSm" aria-label="Sis at">SİS<b>1</b></button><button id="lcX" aria-label="Çık">✕</button>
<div id="lcL"></div>`;
document.body.appendChild(root);
const $$=id=>document.getElementById(id);
// kamera görüntüsüyle 3D silahı birleştiren ince film kumlanması
{const c=document.createElement('canvas');c.width=c.height=160;const x=c.getContext('2d'),im=x.createImageData(160,160);for(let i=0;i<im.data.length;i+=4){const v=Math.random()*255;im.data[i]=im.data[i+1]=im.data[i+2]=v;im.data[i+3]=255}x.putImageData(im,0,0);$$('lcGr').style.backgroundImage='url('+c.toDataURL()+')'}
const V=$$('lcv');V.addEventListener('pause',()=>{if(M.on&&M.stream)V.play().catch(()=>{})});const C=$$('lcc'),X=C.getContext('2d'),L=$$('lcL');
let W=0,H=0;
function rs(){const r=Math.min(devicePixelRatio||1,2);W=innerWidth;H=innerHeight;C.width=W*r;C.height=H*r;X.setTransform(r,0,0,r,0,0)}
addEventListener('resize',rs);

// ---------- durum ----------
// Takımlar: A (MAVİ) ve B (KIRMIZI), takım başına en fazla 5 kişi. Oda sahibinin telefonu merkezdir (yıldız bağlantı).
const TEAMS={A:{n:'MAVİ',c:'#22f0ff'},B:{n:'KIRMIZI',c:'#ff3b5c'}},TEAM_MAX=5;
function pid0(){const r=()=>Math.random().toString(36).slice(2,10);try{let v=localStorage.getItem('neonAvciPid');if(!v){v=r();localStorage.setItem('neonAvciPid',v)}return v}catch(e){return r()}}
const M={on:false,phase:'lobby',host:false,code:'',name:'',me:pid0(),pl:{},peer:null,conn:null,conns:{},stream:null,det:null,detErr:'',boxes:[],
  hp:MAXHP,myK:0,opK:0,sc:{A:0,B:0},target:KILLS,w:savedW(),am:fullAmmo(),bl:0,swT:0,lastHitBy:{},ammo:MAG,rl:0,scan:null,seen:{},fireT:0,holding:false,dead:0,inv:0,lastHit:0,beams:[],marks:[],flash:0,tooClose:false,
  ready:false,lastMsg:0,dropT:0,ping:0,t:0,cd:0,detT:0,fps:0,feed:[]};
window.LC=M; // testler için
const ACX=()=>window.NAV?NAV.ac():null;
function snd(k,...a){try{const S_=window.NAV&&NAV.snd();if(S_&&S_[k])S_[k](...a)}catch(e){}}
function beep(f1,f2,d,ty,v){try{if(typeof tone=='function')tone(f1,f2,d,ty,v)}catch(e){}}
function buzz(p){try{if(typeof vib=='function')vib(p);else navigator.vibrate&&navigator.vibrate(p)}catch(e){}}
function audio(){try{if(typeof initAudio=='function')initAudio();const a=ACX();if(a)a.resume()}catch(e){}}
const me=()=>M.pl[M.me],myTeam=()=>me()?me().team:'A',foe=t=>t=='A'?'B':'A',others=()=>Object.values(M.pl).filter(p=>p.id!==M.me);
const tn=t=>TEAMS[t]?TEAMS[t].n:'',tc=t=>TEAMS[t]?TEAMS[t].c:'#fff',pname=id=>M.pl[id]?M.pl[id].name:'?';

// ---------- yükleyiciler ----------
const loaded={};
function script(src){return loaded[src]||(loaded[src]=new Promise((ok,no)=>{const s=document.createElement('script');s.src=src;s.onload=ok;s.onerror=()=>{delete loaded[src];no(new Error(src+' yüklenemedi'))};document.head.appendChild(s)}))}
let detP=null;
function loadDetector(){
  return detP||(detP=(async()=>{
    const base=new URL('lib/mp/',location.href).href;
    const mp=await import(base+'vision_bundle.mjs');
    const fs=await mp.FilesetResolver.forVisionTasks(base.replace(/\/$/,''));
    const opt=(u,d)=>({baseOptions:{modelAssetPath:u,delegate:d},runningMode:'VIDEO',scoreThreshold:.3,maxResults:10,categoryAllowlist:['person']});
    // önce kendi sunucumuzdaki model, yoksa Google'ın resmi adresi
    const urls=[base+'efficientdet_lite0.tflite','https://storage.googleapis.com/mediapipe-models/object_detector/efficientdet_lite0/float16/1/efficientdet_lite0.tflite'];let err;
    // iPhone/iPad'de ekran kartını silahın 3D çizimine bırak: tanıma işlemcide çalışsın (donmaları önler)
    const ios=/iP(hone|ad|od)/.test(navigator.userAgent)||(/Macintosh/.test(navigator.userAgent)&&navigator.maxTouchPoints>1);M.ios=ios;
    for(const u of urls){for(const d of(ios?['CPU']:['GPU','CPU'])){try{M.det=await mp.ObjectDetector.createFromOptions(fs,opt(u,d));return M.det}catch(e){err=e}}}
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
function saveW(w){if(WPN[w])try{localStorage.setItem('neonAvciW',w)}catch(e){}}
function savedW(){try{const w=localStorage.getItem('neonAvciW');return WPN[w]?w:'p'}catch(e){return'p'}}
function savedName(){try{return localStorage.getItem('neonAvciName')||''}catch(e){return''}}
function lobby(view,info){
  M.phase='lobby';L.style.display='grid';M.view=view;requestAnimationFrame(()=>{L.scrollTop=0});
  const nm=esc(M.name||savedName());
  if(view=='menu'){
    const pre=esc(info||'');
    L.innerHTML=`<div class="card"><h1>YAKIN <span>SAVAŞ</span></h1>
    <p class="sub">Aynı ortamdaki arkadaşlarınla 1'e 1'den 5'e 5'e kadar takım savaşı. Telefonun kamerası karşındaki gerçek kişiyi tanır: rakibi nişangâha al ve ateş et.</p>
    <div class="lcwarn">Güvenlik: Etraftaki eşyaları kaldırın, koşmayın ve birbirinize 2 metreden fazla yaklaşmayın. Çok yakınsanız ateş kilitlenir. Sadece tanıdığın ve oynamayı kabul eden kişilere nişan al.</div>
    <input id="lcName" maxlength="12" placeholder="Adın" value="${nm}">
    <button class="btn" id="lcHost">ODA KUR</button>
    <div class="row"><input id="lcJoinCode" maxlength="5" placeholder="KOD" value="${pre}"><button class="btn small" id="lcJoin">KATIL</button></div>
    <p class="lcs" id="lcMs"></p>
    ${wpPick()}
    <button class="btn alt" id="lcSolo">ANTRENMAN (TEK KİŞİ)</button>
    <button class="btn alt" id="lcBack">GERİ</button>
    <p class="note">Tüm telefonlar internete bağlı olmalı; en iyi aynı Wi-Fi'de çalışır. Kişi tanıma ilk açılışta yaklaşık 22 MB indirir.</p></div>`;
    $$('lcHost').onclick=()=>{if(grabName())host()};
    $$('lcJoin').onclick=()=>{const c=$$('lcJoinCode').value.trim().toUpperCase();if(c.length!=5){ms('Kod 5 karakter olmalı','bad');return}if(grabName())join(c)};
    $$('lcBack').onclick=exit;$$('lcSolo').onclick=()=>{const v=($$('lcName').value||'').trim().slice(0,12);if(v){M.name=v;try{localStorage.setItem('neonAvciName',v)}catch(e){}}startSolo()};
    wpBind();if(pre)$$('lcJoin').focus();
  }else if(view=='room'){
    L.innerHTML=`<div class="card"><h1>TAKIM <span>SAVAŞI</span></h1>
    <p class="sub">Arkadaşların bu QR'ı okutsun ya da kodu girsin. En fazla 5'e 5.</p>
    <div id="lcQr"></div><div id="lcCode">${M.code}</div>
    <p class="lcs" id="lcMs">${M.host?'Oyuncular bekleniyor…':'Bağlanılıyor…'}</p>
    <div id="lcRos"></div>
    <p class="lcs" id="lcDs"></p><p class="lcs" id="lcSs"></p><div class="lcwarn" id="lcSw" style="display:none"></div>${wpPick()}
    <button class="btn alt" id="lcTm">TAKIM DEĞİŞTİR</button><button class="btn" id="lcRdy" disabled>HAZIRIM</button><button class="btn alt" id="lcBack">ÇIK</button></div>`;
    drawQr();wpBind();$$('lcRdy').onclick=setReady;$$('lcTm').onclick=()=>teamReq(M.me);$$('lcBack').onclick=exit;
    $$('lcRos').onclick=e=>{const b=e.target.closest('button');if(!b)return;if(b.dataset.scan)startScan(b.dataset.scan);else if(b.dataset.sw)teamReq(b.dataset.sw)};
    rosUi();
  }else if(view=='solo'){
    const sec=Math.round((performance.now()-M.t0)/1000),acc=M.shots?Math.round(M.hits/M.shots*100):0;
    L.innerHTML=`<div class="card"><h1>ANTRENMAN <span>BİTTİ</span></h1><div class="num">${M.myK}</div><p class="sub">hologram indirdin</p>
    <table class="lcTab"><tr><td>Süre</td><td>${Math.floor(sec/60)}:${String(sec%60).padStart(2,'0')}</td></tr><tr><td>İsabet</td><td>%${acc}</td></tr><tr><td>Kafadan vuruş</td><td>${M.hsN}</td></tr><tr><td>Vurulma</td><td>${M.deaths}</td></tr></table>
    <button class="btn" id="lcRe">TEKRAR</button><button class="btn alt" id="lcBack">ÇIK</button></div>`;
    $$('lcRe').onclick=startSolo;$$('lcBack').onclick=exit;
  }else if(view=='end'){
    const t=myTeam(),dr=M.win=='-',win=M.win?M.win==t:M.sc[t]>=M.target,ps=Object.values(M.pl).sort((a,b)=>b.k-a.k||a.d-b.d);
    L.innerHTML=`<div class="card"><h1>${dr?'BERA<span>BERE</span>':win?'KAZAN<span>DINIZ</span>':'KAYBET<span>TİNİZ</span>'}</h1>
    <div class="num"><span style="color:${tc(t)}">${M.sc[t]}</span> - <span style="color:${tc(foe(t))}">${M.sc[foe(t)]}</span></div><p class="sub">${tn(t)} vs ${tn(foe(t))}</p>
    <table class="lcTab"><tr><th>OYUNCU</th><th>İNDİRME</th><th>ÖLÜM</th></tr>${ps.map(p=>`<tr><td style="color:${tc(p.team)}">${esc(p.name)}${p.id==M.me?' (SEN)':''}</td><td>${p.k|0}</td><td>${p.d|0}</td></tr>`).join('')}</table>
    <p class="lcs" id="lcMs">${esc(info||'')}</p>
    ${M.host||M.conn?'<button class="btn" id="lcRe">ODAYA DÖN</button>':''}<button class="btn alt" id="lcBack">ÇIK</button></div>`;
    if($$('lcRe'))$$('lcRe').onclick=()=>{M.ready=false;if(M.host){const p=me();if(p)p.ready=false;roster()}else send({t:'rdy',v:0});lobby('room')};
    $$('lcBack').onclick=exit;
  }
}
function grabName(){const v=($$('lcName').value||'').trim().slice(0,12);if(!v){ms('Önce adını yaz','bad');return false}M.name=v;try{localStorage.setItem('neonAvciName',v)}catch(e){}return true}
function ms(t,c){const e=$$('lcMs');if(e){e.textContent=t;e.className='lcs'+(c?' '+c:'')}}
const linked=()=>M.host||!!(M.conn&&M.conn.open);
function canScan(){return !!(M.det&&M.stream)}
function rosUi(){
  const R=$$('lcRos');if(!R||M.view!='room')return;
  const ps=Object.values(M.pl),cs=canScan();
  R.innerHTML=['A','B'].map(t=>`<div class="lct"><h3 style="color:${tc(t)}">${tn(t)} <small>${ps.filter(p=>p.team==t).length}/${TEAM_MAX}</small></h3>`+
    ps.filter(p=>p.team==t).map(p=>{const mine=p.id==M.me;
      return `<div class="lcp${p.on===false?' off':''}" style="border-color:${tc(t)}66"><span class="n"><b>${esc(p.name)}${mine?' (SEN)':''}${p.host?' ★':''}</b><i class="${p.sig?'ok':''}">${p.on===false?'bağlantı yok':p.sig?'tarandı ✓':'taranmadı'}${p.ready?' · hazır':''}</i></span>`+
      (!mine?`<button data-scan="${esc(p.id)}"${cs?'':' disabled'}>${p.sig?'↻':'TARA'}</button>`:'')+(M.host?`<button data-sw="${esc(p.id)}" aria-label="Takım değiştir">⇄</button>`:'')+'</div>'}).join('')+'</div>').join('');
  detStatus();
}
function detStatus(){
  const e=$$('lcDs');if(!e)return;
  if(M.det){e.textContent='Kamera ve kişi tanıma hazır ✓';e.className='lcs ok'}
  else if(M.detErr){e.textContent='Kişi tanıma açılamadı: '+M.detErr;e.className='lcs bad'}
  else{e.textContent='Kişi tanıma yükleniyor…';e.className='lcs'}
  const os=others(),miss=os.filter(p=>!p.sig),ss=$$('lcSs'),ok=linked()&&canScan()&&os.length>0&&!miss.length;
  if(ss){ss.textContent=!os.length?'':miss.length?'Herkes bir kez taranmalı: oyuncunun yanındaki TARA\'ya bas ve kamerayı ona çevir. Taramayı herhangi bir telefon yapabilir; sonuç herkese gider. İpucu: herkes farklı renkte üst giysin.':'Herkes tarandı ✓ Kamerada tanınmayan kişiler sivil sayılır.';ss.className='lcs'+(os.length&&!miss.length?' ok':'')}
  // rakip takımlarda kıyafeti çok benzeyen iki kişi karışabilir: önceden uyar
  const sw=$$('lcSw');if(sw){const ps=Object.values(M.pl).filter(p=>p.sig),bad=[];for(let i=0;i<ps.length;i++)for(let j=i+1;j<ps.length;j++)if(ps[i].team!=ps[j].team&&bhat(ps[i].sig,ps[j].sig)>.8)bad.push(esc(ps[i].name)+' – '+esc(ps[j].name));
    sw.innerHTML=bad.length?'Kıyafetleri çok benziyor: <b>'+bad.join(', ')+'</b>. Biri farklı renkte bir üst giyip tekrar taransın, yoksa oyun onları karıştırabilir.':'';sw.style.display=bad.length?'block':'none'}
  const r=$$('lcRdy');if(r){r.disabled=!ok||M.ready;r.textContent=M.ready?'HAZIR ✓':'HAZIRIM'}
  const tm=$$('lcTm');if(tm)tm.disabled=M.ready||!linked();
  if(M.view=='room'&&M.host){const n=Object.keys(M.pl).length,nr=Object.values(M.pl).filter(p=>p.ready).length;
    ms(n<2?'Oyuncular bekleniyor…':!(teamCount('A')&&teamCount('B'))?'İki takımda da en az 1 kişi olmalı':nr<n?'Hazır: '+nr+'/'+n:'Başlıyor…',n>=2&&teamCount('A')&&teamCount('B')?'ok':'')}
}
const teamCount=t=>Object.values(M.pl).filter(p=>p.team==t).length;
function drawQr(){
  const url=location.origin+location.pathname+location.search+'#oda='+M.code;M.url=url;
  try{const q=qrcode(0,'M');q.addData(url);q.make();const n=q.getModuleCount(),s=6,c=document.createElement('canvas');c.width=c.height=n*s;const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,n*s,n*s);x.fillStyle='#000';
    for(let r=0;r<n;r++)for(let k=0;k<n;k++)if(q.isDark(r,k))x.fillRect(k*s,r*s,s,s);$$('lcQr').appendChild(c)}catch(e){const q=$$('lcQr');if(q)q.textContent='QR oluşturulamadı'}
}
async function prep(){
  // kamera ve kişi tanımayı arkada hazırla
  const ok=await camOn();if(!ok){M.detErr='Kamera izni verilmedi';detStatus();return}
  detStatus();try{await loadDetector()}catch(e){}rosUi();
}

// ---------- ağ ----------
// Oyuncular yalnızca oda sahibine bağlanır; oda sahibi mesajları ilgili oyunculara iletir.
// send(o): misafirde oda sahibine; send(o,'*'): herkese; send(o,id): tek bir oyuncuya
function send(o,to){
  if(M.host){o.from=o.from||M.me;const put=c=>{try{if(c&&c.open)c.send(o)}catch(e){}};
    if(to&&to!=='*')put(M.conns[to]);else if(to==='*'||!to)for(const k in M.conns)if(k!==o.from)put(M.conns[k])}
  else{if(to)o.to=to;try{if(M.conn&&M.conn.open)M.conn.send(o)}catch(e){}}
}
function ser(){return Object.values(M.pl).map(p=>({id:p.id,name:p.name,team:p.team,on:p.on!==false,ready:!!p.ready,host:!!p.host,k:p.k|0,d:p.d|0,hp:p.hp,s:p.sig?Array.from(p.sig,v=>Math.round(v*1e4)/1e4):null}))}
function applyRoster(list){
  const np={};for(const q of list||[]){const id=String(q.id).slice(0,12);np[id]={id,name:String(q.name||'OYUNCU').slice(0,12),team:q.team=='B'?'B':'A',on:q.on!==false,ready:!!q.ready,host:!!q.host,k:q.k|0,d:q.d|0,hp:clamp(+q.hp,0,MAXHP),sig:Array.isArray(q.s)&&q.s.length==SIGN?Float32Array.from(q.s):null}}
  if(np[M.me]){np[M.me].hp=M.hp;M.ready=np[M.me].ready}M.pl=np;
}
function roster(){if(!M.host)return;send({t:'ros',pl:ser(),target:M.target},'*');rosUi();scoreUi()}
function state(){return{pl:ser(),sc:M.sc,target:M.target,phase:M.phase=='count'?'play':M.phase,left:M.phase=='play'?tLeft():TLIM}}
async function host(){
  audio();
  try{await Promise.all([script('lib/peerjs.min.js'),script('lib/qrcode.js')])}catch(e){ms('Bağlantı kütüphanesi yüklenemedi','bad');return}
  ms('Oda açılıyor…');
  const tryOpen=n=>{
    M.code=mkCode();const p=new Peer(PFX+M.code,PEER_OPT);M.peer=p;M.host=true;
    p.on('open',()=>{M.pl={[M.me]:{id:M.me,name:M.name,team:'A',on:true,ready:false,host:true,k:0,d:0,hp:MAXHP,sig:null}};lobby('room');prep()});
    p.on('connection',c=>{c.on('data',d=>hostRecv(c,d));c.on('close',()=>gone(c));c.on('error',()=>gone(c))});
    p.on('disconnected',()=>{if(M.on&&!p.destroyed)setTimeout(()=>{try{p.reconnect()}catch(e){}},1000)});
    p.on('error',e=>{if(e.type=='unavailable-id'&&n<4){p.destroy();tryOpen(n+1)}else if(M.phase=='lobby')ms('Bağlantı hatası: '+(e.type||e.message),'bad')});
  };
  tryOpen(0);
}
function deny(c,why){try{c.send({t:'deny',why})}catch(e){}setTimeout(()=>{try{c.close()}catch(e){}},400)}
function hostHi(c,d){
  const id=String(d.id||'').slice(0,12);if(!id||id==M.me){deny(c,'Geçersiz oyuncu');return}
  let p=M.pl[id];const live=M.phase=='play'||M.phase=='count';
  if(!p){
    if(live){deny(c,'Maç sürüyor. Bitince tekrar katıl.');return}
    if(Object.keys(M.pl).length>=TEAM_MAX*2){deny(c,'Oda dolu (en fazla 10 kişi)');return}
    p=M.pl[id]={id,team:teamCount('A')<=teamCount('B')?'A':'B',hp:MAXHP,k:0,d:0,ready:false,sig:null};
  }
  const old=M.conns[id];if(old&&old!==c)try{old.close()}catch(e){}
  M.conns[id]=c;c.pid=id;p.name=String(d.name||'OYUNCU').slice(0,12);p.on=true;p.last=performance.now();p.offAt=0;
  try{c.send(live?Object.assign({t:'sync'},state()):{t:'wel'})}catch(e){}
  if(live)feedTxt(p.name+' geri döndü');else if(M.view=='room')beep(660,990,.12,'triangle',.08);
  roster();
}
function hostRecv(c,d){
  if(!d||typeof d!='object')return;
  if(d.t=='hi'){hostHi(c,d);return}
  const id=c.pid;if(!id||M.conns[id]!==c)return;const p=M.pl[id];if(p)p.last=performance.now();
  d.from=id;
  if(d.to&&d.to!=='*'&&d.to!==M.me){const t=M.conns[d.to];try{if(t&&t.open)t.send(d)}catch(e){}return}
  if(d.to==='*')for(const k in M.conns)if(k!==id){const t=M.conns[k];try{if(t&&t.open)t.send(d)}catch(e){}}
  onMsg(d);
}
function gone(c){
  const id=c.pid;if(!id||M.conns[id]!==c)return;delete M.conns[id];const p=M.pl[id];if(!p)return;
  if(M.phase=='lobby'&&M.view!='end'||M.phase=='scan')delete M.pl[id];else{p.on=false;p.offAt=performance.now();if(M.phase=='play')feedTxt(p.name+' bağlantısı koptu')}
  roster();
}
async function join(code){
  audio();M.code=code;M.host=false;M.denied=false;M.pl={};
  try{await Promise.all([script('lib/peerjs.min.js'),script('lib/qrcode.js')])}catch(e){ms('Bağlantı kütüphanesi yüklenemedi','bad');return}
  lobby('room');prep();
  const p=new Peer(PEER_OPT);M.peer=p;
  p.on('open',()=>dial());
  p.on('disconnected',()=>{if(M.on&&!p.destroyed)setTimeout(()=>{try{p.reconnect()}catch(e){}},1000)});
  p.on('error',e=>{if(e.type=='peer-unavailable'){if(M.phase=='lobby'&&!M.joined)ms('Oda bulunamadı. Kodu kontrol et.','bad')}else if(M.phase=='lobby')ms('Bağlantı hatası: '+(e.type||e.message),'bad')});
}
function dial(){if(!M.peer||M.peer.destroyed||!M.peer.open||M.denied)return;const c=M.peer.connect(PFX+M.code,{reliable:true,serialization:'json'});
  c.on('open',()=>{if(M.conn&&M.conn!==c&&M.conn.open){c.close();return}M.conn=c;M.lastMsg=performance.now();c.send({t:'hi',id:M.me,name:M.name})});
  c.on('data',d=>{if(c!==M.conn)return;M.lastMsg=performance.now();onMsg(d)});
  c.on('close',()=>{if(M.conn===c)lost()});c.on('error',()=>{if(M.conn===c)lost()});
}
function lost(){
  if(!M.on||M.host)return;M.conn=null;
  if(M.phase=='scan'){M.scan=null;M.phase='lobby';msg('',0);$$('lcFire').querySelector('span').textContent='ATEŞ';L.style.display='grid'}
  if(M.phase=='lobby'){if(M.denied)return;if(M.view=='room'){ms('Bağlantı koptu · yeniden bağlanılıyor…','bad');rosUi()}else if(M.view=='end'){const b=$$('lcRe');if(b)b.remove()}M.redial=2;return}
  if(M.phase=='play'||M.phase=='count'){M.phase='drop';M.dropT=DROP;M.redial=0;M.holding=false;status('Bağlantı koptu · yeniden bağlanılıyor…')}
}
function onMsg(d){
  if(!d||typeof d!='object')return;const f=d.from;
  switch(d.t){
    case 'wel':M.joined=true;try{localStorage.setItem('neonAvciRoom',M.code)}catch(e){}ms('Odaya girdin ✓','ok');break;
    case 'deny':M.denied=true;ms(String(d.why||'Odaya girilemedi'),'bad');break;
    case 'ros':if(!M.host){applyRoster(d.pl);M.target=+d.target||M.target;rosUi();scoreUi();if(M.view=='room'&&M.joined&&!M.ready)ms('Odaya girdin ✓','ok')}break;
    case 'sync':if(M.host)break;M.joined=true;applyRoster(d.pl);M.sc=d.sc||M.sc;M.target=+d.target||M.target;
      if(d.phase=='play'){if(Number.isFinite(+d.left))setTimeout(()=>{M.tEnd=performance.now()+clamp(+d.left,0,TLIM)*1000;goalUi()},0);if(M.phase=='drop'){M.phase='play';status('');msg('BAĞLANTI GERİ GELDİ',1.2)}else{startMatch(true);msg('MAÇA DÖNDÜN',1.4)}}scoreUi();break;
    case 'sig':if(M.host&&M.pl[d.id]&&Array.isArray(d.s)&&d.s.length==SIGN){M.pl[d.id].sig=Float32Array.from(d.s);roster()}break;
    case 'team':if(M.host&&(d.id==f||f==M.me))swapTeam(d.id);break;
    case 'rdy':if(M.host&&M.pl[f]){M.pl[f].ready=!!d.v;roster();tryGo()}break;
    case 'go':if(!M.host){applyRoster(d.pl);M.target=+d.target||KILLS;startMatch()}break;
    case 'shot':takeShot(d);break;
    case 'smk':if(M.pl[f]&&f!==M.me&&M.phase=='play'){M.smk[f]=performance.now()+SMOKE*1000;if(M.pl[f].team!=myTeam()){feedTxt(M.pl[f].name+' sis attı');FX.smoke(.6);M.esmk=performance.now()+SMOKE*1000;msg('SİS!',1,M.pl[f].name+' sis bombası attı')}}break;
    case 'hp':if(M.pl[f])M.pl[f].hp=clamp(+d.hp,0,MAXHP);break;
    case 'dead':onDead(f,d.by,d.hs);break;
    case 'sc':if(!M.host){M.sc=d.sc||M.sc;for(const [id,k,dd] of d.kd||[])if(M.pl[id]){M.pl[id].k=k;M.pl[id].d=dd}scoreUi();MUS.level()}break;
    case 'end':if(!M.host&&M.phase!='end'){M.sc=d.sc||M.sc;M.win=d.win||null;for(const [id,k,dd] of d.kd||[])if(M.pl[id]){M.pl[id].k=k;M.pl[id].d=dd}finish(d.why)}break;
    case 'ping':if(M.host)send({t:'pong',ts:d.ts},f);break;
    case 'pong':M.ping=Math.round(performance.now()-d.ts);break;
    case 'bye':
      if(M.host){const c=M.conns[f];if(c){c.pid=null;delete M.conns[f];try{c.close()}catch(e){}}const p=M.pl[f];if(p){if(M.phase=='lobby'&&M.view!='end')delete M.pl[f];else{p.on=false;p.offAt=performance.now()}feedTxt(p.name+' oyundan çıktı');roster()}}
      else{M.denied=true;M.conn=null;if(M.phase=='play'||M.phase=='count'||M.phase=='drop')finish('Oda sahibi oyundan çıktı');else if(M.view=='end'){const b=$$('lcRe');if(b)b.remove();ms('Oda kapandı')}else ms('Oda sahibi odayı kapattı','bad')}break;
  }
}
const clamp=(v,a,b)=>Math.max(a,Math.min(b,isNaN(v)?a:v));
function teamReq(id){if(M.ready&&id==M.me)return;if(M.host)swapTeam(id);else send({t:'team',id})}
function swapTeam(id){const p=M.pl[id];if(!p||M.phase!='lobby')return;const t=foe(p.team);if(teamCount(t)>=TEAM_MAX)return;p.team=t;p.ready=false;if(id==M.me)M.ready=false;roster()}
function setReady(){audio();VO.prime();M.ready=true;if(M.host){const p=me();if(p)p.ready=true;roster();tryGo()}else send({t:'rdy',v:1});detStatus()}
function tryGo(){
  if(!M.host||M.phase!='lobby'||M.view!='room')return;const ps=Object.values(M.pl);
  if(ps.length<2||!teamCount('A')||!teamCount('B')||!ps.every(p=>p.on!==false&&p.ready&&p.sig))return;
  M.target=KILLS*Math.max(teamCount('A'),teamCount('B'));
  for(const p of ps){p.k=p.d=0;p.hp=MAXHP}
  send({t:'go',pl:ser(),target:M.target},'*');startMatch();
}

// ---------- maç ----------
function startMatch(resume){
  L.style.display='none';M.view='';M.hp=MAXHP;M.am=fullAmmo();M.ammo=M.am[M.w];M.rl=0;M.bl=0;M.swT=0;M.lastHitBy={};M.nd=NADES;M.sm=SMOKES;M.smk={};M.nades=[];M.booms=[];M.puffs=[];M.esmk=0;M.wf=0;M.thT=0;ndUi();GUN.cancel();GUN.setWeapon(M.w);wUi();amUi();M.dead=0;M.inv=0;M.seen={};M.feed=[];feedUi();
  {const mp=me();M.myD=resume&&mp?mp.d|0:0;M.out=M.myD>=LIVES;M.dcn=0;M.win=null;M.tSec=0;if(!resume)M.tEnd=0}
  if(resume){M.phase='play';MUS.start();if(M.out){M.dead=1e9;msg('ELENDİN',99,'Ölüm hakkın bitti · takımını izle')}}else{M.phase='count';M.cd=3.2;M.cdEnd=performance.now()+3200;M.sc={A:0,B:0}}
  for(const p of Object.values(M.pl)){p.ready=false;if(!resume){p.k=p.d=0;p.hp=MAXHP}}M.ready=false;
  if(M.host)roster();
  scoreUi();hpUi();status('');
  try{localStorage.setItem('neonAvciRoom',M.code)}catch(e){}
}
function scoreUi(){const t=myTeam();M.myK=M.sc[t]|0;M.opK=M.sc[foe(t)]|0;
  const a=$$('lcMe'),b=$$('lcOp');a.textContent=tn(t);a.style.color=tc(t);b.textContent=tn(foe(t));b.style.color=tc(foe(t));
  $$('lcSc').textContent=M.myK+' - '+M.opK;goalUi()}
function tLeft(){return M.tEnd?Math.max(0,(M.tEnd-performance.now())/1000):TLIM}
function goalUi(){if(M.solo)return;const L0=Math.max(0,LIVES-(M.myD|0)),t=Math.ceil(tLeft()),e=$$('lcGoal');
  e.innerHTML='<b style="font:900 13px Orbitron,sans-serif;color:'+(t<=10?'#ff3b30':'#fff')+'">⏱ '+Math.floor(t/60)+':'+String(t%60).padStart(2,'0')+'</b> · Hedef '+M.target+' · <span style="font-size:14px;color:#ff4d6d;letter-spacing:1px">'+'♥'.repeat(L0)+'<span style="opacity:.35">'+'♥'.repeat(LIVES-L0)+'</span></span>'}
function hpUi(){const e=$$('lcHp');e.className=M.hp<=4?'low':'';e.innerHTML='<b>✚ '+M.hp+'</b><div>'+Array.from({length:MAXHP},(_,i)=>'<i'+(i<M.hp?'':' class="off"')+'></i>').join('')+'</div>'}
function status(t){$$('lcSt').textContent=t}
let msgT=0;function msg(t,d,sub){const e=$$('lcMsg');e.innerHTML=esc(t)+(sub?'<small>'+esc(sub)+'</small>':'');msgT=d}
function feedAdd(k,v,hs){M.feed.unshift({h:`<span style="color:${tc(k.team)}">${esc(k.name)}</span> ${hs==2?'<b>✸</b>':hs?'<b>⌖</b>':'▸'} <span style="color:${tc(v.team)}">${esc(v.name)}</span>`,life:6});feedUi()}
function feedTxt(t){if(!M.feed)return;M.feed.unshift({h:esc(t),life:5});feedUi()}
function feedUi(){M.feed=M.feed.slice(0,4);$$('lcFeed').innerHTML=M.feed.map(e=>'<div>'+e.h+'</div>').join('')}
// süre doldu: çok indiren kazanır; eşitse kalan ölüm hakkı çok olan; o da eşitse berabere
function timeUp(){
  const life=t=>Object.values(M.pl).filter(p=>p.team==t).reduce((a,p)=>a+Math.max(0,LIVES-(p.d|0)),0);
  const a=M.sc.A|0,b=M.sc.B|0,la=life('A'),lb=life('B');M.win=a!=b?(a>b?'A':'B'):la!=lb?(la>lb?'A':'B'):'-';
  const why='Süre doldu'+(a==b&&M.win!='-'?' · indirmeler eşit, kalan hakka göre':'');
  const kd=Object.values(M.pl).map(p=>[p.id,p.k|0,p.d|0]);send({t:'end',sc:M.sc,kd,why,win:M.win},'*');finish(why)}
function finish(why){
  if(M.solo){M.holding=false;MUS.stop();FX.end(true);VO.say('Antrenman bitti');M.vt=[];lobby('solo');M.phase='end';return}
  M.holding=false;MUS.stop();const w=M.win?M.win==myTeam():M.sc[myTeam()]>=M.target,dr=M.win=='-';FX.end(w);VO.say(dr?'Berabere':w?'Zafer! Takımın kazandı':'Takımın yenildi');
  for(const p of Object.values(M.pl))p.ready=false;M.ready=false;
  lobby('end',why||'');M.phase='end';
}
function onDead(vid,by,hs){
  const v=M.pl[vid],k=M.pl[by];if(!v)return;v.hp=0;
  if(k)feedAdd(k,v,hs);
  if(by===M.me&&vid!==M.me){msg(hs==2?'BOMBAYLA İNDİRDİN!':hs==1?'KAFADAN İNDİRDİN!':'İNDİRDİN!',1.4,v.name);FX.kill();buzz([30,30,60]);
    VO.say(M.sc[myTeam()]+1==M.target-1?'Son öldürme! Bitirin':hs==1?'Kafadan indirildi':v.name+' indirildi')}
  else if(vid!==M.me&&v.team==myTeam()){VO.say(v.name+' düştü')}
  // skor yalnızca oda sahibinde tutulur ve herkese dağıtılır
  if(M.host&&k&&k.team!==v.team&&(M.phase=='play'||M.phase=='count')){
    k.k=(k.k|0)+1;v.d=(v.d|0)+1;M.sc[k.team]++;const kd=Object.values(M.pl).map(p=>[p.id,p.k|0,p.d|0]);
    send({t:'sc',sc:M.sc,kd},'*');scoreUi();MUS.level();
    // bir takımın herkesi elendiyse (ya da bağlantısı yoksa) diğer takım kazanır
    {const ps=Object.values(M.pl).filter(p=>p.team==v.team);if(ps.length&&ps.every(p=>out(p)||p.on===false))M.sc[k.team]=Math.max(M.sc[k.team],M.target)}
    if(M.sc[k.team]>=M.target){send({t:'end',sc:M.sc,kd},'*');setTimeout(()=>{if(M.phase!='end')finish()},900)}
  }
}
// ---------- dürbün: görüntü yakınlaşır, kişi kutuları da aynı oranda büyür ----------
const ZM={p:2,r:2.5,s:1.6};
function scope(on){on=!!on&&(M.phase=='play'||M.phase=='count');if(on==!!M.zoom)return;M.zoom=on;$$('lcZm').classList.toggle('on',on);FX.zoom(on)}
function zoomStep(dt){
  if(M.zoom&&(M.phase!='play'&&M.phase!='count'||M.dead>0))scope(false);
  const act=M.zoom&&M.phase=='play'&&M.rl<=0&&M.swT<=0;
  M.zp=clamp((M.zp||0)+(act?dt:-dt)/.18,0,1);const e=M.zp*M.zp*(3-2*M.zp);M.zk=1+((ZM[M.w]||2)-1)*e;
  M.zy=(M.zy||0)*Math.exp(-dt*12);M.ze=e;M.shake=Math.max(0,(M.shake||0)-dt);const sk=M.shake*M.shake*90,tx=sk?(Math.random()-.5)*sk:0,z=M.zk,oy=M.zy*e+(sk?(Math.random()-.5)*sk:0);M.ztx=tx;M.zty=oy;
  const k=z.toFixed(3)+','+oy.toFixed(1)+','+tx.toFixed(1);if(k!==M._zt){M._zt=k;V.style.transform=z>1.001||sk?'translate('+tx.toFixed(1)+'px,'+oy.toFixed(1)+'px) scale('+z.toFixed(3)+')':''}
  // tanıma ham (yakınlaşmamış) görüntüde yapılır; ekrandaki yerleri burada hesaplanır
  for(const b of M.boxes){if(!b.r)b.r=[b.x,b.y,b.w,b.h];const r=b.r;b.x=W/2+(r[0]-W/2)*z+tx;b.y=H/2+(r[1]-H/2)*z+oy;b.w=r[2]*z;b.h=r[3]*z}
}
function onTarget(px,py){
  const cx=px==null?W/2:px,cy=py==null?H/2:py;
  for(const b of [...(M.vb||[]),...M.boxes]){if(!b.enemy||b.pid&&(smoked(b.pid)||!M.solo&&out(M.pl[b.pid])))continue;const pad=Math.max(6,b.w*.03);
    if(b.part){
      // siperden uzanan kafa/omuz: kutunun tamamı hedef, üst kısmı kafa
      if(cx>b.x-pad&&cx<b.x+b.w+pad&&cy>b.y-pad&&cy<b.y+b.h+pad){b.head=b.peek?cy<b.y+b.h*.45:cy<b.y+b.h*.2&&cx>b.x+b.w*.3&&cx<b.x+b.w*.7;return b}
    }else{
      const ix=b.w*.18;
      if(cx>b.x+b.w*.3&&cx<b.x+b.w*.7&&cy>b.y-pad&&cy<b.y+b.h*.18){b.head=true;return b}
      if(cx>b.x+ix&&cx<b.x+b.w-ix&&cy>b.y&&cy<b.y+b.h+pad){b.head=false;return b}
    }}
  return null;
}
function underCross(){const cx=W/2,cy=H/2;return M.boxes.find(b=>cx>b.x&&cx<b.x+b.w&&cy>b.y&&cy<b.y+b.h)||null}
function fire(){
  if(M.phase!='play'||M.dead>0||M.fireT>0||M.rl>0||M.swT>0)return;
  const w=WPN[M.w];
  if(M.tooClose){if(!M.warnT){msg('ÇOK YAKINSIN',1,'Geri çekil, ateş kilitli');beep(300,200,.15,'square',.08);M.warnT=1}return}
  if(M.ammo<=0){M.fireT=.25;FX.dry();reload();return}
  M.ammo--;M.am[M.w]=M.ammo;if(M.solo)M.shots++;amUi();M.fireT=w.gap;FX.shot(M.w);GUN.fire(M.ammo<=0);buzz(M.w=='s'?70:M.w=='r'?14:25);M.bloom=1;M.mf=M.w=='s'?.11:.06;if(M.zp>0)M.zy=(M.zy||0)+Math.min(W,H)*(M.w=='s'?.035:M.w=='r'?.008:.018);
  // saçılma: taramalıda uzun ateşte artar, pompalıda saçmalar dağılır
  const R=(w.sp+M.bl)*Math.min(W,H),hits=new Map();let hsAny=false;
  for(let i=0;i<w.pel;i++){const a=Math.random()*6.283,r=R*Math.sqrt(Math.random()),px=W/2+Math.cos(a)*r,py=H/2+Math.sin(a)*r;
    const b=onTarget(px,py);if(b){const h=hits.get(b)||{d:0,hs:0};h.d+=b.head?w.hd:w.dmg;if(b.head)h.hs=1;hits.set(b,h);hsAny=hsAny||b.head;sparks(px,py,'#ffb347',b.head?12:7)}else sparks(px,py,'#bbb',w.pel>1?2:6,.5)}
  M.bl=Math.min(w.bl,M.bl+w.bl*.2);
  for(const [b,h] of hits){const dm=Math.min(w.max,h.d);if(M.solo)soloHit(b,dm,!!h.hs);else send({t:'shot',dmg:dm,hs:h.hs,w:M.w,ts:Math.round(performance.now())},b.pid)}
  if(hits.size){M.marks.push({life:.3,hs:hsAny});if(hsAny){FX.head();msg('KAFADAN!',.8)}else FX.hit()}
  else{const c=underCross();if(c&&c.friend)M.frT=1.2;else if(c&&!c.enemy)M.civT=1.2}
  if(M.ammo<=0)setTimeout(()=>{if(M.phase=='play'&&M.ammo<=0)reload()},350);
}
function reload(){const w=WPN[M.w];if(M.rl>0||M.ammo>=w.mag||M.phase!='play'||M.swT>0)return;const n=w.mag-M.ammo,e=M.ammo==0;
  // pompalıya fişekler tek tek sürülür
  const dur=M.w=='s'?.3+.42*n+(e?.45:0):w.rl;M.rl=dur;FX.reload(M.w,n,e);GUN.reload(dur,n);amUi()}
// grup maçında silah yalnızca maç başındaki geri sayımda ya da ölüyken (yeniden doğmayı beklerken) değişir
function canSwitch(){return M.phase=='count'||M.phase=='play'&&(M.solo||M.dead>0&&!M.out)}
function switchW(id){if(!WPN[id]||id==M.w||!canSwitch())return;saveW(id);audio();if(M.rl>0){M.rl=0;GUN.cancel()}M.am[M.w]=M.ammo;scope(false);M.w=id;M.ammo=M.am[id];M.swT=.45;M.bl=0;M.fireT=0;GUN.setWeapon(id);FX.equip();amUi();wUi()}
function wUi(){document.querySelectorAll('#lcW button').forEach(b=>b.classList.toggle('on',b.dataset.w==M.w))}
function amUi(){const w=WPN[M.w];$$('lcAm').innerHTML='<div class="wn">'+IC[M.w]+'<span>'+w.n+'</span></div><div class="ac'+(M.ammo<=Math.ceil(w.mag/4)?' low':'')+'"><b>'+M.ammo+'</b><span>/ '+w.mag+'</span>'+(M.rl>0?'<small>DOLDURULUYOR…</small>':'')+'</div>'}
const SP=[];function sparks(x,y,c,n,sp){for(let i=0;i<n;i++){const a=Math.random()*6.28,v=(60+Math.random()*260)*(sp||1);SP.push({x,y,vx:Math.cos(a)*v,vy:Math.sin(a)*v-60,life:.25+Math.random()*.25,c})}}
function takeShot(d){
  if(M.phase!='play')return;
  const now=performance.now()/1000,sh=M.solo?{name:'Hologram',team:'X'}:M.pl[d.from],bomb=d.w=='g',wd=bomb?NADE:WPN[d.w]||WPN.p,key=bomb?d.from+'#g':d.from;
  // sisin içindeyken (sis açıldıktan kısa süre sonra) mermiler işlemez, bomba işler
  if(!bomb&&smoked(M.me||'me')&&performance.now()-(M.smk0||0)>600)return;
  // kurban tarafı doğrulama: takım arkadaşından, ölüyken, dokunulmazken ve o silahın ateş hızından sık gelen vuruşları kabul etme
  // atış hızı denetimi atıcının kendi saatine göre yapılır: ağ gecikmesi iki vuruşu üst üste getirse de gerçek vuruş kaybolmaz
  // (saati gerçekten hızlı ilerletip hile yapan atıcıyı da yakalar: saat farkı 1,5 sn'den fazla açılamaz)
  const L=M.lastHitBy[key]||{t:-1e9,ts:null,o:null},ts=Number.isFinite(+d.ts)?+d.ts:null,cont=ts!=null&&L.ts!=null&&ts>L.ts-5000,off=ts!=null?ts-now*1000:null;
  const fast=cont?ts-L.ts<wd.gap*700||off-L.o>1500:ts==null&&now-L.t<wd.gap*.7;
  if(!sh||sh.team==myTeam()||M.dead>0||M.inv>0||fast){if(M._rej)M._rej.push([!sh?"nosh":sh.team==myTeam()?"team":M.dead>0?"dead":M.inv>0?"inv":"fast",Math.round(now*1000),ts,L.ts,off==null?null:Math.round(off-(L.o||0))]);return}
  const hs=!!d.hs,dmg=clamp(Math.round(+d.dmg||1),1,wd.max);M.lastHitBy[key]={t:now,ts,o:off==null?null:cont?Math.min(L.o,off):off};
  M.hp=Math.max(0,M.hp-dmg);hpUi();M.flash=hs||dmg>2?.7:.45;if(bomb){blast(W/2,H*.6,.8);FX.boom(.8);if(M.hp>0)msg('BOMBA!',.9,'Patlamadan kaç!')}FX.hurt(M.hp,hs);buzz(hs?[150,40,200]:[80,30,120]);send({t:'hp',hp:M.hp},'*');
  if(M.hp<=0){if(M.solo)M.deaths++;else{M.myD=(M.myD|0)+1;M.out=M.myD>=LIVES;scoreUi()}M.dead=M.solo?RESPAWN:M.out?1e9:RESPAWN_G;M.dcn=0;M.deadAt=performance.now();M.dTit=bomb?'BOMBAYLA VURULDUN':hs?'KAFADAN VURULDUN':'VURULDUN';M.dBy=sh.name;send({t:'dead',by:d.from,hs:bomb?2:hs?1:0},'*');
    if(M.out)msg('ELENDİN',99,sh.name+' vurdu · ölüm hakkın bitti, takımını izle');else msg(M.dTit,M.solo?RESPAWN:1.2,sh.name+' vurdu · yeniden doğuyorsun…');FX.death();onDead(M.me,d.from,bomb?2:hs?1:0);
    VO.say(M.opK>=M.target-2?'Dikkat! Rakip takım bitirmek üzere':'Vuruldun');MUS.level()}
}

// ---------- döngü ----------
let last=0,pingT=0;
function loop(now){
  if(!M.on)return;requestAnimationFrame(loop);
  const dt=Math.min(.1,(now-last)/1000||0);last=now;M.t+=dt;
  safe(detect,now,'tanıma');safe(zoomStep,dt,'dürbün');safe(nadeStep,dt,'bomba');safe(soloStep,dt,'antrenman');camWatch(now);
  try{
  if(M.phase=='count'){M.cd=(M.cdEnd-now)/1000;const n=Math.ceil(M.cd);if(n!=M.cdn&&n>0){M.cdn=n;msg(String(n),.9,n==3?(M.solo?'Telefonu çevirerek hologramları bul':tn(myTeam())+' TAKIMDASIN'):'');FX.tick();VO.say(['','Bir','İki','Üç'][n]||'')}if(M.cd<=0){M.phase='play';M.cdn=0;if(!M.solo){M.tEnd=performance.now()+TLIM*1000;goalUi()}msg('SAVAŞ!',1);FX.go();VO.say('Savaş!');MUS.start()}}
  if(M.phase=='play'){
    M.fireT=Math.max(0,M.fireT-dt);if(M.rl>0){M.rl-=dt;if(M.rl<=0){M.rl=0;M.ammo=WPN[M.w].mag;M.am[M.w]=M.ammo;amUi()}}M.swT=Math.max(0,M.swT-dt);if(!M.holding||M.fireT<=0)M.bl=Math.max(0,M.bl-dt*(M.holding?.02:.12));if(M.holding)fire();
    // yeniden doğma gerçek saate göre sayılır (telefon yavaşlasa da 10 sn 10 sn kalır)
    if(M.dead>0&&!M.solo&&!M.out&&M.deadAt)M.dead=Math.max(1e-3,Math.min(M.dead,RESPAWN_G-(now-M.deadAt)/1000+dt));
    if(M.dead>0&&!M.solo&&!M.out){const n=Math.ceil(M.dead-dt);if(n>0&&n!=M.dcn){M.dcn=n;msg(M.dTit||'VURULDUN',1.2,(M.dBy?M.dBy+' vurdu · ':'')+'Yeniden doğuyorsun: '+n+' sn · Kalan hak: '+Math.max(0,LIVES-(M.myD|0)));if(n<=3)FX.tick()}}
    if(M.dead>0&&!M.out){M.dead-=dt;if(M.dead<=0){M.hp=MAXHP;hpUi();M.am=fullAmmo();M.ammo=M.am[M.w];amUi();M.nd=NADES;M.sm=SMOKES;ndUi();M.inv=INV;send({t:'hp',hp:M.hp},'*');const p=me();if(p)p.hp=MAXHP;msg('',0);FX.respawn()}}
    if(M.hp<=4&&M.hp>0&&M.dead<=0){M.hbT=(M.hbT||0)-dt;if(M.hbT<=0){M.hbT=M.hp<=2?.55:.8;FX.heart()}}
    M.inv=Math.max(0,M.inv-dt);
    if(!M.host&&M.conn&&now-M.lastMsg>6000){try{M.conn.close()}catch(e){}lost()}
  }
  if(M.host&&M.phase!='end'){
    // sessiz kalan oyuncunun bağlantısını kapat; bir takımın hiç oyuncusu kalmadıysa maç biter
    for(const id in M.conns){const p=M.pl[id];if(p&&now-(p.last||now)>6000){const c=M.conns[id];try{c.close()}catch(e){}gone(c)}}
    if(M.phase=='play')for(const t of['A','B']){const ps=Object.values(M.pl).filter(p=>p.team==t);if(ps.length&&ps.every(p=>p.on===false&&now-p.offAt>DROP*1000)){const why=tn(t)+' takımının bağlantısı geri gelmedi';M.sc[foe(t)]=Math.max(M.sc[foe(t)],M.target);send({t:'end',sc:M.sc,why},'*');finish(why);break}}
    if(M.phase=='lobby')for(const id in M.pl){const p=M.pl[id];if(p.on===false&&now-p.offAt>DROP*1000){delete M.pl[id];roster()}}
  }
  if(M.phase=='drop'){M.dropT-=dt;status('Bağlantı koptu · yeniden bağlanılıyor… '+Math.ceil(M.dropT)+' sn');
    if((M.redial=(M.redial||0)-dt)<=0){M.redial=2;if(M.peer&&M.peer.disconnected)try{M.peer.reconnect()}catch(e){}dial()}
    if(M.dropT<=0){status('');finish('Oda sahibine bağlanılamadı')}}
  if(!M.host&&M.phase=='lobby'&&!M.conn&&M.joined&&!M.denied&&M.peer){if((M.redial=(M.redial||0)-dt)<=0){M.redial=2;if(M.peer.disconnected)try{M.peer.reconnect()}catch(e){}dial()}}
  if(!M.host&&M.conn&&now-pingT>1000){pingT=now;send({t:'ping',ts:now})}
  M.warnT=Math.max(0,(M.warnT||0)-dt);M.flash=Math.max(0,M.flash-dt);
  if(msgT>0){msgT-=dt;if(msgT<=0)$$('lcMsg').innerHTML=''}
  if(M.feed.length){let ch=false;for(const e of M.feed){e.life-=dt;if(e.life<=0)ch=true}if(ch){M.feed=M.feed.filter(e=>e.life>0);feedUi()}}
  $$('lcFire').classList.toggle('no',M.phase!='play'||M.dead>0||M.tooClose||M.rl>0);M.civT=Math.max(0,(M.civT||0)-dt);M.frT=Math.max(0,(M.frT||0)-dt);M.bloom=Math.max(0,(M.bloom||0)-dt*5);M.mf=Math.max(0,(M.mf||0)-dt);
  if(M.phase=='play'&&!M.solo&&M.tEnd){const t=Math.ceil(tLeft());if(t!==M.tSec){M.tSec=t;goalUi();if(t==30)VO.say('Son otuz saniye');if(t<=5&&t>0)FX.tick()}
    if(M.host&&t<=0)timeUp()}
  if(M.phase=='scan')scanStep(now);
  {const mt=canSwitch(),pk=mt&&!M.solo&&M.phase=='play';if(mt!==M._mt||pk!==M._pk){M._mt=mt;M._pk=pk;$$('lcW').style.display=mt?'flex':'none';$$('lcW').classList.toggle('pick',pk)}}
  }catch(e){oops(e,'oyun')}
  if(!M.gunOff)try{GUN.render(dt)}catch(e){M.gunOff=true;$$('lcg').style.display='none';oops(e,'silah')}
  try{
  if(M.phase=='play'&&M.solo)status((ORI.ok?'':'Ekranı sürükleyerek etrafa bak')+(M.fps?(ORI.ok?'':' · ')+'tanıma '+M.fps+' fps':''));
  else if(M.phase=='play')status(M.host?Object.values(M.pl).filter(p=>p.on!==false).length+' oyuncu bağlı'+(M.fps?' · tanıma '+M.fps+' fps':''):M.ping?'Gecikme '+M.ping+' ms'+(M.fps?' · tanıma '+M.fps+' fps':''):'');
  }catch(e){oops(e,'durum')}
  safe(draw,dt,'çizim');
}
// Bir parça hata verirse oyunun geri kalanı çalışmaya devam eder; hata ekranın altında kısaca yazılır
function safe(f,a,w){try{f(a)}catch(e){oops(e,w)}}
function oops(e,w){const t=w+': '+(e&&e.message||e);if(M.errTxt!==t){M.errTxt=t;M.errN=0;try{console.error(e)}catch(x){}}M.errN++;const el=$$('lcErr');if(el)el.textContent='Hata ('+M.errTxt+')'+(M.errN>1?' ×'+M.errN:'')}
// Kamera görüntüsü takılırsa (iPhone'da ses başlayınca olabiliyor) önce oynatmayı sürdür, olmazsa kamerayı yeniden aç
let vwT=0,vwLast=-1,vwStall=0,vwBusy=false;
function camWatch(now){
  if(!M.stream||vwBusy||now-vwT<500)return;const el=now-vwT;vwT=now;
  const live=M.stream.getVideoTracks().some(t=>t.readyState=='live');
  if(V.currentTime!==vwLast&&live&&!V.paused){vwLast=V.currentTime;vwStall=0;return}
  vwStall+=Math.min(el,1000);
  if(vwStall>=700&&vwStall<3000){V.play().catch(()=>{})}
  else if(vwStall>=3000){vwBusy=true;vwStall=0;camOff();camOn().then(ok=>{vwBusy=false;if(!ok)status('Kamera yeniden açılamadı')})}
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
  M.boxes=dets.map(d=>{const b=d.boundingBox;return{x:ox+b.originX*s,y:oy+b.originY*s,w:b.width*s,h:b.height*s,sc:d.categories[0]?d.categories[0].score:0,sig:sigOf(b,vw,vh)}});
  identify(now);
  // ekranı kaplayan kişi = çok yakın (gerçek mesafe değil, görüntüdeki boyut)
  M.tooClose=M.boxes.some(b=>Math.min(b.y+b.h,H)-Math.max(b.y,0)>H*.95);
}
// Kamerada görülen her kişiyi taranmış oyunculardan biriyle eşleştir: rakip, takım arkadaşı ya da sivil.
function identify(now){
  if(M.solo){for(const b of M.boxes){b.part=!b.sig||b.h<b.w*1.15||b.y<3||b.y+b.h>H-3;b.pid=null;b.enemy=true;b.solo=true}return}
  const cand=others().filter(p=>p.sig),mt=myTeam();
  // bu telefonun kendi kamerasında öğrendiği imza (taranan imzanın yanında); her iki imzadan iyi olanı sayılır
  const ad=M.ad||(M.ad={}),loc=p=>{const a=ad[p.id],k=sigKey(p.sig);if(!a||a.k!=k)return null;return a.s};
  const sim=(sg,p)=>{const l=loc(p);return Math.max(bhat(sg,p.sig),l?bhat(sg,l):0)};
  for(const b of M.boxes){b.part=!b.sig||b.h<b.w*1.15||b.y<3||b.y+b.h>H-3;b.pid=null;b.sims=b.sig?cand.map(p=>[p,sim(b.sig,p)]).sort((a,c)=>c[1]-a[1]):[];b.sim=b.sims.length?b.sims[0][1]:0}
  const used=new Set();
  // takip: az önce tanınan kişi aynı yerde duruyorsa (dönse, ışık değişse bile) aynı kişi sayılır
  const near=(b,id)=>{const L0=M.seen[id];if(!L0||now-L0.t>1200)return false;const d=Math.hypot(b.x+b.w/2-L0.x,b.y+b.h/2-L0.y);return d<Math.max(b.w*.7,W*.1)&&b.w>L0.w*.6&&b.w<L0.w*1.7};
  // en emin eşleşmeden başlayarak her oyuncu en fazla bir kişiye atanır
  for(const b of [...M.boxes].sort((a,c)=>c.sim-a.sim)){
    const s=b.sims.filter(x=>!used.has(x[0].id));if(!s.length)continue;const [p,s1]=s[0],s2=s[1]?s[1][1]:0;
    const tr=near(b,p.id),th=tr?SIM_TH-.16:now-((M.seen[p.id]||{}).t||-1e9)<600?SIM_TH-.06:SIM_TH,mg=tr?.03:.08;
    // benzer giyinen iki kişi: farklı takımdalarsa belirgin fark şart; aynı takımdalarsa takımı yine de bellidir
    if(s1>=th&&(s1-s2>=mg||s[1][0].team==p.team)){b.pid=p.id;used.add(p.id);
      // çok emin eşleşmede bu telefonun kamerasına uyum sağla (yavaşça; yanlış kişiye kaymasın)
      if(b.sc>.5&&!b.part&&s1>=SIM_TH+.03&&(s1-s2>=.12||s[1][0].team==p.team)){const k=sigKey(p.sig),a=ad[p.id];
        if(!a||a.k!=k)ad[p.id]={k,s:Float32Array.from(b.sig.map((v,i)=>v*.5+p.sig[i]*.5)),t:now};
        else if(now-a.t>250){for(let i=0;i<SIGN;i++)a.s[i]=a.s[i]*.92+b.sig[i]*.08;a.t=now}}}
  }
  // tek aday kalan kişi, takipteki oyuncuyla aynı yerdeyse (benzerlik biraz düşse de) o oyuncudur
  for(const b of M.boxes){if(b.pid||!b.sig||b.part)continue;for(const[p,s1]of b.sims)if(!used.has(p.id)&&near(b,p.id)&&s1>=SIM_TH-.24){b.pid=p.id;used.add(p.id);break}}
  for(const b of M.boxes)if(!b.pid&&!b.part&&b.sig)M.civSeen=now;
  // siperden kafasını uzatan oyuncu: tam boy görünmediği için kıyafetinden tanınamaz.
  // Oyuncunun son görüldüğü yere yakın beliren yarım kişi o oyuncu sayılır; 1'e 1'de ortamda sivil yoksa tek yarım kişi de rakiptir.
  for(const b of M.boxes){if(b.pid||!b.part)continue;const cx=b.x+b.w/2,cy=b.y+b.h/2;let bd=1e9,bp=null;
    for(const id in M.seen){const L0=M.seen[id];if(used.has(id)||!M.pl[id]||now-L0.t>8000)continue;const d=Math.hypot(cx-L0.x,cy-L0.y);if(d<Math.max(W*.38,L0.w*1.6)&&d<bd){bd=d;bp=id}}
    if(!bp&&cand.length==1&&M.boxes.length==1&&now-(M.civSeen||-1e9)>10000)bp=cand[0].id;
    if(bp){b.pid=bp;b.peek=true;used.add(bp)}}
  for(const b of M.boxes){if(!b.pid)continue;const p=M.pl[b.pid];b.enemy=p.team!=mt;b.friend=!b.enemy;M.seen[b.pid]={x:b.x+b.w/2,y:b.y+b.h/2,w:b.w,t:now}}
}
function draw(dt){
  X.clearRect(0,0,W,H);
  const tg=M.phase=='play'?onTarget():null,cx=W/2,cy=H/2;
  for(const b0 of M.boxes){
    const x0=Math.max(6,b0.x),y0=Math.max(6,b0.y),b={x:x0,y:y0,w:Math.min(W-6,b0.x+b0.w)-x0,h:Math.min(H-6,b0.y+b0.h)-y0};
    const play=M.phase=='play'||M.phase=='count';
    if(play&&!b0.pid&&!b0.solo){X.strokeStyle='rgba(200,200,200,.45)';X.setLineDash([6,6]);X.lineWidth=1.5;X.strokeRect(b.x,b.y,b.w,b.h);X.setLineDash([]);X.font='700 12px "Chakra Petch",sans-serif';X.textAlign='center';X.fillStyle='rgba(220,220,220,.8)';X.fillText('SİVİL',b.x+b.w/2,Math.max(64,b.y-8));continue}
    const p=b0.solo?{name:'HEDEF',hp:M.realHp}:M.pl[b0.pid];
    const c=b0===tg?'#ff3b30':M.phase=='scan'?'#22f0ff':b0.friend?'#3bff8f':'#ff2e88',k=Math.min(b.w,b.h)*.18;X.strokeStyle=c;X.lineWidth=b0.friend?2:3;X.shadowColor=c;X.shadowBlur=10;X.beginPath();
    for(const[px,py,sx,sy]of[[b.x,b.y,1,1],[b.x+b.w,b.y,-1,1],[b.x,b.y+b.h,1,-1],[b.x+b.w,b.y+b.h,-1,-1]]){X.moveTo(px+sx*k,py);X.lineTo(px,py);X.lineTo(px,py+sy*k)}
    X.stroke();X.shadowBlur=0;
    if(play&&p){
      // oyuncunun adı ve canı gerçek kişinin tepesinde
      const ty=Math.max(70,b.y-14),pw=Math.min(120,b.w*.8),px=b.x+b.w/2-pw/2;
      X.font='700 14px "Chakra Petch",sans-serif';X.textAlign='center';X.fillStyle=b0.friend?'#3bff8f':'#fff';X.fillText((b0.friend?'DOST · ':'')+p.name.toUpperCase()+(!M.solo&&out(p)?' · ELENDİ':b0.peek?' · SİPERDE':''),b.x+b.w/2,ty-10);
      if(!b0.friend){X.fillStyle='#ffffff33';X.fillRect(px,ty-4,pw,6);X.fillStyle=p.hp>4?'#3bff8f':'#ff3b5c';X.fillRect(px,ty-4,pw*p.hp/MAXHP,6)}
    }
  }
  soloDraw(tg);
  nadeDraw();
  if(M.mf>0){const g=X.createRadialGradient(W*.8,H*.85,0,W*.8,H*.85,Math.max(W,H)*.7);g.addColorStop(0,'rgba(255,190,90,'+M.mf*3+')');g.addColorStop(1,'rgba(255,150,50,0)');X.fillStyle=g;X.fillRect(0,0,W,H)}
  for(const p of SP){p.life-=dt;p.x+=p.vx*dt;p.y+=p.vy*dt;p.vy+=500*dt;X.fillStyle=p.c;X.globalAlpha=Math.max(0,Math.min(1,p.life*4));X.fillRect(p.x-1.5,p.y-1.5,3,3)}X.globalAlpha=1;
  for(let i=SP.length-1;i>=0;i--)if(SP[i].life<=0)SP.splice(i,1);
  const fr=!tg&&M.phase=='play'&&(underCross()||{}).friend,cc=tg?'#ff3b30':fr?'#3bff8f':'#e8fbff',gp=10+(M.bloom||0)*14+(M.phase=='play'?(WPN[M.w].sp+M.bl)*Math.min(W,H):0);if(M.zp>0)scopeDraw(cc,tg);
  if((M.zp||0)<.5){X.strokeStyle='rgba(0,0,0,.5)';X.lineWidth=4;
  for(const k of[0,1]){if(k){X.strokeStyle=cc;X.lineWidth=2}X.beginPath();X.moveTo(cx-gp-16,cy);X.lineTo(cx-gp,cy);X.moveTo(cx+gp,cy);X.lineTo(cx+gp+16,cy);X.moveTo(cx,cy-gp-16);X.lineTo(cx,cy-gp);X.moveTo(cx,cy+gp);X.lineTo(cx,cy+gp+16);X.stroke()}
  X.fillStyle=cc;X.fillRect(cx-1.5,cy-1.5,3,3)}
  if(M.frT>0){X.font='700 14px "Chakra Petch",sans-serif';X.textAlign='center';X.fillStyle='#3bff8f';X.fillText('TAKIM ARKADAŞIN – vurma!',cx,cy+50)}
  else if(M.civT>0){X.font='700 14px "Chakra Petch",sans-serif';X.textAlign='center';X.fillStyle='#ffd23b';X.fillText('SİVİL – vurma!',cx,cy+50)}
  if(M.phase=='scan'&&M.scan){const k=Math.min(1,M.scan.n/SCAN_N);X.strokeStyle='#22f0ff';X.lineWidth=4;X.beginPath();X.arc(cx,cy,34,-Math.PI/2,-Math.PI/2+k*6.283);X.stroke()}
  for(const m of M.marks){m.life-=dt;X.strokeStyle=(m.hs?'rgba(255,60,40,':'rgba(255,255,255,')+Math.max(0,m.life/.3)+')';X.lineWidth=3;X.beginPath();for(const[a,b2]of[[1,1],[1,-1],[-1,1],[-1,-1]]){X.moveTo(cx+a*8,cy+b2*8);X.lineTo(cx+a*18,cy+b2*18)}X.stroke()}
  M.marks=M.marks.filter(m=>m.life>0);
  if(M.inv>0&&M.phase=='play'){X.strokeStyle='rgba(34,240,255,'+(.35+.25*Math.sin(M.t*12))+')';X.lineWidth=10;X.strokeRect(5,5,W-10,H-10)}
  if(M.flash>0||M.dead>0){const a=M.dead>0?.45:M.flash*1.6;const g=X.createRadialGradient(cx,cy,Math.min(W,H)*.25,cx,cy,Math.max(W,H)*.75);g.addColorStop(0,'rgba(255,0,40,0)');g.addColorStop(1,'rgba(255,0,40,'+Math.min(.8,a)+')');X.fillStyle=g;X.fillRect(0,0,W,H)}
  if(M.phase=='play'&&!M.det)msgT<=0&&($$('lcMsg').innerHTML='<small>Kişi tanıma yok</small>');
}

// ---------- oyuncu tanıma: kıyafet renklerinden görünüm imzası ----------
const SCAN_N=18,SIGN=88,GC=document.createElement('canvas'),GX=GC.getContext('2d',{willReadFrequently:true});let GD=null,GS=1;
let GN=[1,1,1];
function grab(vw,vh){GS=160/vw;GC.width=160;GC.height=Math.round(vh*GS);GX.drawImage(V,0,0,GC.width,GC.height);try{GD=GX.getImageData(0,0,GC.width,GC.height)}catch(e){GD=null}
  if(!GD)return;
  // renk dengesi: her telefonun kamerası renkleri ve parlaklığı farklı çeker. Karenin ortalamasına göre
  // yarım kuvvetle düzelt; böylece bir telefonda taranan kişi başka telefonda da aynı renklerde görünür.
  const d=GD.data;let R=0,G=0,B=0,n=0;for(let i=0;i<d.length;i+=16){R+=d[i];G+=d[i+1];B+=d[i+2];n++}
  R=R/n/255+.01;G=G/n/255+.01;B=B/n/255+.01;const m=(R+G+B)/3,gl=clamp(Math.sqrt(.42/m),.75,1.6),c=v=>clamp(Math.sqrt(m/v),.82,1.22)*gl;GN=[c(R),c(G),c(B)];
}
function sigOf(b,vw,vh){
  if(!GD)return null;
  // iki bölge: gövde (üst kıyafet) ve bacaklar (alt kıyafet); baş hariç
  const h=new Float32Array(88),d=GD.data;
  const part=(fy0,fy1,o)=>{const x0=Math.max(0,Math.floor((b.originX+b.width*.25)*GS)),x1=Math.min(GD.width,Math.ceil((b.originX+b.width*.75)*GS)),y0=Math.max(0,Math.floor((b.originY+b.height*fy0)*GS)),y1=Math.min(GD.height,Math.ceil((b.originY+b.height*fy1)*GS));
    // yumuşak kutular: sınırdaki bir renk iki komşu kutuya bölünür, ışık biraz değişince imza zıplamaz
    let n=0;for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++){const i=(y*GD.width+x)*4,r=Math.min(1,d[i]/255*GN[0]),g=Math.min(1,d[i+1]/255*GN[1]),bb=Math.min(1,d[i+2]/255*GN[2]),mx=Math.max(r,g,bb),mn=Math.min(r,g,bb),c=mx-mn,sat=mx?c/mx:0;
      const ch=clamp((sat-.15)/.15,0,1)*clamp((mx-.08)/.08,0,1);
      if(ch<1){const v=clamp(mx*8-.5,0,7),v0=Math.floor(v),f=v-v0,w=1-ch;h[o+36+v0]+=w*(1-f);if(f)h[o+36+Math.min(7,v0+1)]+=w*f}
      if(ch>0){const hu=mx==r?((g-bb)/c+6)%6:mx==g?(bb-r)/c+2:(r-g)/c+4,hp=hu*3-.5,h0=Math.floor(hp),f=hp-h0,ss=clamp((sat-.45)/.2,0,1),a=(h0+18)%18,b2=(h0+19)%18;
        for(const[k,wk]of[[a,1-f],[b2,f]]){h[o+k*2]+=ch*wk*(1-ss);h[o+k*2+1]+=ch*wk*ss}}
      n++}
    if(n)for(let k=o;k<o+44;k++)h[k]/=n;return n};
  if(part(.2,.55,0)<4)return null;if(!part(.6,.95,44))for(let k=44;k<88;k++)h[k]=h[k-44];
  return h;
}
function sigKey(s){return s?s[0].toFixed(3)+s[5].toFixed(3)+s[40].toFixed(3)+s[60].toFixed(3):''}
function bhat(a,b){let s1=0,s2=0;for(let i=0;i<44;i++){s1+=Math.sqrt(a[i]*b[i]);s2+=Math.sqrt(a[i+44]*b[i+44])}return s1*.7+s2*.3}
function startScan(id){if(!M.pl[id]||!canScan())return;audio();M.phase='scan';M.scan={id,n:0,acc:new Float32Array(SIGN),t:0,go:false};L.style.display='none';msg('TARA: '+pname(id).toUpperCase(),99,'Nişangâhı ona tut, TARA\'ya basılı tut. O da yavaşça kendi etrafında dönsün (önü + arkası)');$$('lcFire').querySelector('span').textContent='TARA'}
function scanEnd(){M.scan=null;M.phase='lobby';msg('',0);$$('lcFire').querySelector('span').textContent='ATEŞ';L.style.display='grid';rosUi()}
function setSig(id,sig){const p=M.pl[id];if(!p)return;p.sig=sig;if(M.host)roster();else{send({t:'sig',id,s:Array.from(sig,v=>Math.round(v*1e4)/1e4)});rosUi()}}
function scanStep(){
  const sc=M.scan;if(!sc||!sc.go)return;const b=underCross();
  if(b&&b.sig&&b.sc>.5&&M.detT!==sc.t){sc.t=M.detT;for(let i=0;i<SIGN;i++)sc.acc[i]+=b.sig[i];sc.n++;beep(880+sc.n*40,880+sc.n*40,.04,'square',.04)}
  if(sc.n>=SCAN_N){const id=sc.id;beep(990,1480,.18,'triangle',.1);scanEnd();setSig(id,sc.acc.map(v=>v/sc.n))}
}
// testler için: bir kutunun imzasını oyuncuya ata
M._send=send;M._scanFrom=(b,id)=>{id=id||(others()[0]||{}).id;if(id&&b&&b.sig)setSig(id,b.sig)};M._fx=()=>FX;

// ---------- antrenman: tek kişi, odaya yerleşen hologram düşmanlar ----------
// Telefonun yön sensörüyle hologramlar odada sabit durur; sensör yoksa ekran sürüklenerek etrafa bakılır.
const ORI={ok:false,a:0,b:0,g:0},VIEW={yaw:0,pitch:0},D2R=Math.PI/180;
addEventListener('deviceorientation',e=>{if(e.alpha==null||e.beta==null)return;ORI.ok=true;ORI.a=e.alpha;ORI.b=e.beta;ORI.g=e.gamma||0});
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
function camBasis(){
  if(ORI.ok){const a=ORI.a*D2R,b=ORI.b*D2R,g=ORI.g*D2R,ca=Math.cos(a),sa=Math.sin(a),cb=Math.cos(b),sb=Math.sin(b),cg=Math.cos(g),sg=Math.sin(g);
    const R=[[ca*cg-sa*sb*sg,-sa*cb,ca*sg+sa*sb*cg],[sa*cg+ca*sb*sg,ca*cb,sa*sg-ca*sb*cg],[-cb*sg,sb,cb*cg]];
    const mul=v=>R.map(r=>r[0]*v[0]+r[1]*v[1]+r[2]*v[2]),an=((((screen.orientation&&screen.orientation.angle)||window.orientation||0)+360)%360)*D2R;
    return{f:mul([0,0,-1]),r:mul([Math.cos(an),Math.sin(an),0]),u:mul([-Math.sin(an),Math.cos(an),0])}}
  const y=VIEW.yaw,p=VIEW.pitch,f=[Math.sin(y)*Math.cos(p),Math.cos(y)*Math.cos(p),Math.sin(p)],r=[Math.cos(y),-Math.sin(y),0];
  return{f,r,u:[r[1]*f[2]-r[2]*f[1],r[2]*f[0]-r[0]*f[2],r[0]*f[1]-r[1]*f[0]]};
}
let drag=null;M._view=VIEW;M._ori=ORI;
root.addEventListener('pointerdown',e=>{if(e.target.closest('button,#lcL'))return;drag={x:e.clientX,y:e.clientY}});
addEventListener('pointermove',e=>{if(!drag||!M.solo||ORI.ok)return;const F=Math.max(W,H)*.8;VIEW.yaw-=(e.clientX-drag.x)/F;VIEW.pitch=clamp(VIEW.pitch+(e.clientY-drag.y)/F,-.6,.6);drag={x:e.clientX,y:e.clientY}});
addEventListener('pointerup',()=>{drag=null});
async function startSolo(){
  audio();VO.prime();
  try{if(window.DeviceOrientationEvent&&typeof DeviceOrientationEvent.requestPermission=='function')DeviceOrientationEvent.requestPermission().catch(()=>{})}catch(e){}
  M.name=M.name||savedName()||'SEN';
  if(!M.stream){const ok=await camOn();if(ok)loadDetector().catch(()=>{})}
  Object.assign(M,{solo:true,pl:{},target:15,myK:0,opK:0,shots:0,hits:0,hsN:0,deaths:0,realHp:MAXHP,vt:[],vb:[],spawnT:.3,t0:performance.now()});
  L.style.display='none';M.view='';M.hp=MAXHP;M.am=fullAmmo();M.ammo=M.am[M.w];M.rl=0;M.bl=0;M.swT=0;M.lastHitBy={};M.nd=NADES;M.sm=SMOKES;M.smk={};M.nades=[];M.booms=[];M.puffs=[];M.esmk=0;M.wf=0;M.thT=0;ndUi();GUN.cancel();GUN.setWeapon(M.w);wUi();amUi();M.dead=0;M.inv=0;M.feed=[];feedUi();hpUi();
  M.phase='count';M.cd=3.2;M.cdEnd=performance.now()+3200;
  const a=$$('lcMe');a.textContent='ANTRENMAN';a.style.color='#3bff8f';$$('lcOp').textContent='';$$('lcSc').textContent='0';$$('lcGoal').textContent='Hedef: '+M.target+' hologram';status('');
}
// ---------- bomba ve sis ----------
function smoked(id){return(M.smk&&M.smk[id]||0)>performance.now()}
// görseller bir kez çizilir: el bombası, sis bombası ve yumuşak duman/ateş parçacıkları
const NI=(()=>{const mk=(w,h,f)=>{const c=document.createElement('canvas');c.width=w;c.height=h;f(c.getContext('2d'));return c};
  const ring=(x,cx,cy)=>{x.strokeStyle='#d8dde2';x.lineWidth=4;x.beginPath();x.arc(cx,cy,9,0,6.2832);x.stroke();x.strokeStyle='#8a9096';x.lineWidth=1.5;x.beginPath();x.arc(cx,cy,9,0,6.2832);x.stroke()};
  const g=mk(96,112,x=>{
    // gövde: tırtıklı yeşil el bombası
    const gr=x.createRadialGradient(38,56,6,48,66,42);gr.addColorStop(0,'#7d9446');gr.addColorStop(.6,'#43541f');gr.addColorStop(1,'#1d260c');
    x.fillStyle=gr;x.beginPath();x.ellipse(48,68,30,36,0,0,6.2832);x.fill();
    x.save();x.beginPath();x.ellipse(48,68,30,36,0,0,6.2832);x.clip();x.strokeStyle='rgba(10,16,4,.7)';x.lineWidth=2.5;
    for(let i=-3;i<=3;i++){x.beginPath();x.moveTo(48+i*9,30);x.quadraticCurveTo(48+i*12,68,48+i*9,106);x.stroke()}
    for(let k=0;k<5;k++){x.beginPath();x.ellipse(48,44+k*12,30,5,0,0,3.1416);x.stroke()}
    x.fillStyle='rgba(255,255,255,.18)';x.beginPath();x.ellipse(36,52,7,14,-.4,0,6.2832);x.fill();x.restore();
    // tepe: fünye, kaldıraç, pim
    x.fillStyle='#6b7177';x.fillRect(38,24,20,12);x.fillStyle='#9aa1a8';x.fillRect(40,18,16,8);
    x.fillStyle='#b7bdc3';x.beginPath();x.moveTo(52,18);x.lineTo(62,16);x.quadraticCurveTo(80,40,74,74);x.lineTo(70,74);x.quadraticCurveTo(74,42,56,24);x.closePath();x.fill();
    ring(x,30,20);x.strokeStyle='#d8dde2';x.lineWidth=3;x.beginPath();x.moveTo(37,22);x.lineTo(42,24);x.stroke()});
  const sm=mk(80,112,x=>{
    // gövde: gri silindir, beyaz şerit, "SİS" yazısı
    const gr=x.createLinearGradient(16,0,64,0);gr.addColorStop(0,'#4f575e');gr.addColorStop(.35,'#b3bcc4');gr.addColorStop(1,'#3e454b');
    x.fillStyle=gr;x.beginPath();x.roundRect?x.roundRect(16,30,48,76,8):x.rect(16,30,48,76);x.fill();
    x.fillStyle='#eef2f5';x.fillRect(16,56,48,18);x.fillStyle='#22282d';x.font='900 13px Orbitron,sans-serif';x.textAlign='center';x.fillText('SİS',40,70);
    x.fillStyle='#2c3237';for(const y of[36,92])x.fillRect(16,y,48,3);
    x.fillStyle='#5a6268';x.fillRect(26,20,28,12);x.fillStyle='#8d959c';x.fillRect(30,14,20,8);
    x.fillStyle='#b7bdc3';x.beginPath();x.moveTo(46,14);x.lineTo(54,12);x.quadraticCurveTo(70,34,66,62);x.lineTo(62,62);x.quadraticCurveTo(64,36,50,20);x.closePath();x.fill();
    ring(x,22,14)});
  const pf=(a,b)=>mk(128,128,x=>{const gr=x.createRadialGradient(64,64,0,64,64,64);gr.addColorStop(0,a);gr.addColorStop(.45,b);gr.addColorStop(1,'rgba(0,0,0,0)');x.fillStyle=gr;x.fillRect(0,0,128,128)});
  return{g,sm,light:pf('rgba(228,232,236,1)','rgba(205,211,217,.8)'),dark:pf('rgba(60,55,50,1)','rgba(45,40,36,.65)'),fire:pf('rgba(255,250,215,1)','rgba(255,130,25,.85)')};
})();
function puff(x,y,r,k,life,vx,vy,gr,a){(M.puffs=M.puffs||[]).push({x,y,r,k,life,max:life,vx:vx||0,vy:vy||0,gr:gr||0,a:a==null?1:a})}
function ndUi(){const a=$$('lcNd'),b=$$('lcSm');if(!a)return;
  if(!ndUi.i){ndUi.i=1;try{a.innerHTML='<img alt="" src="'+NI.g.toDataURL()+'"><b></b>';b.innerHTML='<img alt="" src="'+NI.sm.toDataURL()+'"><b></b>'}catch(e){a.innerHTML='BOMBA<b></b>';b.innerHTML='SİS<b></b>'}}
  a.querySelector('b').textContent=M.nd|0;b.querySelector('b').textContent=M.sm|0;a.classList.toggle('no',!(M.nd>0));b.classList.toggle('no',!(M.sm>0))}
function throwN(k){
  if(M.phase!='play'||M.dead>0||M.rl>0||M.swT>0||(M.thT||0)>0)return;
  if(k=='g'?!(M.nd>0):!(M.sm>0)){FX.dry();msg(k=='g'?'BOMBA KALMADI':'SİS KALMADI',.8,'Yeniden doğunca dolar');return}
  if(k=='g'&&M.tooClose){if(!M.warnT){msg('ÇOK YAKINSIN',1,'Geri çekil, bomba kilitli');beep(300,200,.15,'square',.08);M.warnT=1}return}
  if(k=='g')M.nd--;else M.sm--;M.thT=1;ndUi();scope(false);FX.pin();buzz(20);
  M.nades.push({k,t:0,dur:k=='g'?.85:.55});
}
function nadeStep(dt){
  if(!M.nades)return;M.thT=Math.max(0,(M.thT||0)-dt);M.wf=Math.max(0,(M.wf||0)-dt);
  for(const b of M.booms)b.life-=dt;M.booms=M.booms.filter(b=>b.life>0);
  for(const n of M.nades){n.t+=dt;if(n.t>=n.dur&&!n.done){n.done=1;if(M.phase!='play')continue;if(n.k=='g')boom();else smokeOn()}}
  M.nades=M.nades.filter(n=>!n.done);
  const P=M.puffs||(M.puffs=[]);
  for(const q of P){q.life-=dt;q.x+=q.vx*dt;q.y+=q.vy*dt;q.r+=q.gr*dt;q.vx*=Math.exp(-dt*1.5);q.vy*=Math.exp(-dt*1.5)}
  M.puffs=P.filter(q=>q.life>0);
  const now=performance.now(),me=M.me||'me',mn=Math.min(W,H);
  // rakip sis attı: ekranın ortası duman perdesiyle kapanır
  if((M.esmk||0)>now&&M.puffs.length<46&&Math.random()<dt*40){const left=(M.esmk-now)/1000;puff(W*(.12+Math.random()*.76),H*(.15+Math.random()*.75),mn*(.28+Math.random()*.2),'light',Math.min(2.6,left+.3),(Math.random()-.5)*30,-8-Math.random()*14,mn*.05,.85)}
  // kendi sisin: ekran kenarlarından duman
  if(smoked(me)&&M.puffs.length<46&&Math.random()<dt*22){const a=Math.random()*6.2832,R=Math.max(W,H)*(.42+Math.random()*.2);puff(W/2+Math.cos(a)*R,H/2+Math.sin(a)*R,mn*(.3+Math.random()*.2),'light',2.2,-Math.cos(a)*20,-Math.sin(a)*20-8,mn*.04,.75)}
}
// büyük patlama efekti: ateş topu, kıvılcım, kara duman, beyaz parlama, sarsıntı
function blast(x,y,sc){
  const mn=Math.min(W,H)*sc;M.booms.push({x,y,R:mn*.34,life:.75});M.shake=Math.max(M.shake||0,.6*sc+.1);M.wf=.2;M.mf=.2;
  for(let i=0;i<10;i++){const a=Math.random()*6.2832,v=mn*(.4+Math.random()*.9);puff(x,y,mn*(.08+Math.random()*.08),'fire',.35+Math.random()*.25,Math.cos(a)*v,Math.sin(a)*v,mn*.5)}
  for(let i=0;i<14;i++){const a=Math.random()*6.2832,v=mn*(.1+Math.random()*.35);puff(x+Math.cos(a)*mn*.08,y+Math.sin(a)*mn*.08,mn*(.1+Math.random()*.1),'dark',1.4+Math.random()*1.2,Math.cos(a)*v,Math.sin(a)*v-mn*.15,mn*.18,.8)}
  sparks(x,y,'#ffb347',40,2.2);sparks(x,y,'#fff3c0',16,1.4);sparks(x,y,'#ff5a1f',16,1.8);
}
function boom(){
  const cx=W/2,cy=H/2,R=Math.min(W,H)*.26;blast(cx,cy,1);FX.boom(1);buzz([80,30,120]);
  let n=0;const ts=Math.round(performance.now()),done=new Set(),mt=myTeam();
  const live=Object.values(M.pl).filter(p=>p.team!=mt&&p.on!==false);
  for(const b of [...(M.vb||[]),...M.boxes]){if(b.friend)continue;
    // patlama merkezine kutunun en yakın noktası: yakınsa daha çok hasar
    const nx=clamp(cx,b.x,b.x+b.w),ny=clamp(cy,b.y,b.y+b.h),d=Math.hypot(nx-cx,ny-cy);if(d>R)continue;
    const dm=d<1?NADE.max:Math.max(2,Math.round(NADE.max-4*d/R));
    if(M.solo){if(b.enemy){soloHit(b,dm,false);n++}continue}
    // tanınmamış kişi: bombada kıyafet benzerliği daha gevşek aranır; tek rakip varsa odur
    let id=b.enemy&&b.pid;
    if(!id&&!b.pid){const c=(b.sims||[]).find(([p,s1])=>p.team!=mt&&s1>=SIM_TH-.3);id=c?c[0].id:live.length==1?live[0].id:null}
    if(!id||done.has(id))continue;done.add(id);n++;send({t:'shot',dmg:dm,hs:0,w:'g',ts},id)}
  if(n){M.marks.push({life:.35,hs:false});FX.hit()}else msg('ISKA',.7,'Patlama alanında rakip yoktu')
}
function smokeOn(){const mn=Math.min(W,H);M.smk[M.me||'me']=performance.now()+SMOKE*1000;M.smk0=performance.now();if(!M.solo)send({t:'smk'},'*');FX.smoke(1);msg('SİS AÇILDI',1.2,SMOKE+' sn boyunca rakipler seni göremez');
  // sis bombası önünde açılır, duman yayılır
  for(let i=0;i<22;i++){const a=Math.random()*6.2832,v=mn*(.15+Math.random()*.5);puff(W/2,H*.62,mn*(.1+Math.random()*.1),'light',1.6+Math.random()*1.4,Math.cos(a)*v,Math.sin(a)*v*.6-mn*.08,mn*.35,.9)}}
function cloud(x,y,w,h,a){
  const n=8,r=Math.max(w*.62,h*.3);X.save();
  for(let i=0;i<n;i++){const bx=x+w*(.5+.38*Math.sin(i*2.39+M.t*.35)),by=y+h*(.12+.8*i/(n-1))+Math.sin(i*1.7+M.t*.5)*h*.04,rr=r*(.85+.2*Math.sin(i*3.1+M.t*.6))*1.25;
    X.globalAlpha=a;X.drawImage(NI.light,bx-rr,by-rr,rr*2,rr*2)}X.restore();
}
function nadeDraw(){
  if(!M.nades)return;const now=performance.now();
  // sis: atan oyuncunun üstünü kaplar (rakipte tamamen, takım arkadaşında yarı saydam)
  for(const b of M.boxes){if(!b.pid||!smoked(b.pid))continue;const left=(M.smk[b.pid]-now)/1000,a=Math.min(1,(SMOKE-left)/.5,left/.8)*(b.friend?.45:1);cloud(b.x-b.w*.25,b.y-b.h*.08,b.w*1.5,b.h*1.16,a)}
  X.save();for(const q of M.puffs||[]){const k=q.life/q.max,a=q.k=='fire'?Math.min(1,k*1.6):q.a*Math.min(1,k*2.2,(1-k)*6+.15);if(a<=0)continue;X.globalAlpha=a;if(q.k=='fire')X.globalCompositeOperation='lighter';X.drawImage(NI[q.k],q.x-q.r,q.y-q.r,q.r*2,q.r*2);X.globalCompositeOperation='source-over'}X.restore();
  const me=M.me||'me';if(smoked(me)){const left=(M.smk[me]-now)/1000,a=Math.min(1,(SMOKE-left)/.4,left/.8);
    const g=X.createRadialGradient(W/2,H/2,Math.min(W,H)*.25,W/2,H/2,Math.max(W,H)*.7);g.addColorStop(0,'rgba(200,205,212,0)');g.addColorStop(1,'rgba(200,205,212,'+.75*a+')');X.fillStyle=g;X.fillRect(0,0,W,H);
    X.font='700 14px Orbitron,sans-serif';X.textAlign='center';X.fillStyle='rgba(20,24,28,'+a+')';X.fillText('SİSTESİN · '+Math.ceil(left),W/2,Math.max(118,H*.2))}
  if((M.esmk||0)>now){const left=(M.esmk-now)/1000,a=Math.min(1,(SMOKE-left)/.6,left/1);X.fillStyle='rgba(205,211,217,'+.35*a+')';X.fillRect(0,0,W,H)}
  // uçan bomba / sis bombası: sağ alttan nişangâha yay çizerek gider, dönerek küçülür
  for(const n of M.nades){const k=Math.min(1,n.t/n.dur),x=W*.8+(W/2-W*.8)*k,y=H*.9+(H/2-H*.9)*k-Math.sin(k*Math.PI)*H*.2,im=n.k=='g'?NI.g:NI.sm,sz=Math.min(W,H)*(.2-.14*k);
    X.save();X.translate(x,y);X.rotate(n.t*(n.k=='g'?11:8));X.shadowColor='rgba(0,0,0,.6)';X.shadowBlur=12;X.drawImage(im,-sz*im.width/im.height/2,-sz/2,sz*im.width/im.height,sz);X.restore()}
  for(const b of M.booms){const k=1-b.life/.75,R=b.R*(.5+k*1.1);X.save();X.globalCompositeOperation='lighter';
    const g=X.createRadialGradient(b.x,b.y,0,b.x,b.y,R);g.addColorStop(0,'rgba(255,250,220,'+(1-k)+')');g.addColorStop(.3,'rgba(255,170,50,'+(1-k)*.95+')');g.addColorStop(.7,'rgba(220,70,10,'+(1-k)*.6+')');g.addColorStop(1,'rgba(120,30,0,0)');X.fillStyle=g;X.beginPath();X.arc(b.x,b.y,R,0,6.2832);X.fill();X.restore();
    X.strokeStyle='rgba(255,220,150,'+(1-k)*.9+')';X.lineWidth=6*(1-k)+1;X.beginPath();X.arc(b.x,b.y,b.R*(.4+k*1.6),0,6.2832);X.stroke()}
  if(M.wf>0){X.fillStyle='rgba(255,248,230,'+M.wf*3+')';X.fillRect(0,0,W,H)}
}
function scopeDraw(cc,tg){
  const e=M.zp,cx=W/2,cy=H/2,R=Math.min(W,H)*.47,g0=(WPN[M.w].sp+M.bl)*Math.min(W,H);X.save();X.globalAlpha=e;
  // dürbün dışı karanlık, kenarda hafif gölge
  X.fillStyle='#000';X.beginPath();X.rect(0,0,W,H);X.moveTo(cx+R,cy);X.arc(cx,cy,R,0,6.2832,true);X.fill();
  const g=X.createRadialGradient(cx,cy,R*.72,cx,cy,R);g.addColorStop(0,'rgba(0,0,0,0)');g.addColorStop(1,'rgba(0,0,0,.65)');X.fillStyle=g;X.beginPath();X.arc(cx,cy,R,0,6.2832);X.fill();
  X.strokeStyle='#22f0ff';X.shadowColor='#22f0ff';X.shadowBlur=12;X.lineWidth=3;X.beginPath();X.arc(cx,cy,R,0,6.2832);X.stroke();X.shadowBlur=0;
  // artı işareti: ince çizgiler, kenarda kalın
  X.strokeStyle='rgba(0,0,0,.55)';X.lineWidth=4;
  for(const k of[0,1]){if(k){X.strokeStyle=cc;X.lineWidth=1.5}X.beginPath();
    for(const[a,b]of[[1,0],[-1,0],[0,1],[0,-1]]){X.moveTo(cx+a*14,cy+b*14);X.lineTo(cx+a*R,cy+b*R)}X.stroke()}
  X.lineWidth=5;X.strokeStyle=cc;X.beginPath();for(const[a,b]of[[1,0],[-1,0],[0,1]]){X.moveTo(cx+a*R*.62,cy+b*R*.62);X.lineTo(cx+a*R,cy+b*R)}X.stroke();
  X.fillStyle=cc;for(let i=1;i<=4;i++)for(const[a,b]of[[1,0],[-1,0],[0,1],[0,-1]]){X.beginPath();X.arc(cx+a*i*R*.12,cy+b*i*R*.12,2.2,0,6.2832);X.fill()}
  X.beginPath();X.arc(cx,cy,2.5,0,6.2832);X.fill();
  // saçılma halkası (mermi bu çemberin içine gider)
  if(g0>6){X.strokeStyle=cc;X.globalAlpha=e*.45;X.lineWidth=1;X.setLineDash([4,5]);X.beginPath();X.arc(cx,cy,g0,0,6.2832);X.stroke();X.setLineDash([])}
  X.globalAlpha=e;X.font='700 13px Orbitron,sans-serif';X.textAlign='center';X.fillStyle='#22f0ff';X.fillText(M.zk.toFixed(1)+'×',cx,cy+R-14);
  if(tg){X.fillStyle='#ff3b30';X.fillText(tg.head?'KAFA':'HEDEFTE',cx,cy+R*.3)}
  X.restore();
}
function soloStep(dt){
  M.vb=[];if(!M.solo||(M.phase!='play'&&M.phase!='count'))return;
  const B=camBasis(),F=Math.max(W,H)*.8*(M.zk||1),fy=Math.atan2(B.f[0],B.f[1]);
  if(M.phase=='play'){M.spawnT-=dt;const alive=M.vt.filter(v=>!v.dead).length,mx=Math.min(3,1+Math.floor(M.myK/4));
    if(M.spawnT<=0&&alive<mx){M.spawnT=1.2+Math.random();const first=!M.vt.length&&!M.myK,off=first?(Math.random()-.5)*.25:(Math.random()<.5?-1:1)*(.25+Math.random()*.6);
      M.vt.push({yaw:fy+off,home:fy+off,dist:3+Math.random()*3.5,hp:MAXHP,vs:(Math.random()<.5?-1:1)*(.04+Math.random()*.08),flip:1.5+Math.random()*1.5,st:0,fireT:2.5+Math.random()*2.5,aim:0,dead:0,flash:0});
      FX.on()&&tone(400,1400,.35,'sine',.08)}}
  let aiming=M.vt.some(v=>v.aim>0&&!v.dead);
  for(const v of M.vt){
    v.st+=dt;if(v.dead){v.dead+=dt;continue}
    if(M.phase=='play'){v.flip-=dt;if(v.flip<=0||Math.abs(v.yaw+v.vs*dt-v.home)>1.1){v.vs=-v.vs;v.flip=1.5+Math.random()*1.5}v.yaw+=v.vs*dt;v.flash=Math.max(0,v.flash-dt)}
    const P=Math.atan2(-.5,v.dist),d=[Math.sin(v.yaw)*Math.cos(P),Math.cos(v.yaw)*Math.cos(P),Math.sin(P)],z=dot(d,B.f);
    v.ax=dot(d,B.r);v.ay=dot(d,B.u);v.on=false;v.box=null;
    if(z>.1){const sx=W/2+v.ax/z*F,sy=H/2-v.ay/z*F+(M.zy||0)*(M.ze||0),h=1.7/v.dist*F,w=h*.38;v.box={x:sx-w/2,y:sy-h/2,w,h,v,enemy:true,part:false,sc:1};v.on=sx>-w/2&&sx<W+w/2&&sy>-h/2&&sy<H+h/2;if(v.on&&v.st>.4)M.vb.push(v.box)}
    // görünürdeyken önce nişan alır (kırmızı ışık), sonra ateş eder
    if(M.phase=='play'&&v.on&&v.st>1&&M.dead<=0){
      if(v.aim>0){v.aim-=dt;if(v.aim<=0){v.flash=.08;holoShot()}}
      else{v.fireT-=dt;if(v.fireT<=0&&!aiming){v.aim=.7;aiming=true;v.fireT=2.5+Math.random()*3;FX.on()&&tone(1250,1250,.07,'square',.05)}}}
  }
  M.vt=M.vt.filter(v=>!v.dead||v.dead<.7);
}
function holoShot(){
  if(FX.on()){nz(.12,.5,{f:2600,f2:300,rev:.45});tone(160,50,.12,'sine',.5)}
  if(M.inv<=0&&M.dead<=0&&!smoked(M.me||'me')&&Math.random()<.35+Math.min(.2,M.myK*.015))takeShot({from:'holo',dmg:2});
  else if(FX.on())tone(2600,700,.18,'sine',.07,.05); // ıskalayan merminin vızıltısı
}
function soloHit(b,dmg,hs){
  M.hits++;if(hs)M.hsN++;
  if(b.v){const v=b.v;if(v.dead)return;v.hp-=dmg;if(v.hp<=0){v.dead=.001;soloKill(hs)}}
  else{M.realHp-=dmg;if(M.realHp<=0){M.realHp=MAXHP;soloKill(hs)}}
}
function soloKill(hs){
  M.myK++;$$('lcSc').textContent=M.myK;msg(hs?'KAFADAN İNDİRDİN!':'İNDİRDİN!',1.2);FX.kill();buzz([30,30,60]);MUS.level();sparks(W/2,H/2,'#ff2e88',30);
  if(M.myK>=M.target)setTimeout(()=>{if(M.phase=='play')finish()},900);else if(M.myK==M.target-1)VO.say('Son hedef!');else if(M.myK%5==0)VO.say(M.myK+' hedef');
}
function rrect(x,y,w,h,r){X.beginPath();X.moveTo(x+r,y);X.arcTo(x+w,y,x+w,y+h,r);X.arcTo(x+w,y+h,x,y+h,r);X.arcTo(x,y+h,x,y,r);X.arcTo(x,y,x+w,y,r);X.closePath()}
// insan silüeti: baş, omuzlar, silahını sana doğrultan sağ kol, bacaklar
function sil(x,y,w,h){const k=w*.5;X.beginPath();X.moveTo(x+h*.062,y+h*.085);X.arc(x,y+h*.085,h*.062,0,6.283);
  X.moveTo(x-k*.22,y+h*.148);X.quadraticCurveTo(x-k*.95,y+h*.16,x-k*.98,y+h*.24);X.lineTo(x-k*1.02,y+h*.44);X.quadraticCurveTo(x-k*.95,y+h*.49,x-k*.84,y+h*.46);X.lineTo(x-k*.74,y+h*.29);
  X.lineTo(x-k*.64,y+h*.52);X.lineTo(x-k*.62,y+h*.96);X.quadraticCurveTo(x-k*.4,y+h*.995,x-k*.14,y+h*.97);X.lineTo(x-k*.08,y+h*.6);X.quadraticCurveTo(x,y+h*.57,x+k*.08,y+h*.6);
  X.lineTo(x+k*.14,y+h*.97);X.quadraticCurveTo(x+k*.4,y+h*.995,x+k*.62,y+h*.96);X.lineTo(x+k*.64,y+h*.52);X.lineTo(x+k*.72,y+h*.31);X.lineTo(x+k*.42,y+h*.33);
  X.quadraticCurveTo(x+k*.2,y+h*.335,x+k*.18,y+h*.31);X.quadraticCurveTo(x+k*.2,y+h*.285,x+k*.44,y+h*.285);X.lineTo(x+k*.9,y+h*.3);X.quadraticCurveTo(x+k*1.02,y+h*.27,x+k*.98,y+h*.24);
  X.quadraticCurveTo(x+k*.95,y+h*.16,x+k*.22,y+h*.148);X.closePath()}
function holo(v,tgt){
  const b=v.box;if(!b)return;const h=b.h,w=b.w,x=b.x+w/2,y=b.y,al=Math.min(1,v.st/.5)*(v.dead?Math.max(0,1-v.dead/.6):1);if(al<=0)return;
  const col=v.aim>0?'#ff3b30':tgt?'#ffb347':'#ff2e88',gl=v.st<.5||v.dead||Math.random()<.03,j=gl?(Math.random()-.5)*h*.06:0;
  X.save();
  // zemindeki gölge ve ışık halkası
  X.globalAlpha=al*.45;X.fillStyle='#000';X.beginPath();X.ellipse(x,y+h*.985,w*.6,h*.03,0,0,6.283);X.fill();
  X.globalAlpha=al*.8;X.strokeStyle=col;X.lineWidth=Math.max(1.5,h*.008);X.shadowColor=col;X.shadowBlur=12;X.beginPath();X.ellipse(x,y+h*.985,w*.75,h*.04,0,0,6.283);X.stroke();X.shadowBlur=0;
  // renk kayması (bozuk yayın hissi)
  X.globalCompositeOperation='lighter';X.globalAlpha=al*.22;X.fillStyle='#22f0ff';sil(x-2-j,y,w,h);X.fill();X.fillStyle='#ff3030';sil(x+2+j,y,w,h);X.fill();
  // gövde: yukarıdan aşağı sönen dolgu, içinde kayan tarama çizgileri
  const g=X.createLinearGradient(0,y,0,y+h);g.addColorStop(0,col+'b0');g.addColorStop(.55,col+'70');g.addColorStop(1,col+'20');
  X.globalAlpha=al*(.8+.2*Math.random());X.fillStyle=g;sil(x+j,y,w,h);X.fill();
  X.save();X.clip();X.globalAlpha=al*.35;X.fillStyle='#fff';const o=(M.t*60)%5;for(let yy=y+o;yy<y+h;yy+=5)X.fillRect(x-w,yy,w*2,1.2);
  X.globalAlpha=al*.5;const by=y+((M.t*.6)%1)*h;const bg=X.createLinearGradient(0,by-h*.06,0,by+h*.06);bg.addColorStop(0,'rgba(255,255,255,0)');bg.addColorStop(.5,'rgba(255,255,255,.55)');bg.addColorStop(1,'rgba(255,255,255,0)');X.fillStyle=bg;X.fillRect(x-w,by-h*.06,w*2,h*.12);X.restore();
  // parlak kenar
  X.globalCompositeOperation='source-over';X.globalAlpha=al;X.strokeStyle=col;X.lineWidth=Math.max(1.2,h*.006);X.shadowColor=col;X.shadowBlur=16;sil(x+j,y,w,h);X.stroke();
  if(v.flash>0){X.globalCompositeOperation='lighter';X.fillStyle='#fff3c0';X.shadowColor='#ffb347';X.shadowBlur=30;X.beginPath();X.arc(x+w*.09,y+h*.31,h*.05,0,6.283);X.fill()}
  X.restore();
  if(!v.dead){const pw=Math.min(110,w*1.3),px=x-pw/2,ty=Math.max(70,y-12);X.fillStyle='#ffffff33';X.fillRect(px,ty-4,pw,5);X.fillStyle=v.hp>4?'#3bff8f':'#ff3b5c';X.fillRect(px,ty-4,pw*v.hp/MAXHP,5);
    if(v.aim>0){X.font='900 18px Orbitron,sans-serif';X.textAlign='center';X.fillStyle='#ff3b30';X.fillText('!',x,ty-10)}}
}
function soloDraw(tg){
  if(!M.solo)return;
  for(const v of M.vt)if(v.on||v.dead)holo(v,tg&&tg.v===v);
  // ekran dışındaki hologramları kenardaki oklar gösterir
  for(const v of M.vt){if(v.on||v.dead)continue;let ax=v.ax,ay=v.ay;if(Math.abs(ax)+Math.abs(ay)<1e-3)ax=1;const a=Math.atan2(-ay,ax),R=Math.min(W,H)*.42;
    X.save();X.translate(W/2+Math.cos(a)*R,H/2+Math.sin(a)*R);X.rotate(a);X.fillStyle=v.aim>0?'#ff3b30':'#ff2e88';X.shadowColor=X.fillStyle;X.shadowBlur=10;X.globalAlpha=.6+.4*Math.sin(M.t*8);X.beginPath();X.moveTo(16,0);X.lineTo(-8,-11);X.lineTo(-8,11);X.closePath();X.fill();X.restore()}
}

// ---------- sesler: gerçekçi tabanca ----------
const FX={
  on(){return !!ACX()&&typeof nz=='function'},
  shot(){if(!this.on())return;const t=ACX().currentTime;
    nz(.03,1.4,{type:'highpass',f:2200});                 // sert patlama
    nz(.22,1.1,{f:7000,f2:350,rev:.25});                  // gaz patlaması
    tone(140,38,.2,'sine',1.1);tone(260,90,.07,'triangle',.5); // göğüse vuran basınç
    nz(.4,.22,{f:1600,f2:180,rev:.9,t0:t+.025});          // oda yansıması
    nz(.018,.35,{type:'bandpass',f:3600,t0:t+.055});nz(.014,.28,{type:'bandpass',f:2300,t0:t+.085}); // sürgü mekanizması
    const k=.42+Math.random()*.12;tone(4300,4200,.06,'sine',.07,k);tone(5700,5600,.05,'sine',.05,k+.07);tone(3900,3880,.05,'sine',.04,k+.16)}, // yere düşen kovan
  dry(){if(!this.on())return;nz(.015,.4,{type:'bandpass',f:3000});tone(1800,1600,.02,'square',.05)},
  reload(){if(!this.on())return;const t=ACX().currentTime;
    nz(.02,.4,{type:'bandpass',f:2600,t0:t+.05});nz(.08,.25,{f:900,t0:t+.25});          // şarjör çıkar
    nz(.03,.5,{type:'bandpass',f:1800,t0:t+.85});tone(300,200,.04,'square',.08,.85);      // şarjör tak
    nz(.05,.45,{type:'bandpass',f:3200,t0:t+1.25});nz(.04,.5,{type:'bandpass',f:2400,t0:t+1.42})}, // sürgü çek-bırak
  hit(){if(!this.on())return;nz(.05,.5,{type:'bandpass',f:1200});tone(1900,1200,.05,'triangle',.12)},
  hurt(){if(!this.on())return;tone(90,40,.25,'sine',1);nz(.12,.6,{f:1200,f2:200});snd('hurt')}
};

Object.assign(FX,{
  tick(){if(!this.on())return;tone(880,880,.09,'square',.12);tone(440,440,.12,'sine',.25)},
  go(){if(!this.on())return;nz(.6,.5,{type:'bandpass',f:500,f2:3000,rev:.4});for(const f of[110,165,220])tone(f,f*1.01,.9,'sawtooth',.16,0,0,.5);tone(55,40,.8,'sine',1)},
  head(){if(!this.on())return;tone(2600,2550,.5,'sine',.3,0,0,.5);tone(3900,3850,.35,'sine',.15);nz(.06,.7,{type:'bandpass',f:1500})},
  kill(){if(!this.on())return;for(const [f,w] of[[220,0],[277,.0],[330,0],[440,.12]])tone(f,f,.7,'sawtooth',.13,w,0,.6);tone(80,40,.5,'sine',1);nz(.4,.4,{f:5000,f2:300,rev:.5})},
  death(){if(!this.on())return;tone(300,60,1.1,'sawtooth',.2,0,0,.8);tone(3600,3600,1.6,'sine',.05);nz(.8,.4,{f:800,f2:80,rev:.8})},
  respawn(){if(!this.on())return;tone(300,900,.35,'triangle',.15,0,0,.4);tone(600,1800,.35,'sine',.08,.05)},
  heart(){if(!this.on())return;tone(65,40,.13,'sine',1.1);tone(55,35,.13,'sine',.8,.17)},
  end(w){if(!this.on())return;(w?[0,4,7,12,16]:[7,3,0,-5]).forEach((n,i)=>{const f=330*2**(n/12);tone(f,f,.45,'sawtooth',.12,i*.16,0,.6)})}
});
const _hurt=FX.hurt;FX.hurt=function(hp,hs){if(!this.on())return;nz(.05,.9,{type:'highpass',f:1500});tone(110,35,.3,'sine',1.2);nz(.25,.6,{f:900,f2:120});if(hs)tone(3200,3200,1.4,'sine',.07);if(hp<=4)tone(4200,4200,1.8,'sine',.04)};
const _shotP=FX.shot,_rlP=FX.reload;
FX.shot=function(w){if(!this.on())return;const t=ACX().currentTime;
  if(w=='r'){nz(.02,1.15,{type:'highpass',f:2600});nz(.12,.8,{f:6500,f2:450,rev:.2});tone(125,42,.11,'sine',.85);tone(300,110,.04,'triangle',.3);nz(.22,.14,{f:1500,f2:200,rev:.8,t0:t+.02});nz(.012,.22,{type:'bandpass',f:3300,t0:t+.04});return}
  if(w=='s'){nz(.05,1.6,{type:'highpass',f:1400});nz(.45,1.3,{f:4200,f2:150,rev:.35});tone(95,28,.38,'sine',1.4);tone(190,60,.12,'triangle',.6);nz(.7,.3,{f:1200,f2:120,rev:1,t0:t+.03});
    nz(.05,.5,{type:'bandpass',f:1700,t0:t+.32});nz(.04,.55,{type:'bandpass',f:2400,t0:t+.52});tone(1500,1400,.06,'sine',.05,.75);return}
  _shotP.call(this)};
FX.reload=function(w,n,e){if(!this.on())return;const t=ACX().currentTime;
  if(w=='r'){nz(.02,.4,{type:'bandpass',f:2600,t0:t+.25});nz(.1,.3,{f:900,t0:t+.35});nz(.035,.55,{type:'bandpass',f:1600,t0:t+1.15});tone(260,180,.05,'square',.08,1.15);nz(.06,.5,{type:'bandpass',f:3000,t0:t+1.68});nz(.05,.6,{type:'bandpass',f:2200,t0:t+1.92});return}
  if(w=='s'){for(let k=0;k<n;k++){const q=.05+.42*(k+.73);nz(.03,.5,{type:'bandpass',f:2000,t0:t+q});tone(420,300,.03,'square',.06,q)}if(e){const E=.3+.42*n;nz(.05,.5,{type:'bandpass',f:1700,t0:t+E+.05});nz(.04,.55,{type:'bandpass',f:2400,t0:t+E+.27})}return}
  _rlP.call(this)};
FX.zoom=function(on){if(!this.on())return;nz(.025,.35,{type:'bandpass',f:on?3200:2400});tone(on?700:900,on?1100:600,.06,'square',.04)};
FX.pin=function(){if(!this.on())return;tone(2600,2600,.03,'square',.05);nz(.05,.3,{type:'bandpass',f:4200});nz(.12,.25,{f:900,f2:300,t0:ACX().currentTime+.12})};
FX.boom=function(v){if(!this.on())return;v=v||1;nz(.05,1.6*v,{type:'highpass',f:1200});nz(.9,1.3*v,{f:4000,f2:60,rev:.7});tone(90,28,.7,'sine',1.4*v)};
FX.smoke=function(v){if(!this.on())return;v=v||1;nz(.12,.4*v,{type:'bandpass',f:2000});nz(1.6,.35*v,{f:6000,f2:1800,rev:.3,t0:ACX().currentTime+.08})};
FX.equip=function(){if(!this.on())return;nz(.04,.35,{type:'bandpass',f:1500});nz(.03,.3,{type:'bandpass',f:2600,t0:ACX().currentTime+.25})};
// anons: telefonun kendi (ücretsiz) Türkçe ses motoru
const VO={v:null,say(t){try{if(!t||!window.speechSynthesis)return;const c=window.NAV&&NAV.cfg();if(c&&c.sfx===0)return;const u=new SpeechSynthesisUtterance(t);u.lang='tr-TR';u.rate=1.08;u.pitch=.75;u.volume=1;
  if(!this.v){const vs=speechSynthesis.getVoices();this.v=vs.find(v=>/^tr/i.test(v.lang))||null}if(this.v)u.voice=this.v;speechSynthesis.cancel();speechSynthesis.speak(u)}catch(e){}},
  prime(){try{if(window.speechSynthesis){const u=new SpeechSynthesisUtterance(' ');u.volume=0;speechSynthesis.speak(u)}}catch(e){}}};
// maç müziği: davul ve bas, skora göre gerilir
const MUS={id:0,step:0,nt:0,on:false,lv:0,
  start(){const a=ACX();if(!a||this.on)return;this.on=true;this.step=0;this.nt=a.currentTime+.1;this.level();this.id=setInterval(()=>this.tick(),40)},
  stop(){this.on=false;clearInterval(this.id)},
  level(){this.lv=Math.max(M.myK,M.opK)>=M.target-1?2:Math.max(M.myK,M.opK)>=2?1:0},
  tick(){const a=ACX();if(!a||!M.on||M.phase=='end'){this.stop();return}const c=window.NAV&&NAV.cfg(),mv=c?(c.mus??60)/100:.6;if(mv<=0)return;
    const spb=60/(this.lv==2?138:124)/4;
    while(this.nt<a.currentTime+.12){const s=this.step%16,w=this.nt-a.currentTime,v=.55*mv;
      if(s%4==0||(this.lv>0&&s==10))tone(120,42,.16,'sine',1.1*v,w,0,0);
      if(s==4||s==12)nz(.12,.38*v,{type:'bandpass',f:1800,t0:this.nt,rev:.2});
      if(s%2==0||this.lv==2)nz(.03,(s%4==2?.16:.09)*v,{type:'highpass',f:7000,t0:this.nt});
      const bass=[45,0,0,45,0,0,48,0,45,0,0,43,0,0,41,0][s];if(bass)tone(bass*(this.lv==2?1.06:1),bass*.99,spb*1.6,'sawtooth',.12*v,w,0,0);
      if(this.lv>0&&s%8==6)tone(880,870,.05,'square',.04*v,w,0,.3);
      this.nt+=spb;this.step++}}};

// ---------- 3D tabanca (three.js, tamamen kodla modellenir) ----------
const GUN=(()=>{
  const T=window.THREE,cv=$$('lcg');const NOP={fire(){},reload(){},render(){},setWeapon(){},cancel(){},dbg(){return{}}};if(!T)return NOP;
  let rd=null,sc,cam,pm=null,envRT=null,hemi,dl,rim,pl,flash,fl2,cur='p',want='p',swT=0,fN=0,kick=0,bump=0,t=0,rlT=0,rlD=1,rlN=0,slide=0,envT=-9,ready=false;
  const Wp={},lock={p:false,r:false,s:false},shells=[],smoke=[],sw={x:0,y:0,vx:0,vy:0};let ori=null,MAT=null,SG={};
  function tex(draw,n,m){const c=document.createElement('canvas');c.width=n||128;c.height=m||n||128;draw(c.getContext('2d'),c.width,c.height);return new T.CanvasTexture(c)}
  const ss=(a,b,x)=>{const k=Math.min(1,Math.max(0,(x-a)/(b-a)));return k*k*(3-2*k)};
  // yan profil (u: ileri, v: yukarı) -> ekstrüzyon, genişlik X ekseninde, ileri -Z
  function prof(pts,depth,bev,holes){const s=new T.Shape();pts.forEach((p,i)=>i?s.lineTo(p[0],p[1]):s.moveTo(p[0],p[1]));
    (holes||[]).forEach(h=>{const q=new T.Path();h.forEach((p,i)=>i?q.lineTo(p[0],p[1]):q.moveTo(p[0],p[1]));s.holes.push(q)});
    const g=new T.ExtrudeGeometry(s,{depth,bevelEnabled:bev>0,bevelThickness:bev,bevelSize:bev,bevelSegments:2,curveSegments:4});g.translate(0,0,-depth/2);g.rotateY(Math.PI/2);g.computeVertexNormals();return g}
  const mk=(geo,m,p,x,y,z)=>{const o=new T.Mesh(geo,m);o.position.set(x||0,y||0,z||0);p.add(o);return o};
  const bx=(p,w,h,d,m,x,y,z)=>mk(new T.BoxGeometry(w,h,d),m,p,x,y,z);
  // ileri eksende silindir: u0..u1 arası, v yüksekliğinde
  const cyl=(p,r,u0,u1,v,m,seg,x)=>{const o=mk(new T.CylinderGeometry(r,r,u1-u0,seg||18),m,p,x||0,v,-(u0+u1)/2);o.rotation.x=Math.PI/2;return o};
  const pr=(p,pts,d,m,bev,holes)=>mk(prof(pts,d,bev==null?.0012:bev,holes),m,p);
  function mats(){
    const stip=tex((x,n)=>{const im=x.createImageData(n,n);for(let i=0;i<im.data.length;i+=4){const v=90+Math.random()*120;im.data[i]=im.data[i+1]=im.data[i+2]=v;im.data[i+3]=255}x.putImageData(im,0,0)},64);stip.wrapS=stip.wrapT=T.RepeatWrapping;stip.repeat.set(70,70);
    const brush=tex((x,n)=>{const im=x.createImageData(n,n);for(let r=0;r<n;r++){const v=110+Math.random()*60;for(let c=0;c<n;c++){const i=(r*n+c)*4,w=v+Math.random()*25;im.data[i]=im.data[i+1]=im.data[i+2]=w;im.data[i+3]=255}}x.putImageData(im,0,0)},128);brush.wrapS=brush.wrapT=T.RepeatWrapping;brush.repeat.set(4,40);
    // ceviz ahşap: damarlı doku
    const wood=tex((x,w,h)=>{const g=x.createLinearGradient(0,0,0,h);g.addColorStop(0,'#5a321b');g.addColorStop(.5,'#7a4626');g.addColorStop(1,'#4e2b17');x.fillStyle=g;x.fillRect(0,0,w,h);
      for(let i=0;i<90;i++){const y=Math.random()*h,a=.05+Math.random()*.18;x.strokeStyle='rgba('+(Math.random()<.5?'30,14,6,':'150,95,55,')+a+')';x.lineWidth=.5+Math.random()*2;x.beginPath();x.moveTo(0,y);for(let k=0;k<=8;k++)x.lineTo(k*w/8,y+Math.sin(k*.9+i)*4*Math.random());x.stroke()}},256,64);
    wood.wrapS=wood.wrapT=T.RepeatWrapping;wood.repeat.set(9,30);wood.encoding=T.sRGBEncoding;
    const S=(o)=>new T.MeshStandardMaterial(o);
    MAT={metal:S({color:0x24262b,metalness:.9,roughness:.32,roughnessMap:brush}),dark:S({color:0x0b0b0d,metalness:.4,roughness:.6}),steel:S({color:0x5a5e66,metalness:1,roughness:.22}),
      anod:S({color:0x1c1d20,metalness:.55,roughness:.48,roughnessMap:brush}),blued:S({color:0x15171c,metalness:.85,roughness:.28}),
      poly:S({color:0x121315,metalness:.05,roughness:.9,bumpMap:stip,bumpScale:.0009,envMapIntensity:.3}),polyS:S({color:0x141518,metalness:.08,roughness:.55,envMapIntensity:.5}),
      magM:S({color:0x17181b,metalness:.75,roughness:.42}),brass:S({color:0xc9a243,metalness:1,roughness:.25}),copper:S({color:0xb5703c,metalness:1,roughness:.3}),
      orange:S({color:0xd0661c,metalness:0,roughness:.6}),hull:S({color:0xa4161a,metalness:.05,roughness:.45}),wood:S({map:wood,color:0xffffff,metalness:0,roughness:.62,envMapIntensity:.45}),
      glass:new T.MeshStandardMaterial({color:0x6688aa,metalness:.2,roughness:.05,transparent:true,opacity:.28,depthWrite:false}),
      dot:new T.MeshBasicMaterial({color:0xd8ff9a}),red:new T.MeshBasicMaterial({color:0xff2020}),black:new T.MeshBasicMaterial({color:0})};
    for(const k in MAT)if(MAT[k].color&&k!='wood'&&!(MAT[k] instanceof T.MeshBasicMaterial))MAT[k].color.convertSRGBToLinear();
    SG['9']=new T.CylinderGeometry(.0046,.0046,.019,10);SG['556']=new T.CylinderGeometry(.0045,.0048,.045,10);SG['12']=new T.CylinderGeometry(.0105,.0105,.065,14);
  }
  // ===================== TABANCA =====================
  function buildPistol(){
    const G=new T.Group(),m=MAT;
    const FR=[[-.026,.002],[.165,.002],[.168,-.003],[.168,-.017],[.163,-.02],[.108,-.02],[.103,-.024],[.1,-.047],[.096,-.053],[.09,-.055],[.06,-.055],[.053,-.051],[.049,-.04],[.044,-.033],
      [.038,-.045],[.035,-.056],[.031,-.068],[.028,-.08],[.024,-.092],[.02,-.104],[.014,-.12],[.011,-.125],[-.037,-.1125],[-.0395,-.107],[-.019,-.024],[-.03,-.014],[-.036,-.006],[-.034,0]];
    const HOLE=[[.055,-.046],[.092,-.046],[.096,-.043],[.096,-.026],[.093,-.024],[.06,-.024],[.054,-.03],[.053,-.04]];
    pr(G,FR,.023,m.polyS,.0016,[HOLE]);pr(G,[[.034,-.04],[.013,-.112],[-.033,-.101],[-.017,-.032]],.0262,m.poly,.0006);
    for(let i=0;i<3;i++)bx(G,.0272,.0022,.005,m.dark,0,-.012,-.12-i*.012);
    bx(G,.0016,.004,.012,m.dark,-.0135,-.004,-.082);bx(G,.0016,.006,.006,m.steel,-.0136,-.006,-.104);
    const relBtn=bx(G,.004,.006,.006,m.dark,-.0128,-.028,-.042);
    pr(G,[[.079,-.024],[.083,-.031],[.082,-.04],[.077,-.0465],[.0735,-.0455],[.0765,-.039],[.077,-.031],[.075,-.024]],.0055,m.dark,.0006);
    cyl(G,.0064,.059,.179,.019,m.steel);const bore=mk(new T.CircleGeometry(.0043,18),m.black,G,0,.019,-.1792);bore.rotation.y=Math.PI;
    bx(G,.0092,.0042,.034,m.steel,.0072,.0306,-.066);cyl(G,.0028,.16,.18,.0065,m.steel,10);
    const Sl=new T.Group();G.add(Sl);
    pr(Sl,[[-.02,0],[.175,0],[.1775,.004],[.1775,.026],[.171,.032],[-.015,.032],[-.02,.028]],.0255,m.metal,.0013);
    for(let i=0;i<8;i++)bx(Sl,.0284,.022,.0014,m.dark,0,.017,.016-i*.0038);
    for(let i=0;i<4;i++)bx(Sl,.0284,.016,.0012,m.dark,0,.017,-.137-i*.0036);
    bx(Sl,.0118,.0034,.04,m.dark,.0076,.0316,-.066);bx(Sl,.0016,.0016,.012,m.dark,.0141,.026,-.04);
    bx(Sl,.0042,.0055,.006,m.dark,0,.0358,-.163);mk(new T.SphereGeometry(.0012,8,6),m.dot,Sl,0,.0372,-.1598);
    bx(Sl,.0055,.0065,.0065,m.dark,-.0068,.0362,.009);bx(Sl,.0055,.0065,.0065,m.dark,.0068,.0362,.009);
    for(const sx of[-.0068,.0068])mk(new T.SphereGeometry(.0011,8,6),m.dot,Sl,sx,.0375,.0055);
    const sb=mk(new T.RingGeometry(.0066,.0078,18),m.dark,Sl,0,.019,-.1789);sb.rotation.y=Math.PI;
    const ltx=tex((x,n)=>{x.clearRect(0,0,n,n);x.fillStyle='rgba(205,210,218,1)';x.font='bold 40px Arial';x.textBaseline='middle';x.fillText('NEON AVCI',8,n*.25);x.font='26px Arial';x.fillText('9×19 · YK-17',8,n*.62)},256);
    const lab=mk(new T.PlaneGeometry(.06,.0235),new T.MeshBasicMaterial({map:ltx,transparent:true,opacity:.55,depthWrite:false}),Sl,-.0142,.0155,-.095);lab.rotation.y=-Math.PI/2;
    const MW=new T.Group();MW.position.set(0,-.1186,.0132);MW.rotation.x=-.2499;G.add(MW);bx(MW,.016,.0012,.04,m.black,0,-.0003,0);
    function mag(){const g=new T.Group();bx(g,.0185,.102,.034,m.magM,0,.051,0);bx(g,.025,.0075,.047,m.polyS,0,-.0022,-.002);bx(g,.0255,.0025,.012,m.polyS,0,-.0055,-.024);bx(g,.0195,.004,.03,m.dark,0,.1,0);
      for(const [x,y] of[[-.0028,.1055],[.0028,.1012]]){const c=mk(new T.CylinderGeometry(.0047,.0047,.0185,12),m.brass,g,x,y,.0005);c.rotation.x=Math.PI/2;c.userData.rd=1;
        const b=mk(new T.SphereGeometry(.0047,12,8,0,Math.PI*2,0,Math.PI/2),m.copper,g,x,y,-.0088);b.rotation.x=-Math.PI/2;b.scale.set(1,1.45,1);b.userData.rd=1}
      MW.add(g);return g}
    let mCur=mag(),mNew=mag();mNew.visible=false;let rel,seat,rack;
    const rounds=(g,v)=>g.children.forEach(c=>{if(c.userData.rd)c.visible=v});
    return{root:G,mov:Sl,travel:.026,muzzle:[0,.019,-.205],eject:[.008,.032,-.066],ejv:[1.2,1.4,.25],shell:'9',fs:1,
      base:{p:[.075,-.13,-.56],l:[.17,-.115,-.46]},rot:[.04,.32,-.05],kz:.04,kr:.24,
      pose:(tl,ls)=>({x:-tl*(.022+ls*.038),y:tl*(.03+ls*.06),z:tl*.03,rx:tl*(.3+ls*.2),ry:tl*(ls?.3:.15),rz:tl*(ls?.6:-.3)}),
      fire(empty){if(empty)rounds(mCur,false)},
      start(){rel=seat=rack=false;rounds(mNew,true);mNew.visible=false;mNew.position.set(0,0,0);mNew.rotation.set(0,0,0)},
      end(){const o=mCur;mCur=mNew;mNew=o;mNew.visible=false;mCur.visible=true;mCur.position.set(0,0,0);mCur.rotation.set(0,0,0);relBtn.position.x=-.0128},
      // 0.12 düğme, 0.15 eski şarjör düşer, 0.30-0.50 yenisi takılır, 0.735 sürgü geri, 0.835 bırak
      anim(p,D){relBtn.position.x=-.0128+(p>.1&&p<.2?.0012:0);
        if(p<.12)mCur.position.y=0;else if(p<.17)mCur.position.y=-.03*ss(.12,.17,p);
        else{const s=(p-.17)*D;mCur.position.y=-.03-.25*s-2.4*s*s;mCur.position.x=-.05*s;mCur.rotation.x=-1.4*s;mCur.rotation.z=.9*s}
        mCur.visible=mCur.position.y>-.45;
        if(p>=.28){mNew.visible=true;let y;if(p<.43){const k=ss(.28,.43,p);y=-.2+.14*k;mNew.position.x=.035*(1-k);mNew.rotation.z=-.35*(1-k);mNew.rotation.x=.25*(1-k)}else{y=-.06+.06*ss(.43,.5,p);mNew.position.x=0;mNew.rotation.z=0;mNew.rotation.x=0}mNew.position.y=y}
        if(p>=.5&&!seat){seat=true;bump=1}
        if(p<.835){let s=lock.p?1:0;if(p>.66)s=Math.max(s,ss(.66,.735,p));slide=s;if(p>=.735&&!rack){rack=true;bump=Math.max(bump,.6)}}
        else if(!rel){rel=true;lock.p=false;slide=1;bump=Math.max(bump,.8)}}};
  }
  // ===================== TARAMALI TÜFEK =====================
  function buildRifle(){
    const G=new T.Group(),m=MAT;
    pr(G,[[-.075,0],[.165,0],[.165,-.016],[-.06,-.016],[-.075,-.008]],.024,m.anod,.0012);                         // alt gövde
    pr(G,[[.07,-.012],[.13,-.012],[.128,-.04],[.072,-.04]],.028,m.anod,.0012);                                     // şarjör yuvası
    pr(G,[[.068,-.016],[.068,-.042],[.062,-.047],[.012,-.047],[.005,-.04],[.005,-.016]],.007,m.anod,.0008,[[[.062,-.019],[.062,-.04],[.058,-.043],[.015,-.043],[.011,-.038],[.011,-.019]]]); // tetik korkuluğu
    pr(G,[[.004,-.014],[-.004,-.04],[-.014,-.07],[-.026,-.1],[-.033,-.114],[-.04,-.119],[-.066,-.114],[-.068,-.105],[-.04,-.03],[-.032,-.014]],.026,m.poly,.0016); // tabanca kabza
    pr(G,[[.044,-.016],[.048,-.024],[.047,-.033],[.042,-.039],[.039,-.038],[.042,-.031],[.042,-.024],[.04,-.016]],.005,m.dark,.0005); // tetik
    pr(G,[[-.075,0],[.17,0],[.17,.03],[-.07,.03],[-.075,.026]],.024,m.anod,.0012);                                // üst gövde
    const port=bx(G,.002,.013,.055,m.dark,.0128,.014,-.055);                                                       // kovan penceresi
    const B=new T.Group();G.add(B);bx(B,.004,.009,.05,m.steel,.0112,.014,-.055);                                   // görünen kilit
    bx(G,.006,.008,.012,m.anod,.0145,.02,-.005);                                                                   // ileri itme
    bx(G,.016,.005,.62,m.anod,0,.0325,-.24);for(let i=0;i<44;i++)bx(G,.018,.003,.005,m.dark,0,.0358,.06-i*.014); // üst ray
    const hg=cyl(G,.021,.17,.45,.015,m.anod,8);hg.rotation.y=Math.PI/8;                                         // el kundağı
    for(const sx of[-1,1])for(let i=0;i<4;i++)bx(G,.002,.008,.032,m.dark,sx*.0195,.012,-.2-i*.062);
    for(let i=0;i<4;i++)bx(G,.012,.002,.032,m.dark,0,-.005,-.2-i*.062);
    cyl(G,.0075,.45,.6,.015,m.blued);bx(G,.016,.014,.02,m.blued,0,.017,-.47);
    cyl(G,.011,.6,.655,.015,m.blued,12);for(let i=0;i<3;i++)bx(G,.024,.003,.006,m.black,0,.015,-.612-i*.012);
    const bore=mk(new T.CircleGeometry(.005,14),m.black,G,0,.015,-.6555);bore.rotation.y=Math.PI;
    cyl(G,.015,-.27,-.07,.012,m.anod,16);                                                                          // dipçik borusu
    pr(G,[[-.15,.03],[-.31,.034],[-.315,.028],[-.315,-.07],[-.305,-.078],[-.27,-.07],[-.2,-.02],[-.155,-.006]],.038,m.poly,.003); // dipçik
    bx(G,.04,.106,.012,m.dark,0,-.02,.318);
    const CH=new T.Group();G.add(CH);bx(CH,.034,.005,.008,m.anod,0,.028,.074);bx(CH,.006,.004,.03,m.anod,0,.028,.06); // kurma kolu
    // kırmızı nokta nişangâh
    bx(G,.016,.01,.04,m.anod,0,.041,-.03);cyl(G,.0125,.01,.055,.058,m.anod,20);
    for(const u of[.01,.055]){const l=mk(new T.CircleGeometry(.0105,20),m.glass,G,0,.058,-u);l.rotation.y=u<.03?0:Math.PI}
    mk(new T.SphereGeometry(.0009,8,6),m.red,G,0,.058,-.05);
    mk(new T.RingGeometry(.0105,.0128,24),m.dark,G,0,.058,-.0095);
    // şarjör yuvası ve kavisli şarjör
    const MW=new T.Group();MW.position.set(0,-.012,-.1);G.add(MW);bx(MW,.02,.001,.05,m.black,0,-.028,0);
    const MP=[[.026,0],[.028,-.05],[.036,-.1],[.048,-.142],[.044,-.152],[.006,-.152],[-.004,-.1],[-.018,-.05],[-.026,0]];
    function mag(){const g=new T.Group();pr(g,MP,.02,m.magM,.0015);pr(g,[[.05,-.14],[.052,-.158],[0,-.158],[.002,-.146]],.026,m.polyS,.0015);
      for(const [x,y,z] of[[-.0035,.004,0],[.0035,.0,-.002]]){const c=mk(new T.CylinderGeometry(.0047,.0047,.03,10),m.brass,g,x,y,z);c.rotation.x=Math.PI/2;c.userData.rd=1;
        const b=mk(new T.ConeGeometry(.0035,.02,10),m.copper,g,x,y,z-.025);b.rotation.x=-Math.PI/2;b.userData.rd=1}
      MW.add(g);return g}
    let mCur=mag(),mNew=mag();mNew.visible=false;let seat,rack,rel;
    const rounds=(g,v)=>g.children.forEach(c=>{if(c.userData.rd)c.visible=v});
    return{root:G,mov:B,travel:.02,ch:CH,muzzle:[0,.015,-.69],eject:[.014,.016,-.06],ejv:[1.6,.8,.3],shell:'556',fs:.9,
      base:{p:[.06,-.13,-.48],l:[.12,-.11,-.4]},rot:[.03,.18,-.08],kz:.025,kr:.07,
      pose:(tl,ls)=>({x:-tl*.025,y:tl*(.035+ls*.01),z:-tl*.03,rx:tl*.16,ry:tl*.22,rz:tl*.45}),
      fire(empty){if(empty)rounds(mCur,false)},
      start(){seat=rack=rel=false;rounds(mNew,true);mNew.visible=false;mNew.position.set(0,0,0);mNew.rotation.set(0,0,0)},
      end(){const o=mCur;mCur=mNew;mNew=o;mNew.visible=false;mCur.visible=true;mCur.position.set(0,0,0);mCur.rotation.set(0,0,0);CH.position.z=0},
      // 0.15 eski şarjör çıkar, 0.32-0.50 yenisi takılır, 0.73 kurma kolu geri, 0.83 bırak
      anim(p,D){
        if(p<.13)mCur.position.y=0;else if(p<.19)mCur.position.y=-.05*ss(.13,.19,p);
        else{const s=(p-.19)*D;mCur.position.y=-.05-.3*s-2.4*s*s;mCur.position.z=.08*s;mCur.rotation.x=1.2*s;mCur.rotation.z=.6*s}
        mCur.visible=mCur.position.y>-.6;
        if(p>=.3){mNew.visible=true;if(p<.44){const k=ss(.3,.44,p);mNew.position.y=-.24+.18*k;mNew.position.x=.04*(1-k);mNew.rotation.x=.35*(1-k);mNew.rotation.z=-.3*(1-k)}else{mNew.position.y=-.06+.06*ss(.44,.5,p);mNew.position.x=0;mNew.rotation.x=0;mNew.rotation.z=0}}
        if(p>=.5&&!seat){seat=true;bump=1}
        CH.position.z=p<.83?.06*ss(.66,.73,p):.06*(1-ss(.83,.86,p));
        if(p<.83){slide=Math.max(lock.r?1:0,ss(.66,.73,p));if(p>=.73&&!rack){rack=true;bump=Math.max(bump,.5)}}
        else if(!rel){rel=true;lock.r=false;slide=1;bump=Math.max(bump,.8)}}};
  }
  // ===================== POMPALI =====================
  function buildShotgun(){
    const G=new T.Group(),m=MAT;
    pr(G,[[-.06,0],[.16,0],[.16,.046],[-.035,.05],[-.06,.042]],.03,m.blued,.0015);                                // gövde
    bx(G,.002,.018,.06,m.black,.0156,.026,-.07);                                                                    // kovan penceresi
    bx(G,.022,.002,.07,m.black,0,-.0005,-.07);                                                                      // doldurma ağzı
    pr(G,[[.06,0],[.06,-.03],[.054,-.035],[.006,-.035],[0,-.028],[0,0]],.008,m.blued,.0008,[[[.054,-.004],[.054,-.028],[.05,-.031],[.01,-.031],[.006,-.026],[.006,-.004]]]);
    pr(G,[[.038,-.002],[.042,-.01],[.041,-.019],[.036,-.026],[.033,-.025],[.036,-.018],[.036,-.01],[.034,-.002]],.005,m.dark,.0005);
    pr(G,[[-.055,.045],[-.33,.03],[-.345,.022],[-.345,-.09],[-.33,-.096],[-.12,-.05],[-.09,-.074],[-.062,-.08],[-.04,-.062],[-.028,-.03],[-.03,.0],[-.06,0]],.036,m.wood,.003); // ahşap dipçik
    bx(G,.038,.118,.014,m.dark,0,-.032,.35);
    cyl(G,.0105,.16,.66,.036,m.blued);bx(G,.006,.003,.48,m.blued,0,.048,-.41);mk(new T.SphereGeometry(.0026,10,8),m.brass,G,0,.0505,-.655);
    const bore=mk(new T.CircleGeometry(.0085,16),m.black,G,0,.036,-.6605);bore.rotation.y=Math.PI;
    cyl(G,.0115,.16,.6,.009,m.blued);cyl(G,.0125,.6,.62,.009,m.steel,14);
    // pompa kolu (ahşap), mekanizma kollarıyla birlikte kayar
    const P=new T.Group();G.add(P);
    pr(P,[[.3,-.012],[.46,-.012],[.47,-.006],[.47,.026],[.46,.03],[.3,.03],[.29,.024],[.29,-.006]],.044,m.wood,.003);
    for(let i=0;i<7;i++)bx(P,.0465,.035,.003,m.dark,0,.009,-.31-i*.022);
    for(const sx of[-1,1])bx(P,.002,.005,.15,m.steel,sx*.0155,.004,-.235);
    function shellMesh(p){const g=new T.Group();const h=mk(SG['12'],m.hull,g);h.rotation.x=Math.PI/2;const b=mk(new T.CylinderGeometry(.0112,.0112,.014,14),m.brass,g,0,0,.026);b.rotation.x=Math.PI/2;p.add(g);return g}
    const LS=shellMesh(G);LS.visible=false;LS.position.set(0,-.02,-.08);
    let pump=0,last=-1,racked;
    return{root:G,mov:P,travel:0,muzzle:[0,.036,-.71],eject:[.016,.03,-.08],ejv:[1.5,1.1,.2],shell:'12',fs:1.6,
      base:{p:[.055,-.13,-.48],l:[.12,-.11,-.4]},rot:[.03,.18,-.08],kz:.07,kr:.3,
      pose:(tl,ls)=>({x:-tl*.025,y:tl*(.04+ls*.01),z:-tl*.03,rx:tl*.18,ry:tl*.2,rz:tl*.55}),
      fire(empty){pump=.75},
      tick(dt){if(pump>0){pump-=dt;const k=pump>.45?0:pump>.3?ss(.45,.3,pump):pump>.12?1-ss(.3,.12,pump):0;P.position.z=.075*k;if(pump<=.3&&last<0){last=1;GUN.eject()}if(pump<=0){P.position.z=0;last=-1}}},
      start(){racked=false;LS.visible=false},
      end(){LS.visible=false;P.position.z=0},
      // her fişek 0.42 sn'de bir doldurma ağzından itilir; boşaldıysa en sonda pompa çekilir
      anim(p,D){const s=p*D,k=Math.floor((s-.05)/.42),f=((s-.05)%.42)/.42;
        if(s>.05&&k<rlN){LS.visible=f<.75;LS.position.set(0,-.06+.05*ss(0,.6,f),-.1+.03*ss(.55,.75,f));LS.rotation.x=.4*(1-ss(0,.6,f));if(f>.72&&f<.76)bump=Math.max(bump,.35)}else LS.visible=false;
        if(lock.s){const e=D-.45;P.position.z=s<e?0:s<e+.15?.075*ss(e,e+.15,s):.075*(1-ss(e+.18,e+.3,s));if(s>e+.15&&!racked){racked=true;GUN.eject();bump=.6}}}};
  }
  // ===================== ortak =====================
  function init(){
    try{rd=new T.WebGLRenderer({canvas:cv,alpha:true,antialias:true})}catch(e){rd=null;return}
    cv.addEventListener('webglcontextlost',e=>{e.preventDefault();M.gunOff=true;cv.style.display='none'});
    rd.setPixelRatio(Math.min(devicePixelRatio||1,1.5));rd.outputEncoding=T.sRGBEncoding;rd.setClearColor(0,0);rd.toneMapping=T.ACESFilmicToneMapping;rd.toneMappingExposure=1.15;
    sc=new T.Scene();cam=new T.PerspectiveCamera(50,1,.01,10);
    pm=new T.PMREMGenerator(rd);
    // başlangıç ortamı (kamera görüntüsü gelene kadar)
    // başlangıç ortamı (kamera görüntüsü gelene kadar): kameradan gelecek ortamla AYNI boyutta (64x32) kurulur,
    // yoksa ilk kamera ortamında ekran kartı bütün malzemeleri baştan hazırlar ve oyun bir an donar
    {const x=ex,g=x.createLinearGradient(0,0,0,32);g.addColorStop(0,'#7a7f88');g.addColorStop(.5,'#4a4c52');g.addColorStop(1,'#141416');x.fillStyle=g;x.fillRect(0,0,64,32);x.fillStyle='#fff';x.fillRect(8,4,12,6);
     const tx=new T.CanvasTexture(ec);tx.mapping=T.EquirectangularReflectionMapping;tx.encoding=T.sRGBEncoding;envRT=pm.fromEquirectangular(tx);tx.dispose();sc.environment=envRT.texture}
    hemi=new T.HemisphereLight(0xdfe6ff,0x202024,.3);sc.add(hemi);dl=new T.DirectionalLight(0xffffff,.9);dl.position.set(-1,2,1.5);sc.add(dl);
    rim=new T.DirectionalLight(0xbfd0ff,.35);rim.position.set(1.5,.5,-1);sc.add(rim);
    pl=new T.PointLight(0xffa040,0,1.4,2);sc.add(pl);
    mats();Wp.p=buildPistol();Wp.r=buildRifle();Wp.s=buildShotgun();
    for(const k in Wp){sc.add(Wp[k].root);Wp[k].root.visible=k==cur}
    const ftx=tex((x,n)=>{const c=n/2;let g=x.createRadialGradient(c,c,0,c,c,c);g.addColorStop(0,'rgba(255,255,230,1)');g.addColorStop(.15,'rgba(255,220,120,.95)');g.addColorStop(.45,'rgba(255,140,40,.45)');g.addColorStop(1,'rgba(255,80,0,0)');x.fillStyle=g;x.fillRect(0,0,n,n);
      x.globalCompositeOperation='lighter';for(let i=0;i<9;i++){x.save();x.translate(c,c);x.rotate(i/9*6.28+Math.random()*.3);const L=c*(.6+Math.random()*.4);const g2=x.createLinearGradient(0,0,L,0);g2.addColorStop(0,'rgba(255,230,150,.9)');g2.addColorStop(1,'rgba(255,120,20,0)');x.fillStyle=g2;x.beginPath();x.moveTo(0,-c*.05);x.lineTo(L,0);x.lineTo(0,c*.05);x.fill();x.restore()}},128);
    const fm=new T.SpriteMaterial({map:ftx,blending:T.AdditiveBlending,depthWrite:false,transparent:true,toneMapped:false});
    flash=new T.Sprite(fm);flash.visible=false;fl2=new T.Sprite(fm.clone());fl2.visible=false;
    const stx=tex((x,n)=>{const c=n/2,g=x.createRadialGradient(c,c,0,c,c,c);g.addColorStop(0,'rgba(200,200,200,.55)');g.addColorStop(1,'rgba(200,200,200,0)');x.fillStyle=g;x.fillRect(0,0,n,n)},64);
    MAT.smoke=new T.SpriteMaterial({map:stx,transparent:true,depthWrite:false});
    attach();ready=true;
    // tüm silahları bir kez çiz (ilk silah değişiminde takılma olmasın)
    for(const k in Wp)Wp[k].root.visible=true;try{size();rd.render(sc,cam)}catch(e){}for(const k in Wp)Wp[k].root.visible=k==cur;
  }
  function attach(){const w=Wp[cur];w.root.add(flash);w.root.add(fl2);flash.scale.set(.11*w.fs,.11*w.fs,1);fl2.scale.set(.05*w.fs,.05*w.fs,1);flash.position.set(...w.muzzle);fl2.position.set(w.muzzle[0],w.muzzle[1],w.muzzle[2]-.04*w.fs);slide=lock[cur]?1:0}
  // Kamera görüntüsünden ortam: metal yüzeyler odayı yansıtır, ışık odanın parlaklığına ve rengine uyar
  const ec=document.createElement('canvas');ec.width=64;ec.height=32;const ex=ec.getContext('2d',{willReadFrequently:true});
  function camEnv(){
    if(!V.videoWidth||V.readyState<2)return;
    try{ex.drawImage(V,0,0,32,32);ex.save();ex.translate(64,0);ex.scale(-1,1);ex.drawImage(V,0,0,32,32);ex.restore();
      const d=ex.getImageData(0,0,64,32).data;let r=0,g=0,b=0;for(let i=0;i<d.length;i+=4){r+=d[i];g+=d[i+1];b+=d[i+2]}const n=d.length/4;r/=n*255;g/=n*255;b/=n*255;
      const tx=new T.CanvasTexture(ec);tx.mapping=T.EquirectangularReflectionMapping;tx.encoding=T.sRGBEncoding;
      const rt=pm.fromEquirectangular(tx);tx.dispose();if(envRT)envRT.dispose();envRT=rt;sc.environment=rt.texture;
      const L=.2126*r+.7152*g+.0722*b,mx=Math.max(r,g,b,.01),c=new T.Color(.6+.4*r/mx,.6+.4*g/mx,.6+.4*b/mx);
      hemi.color.copy(c);hemi.intensity=.12+.55*L;dl.color.copy(c);dl.intensity=.3+1.1*L;rim.intensity=.15+.35*L;rd.toneMappingExposure=.95+.4*(1-L)*.5;M.envL=L}catch(e){}
  }
  function size(){if(!rd)return;const w=innerWidth,h=innerHeight;rd.setSize(w,h,false);cam.aspect=w/h;const p=w<h;cam.fov=p?60:42;cam.updateProjectionMatrix()}
  function eject(){const w=Wp[cur];const sh=new T.Mesh(SG[w.shell],w.shell=='12'?MAT.hull:MAT.brass);const p=new T.Vector3(...w.eject);w.root.localToWorld(p);sh.position.copy(p);sh.rotation.set(Math.random()*3,0,Math.PI/2);sc.add(sh);
    const dir=new T.Vector3(w.ejv[0]+Math.random()*.4,w.ejv[1]+Math.random()*.5,w.ejv[2]).applyQuaternion(w.root.quaternion);shells.push({m:sh,v:dir,w:new T.Vector3(Math.random()*30,Math.random()*30,Math.random()*30),life:.8})}
  function fire(empty){if(!rd||!ready)return;const w=Wp[cur];kick=1;slide=w.travel?1:0;lock[cur]=empty;fN=2;flash.visible=fl2.visible=true;flash.material.rotation=Math.random()*6.28;
    const s0=(.09+Math.random()*.05)*w.fs;flash.scale.set(s0,s0,1);fl2.scale.set(s0*.5,s0*.5,1);pl.intensity=3.5*w.fs;w.fire(empty);if(cur!='s')eject();
    for(let i=0;i<(cur=='s'?5:cur=='r'?1:3);i++){const sm=new T.Sprite(MAT.smoke.clone());const q=new T.Vector3(w.muzzle[0],w.muzzle[1],w.muzzle[2]-i*.02);w.root.localToWorld(q);sm.position.copy(q);sm.scale.set(.03,.03,1);sc.add(sm);smoke.push({m:sm,life:.9+i*.2,v:new T.Vector3((Math.random()-.5)*.05,.06+Math.random()*.04,-.05)})}}
  function reload(dur,n){rlD=dur||RELOAD;rlN=n||0;if(!ready){rlT=rlD;return}if(rlT>0)Wp[cur].end();rlT=rlD;Wp[cur].start()}
  function cancel(){if(rlT>0&&ready){rlT=0;Wp[cur].end()}rlT=0}
  function setWeapon(id){if(!Wp[id]&&ready)return;want=id;if(!ready){cur=id;return}if(id!==cur||swT>0)swT=Math.max(swT,.001)}
  addEventListener('deviceorientation',e=>{if(e.beta==null)return;const a=e.alpha||0,b=e.beta,g=e.gamma||0;
    if(ori){let da=a-ori.a;if(da>180)da-=360;if(da<-180)da+=360;const db=b-ori.b,dg=g-ori.g,ang=(((screen.orientation&&screen.orientation.angle)||window.orientation||0)+360)%360;
      const cl=v=>Math.max(-12,Math.min(12,v));const dp=ang==90?-dg:ang==270?dg:ang==180?-db:db;sw.x=Math.max(-.1,Math.min(.1,sw.x-cl(da)*.0035));sw.y=Math.max(-.08,Math.min(.08,sw.y-cl(dp)*.0035))}
    ori={a,b,g}});
  function render(dt){
    if(!M.on)return;if(!rd&&!ready){init();if(rd)size()}if(!rd||!ready)return;
    if(sc.userData.w!==innerWidth||sc.userData.h!==innerHeight){sc.userData.w=innerWidth;sc.userData.h=innerHeight;size()}
    const vis=M.phase=='play'||M.phase=='count'||M.phase=='drop';cv.style.display=vis?'block':'none';if(!vis)return;
    const hid=(M.zp||0)>.8;if(cv._h!==hid){cv._h=hid;cv.style.visibility=hid?'hidden':''}
    t+=dt;if(t-envT>1.2){envT=t;camEnv()}
    // silah değiştirme: eskisi aşağı iner, yenisi kalkar
    let dn=0;if(swT>0){swT+=dt;const k=swT/.22;if(k<1)dn=ss(0,1,k);else{if(cur!==want){Wp[cur].root.visible=false;if(rlT>0){rlT=0;Wp[cur].end()}cur=want;Wp[cur].root.visible=true;attach()}const k2=(swT-.22)/.25;dn=1-ss(0,1,k2);if(k2>=1){swT=0;dn=0;if(cur!==want)swT=.001}}}
    const w=Wp[cur];
    kick*=Math.exp(-dt*(cur=='r'?20:12));bump*=Math.exp(-dt*16);
    if(fN<=0)flash.visible=fl2.visible=false;pl.intensity=fN>0?3.5*w.fs:pl.intensity*Math.exp(-dt*40);
    let tl=0;
    if(rlT>0){const p=Math.min(1,(rlD-rlT)/rlD);tl=ss(0,.15,p)*(1-ss(.86,1,p));w.anim(p,rlD);rlT-=dt;if(rlT<=0){rlT=0;w.end()}}
    else if(w.travel)slide=lock[cur]?1:slide*Math.exp(-dt*28);
    if(w.tick)w.tick(dt);
    sw.vx+=(-sw.x*95-sw.vx*13)*dt;sw.x+=sw.vx*dt;sw.vy+=(-sw.y*95-sw.vy*13)*dt;sw.y+=sw.vy*dt;
    const ls=innerWidth>innerHeight?1:0,b=ls?w.base.l:w.base.p,dead=M.dead>0?1:0,po=w.pose(tl,ls),r0=w.rot,kr=(cur=='r'?(Math.random()-.5)*.012*kick:0);
    w.root.position.set(b[0]+Math.sin(t*1.3)*.002+po.x-sw.x*.06+kr,b[1]+Math.sin(t*2.1)*.0025+po.y+bump*.004-dead*.12+sw.y*.05-dn*.16-(M.zp||0)*.2,b[2]+kick*w.kz+po.z);
    w.root.rotation.set(r0[0]+kick*w.kr+po.rx+bump*.05+sw.y-dn*.7,r0[1]+po.ry+sw.x,r0[2]+po.rz+dn*.3);
    if(w.travel)w.mov.position.z=slide*w.travel;
    pl.position.set(...w.muzzle);w.root.localToWorld(pl.position);
    for(let i=shells.length-1;i>=0;i--){const s=shells[i];s.life-=dt;s.v.y-=9.8*dt*.5;s.m.position.addScaledVector(s.v,dt*.5);s.m.rotation.x+=s.w.x*dt;s.m.rotation.y+=s.w.y*dt;if(s.life<=0){sc.remove(s.m);shells.splice(i,1)}}
    for(let i=smoke.length-1;i>=0;i--){const s=smoke[i];s.life-=dt;s.m.position.addScaledVector(s.v,dt);const k=1.2-s.life;s.m.scale.set(.03+k*.08,.03+k*.08,1);s.m.material.opacity=Math.max(0,s.life*.6);if(s.life<=0){sc.remove(s.m);s.m.material.dispose();smoke.splice(i,1)}}
    if(M._fh){fN=2;flash.visible=fl2.visible=true}if(!hid)rd.render(sc,cam);fN--;
  }
  addEventListener('resize',()=>{if(rd)size()});
  return{fire,reload,render,setWeapon,cancel,eject,get cur(){return cur},dbg:()=>({cam,sc,rd,W:Wp,G:Wp[cur]&&Wp[cur].root})};
})();
M._gun=GUN;

// ---------- giriş / çıkış ----------
const fb=$$('lcFire');
fb.addEventListener('pointerdown',e=>{e.preventDefault();try{fb.setPointerCapture(e.pointerId)}catch(x){}audio();if(M.phase=='scan'){if(M.scan)M.scan.go=true;return}M.holding=true;fire()});
$$('lcRl').addEventListener('click',()=>{audio();reload()});
$$('lcZm').addEventListener('click',()=>{audio();scope(!M.zoom)});
$$('lcNd').addEventListener('click',()=>{audio();throwN('g')});$$('lcSm').addEventListener('click',()=>{audio();throwN('s')});
$$('lcW').addEventListener('click',e=>{const b=e.target.closest('button');if(b)switchW(b.dataset.w)});
for(const ev of['pointerup','pointercancel','lostpointercapture'])fb.addEventListener(ev,()=>{M.holding=false});
$$('lcX').addEventListener('click',()=>{if(M.phase=='scan'){scanEnd();return}if(M.phase=='play'||M.phase=='count'||M.phase=='drop'){if(confirm('Maçtan çıkılsın mı?'))exit()}else exit()});
function open(code){
  M.on=true;window.LC_ON=true;root.classList.add('on');rs();
  Object.assign(M,{solo:false,vt:[],vb:[],phase:'lobby',view:'',host:false,conn:null,conns:{},pl:{},ready:false,joined:false,denied:false,boxes:[],myK:0,opK:0,sc:{A:0,B:0},target:KILLS,scan:null,seen:{},feed:[]});$$('lcFire').querySelector('span').textContent='ATEŞ';$$('lcFeed').innerHTML='';
  lobby('menu',code);
  // sayfayı yenileyen oyuncu aynı odaya kendiliğinden geri döner
  let lr='';try{lr=localStorage.getItem('neonAvciRoom')||''}catch(e){}if(code&&lr==code&&savedName()){M.name=savedName();join(code)}last=performance.now();requestAnimationFrame(loop);
  const s=document.getElementById('start');if(s)s.style.display='none';
}
function exit(){
  MUS.stop();try{speechSynthesis.cancel()}catch(e){}
  send({t:'bye'});
  const p=M.peer;M.peer=null;M.conn=null;M.conns={};M.pl={};M.joined=false;try{localStorage.removeItem('neonAvciRoom')}catch(e){}setTimeout(()=>{try{p&&p.destroy()}catch(e){}},200);
  camOff();M.on=false;window.LC_ON=false;root.classList.remove('on');M.phase='lobby';M.boxes=[];M.zoom=false;M.zp=0;M.zk=1;M.zy=0;M.shake=0;M.nades=[];M.booms=[];M.puffs=[];M.esmk=0;M.wf=0;M.smk={};M._zt='';V.style.transform='';$$('lcZm').classList.remove('on');
  if(location.hash.startsWith('#oda='))history.replaceState(null,'',location.pathname+location.search);
  const s=document.getElementById('start');if(s)s.style.display='grid';
}
window.openLocal=open;
const hm=location.hash.match(/^#oda=([A-Z0-9]{5})$/i);
if(hm)setTimeout(()=>open(hm[1].toUpperCase()),300);
})();
