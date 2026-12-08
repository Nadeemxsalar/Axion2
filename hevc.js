/* Axion hevc.js v2: Smooth Offline HEVC Engine (Local /vendor/libde265.min.js).
   Smoothness fixes in v2:
   - Open-GOP fix: RASL frames are dropped ONLY at the first CRA after start/seek, never at mid-stream CRAs
     (old code dropped the leading B-frames at every keyframe = periodic micro-freeze on x265 open-GOP files)
   - Real decode-cost measurement (ms per packet) instead of per-frame timing that over-estimated cost
   - Single "late-frame" shedder in the worker: only non-ref frames that would arrive late anyway are shed,
     spread evenly (no bursts), and only from the highest temporal layer (always safe)
   - Memory-budgeted deeper buffer (time based cushion at start + adaptive re-buffer cushion after a stall)
   - Deferred decoder free + stale-callback guards on seek, no-WebGL fallback fix
   - Keeps: WebGL YUV420P (BT.709/601), HD Turbo, MessageChannel 0ms scheduler, Zero-GC recycling */
(()=>{
const DE265_URL=new URL('/vendor/libde265.min.js',location.href).href;
const GRACE_MS=650;      /* empty-queue grace before asking the player to re-buffer */
const BUF_MB=96;         /* decoded-frame buffer budget (override: opts.bufferMB) */

function toU8(desc){
 if(!desc)return new Uint8Array(0);
 if(desc instanceof Uint8Array)return desc;
 if(ArrayBuffer.isView(desc))return new Uint8Array(desc.buffer,desc.byteOffset,desc.byteLength);
 return new Uint8Array(desc);
}

function splitAnnexB(u){
 const nalus=[];
 const len=u.length;
 let i=0,start=-1;
 while(i+2<len){
  if(u[i]===0&&u[i+1]===0){
   let scLen=0;
   if(u[i+2]===1)scLen=3;
   else if(i+3<len&&u[i+2]===0&&u[i+3]===1)scLen=4;
   if(scLen){
    if(start>=0&&i>start)nalus.push(u.subarray(start,i));
    i+=scLen;start=i;continue;
   }
  }
  i++;
 }
 if(start>=0&&len>start)nalus.push(u.subarray(start,len));
 return nalus;
}

/* sps_max_sub_layers_minus1 = highest TemporalId in the stream (SPS payload byte 0, bits 3..1) */
function spsMaxTid(nalus){
 for(let i=0;i<nalus.length;i++){
  const n=nalus[i];
  if(n&&n.length>2&&((n[0]>>1)&0x3F)===33)return(n[2]>>1)&7;
 }
 return 0;
}

/* Convert MP4/MKV hvcC extradata to Annex-B VPS/SPS/PPS */
function parseHvcc(desc){
 const u=toU8(desc);
 if(u.length<23||(u[0]===0&&u[1]===0&&(u[2]===1||(u[2]===0&&u[3]===1)))){
  return{header:u,nalLenSize:4,profile:1,isHvcc:false,maxTid:u.length?spsMaxTid(splitAnnexB(u)):0};
 }
 const profile=u[1]&0x1F;
 const nalLenSize=(u[21]&3)+1;
 const numArrays=u[22];
 const parts=[];
 let p=23,total=0;
 for(let a=0;a<numArrays&&p+3<=u.length;a++){
  p++;
  const numNalus=(u[p]<<8)|u[p+1];p+=2;
  for(let n=0;n<numNalus&&p+2<=u.length;n++){
   const len=(u[p]<<8)|u[p+1];p+=2;
   if(p+len>u.length)break;
   parts.push(u.subarray(p,p+len));
   total+=4+len;
   p+=len;
  }
 }
 const header=new Uint8Array(total);
 let off=0;
 for(const part of parts){
  header[off]=0;header[off+1]=0;header[off+2]=0;header[off+3]=1;
  header.set(part,off+4);
  off+=4+part.length;
 }
 return{header,nalLenSize,profile,isHvcc:true,maxTid:spsMaxTid(parts)};
}

/* Extract NAL units safely from both HVCC length-prefixed & Annex-B packets */
function extractNalus(raw,nalLenSize,isHvcc){
 const u=toU8(raw);
 if(!u.length)return[];
 if(isHvcc){
  const parts=[];
  let p=0,ok=true;
  while(p+nalLenSize<=u.length){
   let len=0;
   for(let i=0;i<nalLenSize;i++)len=(len*256)+u[p+i];
   p+=nalLenSize;
   if(len===0){
    let restZero=true;
    for(let k=p;k<u.length;k++)if(u[k]!==0){restZero=false;break}
    if(restZero){p=u.length;break}
    ok=false;break;
   }
   if(len<0||p+len>u.length){ok=false;break}
   parts.push(u.subarray(p,p+len));
   p+=len;
  }
  if(ok&&parts.length){
   let tailZero=true;
   for(let k=p;k<u.length;k++)if(u[k]!==0){tailZero=false;break}
   if(tailZero)return parts;
  }
 }
 const ab=splitAnnexB(u);
 return ab.length?ab:[u];
}

/* Inspect HEVC NAL unit types for Open-GOP RASL, non-ref B-frames, temporal layer, param sets & filler */
function inspectPacket(nalus){
 let hasVcl=false,hasParam=false,isCra=false,isBla=false,isIrap=false;
 let allNonRef=true,allRasl=true,tid=0;
 const kept=[];
 const params=[];
 for(let i=0;i<nalus.length;i++){
  const n=nalus[i];
  if(!n||n.length<2)continue;
  const nt=(n[0]>>1)&0x3F;
  if(nt===38)continue; /* FD_NUT (Filler Data) — safe to drop */
  kept.push(n);
  if(nt===32||nt===33||nt===34){
   hasParam=true;
   params.push(n);
  }else if(nt<32){
   hasVcl=true;
   const t=(n[1]&7)-1;
   if(t>tid)tid=t;
   if(nt>=16&&nt<=21)isIrap=true;
   if(nt===21)isCra=true;
   if(nt>=16&&nt<=18)isBla=true;
   /* Strictly non-reference HEVC VCL NALUs: TRAIL_N(0), TSA_N(2), STSA_N(4), RADL_N(6), RASL_N(8) */
   if(nt!==0&&nt!==2&&nt!==4&&nt!==6&&nt!==8)allNonRef=false;
   if(nt!==8&&nt!==9)allRasl=false;
  }
 }
 return{
  kept,params,hasVcl,hasParam,isCra,isBla,isIrap,tid,
  skippableNonRef:hasVcl&&!hasParam&&allNonRef,
  onlyRasl:hasVcl&&!hasParam&&allRasl
 };
}

function packAnnexB(nalus){
 let total=0;
 for(let i=0;i<nalus.length;i++)total+=4+nalus[i].length;
 const out=new Uint8Array(total);
 let off=0;
 for(let i=0;i<nalus.length;i++){
  const part=nalus[i];
  out[off]=0;out[off+1]=0;out[off+2]=0;out[off+3]=1;
  out.set(part,off+4);
  off+=4+part.length;
 }
 return out;
}

/* ============================================================================
   WEBGL GPU YUV420P -> RGB RENDERER (BT.709 HD / BT.601 SD + texSubImage2D)
   ============================================================================ */
function createWebGLRenderer(cv){
 const gl=cv.getContext('webgl',{
  alpha:false,antialias:false,depth:false,stencil:false,
  preserveDrawingBuffer:true,powerPreference:'high-performance'
 });
 if(!gl)return null;

 const vsSrc=`
  attribute vec2 a_pos;
  varying vec2 v_uv;
  void main(){
   v_uv=vec2((a_pos.x+1.0)*0.5,(1.0-a_pos.y)*0.5);
   gl_Position=vec4(a_pos,0.0,1.0);
  }`;
 const fsSrc=`
  precision mediump float;
  varying vec2 v_uv;
  uniform sampler2D u_y,u_u,u_v;
  uniform float u_hd;
  void main(){
   float y=(texture2D(u_y,v_uv).r-0.0627451)*1.16438356;
   float u=texture2D(u_u,v_uv).r-0.5;
   float v=texture2D(u_v,v_uv).r-0.5;
   vec3 rgb601=vec3(
    y+1.59602678*v,
    y-0.39176229*u-0.81296765*v,
    y+2.01723214*u
   );
   vec3 rgb709=vec3(
    y+1.79274107*v,
    y-0.21324861*u-0.53290933*v,
    y+2.11240179*u
   );
   gl_FragColor=vec4(mix(rgb601,rgb709,u_hd),1.0);
  }`;

 let prog=null,buf=null,texY=null,texU=null,texV=null,uHdLoc=null;
 let lw=0,lh=0,lcw=0,lch=0,lost=false;

 function setup(){
  const compile=(type,src)=>{
   const s=gl.createShader(type);
   gl.shaderSource(s,src);gl.compileShader(s);
   if(!gl.getShaderParameter(s,gl.COMPILE_STATUS)){gl.deleteShader(s);return null}
   return s;
  };
  const vs=compile(gl.VERTEX_SHADER,vsSrc),fs=compile(gl.FRAGMENT_SHADER,fsSrc);
  if(!vs||!fs)return false;
  prog=gl.createProgram();
  gl.attachShader(prog,vs);gl.attachShader(prog,fs);gl.linkProgram(prog);
  gl.deleteShader(vs);gl.deleteShader(fs);
  if(!gl.getProgramParameter(prog,gl.LINK_STATUS))return false;
  gl.useProgram(prog);

  buf=gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER,buf);
  gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1, 1,-1, -1,1, 1,1]),gl.STATIC_DRAW);
  const loc=gl.getAttribLocation(prog,'a_pos');
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc,2,gl.FLOAT,false,0,0);

  const mkTex=unit=>{
   const t=gl.createTexture();
   gl.activeTexture(gl.TEXTURE0+unit);
   gl.bindTexture(gl.TEXTURE_2D,t);
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
   return t;
  };
  texY=mkTex(0);texU=mkTex(1);texV=mkTex(2);
  gl.uniform1i(gl.getUniformLocation(prog,'u_y'),0);
  gl.uniform1i(gl.getUniformLocation(prog,'u_u'),1);
  gl.uniform1i(gl.getUniformLocation(prog,'u_v'),2);
  uHdLoc=gl.getUniformLocation(prog,'u_hd');
  gl.pixelStorei(gl.UNPACK_ALIGNMENT,1);
  lw=0;lh=0;lcw=0;lch=0;
  return true;
 }

 if(!setup())return null;

 const onLost=e=>{e.preventDefault();lost=true};
 const onRestored=()=>{lost=false;setup()};
 cv.addEventListener('webglcontextlost',onLost,false);
 cv.addEventListener('webglcontextrestored',onRestored,false);

 return{
  drawYUV(w,h,cw,ch,y,u,v){
   if(lost||gl.isContextLost())return false;
   const resized=lw!==w||lh!==h||lcw!==cw||lch!==ch;
   if(cv.width!==w||cv.height!==h){cv.width=w;cv.height=h}
   if(resized){
    gl.viewport(0,0,w,h);
    if(uHdLoc)gl.uniform1f(uHdLoc,(h>=720||w>=1280)?1.0:0.0);
    gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,texY);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.LUMINANCE,w,h,0,gl.LUMINANCE,gl.UNSIGNED_BYTE,y);
    gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,texU);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.LUMINANCE,cw,ch,0,gl.LUMINANCE,gl.UNSIGNED_BYTE,u);
    gl.activeTexture(gl.TEXTURE2);gl.bindTexture(gl.TEXTURE_2D,texV);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.LUMINANCE,cw,ch,0,gl.LUMINANCE,gl.UNSIGNED_BYTE,v);
    lw=w;lh=h;lcw=cw;lch=ch;
   }else{
    gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,texY);
    gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,w,h,gl.LUMINANCE,gl.UNSIGNED_BYTE,y);
    gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,texU);
    gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,cw,ch,gl.LUMINANCE,gl.UNSIGNED_BYTE,u);
    gl.activeTexture(gl.TEXTURE2);gl.bindTexture(gl.TEXTURE_2D,texV);
    gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,cw,ch,gl.LUMINANCE,gl.UNSIGNED_BYTE,v);
   }
   gl.drawArrays(gl.TRIANGLE_STRIP,0,4);
   return true;
  },
  destroy(){
   cv.removeEventListener('webglcontextlost',onLost,false);
   cv.removeEventListener('webglcontextrestored',onRestored,false);
   try{
    if(texY)gl.deleteTexture(texY);
    if(texU)gl.deleteTexture(texU);
    if(texV)gl.deleteTexture(texV);
    if(buf)gl.deleteBuffer(buf);
    if(prog)gl.deleteProgram(prog);
   }catch{}
  }
 };
}

