/* Axion engine.js: 100% Offline Advanced Engine (Default ON — Settings > General).
   Uses local /vendor/* (zero CDN), WebGL-ready canvas, delegates HEVC to /hevc.js,
   fixes 0:00/paused UI sync, AC3/DTS 300% boost & instant MKV/MP4 subtitles. */
(()=>{
const KEY='axEngine';
const MB=new URL('/vendor/mediabunny.min.mjs',location.href).href;
const DEC_EXT={
 ac3:new URL('/vendor/mediabunny-ac3.min.mjs',location.href).href,
 dts:new URL('/vendor/mediabunny-dts.min.mjs',location.href).href
};

const getOn=()=>{try{return localStorage.getItem(KEY)!=='0'}catch{return true}};
window.axAdvOn=getOn();

let MBp=null;
const extP={};
const loadMB=()=>MBp||(MBp=import(MB).catch(()=>{MBp=null;throw new Error('Missing /vendor/mediabunny.min.mjs')}));
const loadExt=k=>extP[k]||(extP[k]=(async()=>{
 const res=await fetch(DEC_EXT[k]);
 if(!res.ok)throw new Error('HTTP '+res.status);
 const code=(await res.text()).replace(/from\s*(["'])mediabunny\1/g,'from"'+MB+'"');
 const u=URL.createObjectURL(new Blob([code],{type:'text/javascript'}));
 try{const m=await import(u);(m.registerAc3Decoder||m.registerDtsDecoder)();return true}
 finally{URL.revokeObjectURL(u)}
})().catch(()=>{extP[k]=null;return false}));

/* ============================================================================
1. FAST EMBEDDED SUBTITLE READERS (MKV/WebM Cues-indexed + MP4/MOV tx3g)
   ============================================================================ */
const MKV_CL=0x1F43B675,
 MKV_DESC=new Set([0x18538067,0x1549A966,0x1654AE6B,0xAE,MKV_CL,0xA0,0x114D9B74,0x4DBB]),
 MKV_TXT=/^S_TEXT\/(UTF8|ASCII|ASS|SSA|WEBVTT)$/;

async function readMkv(F,live,part,wait,CH0,init){
 const SZ=F.size,CH=CH0||4<<20;let ws=0,we=0,u=new Uint8Array(0);
 const ens=async(p,n)=>{n=Math.min(n,SZ-p);if(p>=ws&&p+n<=we)return;
  ws=p;u=new Uint8Array(await F.slice(p,Math.min(SZ,p+Math.max(n,CH))).arrayBuffer());we=ws+u.length},
 vi=(p,id)=>{const b=u[p-ws];let l=1,m=128;while(l<9&&!(b&m)){l++;m>>=1}if(l>8)return 0;
  let val=id?b:b&(m-1),all=(b&(m-1))===m-1;
  for(let i=1;i<l;i++){const c=u[p-ws+i];val=val*256+c;if(c!==255)all=false}return isNaN(val)?0:[val,l,all]},
 rd=(p,n)=>{let val=0;for(let i=0;i<n;i++)val=val*256+u[p-ws+i];return val},
 str=(p,n)=>new TextDecoder().decode(u.subarray(p-ws,p-ws+n)).replace(/\0+$/,'');
 const T=init?init.T.slice():[],C=init?init.C:[],M={},seen=init&&init.seen;
 let sc=init?init.sc:1e6,ctc=0,gid=0,cur=null,pd=null,tr=null,p=init?init.p:0,go=init?1:0,segStart=0,cuesPos=null,sid=0,first=0;
 if(init)for(const t of T)if(t.t===17&&MKV_TXT.test(t.c||''))M[t.n]=t;
 while(p<SZ){
  if(!live())return null;
  await ens(p,12);
  const a=vi(p,1);if(!a)break;const b=vi(p+a[1],0);if(!b)break;
  const id=a[0],ds=p+a[1]+b[1],sz=b[2]?SZ-ds:b[0];
  if(MKV_DESC.has(id)){
   if(id===0x18538067)segStart=ds;
   if(id===0xAE)T.push(tr={});
   if(id===0xA0){gid++;pd=null}
   if(id===MKV_CL&&!go){
    go=1;first=p;
    for(const t of T)if(t.t===17&&MKV_TXT.test(t.c||''))M[t.n]=t;
    if(!Object.keys(M).length)return{T:T.filter(t=>t.t===17),C,sc};
    if(part)part({T:T.filter(t=>t.t===17),C,sc,segStart,cuesPos,first});
   }
   p=ds;continue;
  }
  if(sz<=256&&(id===0x2AD7B1||id===0xE7||id===0x9B||id===0x53AB||id===0x53AC||(tr&&(id===0xD7||id===0x83||id===0x88||id===0x86||id===0x22B59C||id===0x536E)))){
   await ens(ds,sz);
   const val=id===0x86||id===0x22B59C||id===0x536E?str(ds,sz):rd(ds,sz);
   if(id===0x2AD7B1)sc=val;else if(id===0xE7){ctc=val;if(wait)await wait(ctc*sc/1e9)}
   else if(id===0x9B){if(cur&&cur.g===gid&&cur.d==null)cur.d=val;else pd=val}
   else if(id===0x53AB)sid=val;else if(id===0x53AC){if(sid===0x1C53BB6B)cuesPos=val}
   else if(id===0xD7)tr.n=val;else if(id===0x83)tr.t=val;else if(id===0x86)tr.c=val;
   else if(id===0x22B59C)tr.l=val;else if(id===0x536E)tr.nm=val;else tr.df=val;
  }else if(id===0xA1&&sz>4){
   await ens(ds,Math.min(sz,16));const t=vi(ds,0),k=t&&M[t[0]];
   if(k){await ens(ds,sz);const o=ds+t[1];let r=u[o-ws]*256+u[o+1-ws];if(r>32767)r-=65536;
    const x=new TextDecoder().decode(u.subarray(o+3-ws,ds+sz-ws)).replace(/\r\n?/g,'\n').replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F-\x9F\uFEFF\uFFFD]/g,'');
    const key=seen?t[0]+':'+(ctc+r)+':'+x:'';
    if(seen&&seen.has(key)){cur=null;pd=null}
    else{if(seen)seen.add(key);cur={n:t[0],s:ctc+r,d:pd,g:gid,x};pd=null;C.push(cur)}
   }
  }
  p=ds+sz;
 }
 return{T:T.filter(t=>t.t===17),C,sc};
}

async function mkvCueIndex(F,segStart,cp){
 if(!segStart)return null;
 const SZ=F.size;
 const rv=(u,i,keep)=>{const b=u[i];let l=1,m=128;while(l<9&&!(b&m)){l++;m>>=1}if(l>8||i+l>u.length)return null;let val=keep?b:b&(m-1);for(let k=1;k<l;k++)val=val*256+u[i+k];return[val,l]};
 async function parseAt(p){
  if(p<=0||p>=SZ)return null;
  const h=new Uint8Array(await F.slice(p,Math.min(SZ,p+16)).arrayBuffer()),a=rv(h,0,1),b=a&&rv(h,a[1]);
  if(!a||!b||a[0]!==0x1C53BB6B||b[0]>12<<20)return null;
  const q=p+a[1]+b[1],u=new Uint8Array(await F.slice(q,Math.min(SZ,q+b[0])).arrayBuffer()),out=[];
  const kids=(s,e,f)=>{while(s<e){const x=rv(u,s,1),y=x&&rv(u,s+x[1]);if(!y)return;const ds=s+x[1]+y[1];f(x[0],ds,Math.min(e,ds+y[0]));s=ds+y[0]}},
   num=(s,e)=>{let val=0;for(let i=s;i<e;i++)val=val*256+u[i];return val};
  kids(0,u.length,(id,s,e)=>{if(id!==0xBB)return;let t=null,pos=null;
   kids(s,e,(i2,s2,e2)=>{if(i2===0xB3)t=num(s2,e2);else if(i2===0xB7&&pos==null)kids(s2,e2,(i3,s3,e3)=>{if(i3===0xF1)pos=num(s3,e3)})});
   if(t!=null&&pos!=null)out.push([t,pos])});
  out.sort((x,y)=>x[0]-y[0]);return out.length?out:null;
 }
 if(cp!=null){const r=await parseAt(segStart+cp);if(r)return r}
 const n=Math.min(SZ,3<<20),base=SZ-n,t=new Uint8Array(await F.slice(base,SZ).arrayBuffer());
 for(let i=t.length-8;i>=0;i--)if(t[i]===0x1C&&t[i+1]===0x53&&t[i+2]===0xBB&&t[i+3]===0x6B){
  const r=await parseAt(base+i);if(!r)continue;
  let ok=true;for(const e of[r[0],r[r.length>>1],r[r.length-1]]){const b=new Uint8Array(await F.slice(segStart+e[1],segStart+e[1]+4).arrayBuffer());if(b[0]!==0x1F||b[1]!==0x43||b[2]!==0xB6||b[3]!==0x75){ok=false;break}}
  if(ok)return r;
 }
 return null;
}

async function readMp4Subs(F){
 const SZ=F.size;let p=0,moovPos=-1,moovSz=0;
 while(p+8<=SZ){
  const hd=new DataView(await F.slice(p,Math.min(SZ,p+16)).arrayBuffer());
  let sz=hd.getUint32(0),tp=String.fromCharCode(hd.getUint8(4),hd.getUint8(5),hd.getUint8(6),hd.getUint8(7)),hdr=8;
  if(sz===1&&p+16<=SZ){sz=Number(hd.getBigUint64(8));hdr=16}else if(sz===0)sz=SZ-p;
  if(sz<8)break;
  if(tp==='moov'){moovPos=p+hdr;moovSz=sz-hdr;break}
  p+=sz;
 }
 if(moovPos<0||moovSz>32<<20)return[];
 const buf=await F.slice(moovPos,moovPos+moovSz).arrayBuffer(),dv=new DataView(buf),u=new Uint8Array(buf);
 const walk=(s,e,fn)=>{let i=s;while(i+8<=e){let sz=dv.getUint32(i),hdr=8;const tp=String.fromCharCode(u[i+4],u[i+5],u[i+6],u[i+7]);
  if(sz===1&&i+16<=e){sz=Number(dv.getBigUint64(i+8));hdr=16}else if(sz===0)sz=e-i;
  if(sz<8||i+sz>e)break;fn(tp,i+hdr,i+sz);i+=sz}};
 const tracks=[];
 walk(0,u.length,(tp,s,e)=>{
  if(tp!=='trak')return;
  let ts=1000,lang='und',name='',isSub=false,stts=[],stsz=[],stsc=[],offs=[];
  walk(s,e,(t2,s2,e2)=>{
   if(t2!=='mdia')return;
   walk(s2,e2,(t3,s3,e3)=>{
    if(t3==='mdhd'){
     const ver=u[s3];
     ts=ver===1?dv.getUint32(s3+20):dv.getUint32(s3+12);
     const lc=ver===1?dv.getUint16(s3+32):dv.getUint16(s3+20);
     const c1=((lc>>10)&31)+96,c2=((lc>>5)&31)+96,c3=(lc&31)+96;
     if(c1>96&&c2>96&&c3>96)lang=String.fromCharCode(c1,c2,c3);
    }else if(t3==='hdlr'){
     const ht=String.fromCharCode(u[s3+8],u[s3+9],u[s3+10],u[s3+11]);
     if(ht==='sbtl'||ht==='text'||ht==='subt'){isSub=true;
      if(e3>s3+24)name=new TextDecoder().decode(u.subarray(s3+24,e3)).replace(/\0+$/,'').trim();}
    }else if(t3==='minf'){
     walk(s3,e3,(t4,s4,e4)=>{if(t4!=='stbl')return;
      walk(s4,e4,(t5,s5,e5)=>{
       if(t5==='stts'){const n=dv.getUint32(s5+4);for(let k=0;k<n&&s5+8+k*8+8<=e5;k++)stts.push([dv.getUint32(s5+8+k*8),dv.getUint32(s5+12+k*8)])}
       else if(t5==='stsz'){const dsz=dv.getUint32(s5+4),n=dv.getUint32(s5+8);for(let k=0;k<n;k++)stsz.push(dsz||dv.getUint32(s5+12+k*4))}
       else if(t5==='stsc'){const n=dv.getUint32(s5+4);for(let k=0;k<n&&s5+8+k*12+12<=e5;k++)stsc.push([dv.getUint32(s5+8+k*12),dv.getUint32(s5+12+k*12)])}
       else if(t5==='stco'){const n=dv.getUint32(s5+4);for(let k=0;k<n&&s5+8+k*4+4<=e5;k++)offs.push(dv.getUint32(s5+8+k*4))}
       else if(t5==='co64'){const n=dv.getUint32(s5+4);for(let k=0;k<n&&s5+8+k*8+8<=e5;k++)offs.push(Number(dv.getBigUint64(s5+8+k*8)))}
      });
     });
    }
   });
  });
  if(isSub&&stsz.length&&offs.length)tracks.push({kind:'mp4',l:lang,nm:name,ts:ts||1000,stts,stsz,stsc,offs});
 });
 return tracks;
}

async function extractMp4Cues(F,tr){
 const durs=[];for(const[cnt,dur]of tr.stts)for(let i=0;i<cnt;i++)durs.push(dur);
 const cues=[];let si=0,t=0;
 for(let ci=0;ci<tr.offs.length&&si<tr.stsz.length;ci++){
  let spc=1;for(const[fc,cnt]of tr.stsc){if(fc<=ci+1)spc=cnt;else break}
  let pos=tr.offs[ci];
  for(let k=0;k<spc&&si<tr.stsz.length;k++,si++){
   const sz=tr.stsz[si],dur=(durs[si]||0)/tr.ts,start=t/tr.ts;
   t+=durs[si]||0;
   if(sz>2){
    const raw=new Uint8Array(await F.slice(pos,pos+sz).arrayBuffer());
    const len=(raw[0]<<8)|raw[1];
    if(len>0&&len+2<=raw.length){
     const txt=new TextDecoder().decode(raw.subarray(2,2+len)).replace(/\r\n?/g,'\n').trim();
     if(txt)cues.push({s:start,e:start+Math.max(dur,.4),t:txt});
    }
   }
   pos+=sz;
  }
 }
 return cues;
}

const cleanCue=x=>x.replace(/\r\n?/g,'\n').replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F-\x9F\uFEFF\uFFFD]/g,'').trim().replace(/\n{2,}/g,'\n');
const formatMkvCue=(t,c)=>{
 let x=c.x;
 if(/ASS|SSA/.test(t.c||'')){
  x=x.split(',').slice(8).join(',');
  x=window.axSubs?window.axSubs.assText(x):x.replace(/\{[^}]*\}/g,'').replace(/\\N/gi,'\n').replace(/\\h/g,' ');
 }
 return cleanCue(x);
};

