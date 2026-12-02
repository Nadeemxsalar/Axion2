/* Axion hevc.js: Dedicated Offline HEVC Engine (Local /vendor/libde265.min.js).
   Strict hvcC->Annex-B framing (fixes gray blocks) + WebGL GPU YUV420P shader
   + ImageBitmap fallback + Zero-GC buffer pool + Fast Seek skip. */
(()=>{
const DE265_URL=new URL('/vendor/libde265.min.js',location.href).href;

function toU8(desc){
 if(!desc)return new Uint8Array(0);
 if(desc instanceof Uint8Array)return desc;
 if(ArrayBuffer.isView(desc))return new Uint8Array(desc.buffer,desc.byteOffset,desc.byteLength);
 return new Uint8Array(desc);
}

/* Convert MP4/MKV hvcC extradata to Annex-B SPS/PPS/VPS */
function parseHvcc(desc){
 const u=toU8(desc);
 if(u.length<23||(u[0]===0&&u[1]===0&&(u[2]===1||(u[2]===0&&u[3]===1)))){
  return{header:u,nalLenSize:4,profile:1,isHvcc:false};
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
 return{header,nalLenSize,profile,isHvcc:true};
}

/* Strict length-prefix parser: 00 00 01 xx length bytes ko Annex-B samajhne wala bug khatam */
function packetToAnnexB(raw,nalLenSize,isHvcc){
 const u=toU8(raw);
 if(isHvcc){
  const parts=[];
  let p=0,total=0;
  while(p+nalLenSize<=u.length){
   let len=0;
   for(let i=0;i<nalLenSize;i++)len=(len*256)+u[p+i];
   p+=nalLenSize;
   if(len<=0||p+len>u.length){parts.length=0;break}
   parts.push(u.subarray(p,p+len));
   total+=4+len;
   p+=len;
  }
  if(parts.length&&p===u.length){
   const out=new Uint8Array(total);
   let off=0;
   for(const part of parts){
    out[off]=0;out[off+1]=0;out[off+2]=0;out[off+3]=1;
    out.set(part,off+4);
    off+=4+part.length;
   }
   return out;
  }
 }
 return u;
}

/* ============================================================================
   WEBGL GPU YUV420P -> RGB RENDERER (Zero CPU color conversion)
   ============================================================================ */
function createWebGLRenderer(cv){
 const gl=cv.getContext('webgl',{alpha:false,antialias:false,depth:false,stencil:false,preserveDrawingBuffer:true,powerPreference:'high-performance'});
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
  void main(){
   float y=(texture2D(u_y,v_uv).r-0.0627451)*1.16438356;
   float u=texture2D(u_u,v_uv).r-0.5;
   float v=texture2D(u_v,v_uv).r-0.5;
   float r=y+1.59602678*v;
   float g=y-0.39176229*u-0.81296765*v;
   float b=y+2.01723214*u;
   gl_FragColor=vec4(r,g,b,1.0);
  }`;

 const compile=(type,src)=>{
  const s=gl.createShader(type);
  gl.shaderSource(s,src);gl.compileShader(s);
  if(!gl.getShaderParameter(s,gl.COMPILE_STATUS)){gl.deleteShader(s);return null}
  return s;
 };
 const vs=compile(gl.VERTEX_SHADER,vsSrc),fs=compile(gl.FRAGMENT_SHADER,fsSrc);
 if(!vs||!fs)return null;
 const prog=gl.createProgram();
 gl.attachShader(prog,vs);gl.attachShader(prog,fs);gl.linkProgram(prog);
 if(!gl.getProgramParameter(prog,gl.LINK_STATUS))return null;
 gl.useProgram(prog);

 const buf=gl.createBuffer();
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
 const texY=mkTex(0),texU=mkTex(1),texV=mkTex(2);
 gl.uniform1i(gl.getUniformLocation(prog,'u_y'),0);
 gl.uniform1i(gl.getUniformLocation(prog,'u_u'),1);
 gl.uniform1i(gl.getUniformLocation(prog,'u_v'),2);
 /* Critical for odd/non-multiple-of-4 widths like 1282x534 */
 gl.pixelStorei(gl.UNPACK_ALIGNMENT,1);

 let lw=0,lh=0;
 return{
  drawYUV(w,h,cw,ch,y,u,v){
   if(cv.width!==w||cv.height!==h){cv.width=w;cv.height=h;lw=0;lh=0}
   if(lw!==w||lh!==h){gl.viewport(0,0,w,h);lw=w;lh=h}
   gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,texY);
   gl.texImage2D(gl.TEXTURE_2D,0,gl.LUMINANCE,w,h,0,gl.LUMINANCE,gl.UNSIGNED_BYTE,y);
   gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,texU);
   gl.texImage2D(gl.TEXTURE_2D,0,gl.LUMINANCE,cw,ch,0,gl.LUMINANCE,gl.UNSIGNED_BYTE,u);
   gl.activeTexture(gl.TEXTURE2);gl.bindTexture(gl.TEXTURE_2D,texV);
   gl.texImage2D(gl.TEXTURE_2D,0,gl.LUMINANCE,cw,ch,0,gl.LUMINANCE,gl.UNSIGNED_BYTE,v);
   gl.drawArrays(gl.TRIANGLE_STRIP,0,4);
  },
  destroy(){
   try{
    gl.deleteTexture(texY);gl.deleteTexture(texU);gl.deleteTexture(texV);
    gl.deleteBuffer(buf);gl.deleteProgram(prog);
   }catch{}
  }
 };
}

/* ============================================================================
   OFFLINE WORKER: Auto-detects fast raw YUV plane export -> WebGL, else ImageBitmap
   ============================================================================ */
function makeWorkerSrc(libUrl,allowYuv){
 return `
var window=self;
try{importScripts(${JSON.stringify(libUrl)})}catch(e){
 self.postMessage({t:'fatal',msg:'Missing /vendor/libde265.min.js'});
}
const HAS_BMP=typeof createImageBitmap==='function'&&typeof ImageData==='function';
const ALLOW_YUV=${allowYuv?'true':'false'};
const POOL_SZ=4;
let dec=null,headerBuf=null,ptsQ=[],inQ=[],busy=false,curGen=0,lastOutTs=-1,targetT=0;
let pool=[],poolW=0,poolH=0,poolIdx=0;
let stridePtr=0,canRawYuv=false;

function checkRawYuv(){
 if(!ALLOW_YUV||typeof libde265==='undefined')return false;
 const fn=libde265.de265_get_image_plane||libde265._de265_get_image_plane;
 const heap=libde265.HEAPU8||(typeof HEAPU8!=='undefined'?HEAPU8:null);
 const alloc=libde265._malloc||(typeof _malloc==='function'?_malloc:null);
 const i32=libde265.HEAP32||(typeof HEAP32!=='undefined'?HEAP32:null);
 if(fn&&heap&&alloc&&i32){
  try{stridePtr=alloc(8);return true}catch{}
 }
 return false;
}

function copyPlane(heap,ptr,stride,w,h){
 const out=new Uint8Array(w*h);
 if(stride===w){
  out.set(heap.subarray(ptr,ptr+w*h));
 }else{
  for(let r=0;r<h;r++)out.set(heap.subarray(ptr+r*stride,ptr+r*stride+w),r*w);
 }
 return out;
}

function extractYuv(img,w,h){
 if(!canRawYuv||!img||!img.img)return null;
 try{
  const fn=libde265.de265_get_image_plane||libde265._de265_get_image_plane;
  const heap=libde265.HEAPU8||HEAPU8;
  const i32=libde265.HEAP32||HEAP32;
  const cw=(w+1)>>1,ch=(h+1)>>1;
  const pY=fn(img.img,0,stridePtr),sY=i32[stridePtr>>2];
  const pU=fn(img.img,1,stridePtr),sU=i32[stridePtr>>2];
  const pV=fn(img.img,2,stridePtr),sV=i32[stridePtr>>2];
  if(!pY||!pU||!pV||sY<w||sU<cw||sV<cw)return null;
  const y=copyPlane(heap,pY,sY,w,h);
  const u=copyPlane(heap,pU,sU,cw,ch);
  const v=copyPlane(heap,pV,sV,cw,ch);
  return{w,h,cw,ch,y,u,v};
 }catch{canRawYuv=false;return null}
}

function getImgData(w,h){
 if(poolW!==w||poolH!==h){
  poolW=w;poolH=h;poolIdx=0;pool=[];
  for(let i=0;i<POOL_SZ;i++)pool.push(new ImageData(w,h));
 }
 const d=pool[poolIdx];
 poolIdx=(poolIdx+1)%POOL_SZ;
 return d;
}

function nextPts(){
 if(ptsQ.length){
  ptsQ.sort((a,b)=>a-b);
  let ts=ptsQ.shift();
  if(lastOutTs>=0&&ts<=lastOutTs)ts=lastOutTs+0.001;
  lastOutTs=ts;
  return ts;
 }
 lastOutTs=lastOutTs<0?targetT:lastOutTs+0.04;
 return lastOutTs;
}

function makeDec(){
 if(dec){try{dec.free()}catch{}}
 dec=new libde265.Decoder();
 dec.set_image_callback(function(img){
  const ts=nextPts();
  if(targetT>0&&ts<targetT-0.1){img.free();return}
  const w=img.get_width(),h=img.get_height(),fGen=curGen;

  /* Fast Path: Raw YUV420P transfer to GPU WebGL shader (zero JS RGB loop) */
  const yuv=extractYuv(img,w,h);
  if(yuv){
   img.free();
   self.postMessage(
    {t:'frame',kind:'yuv',gen:fGen,w:w,h:h,cw:yuv.cw,ch:yuv.ch,ts:ts,y:yuv.y.buffer,u:yuv.u.buffer,v:yuv.v.buffer},
    [yuv.y.buffer,yuv.u.buffer,yuv.v.buffer]
   );
   return;
  }

  /* Fallback Path: ImageBitmap GPU upload */
  if(HAS_BMP){
   const out=getImgData(w,h);
   img.display(out,function(d){
    createImageBitmap(d).then(function(bmp){
     if(fGen!==curGen){bmp.close();return}
     self.postMessage({t:'frame',kind:'bmp',gen:fGen,w:w,h:h,ts:ts,bmp:bmp},[bmp]);
    },function(){});
   });
  }else{
   const out={width:w,height:h,data:new Uint8ClampedArray(w*h*4)};
   img.display(out,function(d){
    self.postMessage({t:'frame',kind:'rgba',gen:fGen,w:w,h:h,ts:ts,buf:d.data.buffer},[d.data.buffer]);
   });
  }
  img.free();
 });
 if(headerBuf&&headerBuf.length)dec.push_data(headerBuf);
}

function pump(){
 if(busy||!dec||!inQ.length)return;
 busy=true;
 const item=inQ.shift();
 if(item.gen!==curGen){busy=false;if(inQ.length)pump();return}
 if(item.flush){try{dec.flush()}catch{}}
 else{ptsQ.push(item.ts);dec.push_data(item.data)}
 dec.decode(function(err){
  busy=false;
  const ok=err===0||err===libde265.DE265_OK||err===libde265.DE265_ERROR_WAITING_FOR_INPUT_DATA||err===libde265.DE265_ERROR_IMAGE_BUFFER_FULL||err===13||err===23;
  self.postMessage({t:'ack',gen:item.gen,err:ok?0:err,msg:!ok&&libde265.de265_get_error_text?libde265.de265_get_error_text(err):''});
  if(inQ.length)pump();
 });
}

self.onmessage=function(e){
 const m=e.data;
 if(m.t==='init'){
  curGen=m.gen||0;
  headerBuf=m.header?new Uint8Array(m.header):null;
  ptsQ=[];inQ=[];busy=false;lastOutTs=-1;targetT=0;
  try{
   if(typeof libde265==='undefined')throw new Error('libde265 failed to load from /vendor/');
   canRawYuv=checkRawYuv();
   makeDec();
   self.postMessage({t:'ready',yuv:canRawYuv});
  }catch(err){self.postMessage({t:'fatal',msg:String(err&&err.message||err)})}
 }else if(m.t==='reset'){
  curGen=m.gen||0;
  ptsQ=[];inQ=[];busy=false;lastOutTs=-1;targetT=m.startT||0;
  try{makeDec()}catch{}
 }else if(m.t==='pkt'){
  if(m.gen!==curGen)return;
  inQ.push({gen:m.gen,ts:m.ts,data:new Uint8Array(m.data)});
  pump();
 }else if(m.t==='flush'){
  if(m.gen!==curGen)return;
  inQ.push({gen:m.gen,flush:true});
  pump();
 }
};
`;
}

async function create(vt,M,opts={}){
 if(!M.EncodedPacketSink)throw new Error('EncodedPacketSink unavailable');
 const cfg=vt.getDecoderConfig?await vt.getDecoderConfig().catch(()=>null):null;
 const info=parseHvcc(cfg&&cfg.description);
 const cv=opts.canvas||null;

 /* Try WebGL only if we have a fresh canvas; otherwise fallback to 2D */
 let glRen=null,ctx2d=null;
 const blob=new Blob([makeWorkerSrc(DE265_URL,!!cv)],{type:'text/javascript'});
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

 if(initRes.yuv&&cv)glRen=createWebGLRenderer(cv);
 if(!glRen&&cv){
  ctx2d=cv.getContext('2d',{alpha:false,desynchronized:true});
  if(ctx2d){ctx2d.imageSmoothingEnabled=true;ctx2d.imageSmoothingQuality='high'}
 }

 const pktSink=new M.EncodedPacketSink(vt);
 const MAX_Q=26;
 let gen=0,q=[],inFlight=0,errs=0,eof=false,destroyed=false,paused=false,drewFirst=false;
 let feedWake=null,bufWaiters=[];

 const closeFr=f=>{if(f&&f.bmp)try{f.bmp.close()}catch{}};
 const clearQ=()=>{while(q.length)closeFr(q.shift())};
 const wakeFeed=()=>{if(feedWake){const fn=feedWake;feedWake=null;fn()}};
 const notifyBuf=()=>{
  if(!bufWaiters.length)return;
  const rest=[];
  for(const bw of bufWaiters){
   if(destroyed||bw.gen!==gen||eof||q.length>=bw.min)bw.res();
   else rest.push(bw);
  }
  bufWaiters=rest;
 };

 w.onmessage=e=>{
  const m=e.data;
  if(destroyed||m.gen!==gen){closeFr(m);return}
  if(m.t==='frame'){
   q.push(m);
   if(opts.onFrameCount)opts.onFrameCount();
   notifyBuf();
  }else if(m.t==='ack'){
   inFlight=Math.max(0,inFlight-1);
   wakeFeed();
   if(m.err){
    errs++;
    if(!drewFirst&&errs>18&&opts.onFatal){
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
  try{
   let firstPkt=null;
   if(startT>0&&pktSink.getKeyPacket)firstPkt=await pktSink.getKeyPacket(startT);
   if(!firstPkt&&pktSink.getFirstPacket)firstPkt=await pktSink.getFirstPacket();
   const iter=firstPkt?pktSink.packets(firstPkt):pktSink.packets();
   for await(const pkt of iter){
    if(destroyed||myGen!==gen)return;
    while(!destroyed&&myGen===gen&&((paused&&q.length>=2)||(q.length+inFlight>=MAX_Q))){
     await new Promise(r=>{feedWake=r});
    }
    if(destroyed||myGen!==gen)return;
    const ab=packetToAnnexB(pkt.data,info.nalLenSize,info.isHvcc);
    const copy=ab.buffer.byteLength===ab.byteLength&&ab.byteOffset===0?ab:ab.slice();
    inFlight++;
    w.postMessage({t:'pkt',gen:myGen,ts:pkt.timestamp||0,data:copy.buffer},[copy.buffer]);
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

 function waitFrames(min,timeoutMs=2500){
  const myGen=gen;
  if(destroyed||eof||q.length>=min)return Promise.resolve();
  return new Promise(res=>{
   let done=false;
   const finish=()=>{if(done)return;done=true;clearTimeout(tm);res()};
   const tm=setTimeout(finish,timeoutMs);
   bufWaiters.push({gen:myGen,min,res:finish});
  });
 }

 function start(startT,prebufCount=10){
  const myGen=++gen;
  clearQ();
  inFlight=0;errs=0;eof=false;drewFirst=false;
  wakeFeed();
  notifyBuf();
  w.postMessage({t:'reset',gen:myGen,startT:Math.max(0,startT||0)});
  runFeed(myGen,Math.max(0,startT||0));
  return waitFrames(prebufCount,2500);
 }

 function drawFrame(targetCv,fr){
  if(fr.kind==='yuv'&&glRen){
   glRen.drawYUV(fr.w,fr.h,fr.cw,fr.ch,new Uint8Array(fr.y),new Uint8Array(fr.u),new Uint8Array(fr.v));
   return;
  }
  if(!ctx2d){
   ctx2d=targetCv.getContext('2d',{alpha:false,desynchronized:true});
   if(ctx2d){ctx2d.imageSmoothingEnabled=true;ctx2d.imageSmoothingQuality='high'}
  }
  if(!ctx2d)return;
  if(targetCv.width!==fr.w||targetCv.height!==fr.h){
   targetCv.width=fr.w;targetCv.height=fr.h;
   ctx2d.imageSmoothingEnabled=true;ctx2d.imageSmoothingQuality='high';
  }
  if(fr.bmp){ctx2d.drawImage(fr.bmp,0,0,targetCv.width,targetCv.height);fr.bmp.close()}
  else if(fr.buf){ctx2d.putImageData(new ImageData(new Uint8ClampedArray(fr.buf),fr.w,fr.h),0,0)}
 }

 function draw(targetCv,curT,isPaused){
  if(destroyed)return{drew:false,dropped:0,needBuffer:false};
  if(!q.length)return{drew:false,dropped:0,needBuffer:!isPaused&&!eof&&drewFirst};

  if(!drewFirst){
   while(q.length>1&&q[0].ts<curT-0.12)closeFr(q.shift());
   const fr=q.shift();
   drawFrame(targetCv,fr);
   drewFirst=true;
   wakeFeed();
   return{drew:true,dropped:0,needBuffer:false};
  }
  if(isPaused)return{drew:false,dropped:0,needBuffer:false};

  let pick=null,dropped=0;
  while(q.length&&q[0].ts<=curT+0.016){
   if(pick){closeFr(pick);dropped++}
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
  label:glRen?'SW HEVC · GPU':'SW HEVC',
  profile:info.profile,
  start,
  waitFrames,
  draw,
  hasFirst:()=>drewFirst,
  setPaused(p){paused=!!p;if(!paused)wakeFeed()},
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