/* ============================================================================
   OFFLINE WORKER: 0ms Scheduler + Packet Batching + Late-Frame Shedder
   (NOTE: this source lives inside a template string: no backticks / dollar-brace / backslashes below)
   ============================================================================ */
function makeWorkerSrc(libUrl,allowYuv,autoTurbo){
 return `
var window=self;
/* Bypass Chrome's 4ms nested setTimeout clamp inside libde265 */
(function(){
 if(typeof MessageChannel==='undefined')return;
 const origSet=self.setTimeout.bind(self),origClr=self.clearTimeout.bind(self);
 const mc=new MessageChannel(),tasks=new Map();
 let nextId=1000000;
 mc.port1.onmessage=function(ev){
  const id=ev.data,fn=tasks.get(id);
  if(fn){tasks.delete(id);fn()}
 };
 self.setTimeout=function(fn,ms){
  if((!ms||ms<=0)&&typeof fn==='function'&&arguments.length<=2){
   nextId=(nextId>=2147483000)?1000000:(nextId+1);
   tasks.set(nextId,fn);
   mc.port2.postMessage(nextId);
   return nextId;
  }
  return origSet.apply(self,arguments);
 };
 self.clearTimeout=function(id){
  if(tasks.has(id)){tasks.delete(id);return}
  origClr(id);
 };
})();

try{importScripts(${JSON.stringify(libUrl)})}catch(e){
 self.postMessage({t:'fatal',msg:'Missing /vendor/libde265.min.js'});
}
const HAS_BMP=typeof createImageBitmap==='function'&&typeof ImageData==='function';
const ALLOW_YUV=${allowYuv?'true':'false'};
const AUTO_TURBO=${autoTurbo?'true':'false'};
const BMP_POOL_SZ=8,YUV_POOL_MAX=12,BATCH_MAX=3,REORDER_PKTS=2;
let dec=null,headerBuf=null,ptsQ=[],inQ=[],busy=false,curGen=0,lastOutTs=-1,targetT=0;
let frameDur=1/24,bmpPool=[],bmpW=0,bmpH=0,bmpIdx=0;
let yuvPool=[],yuvW=0,yuvH=0;
let stridePtr=0,canRawYuv=false;
let turbo=AUTO_TURBO,slowStreak=0,perPktMs=0,batchesSeen=0,lastDecStart=0,isSlow=false,lastPerfPost=0;
let syncT=0,syncAt=0,syncPaused=false,syncDrewFirst=false;
let consecPktSkip=0,consecDispSkip=0,shedCount=0;

function checkRawYuv(){
 if(!ALLOW_YUV||typeof libde265==='undefined')return false;
 const fn=libde265.de265_get_image_plane||libde265._de265_get_image_plane;
 const modObj=libde265.Module||libde265;
 const heap=modObj.HEAPU8||(typeof HEAPU8!=='undefined'?HEAPU8:null);
 const alloc=modObj._malloc||(typeof _malloc==='function'?_malloc:null);
 const i32=modObj.HEAP32||(typeof HEAP32!=='undefined'?HEAP32:null);
 if(fn&&heap&&alloc&&i32){
  try{stridePtr=alloc(8);return true}catch{}
 }
 return false;
}

function getYuvSlot(w,h,cw,ch){
 if(yuvW!==w||yuvH!==h){yuvW=w;yuvH=h;yuvPool.length=0}
 const ySz=w*h,cSz=cw*ch;
 while(yuvPool.length){
  const slot=yuvPool.pop();
  if(slot.y.byteLength===ySz&&slot.u.byteLength===cSz&&slot.v.byteLength===cSz){
   return{y:new Uint8Array(slot.y),u:new Uint8Array(slot.u),v:new Uint8Array(slot.v)};
  }
 }
 return{y:new Uint8Array(ySz),u:new Uint8Array(cSz),v:new Uint8Array(cSz)};
}

function fillPlane(heap,ptr,stride,w,h,out){
 if(stride===w){
  out.set(heap.subarray(ptr,ptr+w*h));
 }else{
  for(let r=0;r<h;r++)out.set(heap.subarray(ptr+r*stride,ptr+r*stride+w),r*w);
 }
}

function extractYuv(img,w,h){
 if(!canRawYuv||!img||!img.img)return null;
 try{
  const fn=libde265.de265_get_image_plane||libde265._de265_get_image_plane;
  const modObj=libde265.Module||libde265;
  const heap=modObj.HEAPU8||HEAPU8;
  const i32=modObj.HEAP32||HEAP32;
  const cw=(w+1)>>1,ch=(h+1)>>1;
  const pY=fn(img.img,0,stridePtr),sY=i32[stridePtr>>2];
  const pU=fn(img.img,1,stridePtr),sU=i32[stridePtr>>2];
  const pV=fn(img.img,2,stridePtr),sV=i32[stridePtr>>2];
  if(!pY||!pU||!pV||sY<w||sU<cw||sV<cw)return null;
  const slot=getYuvSlot(w,h,cw,ch);
  fillPlane(heap,pY,sY,w,h,slot.y);
  fillPlane(heap,pU,sU,cw,ch,slot.u);
  fillPlane(heap,pV,sV,cw,ch,slot.v);
  return{w,h,cw,ch,y:slot.y,u:slot.u,v:slot.v};
 }catch{canRawYuv=false;return null}
}

function getImgData(w,h){
 if(bmpW!==w||bmpH!==h){
  bmpW=w;bmpH=h;bmpIdx=0;bmpPool=[];
  for(let i=0;i<BMP_POOL_SZ;i++)bmpPool.push(new ImageData(w,h));
 }
 const d=bmpPool[bmpIdx];
 bmpIdx=(bmpIdx+1)%BMP_POOL_SZ;
 return d;
}

/* Playhead estimate: last sync from the player, extrapolated (max 0.5s) between syncs */
function playhead(){
 if(syncPaused)return syncT;
 const el=(performance.now()-syncAt)/1000;
 return syncT+(el>0.5?0.5:el);
}

/* >0 means: if we decode this picture now it comes out AFTER its display time (= would be shown late/dropped) */
function lateBy(ts,pushed){
 if(!syncDrewFirst||syncPaused||perPktMs<=0)return -1;
 return playhead()+((pushed+1+REORDER_PKTS)*perPktMs)/1000+0.03-ts;
}

function nextPts(){
 if(ptsQ.length){
  ptsQ.sort((a,b)=>a-b);
  let ts=ptsQ.shift();
  if(lastOutTs>=0){
   const d=ts-lastOutTs;
   /* learn frame duration from display-order output (ignore gaps caused by shed frames) */
   if(d>0.004&&d<frameDur*1.5)frameDur=frameDur*0.85+d*0.15;
   if(ts<=lastOutTs)ts=lastOutTs+Math.min(frameDur,0.005);
  }
  lastOutTs=ts;
  return ts;
 }
 lastOutTs=lastOutTs<0?targetT:lastOutTs+frameDur;
 return lastOutTs;
}

function applyTurbo(on){
 if(!dec)return;
 try{if(typeof dec.disable_filters==='function')dec.disable_filters(!!on)}catch{}
}

/* n = number of packets actually decoded in the batch that just finished */
function updatePerf(n){
 if(!lastDecStart||n<=0)return;
 const now=performance.now();
 const per=(now-lastDecStart)/n;
 perPktMs=perPktMs?perPktMs*0.8+per*0.2:per;
 batchesSeen++;
 const budget=frameDur*1000;
 const slowNow=isSlow?perPktMs>budget*0.65:perPktMs>budget*0.85;
 const changed=slowNow!==isSlow;
 isSlow=slowNow;
 /* turbo only after warm-up (first batches include JIT/alloc cost) and a sustained slow streak */
 if(!turbo&&dec&&batchesSeen>=5){
  if(slowNow){
   if(++slowStreak>=5){
    turbo=true;
    applyTurbo(true);
    self.postMessage({t:'turbo',on:true});
   }
  }else slowStreak=0;
 }
 if(changed||now-lastPerfPost>500){
  lastPerfPost=now;
  self.postMessage({t:'perf',slow:isSlow,ms:perPktMs,shed:shedCount});
 }
}

function makeDec(oldWasBusy){
 const old=dec;
 const d=new libde265.Decoder();
 dec=d;
 /* If the old decoder still has a decode() chain running, free it when that chain ends (see pump) */
 if(old&&!oldWasBusy){try{old.free()}catch{}}
 if(turbo)applyTurbo(true);
 d.set_image_callback(function(img){
  if(dec!==d){try{img.free()}catch{}return}   /* stale frame from a decoder replaced by a seek */
  const ts=nextPts();

  /* Skip seek pre-roll frames before target timestamp */
  if(targetT>0&&ts<targetT-0.08){
   try{img.free()}catch{}
   return;
  }

  /* Skip display work for frames that are hopelessly late (>200ms), never two in a row */
  if(syncDrewFirst&&!syncPaused&&ts<playhead()-0.20&&consecDispSkip<1){
   consecDispSkip++;
   try{img.free()}catch{}
   return;
  }
  consecDispSkip=0;

  const w=img.get_width(),h=img.get_height(),fGen=curGen;

  /* Fast Path: Raw YUV420P transfer to GPU WebGL shader (Zero-GC recycled buffers) */
  const yuv=extractYuv(img,w,h);
  if(yuv){
   try{img.free()}catch{}
   self.postMessage(
    {t:'frame',kind:'yuv',gen:fGen,w:w,h:h,cw:yuv.cw,ch:yuv.ch,ts:ts,y:yuv.y.buffer,u:yuv.u.buffer,v:yuv.v.buffer},
    [yuv.y.buffer,yuv.u.buffer,yuv.v.buffer]
   );
   return;
  }

  /* Fallback Path: ImageBitmap GPU upload */
  if(HAS_BMP){
   const out=getImgData(w,h);
   img.display(out,function(dd){
    createImageBitmap(dd).then(function(bmp){
     if(fGen!==curGen){bmp.close();return}
     self.postMessage({t:'frame',kind:'bmp',gen:fGen,w:w,h:h,ts:ts,bmp:bmp},[bmp]);
    },function(){});
   });
  }else{
   const out={width:w,height:h,data:new Uint8ClampedArray(w*h*4)};
   img.display(out,function(dd){
    self.postMessage({t:'frame',kind:'rgba',gen:fGen,w:w,h:h,ts:ts,buf:dd.data.buffer},[dd.data.buffer]);
   });
  }
  try{img.free()}catch{}
 });
 if(headerBuf&&headerBuf.length)d.push_data(headerBuf);
}

function pump(){
 if(busy||!dec||!inQ.length)return;
 busy=true;

 /* Batch up to BATCH_MAX packets per decode() cycle to cut Emscripten call overhead */
 let batchAck=0,pushed=0,batchGen=curGen,didFlush=false;
 while(inQ.length&&batchAck<BATCH_MAX){
  const item=inQ.shift();
  if(item.gen!==curGen)continue;
  batchGen=item.gen;
  if(item.flush){
   didFlush=true;
   batchAck++;
   break;
  }
  /* Late-frame shedding: only a non-ref picture that would come out after its display time is dropped.
     The deeper the lag, the more consecutive drops are allowed (1 / 2 / 3), so drops are spread evenly. */
  if(item.nonRef){
   const late=lateBy(item.ts,pushed);
   if(late>0){
    const cap=late>0.30?3:(late>0.12?2:1);
    if(consecPktSkip<cap){
     consecPktSkip++;
     shedCount++;
     batchAck++;
     continue;
    }
   }
  }
  consecPktSkip=0;
  if(item.dur>0.008&&item.dur<0.12)frameDur=frameDur*0.8+item.dur*0.2;
  ptsQ.push(item.ts);
  try{dec.push_data(item.data)}catch{}
  pushed++;
  batchAck++;
 }

 if(!batchAck){
  busy=false;
  if(inQ.length)pump();
  return;
 }

 /* Whole batch was shed: nothing to decode, just ack */
 if(!pushed&&!didFlush){
  busy=false;
  self.postMessage({t:'ack',gen:batchGen,n:batchAck,err:0,msg:''});
  if(inQ.length)pump();
  return;
 }

 const myDec=dec;
 try{
  if(didFlush){try{myDec.flush()}catch{}}
  lastDecStart=performance.now();
  myDec.decode(function(err){
   if(myDec!==dec){
    /* decoder was replaced by a seek while this chain ran: now it is safe to free it */
    setTimeout(function(){try{myDec.free()}catch{}},0);
    return;
   }
   busy=false;
   updatePerf(pushed);
   const ok=err===0||err===libde265.DE265_OK||err===libde265.DE265_ERROR_WAITING_FOR_INPUT_DATA||err===libde265.DE265_ERROR_IMAGE_BUFFER_FULL||err===13||err===23;
   self.postMessage({t:'ack',gen:batchGen,n:batchAck,err:ok?0:err,msg:!ok&&libde265.de265_get_error_text?libde265.de265_get_error_text(err):''});
   if(inQ.length)pump();
  });
 }catch(e){
  busy=false;
  self.postMessage({t:'ack',gen:batchGen,n:batchAck,err:-1,msg:String(e&&e.message||e)});
  if(inQ.length)pump();
 }
}

self.onmessage=function(e){
 const m=e.data;
 if(m.t==='init'){
  curGen=m.gen||0;
  headerBuf=m.header?new Uint8Array(m.header):null;
  ptsQ=[];inQ=[];busy=false;lastOutTs=-1;targetT=0;
  turbo=AUTO_TURBO;slowStreak=0;perPktMs=0;batchesSeen=0;isSlow=false;shedCount=0;
  syncT=0;syncAt=performance.now();syncPaused=false;syncDrewFirst=false;
  consecPktSkip=0;consecDispSkip=0;
  try{
   if(typeof libde265==='undefined')throw new Error('libde265 failed to load from /vendor/');
   canRawYuv=checkRawYuv();
   makeDec(false);
   self.postMessage({t:'ready',yuv:canRawYuv,turbo:turbo});
  }catch(err){self.postMessage({t:'fatal',msg:String(err&&err.message||err)})}
 }else if(m.t==='sync'){
  syncT=m.curT||0;
  syncAt=performance.now();
  syncPaused=!!m.paused;
  syncDrewFirst=!!m.drewFirst;
 }else if(m.t==='hdr'){
  if(m.header&&m.header.byteLength)headerBuf=new Uint8Array(m.header);
 }else if(m.t==='yuv'){
  canRawYuv=canRawYuv&&!!m.on;
 }else if(m.t==='reset'){
  const wasBusy=busy;
  curGen=m.gen||0;
  ptsQ=[];inQ=[];busy=false;lastOutTs=-1;targetT=m.startT||0;
  syncT=targetT;syncAt=performance.now();syncDrewFirst=false;
  consecPktSkip=0;consecDispSkip=0;
  try{makeDec(wasBusy)}catch{}
 }else if(m.t==='pkt'){
  if(m.gen!==curGen)return;
  inQ.push({gen:m.gen,ts:m.ts,dur:m.dur||0,nonRef:!!m.nonRef,data:new Uint8Array(m.data)});
  pump();
 }else if(m.t==='flush'){
  if(m.gen!==curGen)return;
  inQ.push({gen:m.gen,flush:true});
  pump();
 }else if(m.t==='recycle'){
  if(yuvPool.length<YUV_POOL_MAX&&m.y&&m.u&&m.v){
   yuvPool.push({y:m.y,u:m.u,v:m.v});
  }
 }
};
`;
}