/* ============================================================================
2. MAIN ENGINE CONTROLLER
   ============================================================================ */
function init(){
 const pane=document.querySelector('#set .pane[data-p="g"]');
 if(!pane)return;

 document.head.insertAdjacentHTML('beforeend','<style>'+
  '#stage.ax-adv-cv #aviz,#stage.ax-adv-cv .aviz,#stage.ax-adv-cv [id*="viz"]:not(#ax-cv),#stage.ax-adv-cv [class*="viz"]:not(#ax-cv){display:none!important}'+
  '</style>');

 const ZAP='url("data:image/svg+xml,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="#000" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg>')+'")';
 const row=document.createElement('label');
 row.className='it ic';
 row.style.setProperty('--ri',ZAP);
 row.innerHTML='<span>Advanced engine<small>Offline MKV/HEVC, AC3/DTS boost &amp; fast subs</small></span><input type="checkbox" class="tg" id="ax-eng-tg">';
 const resumeRow=pane.querySelector('[data-k="resume"]')?.closest('.it');
 if(resumeRow)resumeRow.before(row);else pane.append(row);
 const tg=row.querySelector('#ax-eng-tg');
 tg.checked=window.axAdvOn;

 const errRow=document.querySelector('#err .row');
 let tryBtn=null;
 if(errRow){
  tryBtn=document.createElement('button');
  tryBtn.id='ax-eng-try';
  tryBtn.className='go';
  tryBtn.textContent='Play with Advanced Engine';
  tryBtn.hidden=true;
  errRow.prepend(tryBtn);
  tryBtn.onclick=()=>setEngine(true,true);
 }

 /* Fresh canvas per session so WebCodecs (2D) & hevc.js (WebGL GPU) never clash */
 let cv=null,ctx2d=null;
 const syncStyle=()=>{
  if(!cv)return;
  cv.style.transform=v.style.transform;
  cv.style.filter=v.style.filter;
  cv.style.objectFit=v.style.objectFit||'contain';
 };
 new MutationObserver(syncStyle).observe(v,{attributes:true,attributeFilter:['style']});

 function makeCanvas(w,h){
  if(cv)cv.remove();
  ctx2d=null;
  cv=document.createElement('canvas');
  cv.id='ax-cv';
  cv.width=w;cv.height=h;
  cv.style.cssText='position:absolute;inset:0;width:100%;height:100%;object-fit:contain;pointer-events:none;z-index:0;background:#000';
  v.after(cv);
  syncStyle();
  return cv;
 }
 function get2d(){
  if(!cv)return null;
  if(!ctx2d){
   ctx2d=cv.getContext('2d',{alpha:false,desynchronized:true});
   if(ctx2d){ctx2d.imageSmoothingEnabled=true;ctx2d.imageSmoothingQuality='high'}
  }
  return ctx2d;
 }

 let A=null;
 const CE={
  on:false,inp:null,vt:null,vs:null,sw:null,rebuf:false,
  dur:0,curT:0,paused:true,rate:1,vol:1,muted:false,
  gen:0,raf:0,clkAudio:false,clkT0:0,clkM0:0,dropped:0,total:0,file:null,vw:0,vh:0,seekTm:0
 };
 let SUB={active:false,t:[],cur:-1,kind:'',C:null,sc:1e6,tok:0,k:null,u:'',n:0,safe:0,ok:0,want:0,cues:[],extCues:[],wake:null};
 let internalLoad=false;

 const boostMul=()=>(+($('#boost')?.value||100))/100;
 const nowTime=()=>CE.on?CE.curT:(v.currentTime||0);
 const isPaused=()=>CE.on?CE.paused:v.paused;
 const curRate=()=>CE.on?CE.rate:(v.playbackRate||1);

 const unlockAC=()=>{if(A&&A.ctx&&A.ctx.state==='suspended')A.ctx.resume().catch(()=>{})};
 ['pointerdown','keydown'].forEach(ev=>addEventListener(ev,unlockAC,{passive:true}));

 /* ============================================================================
3. ENHANCED AUDIO ENGINE (Local Offline AC3/DTS + 300% Boost + Fast Seek)
    ============================================================================ */
 const aGain=()=>{
  if(!A||!A.g)return;
  const vol=CE.on?CE.vol:v.volume;
  const muted=CE.on?CE.muted:A.m;
  A.g.gain.value=muted?0:vol*boostMul();
 };
 const aStop=()=>{if(!A)return;A.gen++;A.n.forEach(n=>{try{n.stop()}catch{}});A.n.clear()};
 const aDrop=()=>{
  const a=A;if(!a)return;A=null;
  a.gen++;a.n.forEach(n=>{try{n.stop()}catch{}});
  try{a.g&&a.g.disconnect()}catch{}
  try{a.ctx&&a.ctx.close().catch(()=>{})}catch{}
  if(a.ownsInp)try{a.inp.dispose&&a.inp.dispose()}catch{}
  if(a.web&&!CE.on)v.muted=a.m;
  window.audUI&&audUI();
 };

 async function ensureDecoders(tracks,ok){
  const need=new Set();
  tracks.forEach((x,i)=>{
   if(!ok[i]){
    if(x.codec==='ac3'||x.codec==='eac3')need.add('ac3');
    else if(x.codec==='dts')need.add('dts');
   }
  });
  if(!need.size)return ok;
  for(const k of need){
   say('Loading offline '+(k==='ac3'?'AC3':'DTS')+' decoder…',15000);
   if(!await loadExt(k)){say('Missing /vendor/mediabunny-'+k+'.min.mjs',5000);return ok}
  }
  return Promise.all(tracks.map(x=>x.canDecode().catch(()=>false)));
 }

 async function setupAudio(inp,M,ownsInp,forceWeb){
  aDrop();
  const t=await inp.getAudioTracks();
  if(!t||!t.length){if(ownsInp)inp.dispose&&inp.dispose();return false}
  let ok=await Promise.all(t.map(x=>x.canDecode().catch(()=>false)));
  const ok0=ok[0];
  if(ok.some(x=>!x)){
   window.axAudBusy=true;
   try{ok=await ensureDecoders(t,ok)}finally{window.axAudBusy=false}
  }
  if(!forceWeb&&t.length<2&&ok0){if(ownsInp)inp.dispose&&inp.dispose();return false}
  if(t.length<2&&!ok[0]){if(ownsInp)inp.dispose&&inp.dispose();return false}
  A={inp,ownsInp,t,ok,AB:M.AudioBufferSink,cur:0,web:false,f0:forceWeb||(!ok0&&ok[0]),n:new Set(),gen:0,m:v.muted,lv:v.volume,last:0,ctx:null,g:null};
  window.audUI&&audUI();
  if(A.f0){
   const firstOk=ok.findIndex(Boolean);
   if(firstOk>=0){
    aPick(firstOk,forceWeb);
    if(!forceWeb)say('Advanced audio: '+(t[firstOk].codec||'').toUpperCase(),3000);
   }
  }
  return true;
 }

 function aPick(i,skipStart){
  if(!A)return;aStop();
  if(i===0&&!A.f0&&!CE.on){
   const m=A.m,was=A.web;A.cur=0;A.web=false;
   if(was)v.muted=m;
   return;
  }
  if(!A.ok[i])return say('Cannot decode this audio track',5000);
  if(!A.ctx){A.ctx=new(window.AudioContext||window.webkitAudioContext)();A.g=A.ctx.createGain();A.g.connect(A.ctx.destination)}
  if(!A.web&&!CE.on)A.m=v.muted;
  A.cur=i;A.web=true;A.lv=v.volume;A.sink=new A.AB(A.t[i]);
  if(!CE.on)v.muted=true;
  aGain();
  if(!skipStart)aGo();
 }

 async function aGo(){
  const a=A;if(!a||!a.web)return;aStop();
  if(isPaused()||CE.rebuf||(!CE.on&&v.seeking))return;
  const g=++a.gen;a.last=performance.now();
  try{
   await a.ctx.resume();
   const m0=nowTime(),c0=a.ctx.currentTime+.06,r=curRate();
   a.m0=m0;a.c0=c0;a.r=r;
   if(CE.on){CE.clkAudio=true;CE.clkT0=c0;CE.clkM0=m0}
   const D=window.axAD||0;
   for await(const {buffer,timestamp:t0} of a.sink.buffers(Math.max(0,m0-D-.35))){
    if(g!==a.gen)return;
    const timestamp=t0+D;
    let off=Math.max(0,m0-timestamp),when=c0+(timestamp+off-m0)/r;
    const late=a.ctx.currentTime-when;
    if(late>0){off+=late*r;when=a.ctx.currentTime}
    if(off>=buffer.duration)continue;
    const s=a.ctx.createBufferSource();
    s.buffer=buffer;s.playbackRate.value=r;s.connect(a.g);s.start(when,off);
    a.n.add(s);s.onended=()=>a.n.delete(s);
    while(g===a.gen&&when-a.ctx.currentTime>2.5)await new Promise(f=>setTimeout(f,180));
   }
  }catch{
   if(g===a.gen&&A===a&&!CE.on){say('Audio decode error, switching to default',4500);aPick(0);audUI()}
  }
 }

 const aOn=()=>!!(A&&A.web);
 let aSeekTm=0;
 const aGoFast=delay=>{
  clearTimeout(aSeekTm);
  aSeekTm=setTimeout(()=>{if(!CE.on&&aOn())aGo()},delay||0);
 };
 ['playing','ratechange'].forEach(n=>v.addEventListener(n,()=>aGoFast(0)));
 v.addEventListener('seeked',()=>aGoFast(130));
 ['pause','waiting','seeking'].forEach(n=>v.addEventListener(n,()=>{clearTimeout(aSeekTm);if(!CE.on&&aOn())aStop()}));
 v.addEventListener('timeupdate',()=>{
  if(CE.on||!aOn()||v.paused||!A.c0||performance.now()-A.last<2000)return;
  if(Math.abs(v.currentTime-(A.m0+(A.ctx.currentTime-A.c0)*A.r))>.2)aGo();
 });
 addEventListener('axdelay',()=>{if(aOn())aGo()});

 $('#boost')?.addEventListener('input',e=>{
  if(!window.axAdvOn||(!aOn()&&!CE.on))return;
  e.stopImmediatePropagation();
  aGain();
  say('Boost '+e.target.value+'%');
 },true);

 const origVol=v.onvolumechange;
 v.onvolumechange=e=>{
  if(!window.axAdvOn||!aOn()||CE.on)return origVol&&origVol.call(v,e);
  if(!v.muted){if(v.volume!==A.lv)A.m=false;else A.m=!A.m;v.muted=true}
  A.lv=v.volume;aGain();
  $('#mt').innerHTML=A.m||!v.volume?I.off:I.on;
  $('#vol').value=A.m?0:v.volume;
 };

 const baseAudSrc=window.audSrc,baseSetAud=window.setAud;
 window.audSrc=()=>{
  if(window.axAdvOn&&A&&(A.t.length>1||A.f0)){
   return{
    k:'x',
    a:A.t.map((x,i)=>[(x.name||(x.codec?x.codec.toUpperCase()+(x.numberOfChannels?' '+(x.numberOfChannels>5?'5.1':x.numberOfChannels===2?'stereo':x.numberOfChannels+'ch'):''):''))+(A.ok[i]?'':' ✕'),x.languageCode]),
    c:Math.max(0,A.cur)
   };
  }
  return baseAudSrc();
 };
 window.setAud=i=>{
  if(window.axAdvOn&&A&&(A.t.length>1||A.f0)){
   aPick(i);
   say('Audio: '+audName(window.audSrc().a[i],i),3000);
   setTimeout(()=>window.audUI&&audUI(),250);
   return;
  }
  return baseSetAud(i);
 };

 /* ============================================================================
4. FAST LOCAL SUBTITLES (Instant MKV Cues-Streaming + MP4 tx3g + Canvas #sov)
    ============================================================================ */
 const subLab=(t,i)=>audName([t.nm||'',t.l],i)+(/ASS|SSA/.test(t.c||'')?' (ASS)':'');
 const subReset=()=>{
  SUB.tok++;
  if(SUB.wake)SUB.wake();
  if(SUB.u){URL.revokeObjectURL(SUB.u);SUB.u=''}
  if(SUB.cur>=0)v.querySelectorAll('track').forEach(x=>x.remove());
  SUB={active:false,t:[],cur:-1,kind:'',C:null,sc:1e6,tok:SUB.tok,k:null,u:'',n:0,safe:0,ok:0,want:0,cues:[],extCues:[],wake:null};
  const b=$('#ccb');if(b)b.hidden=true;
  const sc=$('#scur');if(sc)sc.textContent='None in this file';
 };

 function subFeedNative(){
  if(!SUB.active||SUB.cur<0||!SUB.k||!SUB.ok||CE.on)return;
  const t=SUB.t[SUB.cur],tr=SUB.k.track;
  if(SUB.kind==='mkv'){
   const C=SUB.C,end=SUB.safe||0;
   for(;SUB.n<end;SUB.n++){
    const c=C[SUB.n];if(c.n!==t.n)continue;
    const x=formatMkvCue(t,c);if(!x)continue;
    const s=c.s*SUB.sc/1e9+sdel,d=(c.d==null?2000:c.d)*SUB.sc/1e9;
    try{tr.addCue(new VTTCue(s,s+Math.max(d,.2),x))}catch{}
   }
  }
 }

 function renderCanvasSubs(){
  const ov=document.getElementById('sov');if(!ov)return;
  let show=true;try{show=JSON.parse(localStorage.axionSub).on!==false}catch{}
  if(!show){ov.textContent='';return}
  const now=CE.curT-sdel;
  const active=[];
  if(SUB.cur===-2&&SUB.extCues.length){
   for(const c of SUB.extCues)if(now>=c.s&&now<=c.e)active.push(c.t);
  }else if(SUB.cur>=0){
   if(SUB.kind==='mkv'&&SUB.C){
    const t=SUB.t[SUB.cur],end=SUB.safe||SUB.C.length;
    for(let i=0;i<end;i++){
     const c=SUB.C[i];if(c.n!==t.n)continue;
     const s=c.s*SUB.sc/1e9,e=s+Math.max(((c.d==null?2000:c.d)*SUB.sc/1e9),.2);
     if(now>=s&&now<=e){const x=formatMkvCue(t,c);if(x)active.push(x)}
    }
   }else if(SUB.kind==='mp4'&&SUB.cues.length){
    for(const c of SUB.cues)if(now>=c.s&&now<=c.e)active.push(c.t);
   }
  }
  const key=active.join('\n---\n');
  if(ov._axKey===key)return;
  ov._axKey=key;ov.textContent='';
  for(const txt of active){
   const sp=document.createElement('span');
   if(/<[biuc]|<c\./i.test(txt)){
    const tmp=document.createElement('div');tmp.innerHTML=txt.replace(/<c\.([^>]+)>/g,'<span class="$1">').replace(/<\/c>/g,'</span>');
    sp.append(...tmp.childNodes);
   }else sp.textContent=txt;
   ov.append(sp);
  }
 }

 async function subUse(i){
  v.querySelectorAll('track').forEach(x=>x.remove());
  if(SUB.u){URL.revokeObjectURL(SUB.u);SUB.u=''}
  sdel=0;$('#sd').value=0;SUB.cur=i;SUB.cues=[];
  const ov=document.getElementById('sov');if(ov){ov._axKey='';ov.textContent=''}
  if(i<0){$('#scur').textContent='Off';return say('Subtitles off')}
  const t=SUB.t[i],lbl=subLab(t,i);
  $('#scur').textContent=lbl;

  if(SUB.kind==='mp4'){
   say('Loading subtitles: '+lbl,2000);
   const F=pl[pi];if(!F)return;
   const cues=await extractMp4Cues(F,t);
   if(SUB.cur!==i)return;
   SUB.cues=cues;
   if(!CE.on){
    const k=document.createElement('track');k.kind='subtitles';k.label=lbl;
    SUB.u=URL.createObjectURL(new Blob(['WEBVTT\n\n'],{type:'text/vtt'}));
    k.src=SUB.u;k.default=true;
    k.addEventListener('load',()=>{for(const c of cues)try{k.track.addCue(new VTTCue(c.s,c.e,c.t))}catch{}});
    v.append(k);k.track.mode='showing';
   }
   return say('Subtitles: '+lbl+' ('+cues.length+' lines)',2500);
  }

  SUB.want=1;SUB.n=0;SUB.ok=0;
  if(SUB.wake)SUB.wake();
  if(!CE.on){
   const k=document.createElement('track');k.kind='subtitles';k.label=lbl;
   SUB.u=URL.createObjectURL(new Blob(['WEBVTT\n\n'],{type:'text/vtt'}));
   k.src=SUB.u;k.default=true;SUB.k=k;
   k.addEventListener('load',()=>{if(SUB.k===k){SUB.ok=1;subFeedNative()}});
   v.append(k);k.track.mode='showing';
  }
  say('Subtitles: '+lbl,2500);
 }

 async function scanLocalSubs(F){
  subReset();
  if(!F)return;
  const my=++SUB.tok;
  const h=new Uint8Array(await F.slice(0,12).arrayBuffer());
  if(my!==SUB.tok)return;

  if(h[0]===0x1A&&h[1]===0x45&&h[2]===0xDF&&h[3]===0xA3){
   let head=null;
   const res=await readMkv(F,()=>my===SUB.tok&&!head,p=>{head=p},null,4<<20);
   if(my!==SUB.tok)return;
   const src=head||res;
   if(!src)return;
   const tracks=src.T.filter(x=>MKV_TXT.test(x.c||''));
   if(!tracks.length){
    if(src.T.length)say('Image subtitles (PGS/VobSub) cannot be shown as text',5000);
    return;
   }
   SUB={active:true,t:tracks,cur:-1,kind:'mkv',C:src.C,sc:src.sc,tok:my,k:null,u:'',n:0,safe:src.C.length,ok:0,want:0,cues:[],extCues:[],wake:null};
   const b=$('#ccb');if(b)b.hidden=false;
   $('#scur').textContent='Off · '+tracks.length+' tracks';
   say('Subtitles ready: '+tracks.map(subLab).join(', '),4500);
   if(!head)return;

   let idx=null;try{idx=await mkvCueIndex(F,head.segStart,head.cuesPos)}catch{}
   if(my!==SUB.tok)return;

   const seen=new Set(),jump=!!(idx&&idx.length),nap=ms=>new Promise(r=>setTimeout(r,ms));
   const posAt=t=>{if(!jump)return head.first;let a=head.first;const s=Math.max(0,t-4);for(const[c,q]of idx){if(c*head.sc/1e9<=s)a=head.segStart+q;else break}return a};
   let run=null,wakeFn=null;
   const onWake=()=>{if(wakeFn)wakeFn()};
   SUB.wake=onWake;
   v.addEventListener('seeked',onWake);

   const startRun=t=>{
    const r={stop:0,t0:t,t1:t,began:0,done:0};
    r.p=readMkv(F,()=>my===SUB.tok&&!r.stop,null,async tt=>{
     if(!r.began){r.began=1;r.t0=tt}
     r.t1=Math.max(r.t1,tt);
     if(my===SUB.tok){SUB.safe=head.C.length;subFeedNative()}
     while(my===SUB.tok&&!r.stop&&tt>nowTime()+120)await nap(400);
    },4<<20,{p:posAt(t),T:head.T,sc:head.sc,C:head.C,seen})
     .then(()=>{r.done=1;if(my===SUB.tok){SUB.safe=head.C.length;subFeedNative()}})
     .catch(()=>{r.done=1});
    return r;
   };

   try{
    while(my===SUB.tok){
     await new Promise(r=>{
      let done=false;
      const go=()=>{if(done)return;done=true;clearTimeout(tm);if(wakeFn===go)wakeFn=null;r()};
      const tm=setTimeout(go,450);
      wakeFn=go;
     });
     if(my!==SUB.tok)return;
     if(!SUB.want)continue;
     const now=nowTime();
     if(!run){run=startRun(now);continue}
     if(run.done){if(jump&&now<run.t0-1)run=startRun(now)}
     else if(jump&&(run.began?(now<run.t0-1||now>run.t1+8):Math.abs(now-run.t0)>10)){run.stop=1;run=startRun(now)}
     subFeedNative();
    }
   }finally{
    v.removeEventListener('seeked',onWake);
    if(SUB.wake===onWake)SUB.wake=null;
   }
   return;
  }

  if(String.fromCharCode(h[4],h[5],h[6],h[7])==='ftyp'){
   const tracks=await readMp4Subs(F).catch(()=>[]);
   if(my!==SUB.tok||!tracks.length)return;
   SUB={active:true,t:tracks,cur:-1,kind:'mp4',C:null,sc:1e6,tok:my,k:null,u:'',n:0,safe:0,ok:0,want:0,cues:[],extCues:[],wake:null};
   const b=$('#ccb');if(b)b.hidden=false;
   $('#scur').textContent='Off · '+tracks.length+' tracks';
   say('Embedded MP4 subtitles found: '+tracks.map(subLab).join(', '),4500);
  }
 }

 $('#sub')?.addEventListener('change',async e=>{
  if(!CE.on)return;
  const f=e.target.files&&e.target.files[0];if(!f)return;
  e.stopImmediatePropagation();
  try{
   const raw=window.axSubs?await window.axSubs.convertFile(f):{vtt:await f.text(),n:1,fmt:'vtt'};
   const cues=[],blocks=raw.vtt.replace(/\r/g,'').split(/\n{2,}/);
   const toS=s=>{const p=s.trim().replace(',','.').split(':').map(Number);return p.length===3?p[0]*3600+p[1]*60+p[2]:p[0]*60+p[1]};
   for(const b of blocks){
    const L=b.split('\n'),ti=L.findIndex(x=>x.includes('-->'));if(ti<0)continue;
    const [a,z]=L[ti].split('-->');const s=toS(a),en=toS(z.split(' ')[0]),t=L.slice(ti+1).join('\n').trim();
    if(isFinite(s)&&isFinite(en)&&t)cues.push({s,e:en,t});
   }
   SUB.extCues=cues;SUB.cur=-2;sdel=0;$('#sd').value=0;
   $('#scur').textContent=f.name;
   const b=$('#ccb');if(b)b.hidden=false;
   say('Subtitles added: '+f.name+' ('+cues.length+' lines)',3000);
  }catch(err){say('Subtitles: '+(err.message||err),5000)}
  e.target.value='';
 },true);

 /* ============================================================================
5. MODE B: UNIVERSAL CANVAS (HARDWARE WEBCODECS + DEDICATED OFFLINE HEVC.JS)
    ============================================================================ */
 function setClk(m0){
  CE.clkM0=m0;
  if(A&&A.web&&A.ctx){CE.clkAudio=true;CE.clkT0=A.ctx.currentTime}
  else{CE.clkAudio=false;CE.clkT0=performance.now()}
 }

 function ceClock(){
  if(CE.paused||CE.rebuf)return CE.curT;
  const dt=(CE.clkAudio&&A&&A.ctx)?(A.ctx.currentTime-CE.clkT0):((performance.now()-CE.clkT0)/1000);
  const t=CE.clkM0+Math.max(0,dt)*CE.rate;
  return CE.dur>0?Math.min(CE.dur,t):Math.max(0,t);
 }

 function ceDrawSample(smp){
  const ctx=get2d();if(!ctx||!cv)return;
  if(typeof smp.draw==='function')smp.draw(ctx,0,0,cv.width,cv.height);
  else if(typeof smp.toVideoFrame==='function'){const vf=smp.toVideoFrame();ctx.drawImage(vf,0,0,cv.width,cv.height);vf.close()}
  else if(smp.canvas)ctx.drawImage(smp.canvas,0,0,cv.width,cv.height);
 }

 function ceSyncUI(){
  if(!CE.on)return;
  $('#pp').innerHTML=CE.paused?PL:PA;
  st.classList.toggle('paused',CE.paused);
  const m=CE.muted||!CE.vol;
  $('#mt').innerHTML=m?I.off:I.on;
  $('#vol').value=m?0:CE.vol;
  paint(CE.curT,CE.dur,true);
 }

 async function ceRunVideo(startT){
  const gen=++CE.gen;
  if(CE.sw){
   CE.rebuf=true;
   el.spin.hidden=false;
   if(A&&A.web)aStop();
   await CE.sw.start(startT,CE.paused?1:10);
   if(gen!==CE.gen||!CE.on)return;
   CE.rebuf=false;
   CE.sw.draw(cv,CE.curT,true);
   el.spin.hidden=true;
   ceSyncUI();
   if(!CE.paused){
    setClk(CE.curT);
    if(A&&A.web)aGo();
    if(!CE.raf)CE.raf=requestAnimationFrame(ceTick);
   }
   return;
  }
  if(!CE.vs)return;
  let drewFirst=false;
  try{
   const iter=CE.vs.samples?CE.vs.samples(startT):CE.vs.canvases(startT);
   for await(const smp of iter){
    if(gen!==CE.gen){smp.close&&smp.close();return}
    const ts=smp.timestamp||0;
    CE.total++;
    if(!drewFirst){
     ceDrawSample(smp);
     smp.close&&smp.close();
     drewFirst=true;
     el.spin.hidden=true;
     ceSyncUI();
     if(CE.paused)return;
     continue;
    }
    while(gen===CE.gen&&CE.paused)await new Promise(r=>setTimeout(r,60));
    if(gen!==CE.gen){smp.close&&smp.close();return}
    let diff=ts-ceClock();
    if(diff<-0.12){CE.dropped++;smp.close&&smp.close();continue}
    while(gen===CE.gen&&!CE.paused&&(diff=ts-ceClock())>0.012){
     await new Promise(r=>setTimeout(r,Math.min(40,Math.max(4,diff*500))));
    }
    if(gen!==CE.gen){smp.close&&smp.close();return}
    ceDrawSample(smp);
    smp.close&&smp.close();
   }
  }catch(e){
   if(gen===CE.gen)console.warn('[Axion Engine] video loop:',e);
  }
 }

 async function ceAutoRebuffer(){
  if(!CE.on||!CE.sw||CE.rebuf||CE.paused)return;
  const gen=CE.gen;
  CE.rebuf=true;
  CE.curT=ceClock();
  if(A&&A.web)aStop();
  el.spin.hidden=false;
  await CE.sw.waitFrames(8,2200);
  if(gen!==CE.gen||!CE.on)return;
  CE.rebuf=false;
  el.spin.hidden=true;
  ceSyncUI();
  if(!CE.paused){
   setClk(CE.curT);
   if(A&&A.web)aGo();
   if(!CE.raf)CE.raf=requestAnimationFrame(ceTick);
  }
 }

 function ceTick(){
  CE.raf=0;if(!CE.on)return;
  if(!CE.paused&&!CE.rebuf){
   CE.curT=ceClock();
   if(CE.dur>0&&CE.curT>=CE.dur-0.05){
    if(S.loop){ceSeek(0,false);return}
    cePause();
    if(pl.length>1)playIdx(pi+1);
    return;
   }
  }
  if(CE.sw&&!CE.rebuf){
   const r=CE.sw.draw(cv,CE.curT,CE.paused);
   CE.dropped+=r.dropped;
   if(r.needBuffer){ceAutoRebuffer();return}
  }
  if(!st.classList.contains('scrub'))paint(CE.curT,CE.dur,false);
  renderCanvasSubs();
  if(!CE.paused&&!CE.rebuf)CE.raf=requestAnimationFrame(ceTick);
 }

 function cePlay(){
  if(!CE.on)return;
  clearTimeout(CE.seekTm);
  CE.paused=false;
  if(CE.sw)CE.sw.setPaused(false);
  ceSyncUI();
  if(CE.sw){
   if(!CE.sw.hasFirst()){ceRunVideo(CE.curT);return}
   if(!CE.rebuf){setClk(CE.curT);if(A&&A.web)aGo();if(!CE.raf)CE.raf=requestAnimationFrame(ceTick)}
   return;
  }
  setClk(CE.curT);
  if(A&&A.web)aGo();
  ceRunVideo(CE.curT);
  if(!CE.raf)CE.raf=requestAnimationFrame(ceTick);
 }

 function cePause(){
  if(!CE.on)return;
  clearTimeout(CE.seekTm);
  CE.curT=ceClock();
  CE.paused=true;
  CE.rebuf=false;
  if(CE.sw)CE.sw.setPaused(true);
  else CE.gen++;
  if(A&&A.web)aStop();
  ceSyncUI();
 }

 function ceSeek(t,debounce){
  if(!CE.on)return;
  CE.curT=Math.max(0,Math.min(CE.dur||0,t));
  setClk(CE.curT);
  el.spin.hidden=false;
  paint(CE.curT,CE.dur,true);
  renderCanvasSubs();
  CE.gen++;
  CE.rebuf=false;
  if(A&&A.web)aStop();
  clearTimeout(CE.seekTm);
  const go=()=>{
   if(!CE.on)return;
   if(SUB.wake)SUB.wake();
   if(CE.sw){ceRunVideo(CE.curT);return}
   if(CE.paused){ceRunVideo(CE.curT)}
   else{setClk(CE.curT);if(A&&A.web)aGo();ceRunVideo(CE.curT)}
  };
  if(debounce)CE.seekTm=setTimeout(go,120);else go();
 }

 function ceStop(){
  if(!CE.on)return;
  clearTimeout(CE.seekTm);
  CE.on=false;CE.gen++;CE.rebuf=false;
  if(CE.raf){cancelAnimationFrame(CE.raf);CE.raf=0}
  if(CE.sw){CE.sw.destroy();CE.sw=null}
  aDrop();subReset();
  try{CE.inp&&CE.inp.dispose&&CE.inp.dispose()}catch{}
  CE.inp=CE.vt=CE.vs=CE.file=null;
  st.classList.remove('ax-adv-cv');
  if(cv){cv.remove();cv=null;ctx2d=null}
  v.style.visibility='';
  const ov=document.getElementById('sov');if(ov){ov._axKey='';ov.textContent=''}
 }

 async function startCanvasMode(F,startT=0,autoPlay=true){
  ceStop();
  el.spin.hidden=false;
  $('#err').hidden=true;st.classList.remove('failed');
  st.classList.add('has');el.empty.hidden=true;
  say('Opening with Offline Advanced Engine…',15000);
  try{
   const M=await loadMB();
   const inp=new M.Input({source:new M.BlobSource(F),formats:M.ALL_FORMATS});
   let dur=(isFinite(v.duration)&&v.duration>0)?v.duration:0;
   if(!dur)dur=await inp.computeDuration().catch(()=>0);
   const vt=inp.getPrimaryVideoTrack?await inp.getPrimaryVideoTrack():(await inp.getVideoTracks())[0];
   if(!vt)throw new Error('No playable video track found in this file');
   const canV=vt.canDecode?await vt.canDecode().catch(()=>false):true;
   const isHevc=/hevc|h265|hvc1|hev1/i.test(vt.codec||'');

   if(!canV&&!isHevc){
    throw new Error('This browser cannot decode '+(vt.codec||'this video codec').toUpperCase());
   }

   const vw=vt.displayWidth||vt.codedWidth||1280,vh=vt.displayHeight||vt.codedHeight||720;
   makeCanvas(vw,vh);
   v.style.visibility='hidden';
   st.classList.add('ax-adv-cv');
   st.classList.toggle('vert',vh>vw*1.1);

   /* Native <video> ko quietly clear karo taaki error/pause events UI na bigaadein */
   internalLoad=true;
   v.pause();v.removeAttribute('src');v.load();
   setTimeout(()=>{internalLoad=false;if(CE.on)ceSyncUI()},150);

   CE.on=true;CE.inp=inp;CE.vt=vt;CE.file=F;CE.dur=dur||0;CE.curT=Math.max(0,startT);
   CE.rate=+($('#sp')?.value||1);CE.vol=v.volume;CE.muted=v.muted;CE.paused=true;
   CE.dropped=0;CE.total=0;CE.vw=vw;CE.vh=vh;

   if(!canV&&isHevc){
    if(!window.axHevc)throw new Error('hevc.js not loaded — add <script src="/hevc.js" defer></script> to index.html');
    CE.sw=await window.axHevc.create(vt,M,{
     canvas:cv,
     onFrameCount:()=>{CE.total++},
     onFatal:(title,msg)=>{
      ceStop();el.spin.hidden=true;
      $('#eo').hidden=$('#ek').hidden=true;
      $('#et').textContent=title;$('#em').textContent=msg;
      $('#eh').textContent='Convert to H.264: ffmpeg -i in.mkv -c:v libx264 -c:a copy out.mkv';
      $('#err').hidden=false;st.classList.add('failed');
     }
    });
    $('#bd').textContent=(vh>=4320?'8K ':vh>=2160?'4K ':'')+vw+'×'+vh+' · '+(CE.sw.label||'SW HEVC');
   }else{
    get2d();
    CE.vs=M.VideoSampleSink?new M.VideoSampleSink(vt):new M.CanvasSink(vt);
    $('#bd').textContent=(vh>=4320?'8K ':vh>=2160?'4K ':'')+vw+'×'+vh+' · ADV';
   }

   await setupAudio(inp,M,false,true);
   scanLocalSubs(F);
   ceSyncUI();
   say((CE.sw?'Offline HEVC engine buffering…':'Advanced Engine active ('+(vt.codec||'video').toUpperCase()+')'),2500);
   if(autoPlay)cePlay();else{ceSyncUI();ceRunVideo(CE.curT)}
  }catch(e){
   ceStop();
   el.spin.hidden=true;
   $('#eo').hidden=$('#ek').hidden=true;
   $('#et').textContent='Advanced Engine could not play this file';
   $('#em').textContent=(e&&e.message)||'Unsupported container or video codec in this browser.';
   $('#eh').textContent='Try converting with: ffmpeg -i in.mkv -c:v libx264 -c:a aac out.mp4';
   $('#err').hidden=false;st.classList.add('failed');
  }
 }

 /* ============================================================================
6. MODE A: FAST-TRACK HOOKS
    ============================================================================ */
 async function onNativeMeta(){
  if(!window.axAdvOn||CE.on)return;
  const F=pl[pi];
  if(!/^blob:/.test(curUrl)||!F)return;
  scanLocalSubs(F);
  try{
   const M=await loadMB();
   const inp=new M.Input({source:new M.BlobSource(F),formats:M.ALL_FORMATS});
   if(!v.videoWidth){
    const vt=inp.getPrimaryVideoTrack?await inp.getPrimaryVideoTrack():(await inp.getVideoTracks())[0];
    if(vt){
     const canV=vt.canDecode?await vt.canDecode().catch(()=>false):false;
     const isHevc=/hevc|h265|hvc1|hev1/i.test(vt.codec||'');
     if(canV||isHevc){
      const t=v.currentTime||0,p=!v.paused||t<1;
      try{inp.dispose&&inp.dispose()}catch{}
      startCanvasMode(F,t,p);
      return;
     }
    }
   }
   await setupAudio(inp,M,true,false);
  }catch(e){console.warn('[Axion Engine] probe:',e)}
 }

 /* Native <video> ke late pause/emptied events ko Canvas UI overwrite karne se roko */
 ['pause','emptied','durationchange'].forEach(n=>v.addEventListener(n,()=>{
  if(CE.on)setTimeout(()=>{if(CE.on)ceSyncUI()},0);
 }));

 v.addEventListener('loadedmetadata',onNativeMeta);
 ['loadstart','emptied'].forEach(n=>v.addEventListener(n,()=>{
  if(internalLoad)return;
  clearTimeout(aSeekTm);
  if(CE.on)ceStop();
  else{aDrop();subReset()}
 }));

 const origOnErr=v.onerror;
 v.onerror=function(e){
  const F=pl[pi];
  if(internalLoad)return;
  if(/^blob:/.test(curUrl)&&F){
   if(window.axAdvOn){startCanvasMode(F,0,true);return}
   if(tryBtn)tryBtn.hidden=false;
  }else if(tryBtn){
   tryBtn.hidden=true;
  }
  return origOnErr&&origOnErr.call(this,e);
 };

 const ALWAYS_CANVAS=/\.(ts|m2ts|mts)$/i;
 const origPlayIdx=window.playIdx;
 if(typeof origPlayIdx==='function'){
  window.playIdx=function(i){
   if(tryBtn)tryBtn.hidden=true;
   const ret=origPlayIdx.apply(this,arguments);
   const F=pl[pi];
   if(window.axAdvOn&&F&&ALWAYS_CANVAS.test(F.name))startCanvasMode(F,0,true);
   return ret;
  };
 }

 /* ============================================================================
7. STAGE CAPTURE BRIDGE
    ============================================================================ */
 function openSubMenu(){
  el.set.hidden=true;
  el.qm.innerHTML='<div class="mh">Subtitles</div><button data-s="-1"'+(SUB.cur<0?' class="on"':'')+'>Off</button>'+
   SUB.t.map((t,i)=>'<button data-s="'+i+'"'+(i===SUB.cur?' class="on"':'')+'>'+esc(subLab(t,i))+'</button>').join('')+
   '<button data-s="add">+ Add subtitle file</button><button data-s="style">Subtitle style…</button>';
  el.qm.hidden=false;
 }

 st.addEventListener('click',e=>{
  if(window.axAdvOn&&(SUB.active||CE.on)){
   if(e.target.closest('#ccb,#sbt,#sbt2')){e.stopImmediatePropagation();openSubMenu();return}
   const sb=e.target.closest('#qm [data-s]');
   if(sb){
    e.stopImmediatePropagation();el.qm.hidden=true;
    const val=sb.dataset.s;
    if(val==='add')$('#sub').click();
    else if(val==='style')window.axSubStyle&&axSubStyle();
    else subUse(+val);
    return;
   }
  }
  if(!CE.on)return;
  if(e.target.closest('#pp')){e.stopImmediatePropagation();CE.paused?cePlay():cePause();return}
  if(e.target.closest('#bk')){e.stopImmediatePropagation();ceSeek(CE.curT-+S.step,true);return}
  if(e.target.closest('#fw')){e.stopImmediatePropagation();ceSeek(CE.curT+ +S.step,true);return}
  if(e.target.closest('#mt')){e.stopImmediatePropagation();CE.muted=!CE.muted;aGain();ceSyncUI();return}
  if(e.target.closest('#shot')){
   e.stopImmediatePropagation();
   const saveBlob=b=>{if(!b)return;const u=URL.createObjectURL(b),a=document.createElement('a');a.href=u;a.download='shot-'+fmt(CE.curT).replace(/:/g,'-')+'.png';a.click();setTimeout(()=>URL.revokeObjectURL(u),5000);say('Screenshot saved')};
   if(CE.sw&&CE.sw.snapshot)CE.sw.snapshot(saveBlob);
   else if(cv)cv.toBlob(saveBlob);
   return;
  }
  if(!e.target.closest('#ctl,#set,#qm,#empty,#stats,#err,#wb,#eg')){
   e.stopImmediatePropagation();
   CE.paused?cePlay():cePause();
  }
 },true);

 let cDrag=false;
 const cBarT=e=>{const r=el.bar.getBoundingClientRect();return Math.max(0,Math.min(1,(e.clientX-r.left)/r.width))*(CE.dur||0)};
 st.addEventListener('pointerdown',e=>{
  if(!CE.on||!e.target.closest('#bar'))return;
  e.stopImmediatePropagation();cDrag=true;st.classList.add('scrub');
  const t=cBarT(e);CE.curT=t;paint(t,CE.dur,true);
 },true);
 addEventListener('pointermove',e=>{
  if(!CE.on||!cDrag)return;
  e.stopImmediatePropagation();
  const t=cBarT(e);CE.curT=t;paint(t,CE.dur,true);
  el.tip.style.display='block';el.tip.classList.add('nov');el.pt.textContent=fmt(t);
 },true);
 const cEndDrag=e=>{
  if(!CE.on||!cDrag)return;
  cDrag=false;st.classList.remove('scrub');el.tip.style.display='none';
  ceSeek(cBarT(e),false);
 };
 addEventListener('pointerup',cEndDrag,true);
 addEventListener('pointercancel',cEndDrag,true);

 $('#vol')?.addEventListener('input',e=>{
  if(!CE.on)return;
  e.stopImmediatePropagation();CE.muted=false;CE.vol=+e.target.value;aGain();ceSyncUI();
 },true);
 $('#sp')?.addEventListener('change',e=>{
  if(!CE.on)return;
  e.stopImmediatePropagation();CE.rate=+e.target.value;
  if(!CE.paused&&!CE.rebuf){setClk(CE.curT);if(A&&A.web)aGo()}
  say(CE.rate+'x');
 },true);
 $('#sd')?.addEventListener('input',e=>{
  if(!CE.on)return;
  e.stopImmediatePropagation();sdel=+e.target.value;renderCanvasSubs();say('Subtitle delay '+sdel+'s');
 },true);

 addEventListener('keydown',e=>{
  if(!CE.on||e.ctrlKey||e.metaKey||e.altKey)return;
  if(/INPUT|TEXTAREA|SELECT/.test(e.target.tagName)&&e.target.type!=='range')return;
  const k=e.key;
  if(k===' '||k==='k'){e.preventDefault();e.stopImmediatePropagation();CE.paused?cePlay():cePause()}
  else if(k==='ArrowRight'){e.preventDefault();e.stopImmediatePropagation();ceSeek(CE.curT+5,true)}
  else if(k==='ArrowLeft'){e.preventDefault();e.stopImmediatePropagation();ceSeek(CE.curT-5,true)}
  else if(k==='l'){e.preventDefault();e.stopImmediatePropagation();ceSeek(CE.curT+ +S.step,true)}
  else if(k==='j'){e.preventDefault();e.stopImmediatePropagation();ceSeek(CE.curT-+S.step,true)}
  else if(k==='m'){e.preventDefault();e.stopImmediatePropagation();CE.muted=!CE.muted;aGain();ceSyncUI()}
  else if(k==='ArrowUp'){e.preventDefault();e.stopImmediatePropagation();CE.muted=false;CE.vol=Math.min(1,CE.vol+.05);aGain();ceSyncUI();say('Volume '+Math.round(CE.vol*100)+'%')}
  else if(k==='ArrowDown'){e.preventDefault();e.stopImmediatePropagation();CE.vol=Math.max(0,CE.vol-.05);aGain();ceSyncUI();say('Volume '+Math.round(CE.vol*100)+'%')}
  else if(k==='>'||k==='<'){e.preventDefault();e.stopImmediatePropagation();const i=Math.min(SP.length-1,Math.max(0,SP.indexOf(CE.rate)+(k==='>'?1:-1)));CE.rate=SP[i];$('#sp').value=CE.rate;if(!CE.paused&&!CE.rebuf&&A&&A.web)aGo();say(CE.rate+'x')}
  else if(k===','||k==='.'){e.preventDefault();e.stopImmediatePropagation();cePause();ceSeek(CE.curT+(k==='.'?1/30:-1/30),false)}
 },true);

 /* ============================================================================
8. LIVE TOGGLE SWITCH HANDLER + RESET HOOK
    ============================================================================ */
 function setEngine(on,fromError){
  window.axAdvOn=!!on;
  tg.checked=window.axAdvOn;
  try{localStorage.setItem(KEY,window.axAdvOn?'1':'0')}catch{}
  say('Advanced engine '+(window.axAdvOn?'ON':'OFF'),2500);

  const F=pl[pi];
  if(!F)return;
  if(window.axAdvOn){
   if(fromError||st.classList.contains('failed')||ALWAYS_CANVAS.test(F.name))startCanvasMode(F,0,true);
   else onNativeMeta();
  }else{
   const t=CE.on?CE.curT:(v.currentTime||0);
   const wasPlaying=!isPaused();
   ceStop();aDrop();subReset();
   const u=URL.createObjectURL(F);
   load(u,t,wasPlaying);
  }
 }

 tg.addEventListener('change',()=>setEngine(tg.checked,false));
 $('#rst')?.addEventListener('click',()=>{if(!window.axAdvOn)setEngine(true,false)});
}

document.readyState==='loading'?document.addEventListener('DOMContentLoaded',init):init();
})();