async function create(vt,M,opts={}){
 if(!M.EncodedPacketSink)throw new Error('EncodedPacketSink unavailable');
 const cfg=vt.getDecoderConfig?await vt.getDecoderConfig().catch(()=>null):null;
 const info=parseHvcc(cfg&&cfg.description);
 const cv=opts.canvas||null;
 const codedW=vt.displayWidth||vt.codedWidth||1280;
 const codedH=vt.displayHeight||vt.codedHeight||720;
 const isHd=(codedW>=1280||codedH>=720);

 let glRen=null,ctx2d=null;
 const blob=new Blob([makeWorkerSrc(DE265_URL,!!cv,isHd)],{type:'text/javascript'});
 const wUrl=URL.createObjectURL(blob);
 const w=new Worker(wUrl);

 const initRes=await new Promise((res,rej)=>{
  const tm=setTimeout(()=>rej(new Error('HEVC offline worker timeout')),12000);
  w.onmessage=e=>{
   const m=e.data;
   if(m.t==='ready'){clearTimeout(tm);res(m)}
   else if(m.t==='fatal'){clearTimeout(tm);rej(new Error(m.msg||'HEVC worker failed'))}
  };
  w.onerror=err=>{clearTimeout(tm);rej(new Error((err&&err.message)||'HEVC worker error'))};
  const hdr=info.header.slice();
  w.postMessage({t:'init',gen:0,header:hdr.buffer},[hdr.buffer]);
 });
 w.onerror=err=>console.warn('[Axion HEVC] worker:',err&&err.message);

 if(initRes.yuv&&cv)glRen=createWebGLRenderer(cv);
 if(!glRen&&cv){
  ctx2d=cv.getContext('2d',{alpha:false,desynchronized:true});
  if(ctx2d){ctx2d.imageSmoothingEnabled=true;ctx2d.imageSmoothingQuality='low'}
 }
 /* No WebGL: tell the worker to send RGBA/ImageBitmap frames instead of raw YUV (YUV could not be drawn) */
 if(!glRen&&initRes.yuv)w.postMessage({t:'yuv',on:false});

 const pktSink=new M.EncodedPacketSink(vt);

 /* Decoded-frame buffer sized by memory budget (YUV420 = 1.5 B/px, RGBA/bitmap = 4 B/px) */
 const bytesPerFrame=codedW*codedH*(glRen?1.5:4);
 const budget=((opts.bufferMB>0)?opts.bufferMB:BUF_MB)*1e6;
 const MAX_Q=Math.max(14,Math.min(56,Math.floor(budget/bytesPerFrame)));
 const MAX_INFLIGHT=16;

 let gen=0,q=[],inFlight=0,errs=0,eof=false,destroyed=false,paused=false,drewFirst=false;
 let hasHeader=info.header.length>0,lastCurT=0,turboOn=!!initRes.turbo,workerSlow=false;
 let workerMs=0,workerShed=0;
 let emptySince=0,lastSyncMs=0,stallFlag=false,stalls=0,cushion=0,lastStallAt=0;
 let maxTid=info.maxTid||0,wantFrames=0;
 let feedWake=null,bufWaiters=[];

 const sendSync=(force)=>{
  if(destroyed)return;
  const now=performance.now();
  if(!force&&now-lastSyncMs<60)return;
  lastSyncMs=now;
  try{w.postMessage({t:'sync',curT:lastCurT,qLen:q.length,paused,drewFirst})}catch{}
 };

 const recycleFr=f=>{
  if(!f)return;
  if(f.bmp){try{f.bmp.close()}catch{}}
  if(f.kind==='yuv'&&!destroyed&&f.y&&f.u&&f.v&&f.y.byteLength&&f.u.byteLength&&f.v.byteLength){
   try{w.postMessage({t:'recycle',y:f.y,u:f.u,v:f.v},[f.y,f.u,f.v])}catch{}
  }
 };
 const clearQ=()=>{while(q.length)recycleFr(q.shift())};
 const wakeFeed=()=>{if(feedWake){const fn=feedWake;feedWake=null;fn()}};
 /* seconds of decoded video currently buffered (clock-independent span of the queue) */
 const spanSec=()=>q.length>1?q[q.length-1].ts-q[0].ts:0;
 /* time cushion for start / re-buffer: grows after each stall, relaxes after 30s of smooth playback */
 const cushionSec=()=>0.7+0.25*cushion;
 const recalcWant=()=>{wantFrames=0;for(const bw of bufWaiters)if(bw.min>wantFrames)wantFrames=bw.min};
 const notifyBuf=()=>{
  if(!bufWaiters.length)return;
  for(const bw of bufWaiters.slice()){
   if(destroyed||bw.gen!==gen||eof||bw.ok())bw.res();
  }
 };

 w.onmessage=e=>{
  const m=e.data;
  if(destroyed){recycleFr(m);return}
  if(m.t==='turbo'){turboOn=!!m.on;return}
  if(m.t==='perf'){workerSlow=!!m.slow;workerMs=m.ms||0;workerShed=m.shed||0;return}
  if(m.gen!==gen){recycleFr(m);return}
  if(m.t==='frame'){
   q.push(m);
   emptySince=0;stallFlag=false;
   if(opts.onFrameCount)opts.onFrameCount();
   notifyBuf();
  }else if(m.t==='ack'){
   inFlight=Math.max(0,inFlight-(m.n||1));
   wakeFeed();
   if(m.err){
    errs++;
    if(!drewFirst&&errs>22&&opts.onFatal){
     const is10=info.profile===2;
     opts.onFatal(
      is10?'10-bit HEVC (Main 10) not supported in JS software mode':'Software HEVC could not decode this stream',
      is10?'This MKV uses 10-bit x265 (Main 10). Offline libde265 supports 8-bit HEVC.':'Unsupported HEVC profile ('+(m.msg||'decode error')+').'
     );
    }
   }
  }
 };

 async function runFeed(myGen,startT){
  /* RASL pictures can only be skipped for the IRAP the decode STARTS at (their references are missing).
     At a mid-stream CRA they are normal, decodable frames and must be kept. */
  let seenIrap=false,raslSkip=false;
  try{
   let firstPkt=null;
   if(startT>0&&pktSink.getKeyPacket)firstPkt=await pktSink.getKeyPacket(startT).catch(()=>null);
   if(!firstPkt&&pktSink.getFirstPacket)firstPkt=await pktSink.getFirstPacket().catch(()=>null);
   const iter=firstPkt?pktSink.packets(firstPkt):pktSink.packets();

   for await(const pkt of iter){
    if(destroyed||myGen!==gen)return;
    while(!destroyed&&myGen===gen&&((paused&&q.length>=Math.max(2,wantFrames))||q.length>=MAX_Q||inFlight>=MAX_INFLIGHT)){
     await new Promise(r=>{feedWake=r});
    }
    if(destroyed||myGen!==gen)return;

    const nalus=extractNalus(pkt.data,info.nalLenSize,info.isHvcc);
    if(!nalus.length)continue;
    const meta=inspectPacket(nalus);
    if(!meta.kept.length)continue;
    if(meta.tid>maxTid)maxTid=meta.tid;

    if(!hasHeader&&meta.params.length){
     const hBuf=packAnnexB(meta.params);
     hasHeader=true;
     const hCopy=hBuf.slice();
     w.postMessage({t:'hdr',header:hCopy.buffer},[hCopy.buffer]);
    }

    if(meta.isIrap){
     raslSkip=seenIrap?meta.isBla:(meta.isCra||meta.isBla);
     seenIrap=true;
    }else if(raslSkip&&meta.hasVcl){
     if(meta.onlyRasl)continue;
     raslSkip=false;
    }

    const pktTs=pkt.timestamp||0;
    /* A non-reference picture may only be shed if it is in the highest temporal layer
       (lower layers can still be referenced by higher-layer pictures) */
    const safeShed=meta.skippableNonRef&&meta.tid>=maxTid;
    if(safeShed&&startT>0&&!drewFirst&&pktTs<startT-0.10)continue; /* seek pre-roll: never shown */

    const ab=packAnnexB(meta.kept);
    inFlight++;
    w.postMessage({t:'pkt',gen:myGen,ts:pktTs,dur:pkt.duration||0,nonRef:safeShed,data:ab.buffer},[ab.buffer]);
   }
   if(!destroyed&&myGen===gen){
    eof=true;
    w.postMessage({t:'flush',gen:myGen});
    notifyBuf();
   }
  }catch(e){
   if(!destroyed&&myGen===gen){eof=true;notifyBuf();console.warn('[Axion HEVC] feed:',e)}
  }
 }

 /* Resolves when >= min frames are queued. If min>=8 (a real start / re-buffer, not a "show me one frame"
    request) it also waits for a time cushion (default 0.7s, +0.25s per recent stall, max ~1.45s). */
 function waitFrames(min,timeoutMs=4000,minSec){
  const myGen=gen;
  min=Math.max(1,Math.min(min,MAX_Q-1));
  const needSec=(minSec!=null)?minSec:(min>=8?cushionSec():0);
  const ok=()=>q.length>=min&&(needSec<=0||spanSec()>=needSec||q.length>=MAX_Q-1);
  if(destroyed||eof||ok())return Promise.resolve();
  return new Promise(res=>{
   let done=false;
   const entry={gen:myGen,min,ok,res:()=>finish()};
   const finish=()=>{
    if(done)return;
    done=true;clearTimeout(tm);
    bufWaiters=bufWaiters.filter(b=>b!==entry);
    recalcWant();
    res();
   };
   const tm=setTimeout(finish,timeoutMs);
   bufWaiters.push(entry);
   recalcWant();
   wakeFeed();
  });
 }

 function start(startT,prebufCount=16){
  const t0=Math.max(0,startT||0);
  const myGen=++gen;
  clearQ();
  inFlight=0;errs=0;eof=false;drewFirst=false;lastCurT=t0;emptySince=0;lastSyncMs=0;workerSlow=false;stallFlag=false;
  wakeFeed();
  notifyBuf();
  w.postMessage({t:'reset',gen:myGen,startT:t0});
  runFeed(myGen,t0);
  return waitFrames(prebufCount,t0>0?4800:3600);
 }

 function drawFrame(targetCv,fr){
  if(fr.kind==='yuv'&&glRen){
   glRen.drawYUV(fr.w,fr.h,fr.cw,fr.ch,new Uint8Array(fr.y),new Uint8Array(fr.u),new Uint8Array(fr.v));
   recycleFr(fr);
   return;
  }
  if(!ctx2d){
   ctx2d=targetCv.getContext('2d',{alpha:false,desynchronized:true});
   if(ctx2d){ctx2d.imageSmoothingEnabled=true;ctx2d.imageSmoothingQuality='low'}
  }
  if(!ctx2d){recycleFr(fr);return}
  if(targetCv.width!==fr.w||targetCv.height!==fr.h){
   targetCv.width=fr.w;targetCv.height=fr.h;
   ctx2d.imageSmoothingEnabled=true;ctx2d.imageSmoothingQuality='low';
  }
  if(fr.bmp){ctx2d.drawImage(fr.bmp,0,0,targetCv.width,targetCv.height);fr.bmp.close()}
  else if(fr.buf){ctx2d.putImageData(new ImageData(new Uint8ClampedArray(fr.buf),fr.w,fr.h),0,0)}
 }

 function draw(targetCv,curT,isPaused){
  if(destroyed)return{drew:false,dropped:0,needBuffer:false};
  lastCurT=curT||0;
  sendSync(false);

  if(cushion>0&&lastStallAt&&performance.now()-lastStallAt>30000){cushion--;lastStallAt=performance.now()}

  if(!q.length){
   if(!isPaused&&!eof&&drewFirst){
    const now=performance.now();
    if(!emptySince){emptySince=now;sendSync(true)}
    /* grace window keeps audio & playback continuous across brief heavy scenes */
    const need=(now-emptySince)>GRACE_MS;
    if(need&&!stallFlag){stallFlag=true;stalls++;lastStallAt=now;if(cushion<3)cushion++}
    return{drew:false,dropped:0,needBuffer:need};
   }
   emptySince=0;
   return{drew:false,dropped:0,needBuffer:false};
  }
  emptySince=0;

  if(!drewFirst){
   while(q.length>1&&q[0].ts<curT-0.12)recycleFr(q.shift());
   const fr=q.shift();
   drawFrame(targetCv,fr);
   drewFirst=true;
   sendSync(true);
   wakeFeed();
   return{drew:true,dropped:0,needBuffer:false};
  }
  if(isPaused)return{drew:false,dropped:0,needBuffer:false};

  let pick=null,dropped=0;
  while(q.length&&q[0].ts<=curT+0.016){
   if(pick){recycleFr(pick);dropped++}
   pick=q.shift();
  }
  if(pick){
   drawFrame(targetCv,pick);
   wakeFeed();
   return{drew:true,dropped,needBuffer:false};
  }
  return{drew:false,dropped:0,needBuffer:false};
 }

 return{
  get label(){return(glRen?'SW HEVC · GPU':'SW HEVC')+(turboOn?' · TURBO':'')},
  get bufferedSec(){return spanSec()},
  profile:info.profile,
  start,
  waitFrames,
  draw,
  hasFirst:()=>drewFirst,
  /* debug: console.log(vt.stats()) while playing */
  stats(){
   return{
    queue:q.length,maxQueue:MAX_Q,bufferedSec:+spanSec().toFixed(2),inFlight,
    decodeMsPerPkt:+workerMs.toFixed(1),shedFrames:workerShed,
    slow:workerSlow,turbo:turboOn,stalls,cushionSec:cushionSec()
   };
  },
  setPaused(p){paused=!!p;emptySince=0;sendSync(true);if(!paused)wakeFeed()},
  snapshot(cb){if(cv)cv.toBlob(cb)},
  destroy(){
   if(destroyed)return;
   destroyed=true;gen++;
   clearQ();wakeFeed();notifyBuf();
   if(glRen){glRen.destroy();glRen=null}
   try{w.terminate()}catch{}
   URL.revokeObjectURL(wUrl);
  }
 };
}

window.axHevc={create};
})();