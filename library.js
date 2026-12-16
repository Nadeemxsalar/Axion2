/* Axion library.js v8.4: Instant Reload Catalog Cache, Last Folder/Tab Restore, 1-Tap Auto-Unlock,
   MP3/M4A/FLAC Cover Art, Vinyl Default, 3D Folder Cards, 1080p/4K Badges & Multi-Folder Home. */
(()=>{
const VID=/\.(mp4|m4v|mkv|webm|mov|avi|wmv|flv|f4v|ts|m2ts|mts|3gp|3g2|mpg|mpeg|mpe|vob|ogv|ogm|asf|divx|xvid|rm|rmvb|mxf|wtv|mp2v|mpv|m2v|dv|y4m|h264|h265|hevc)$/i,
 AUD=/\.(mp3|m4a|m4b|aac|flac|wav|wave|ogg|oga|opus|wma|mka|weba|aiff|aif|aifc|alac|amr|ape|ac3|eac3|ec3|dts|caf|mp2|mp1|mpa|wv|mpc|spx|tta|dsf|dff|ra|ram|au|snd|mid|midi)$/i,
 SUB=/\.(srt|vtt|ass|ssa|sbv|smi|sami|lrc)$/i,
 WANT=n=>VID.test(n)||AUD.test(n)||SUB.test(n),
 SKIP_DIR=/^(node_modules|\$recycle\.bin|system volume information|__macosx|lost\+found|program files|program files \(x86\)|windows|perflogs|recovery)$/i,
 SORT=[['name','Name'],['new','Newest'],['size','Largest'],['small','Smallest']],
 WFILT=[['all','All media'],['unw','Unwatched'],['prog','In progress'],['fav','Favorites']],
 MB=b=>b>=1e9?(b/1e9).toFixed(1)+' GB':Math.max(1,Math.round(b/1e6))+' MB',
 COL=new Intl.Collator(undefined,{numeric:true,sensitivity:'base'}),nat=(a,b)=>COL.compare(a,b),
 tick=()=>new Promise(r=>{const c=new MessageChannel();c.port1.onmessage=r;c.port2.postMessage(0)}),
 paint=()=>new Promise(r=>requestAnimationFrame(()=>setTimeout(r,0))),
 hk=f=>'f:'+f.name+':'+f.size,tail=p=>p.split('/').pop(),
 cleanName=s=>!s||s==='\\'?'Selected folder':s,
 extOf=n=>{const m=n.match(/\.([a-z0-9]{2,5})$/i);return m?m[1].toUpperCase():''},
 strHash=s=>{let h=0;for(let i=0;i<s.length;i++)h=(h*31+s.charCodeAt(i))|0;return Math.abs(h)};

function resInfo(w,h,nm){
 if(w>=3600||h>=2000)return{t:'4K',c:'r4k'};
 if(w>=2400||h>=1350)return{t:'2K',c:'r2k'};
 if(w>=1800||h>=960)return{t:'1080p',c:'r1080'};
 if(w>=1200||h>=660)return{t:'720p',c:'r720'};
 if(nm){
  if(/\b(2160p|4k|uhd)\b/i.test(nm))return{t:'4K',c:'r4k'};
  if(/\b(1440p|2k)\b/i.test(nm))return{t:'2K',c:'r2k'};
  if(/\b(1080p?|fhd|full[\s._-]?hd)\b/i.test(nm))return{t:'1080p',c:'r1080'};
  if(/\b(720p?|hd)\b/i.test(nm))return{t:'720p',c:'r720'};
 }
 return null;
}

const P={
 back:'<path d="M19 12H5"/><path d="m12 19-7-7 7-7"/>',
 x:'<path d="M18 6 6 18"/><path d="m6 6 12 12"/>',
 folder:'<path d="M20 20a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.9a2 2 0 0 1-1.69-.9L9.6 3.9A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2Z"/>',
 folderOpen:'<path d="m6 14 1.5-2.9A2 2 0 0 1 9.24 10H20a2 2 0 0 1 1.94 2.5l-1.54 6a2 2 0 0 1-1.95 1.5H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h3.9a2 2 0 0 1 1.69.9l.81 1.2a2 2 0 0 0 1.67.9H18a2 2 0 0 1 2 2v2"/>',
 search:'<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>',
 play:'<polygon points="6 3 20 12 6 21 6 3" fill="currentColor"/>',
 pause:'<rect x="6" y="4" width="4" height="16" fill="currentColor"/><rect x="14" y="4" width="4" height="16" fill="currentColor"/>',
 music:'<path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/>',
 film:'<rect width="18" height="18" x="3" y="3" rx="2"/><path d="M7 3v18"/><path d="M3 7.5h4"/><path d="M3 12h18"/><path d="M3 16.5h4"/><path d="M17 3v18"/><path d="M17 7.5h4"/><path d="M17 16.5h4"/>',
 shuffle:'<path d="M2 18h1.4c1.3 0 2.5-.6 3.3-1.7l6.1-8.6c.7-1.1 2-1.7 3.3-1.7H22"/><path d="m18 2 4 4-4 4"/><path d="M2 6h1.9c1.5 0 2.9.9 3.6 2.2"/><path d="M22 18h-5.9c-1.3 0-2.6-.7-3.3-1.8l-.5-.8"/><path d="m18 14 4 4-4 4"/>',
 list:'<path d="M8 6h13"/><path d="M8 12h13"/><path d="M8 18h13"/><path d="M3 6h.01"/><path d="M3 12h.01"/><path d="M3 18h.01"/>',
 grid:'<rect width="7" height="7" x="3" y="3" rx="1.5"/><rect width="7" height="7" x="14" y="3" rx="1.5"/><rect width="7" height="7" x="14" y="14" rx="1.5"/><rect width="7" height="7" x="3" y="14" rx="1.5"/>',
 tree:'<path d="M20 10a1 1 0 0 0 1-1V6a1 1 0 0 0-1-1h-2.5a1 1 0 0 1-.8-.4l-.9-1.2A1 1 0 0 0 15 3h-2a1 1 0 0 0-1 1v5a1 1 0 0 0 1 1Z"/><path d="M20 21a1 1 0 0 0 1-1v-3a1 1 0 0 0-1-1h-2.9a1 1 0 0 1-.88-.55l-.42-.85a1 1 0 0 0-.92-.6H13a1 1 0 0 0-1 1v5a1 1 0 0 0 1 1Z"/><path d="M3 5a2 2 0 0 0 2 2h3"/><path d="M3 3v13a2 2 0 0 0 2 2h3"/>',
 home:'<path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><path d="M9 22V12h6v10"/>',
 chev:'<path d="m9 18 6-6-6-6"/>',
 down:'<path d="m6 9 6 6 6-6"/>',
 check:'<path d="M20 6 9 17l-5-5"/>',
 sort:'<path d="m21 16-4 4-4-4"/><path d="M17 20V4"/><path d="M3 8 7 4l4 4"/><path d="M7 4v16"/>',
 cog:'<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l-.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/>',
 shield:'<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="m9 12 2 2 4-4"/>',
 phone:'<rect width="14" height="20" x="5" y="2" rx="2"/><path d="M12 18h.01"/>',
 sun:'<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/>',
 moon:'<path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/>',
 contrast:'<circle cx="12" cy="12" r="9"/><path d="M12 17a5 5 0 0 0 0-10v10z"/>',
 spark:'<path d="m12 3-1.9 5.8a2 2 0 0 1-1.3 1.3L3 12l5.8 1.9a2 2 0 0 1 1.3 1.3L12 21l1.9-5.8a2 2 0 0 1 1.3-1.3L21 12l-5.8-1.9a2 2 0 0 1-1.3-1.3Z"/>',
 listVideo:'<path d="M12 12H3"/><path d="M16 6H3"/><path d="M12 18H3"/><path d="m16 12 5 3-5 3v-6z"/>',
 heart:'<path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/>',
 heartFill:'<path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z" fill="currentColor"/>',
 pin:'<path d="M12 17v5"/><path d="M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H8a2 2 0 0 0 0 4 1 1 0 0 1 1 1z"/>',
 refresh:'<path d="M21 12a9 9 0 0 0-9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/><path d="M3 12a9 9 0 0 0 9 9 9.75 9.75 0 0 0 6.74-2.74L21 16"/><path d="M16 16h5v5"/>',
 dots:'<circle cx="12" cy="5" r="1.7" fill="currentColor"/><circle cx="12" cy="12" r="1.7" fill="currentColor"/><circle cx="12" cy="19" r="1.7" fill="currentColor"/>',
 queue:'<path d="M16 12H3"/><path d="M16 6H3"/><path d="M10 18H3"/><path d="M18 14v6"/><path d="M15 17h6"/>',
 info:'<circle cx="12" cy="12" r="10"/><path d="M12 16v-4"/><path d="M12 8h.01"/>',
 checkSq:'<rect width="18" height="18" x="3" y="3" rx="3"/><path d="m9 12 2 2 4-4"/>',
 plus:'<path d="M5 12h14"/><path d="M12 5v14"/>',
 trash:'<path d="M3 6h18"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>'
},
 ic=n=>'<svg class="i" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+P[n]+'</svg>',
 MASK=p=>'url("data:image/svg+xml,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="#000" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">'+p+'</svg>')+'")',
 MODE_SW=id=>'<div class="ax-msw" id="'+id+'" role="radiogroup" aria-label="Interface mode"><span class="ax-msw-th" aria-hidden="true"></span>'+
  '<button type="button" role="radio" data-v="classic">'+ic('play')+'<span>Classic</span></button>'+
  '<button type="button" role="radio" data-v="app">'+ic('folder')+'<span>App</span></button></div>';

function artFolder(au){
 const back=au?'#5b21b6':'#d97706',flap=au?'#8b5cf6':'#f59e0b',deep=au?'#6d28d9':'#ea580c',tint=au?'#ddd6fe':'#fef3c7';
 const emb=au
  ?'<circle cx="32" cy="34.5" r="9.5" fill="#fff" fill-opacity=".22"/><path d="M35.5 29v9.4a2.7 2.7 0 1 1-1.7-2.5v-4.5l-5.6 1.3v6.8a2.7 2.7 0 1 1-1.7-2.5v-7.5a1.1 1.1 0 0 1 .86-1.08l6.8-1.56a1.1 1.1 0 0 1 1.34 1.07Z" fill="#fff"/>'
  :'<circle cx="32" cy="34.5" r="9.5" fill="#171000" fill-opacity=".18"/><path d="M29.2 30.2a1.3 1.3 0 0 1 1.96-1.12l6.9 4.25a1.3 1.3 0 0 1 0 2.24l-6.9 4.25a1.3 1.3 0 0 1-1.96-1.12v-8.5Z" fill="#fff"/>';
 return'<svg class="art-f" viewBox="0 0 64 56" fill="none" aria-hidden="true">'+
  '<path d="M6 12a6 6 0 0 1 6-6h11.6a6 6 0 0 1 4.4 1.9l2.8 3a4 4 0 0 0 2.9 1.3H52a6 6 0 0 1 6 6v25.8a6 6 0 0 1-6 6H12a6 6 0 0 1-6-6V12Z" fill="'+back+'"/>'+
  '<rect x="11" y="13.5" width="42" height="12" rx="4" fill="'+tint+'" fill-opacity=".86"/>'+
  '<rect x="15" y="16.5" width="16" height="2.2" rx="1.1" fill="'+back+'" fill-opacity=".26"/>'+
  '<path d="M4 23.5A5.5 5.5 0 0 1 9.5 18h45a5.5 5.5 0 0 1 5.5 5.5v21A6.5 6.5 0 0 1 53.5 51h-43A6.5 6.5 0 0 1 4 44.5v-21Z" fill="'+flap+'"/>'+
  '<path d="M4 37h56v7.5A6.5 6.5 0 0 1 53.5 51h-43A6.5 6.5 0 0 1 4 44.5V37Z" fill="'+deep+'" fill-opacity=".42"/>'+
  '<path d="M9.5 18.75h45a4.75 4.75 0 0 1 4.75 4.75v.6a4.75 4.75 0 0 0-4.75-4.1H9.5a4.75 4.75 0 0 0-4.75 4.1v-.6a4.75 4.75 0 0 1 4.75-4.75Z" fill="#fff" fill-opacity=".5"/>'+
  emb+'</svg>';
}

function artAudio(){
 return'<svg class="art-a" viewBox="0 0 64 64" fill="none" aria-hidden="true">'+
  '<circle cx="32" cy="32" r="24" fill="#0b0f1c" fill-opacity=".52" stroke="#fff" stroke-opacity=".28" stroke-width="1.5"/>'+
  '<circle cx="32" cy="32" r="18.5" stroke="#fff" stroke-opacity=".16" stroke-width="1"/>'+
  '<circle cx="32" cy="32" r="13.5" stroke="#fff" stroke-opacity=".2" stroke-width="1"/>'+
  '<circle cx="32" cy="32" r="10.5" fill="#fff" fill-opacity=".22"/>'+
  '<path d="M35.5 25.8v9.4a2.7 2.7 0 1 1-1.7-2.5v-4.5l-5.6 1.3v6.8a2.7 2.7 0 1 1-1.7-2.5v-7.5a1.1 1.1 0 0 1 .86-1.08l6.8-1.56a1.1 1.1 0 0 1 1.34 1.07Z" fill="#fff"/>'+
  '<rect x="7" y="27" width="2.4" height="10" rx="1.2" fill="#fff" fill-opacity=".52"/>'+
  '<rect x="11.5" y="22" width="2.4" height="20" rx="1.2" fill="#fff" fill-opacity=".75"/>'+
  '<rect x="50.1" y="22" width="2.4" height="20" rx="1.2" fill="#fff" fill-opacity=".75"/>'+
  '<rect x="54.6" y="27" width="2.4" height="10" rx="1.2" fill="#fff" fill-opacity=".52"/>'+
  '</svg>';
}

function deUnsync(u){
 const out=new Uint8Array(u.length);let j=0;
 for(let i=0;i<u.length;i++){out[j++]=u[i];if(u[i]===0xFF&&i+1<u.length&&u[i+1]===0x00)i++}
 return out.subarray(0,j);
}
function findImgSlice(u,start,end){
 const lim=Math.min(end,u.length-8);
 for(let i=start;i<lim;i++){
  if(u[i]===0xFF&&u[i+1]===0xD8&&u[i+2]===0xFF)return{bytes:u.subarray(i,end),type:'image/jpeg'};
  if(u[i]===0x89&&u[i+1]===0x50&&u[i+2]===0x4E&&u[i+3]===0x47)return{bytes:u.subarray(i,end),type:'image/png'};
  if(u[i]===0x52&&u[i+1]===0x49&&u[i+2]===0x46&&u[i+3]===0x46&&u[i+8]===0x57&&u[i+9]===0x45&&u[i+10]===0x42&&u[i+11]===0x50)
   return{bytes:u.subarray(i,end),type:'image/webp'};
 }
 return null;
}
async function extractAudioArt(file){
 try{
  const SZ=file.size;if(SZ<64)return null;
  const h=new Uint8Array(await file.slice(0,Math.min(SZ,32)).arrayBuffer());
  if(h[0]===0x49&&h[1]===0x44&&h[2]===0x33){
   const ver=h[3],flags=h[5],tagUnsync=!!(flags&0x80);
   const tagSz=((h[6]&0x7F)<<21)|((h[7]&0x7F)<<14)|((h[8]&0x7F)<<7)|(h[9]&0x7F);
   const readLen=Math.min(SZ,Math.min(tagSz+10,8<<20));
   let u=new Uint8Array(await file.slice(0,readLen).arrayBuffer()),p=10;
   if(tagUnsync&&ver<4){
    const bodyU=deUnsync(u.subarray(10)),merged=new Uint8Array(10+bodyU.length);
    merged.set(u.subarray(0,10),0);merged.set(bodyU,10);u=merged;
   }
   if(ver>=3&&(flags&0x40)&&p+4<=u.length){
    const exSz=ver===4?(((u[p]&0x7F)<<21)|((u[p+1]&0x7F)<<14)|((u[p+2]&0x7F)<<7)|(u[p+3]&0x7F)):((u[p]<<24)|(u[p+1]<<16)|(u[p+2]<<8)|u[p+3]);
    p+=ver===4?exSz:(4+exSz);
   }
   while(p+(ver===2?6:10)<u.length){
    if(u[p]===0)break;
    if(ver===2){
     const id=String.fromCharCode(u[p],u[p+1],u[p+2]),fSz=(u[p+3]<<16)|(u[p+4]<<8)|u[p+5],ds=p+6,de=Math.min(u.length,ds+fSz);
     if(fSz<=0||ds>=u.length)break;
     if(id==='PIC'){const hit=findImgSlice(u,ds+4,de);if(hit)return hit}
     p=de;
    }else{
     const id=String.fromCharCode(u[p],u[p+1],u[p+2],u[p+3]);
     let fSz=ver===4?(((u[p+4]&0x7F)<<21)|((u[p+5]&0x7F)<<14)|((u[p+6]&0x7F)<<7)|(u[p+7]&0x7F)):(((u[p+4]<<24)>>>0)|(u[p+5]<<16)|(u[p+6]<<8)|u[p+7]);
     if(ver===4&&(p+10+fSz>u.length||fSz<=0)){
      const rawSz=(((u[p+4]<<24)>>>0)|(u[p+5]<<16)|(u[p+6]<<8)|u[p+7]);
      if(rawSz>0&&p+10+rawSz<=u.length)fSz=rawSz;
     }
     const fUnsync=ver===4&&!!(u[p+9]&2),ds=p+10,de=Math.min(u.length,ds+fSz);
     if(fSz<=0||ds>=u.length)break;
     if(id==='APIC'){
      const slice=fUnsync||tagUnsync?deUnsync(u.subarray(ds,de)):u.subarray(ds,de);
      const hit=findImgSlice(slice,0,slice.length);
      if(hit)return hit;
     }
     p=de;
    }
   }
   return null;
  }
  if(h[4]===0x66&&h[5]===0x74&&h[6]===0x79&&h[7]===0x70){
   let p=0,moovPos=-1,moovSz=0;
   while(p+8<=SZ){
    const dv=new DataView(await file.slice(p,Math.min(SZ,p+16)).arrayBuffer());
    let sz=dv.getUint32(0),hdr=8;
    const tp=String.fromCharCode(dv.getUint8(4),dv.getUint8(5),dv.getUint8(6),dv.getUint8(7));
    if(sz===1&&p+16<=SZ){sz=Number(dv.getBigUint64(8));hdr=16}else if(sz===0)sz=SZ-p;
    if(sz<8)break;
    if(tp==='moov'){moovPos=p+hdr;moovSz=sz-hdr;break}
    p+=sz;
   }
   if(moovPos<0||moovSz>(8<<20))return null;
   const buf=await file.slice(moovPos,moovPos+moovSz).arrayBuffer(),dv=new DataView(buf),u=new Uint8Array(buf);
   const findBox=(s,e,target)=>{
    let i=s;
    while(i+8<=e){
     let sz=dv.getUint32(i),hdr=8;
     const tp=String.fromCharCode(u[i+4],u[i+5],u[i+6],u[i+7]);
     if(sz===1&&i+16<=e){sz=Number(dv.getBigUint64(i+8));hdr=16}else if(sz===0)sz=e-i;
     if(sz<8||i+sz>e)break;
     if(tp===target)return[i+hdr,i+sz];
     i+=sz;
    }
    return null;
   };
   const udta=findBox(0,u.length,'udta');if(!udta)return null;
   const meta=findBox(udta[0],udta[1],'meta');if(!meta)return null;
   const ilst=findBox(meta[0]+4,meta[1],'ilst')||findBox(meta[0],meta[1],'ilst');if(!ilst)return null;
   const covr=findBox(ilst[0],ilst[1],'covr');if(!covr)return null;
   const data=findBox(covr[0],covr[1],'data');if(!data||data[0]+8>=data[1])return null;
   return findImgSlice(u,data[0]+8,data[1])||{bytes:u.subarray(data[0]+8,data[1]),type:'image/jpeg'};
  }
  if(h[0]===0x66&&h[1]===0x4C&&h[2]===0x61&&h[3]===0x43){
   let p=4;
   while(p+4<=SZ&&p<(6<<20)){
    const bh=new Uint8Array(await file.slice(p,p+4).arrayBuffer());
    const last=!!(bh[0]&0x80),type=bh[0]&0x7F,len=(bh[1]<<16)|(bh[2]<<8)|bh[3];
    p+=4;
    if(type===6&&len>32&&len<(6<<20)){
     const u=new Uint8Array(await file.slice(p,p+len).arrayBuffer()),dv=new DataView(u.buffer);
     let off=4;const mLen=dv.getUint32(off);off+=4;
     const mime=new TextDecoder().decode(u.subarray(off,off+mLen));off+=mLen;
     const dLen=dv.getUint32(off);off+=4+dLen+16;
     const iLen=dv.getUint32(off);off+=4;
     if(iLen>0&&off+iLen<=u.length)return{bytes:u.subarray(off,off+iLen),type:mime||'image/jpeg'};
    }
    p+=len;if(last)break;
   }
  }
 }catch{}
 return null;
}

const DESK_MQ=matchMedia('(min-width:740px),(pointer:coarse) and (max-height:500px) and (orientation:landscape)');

let META={fav:{},pin:{},done:{}};
try{
 const m=JSON.parse(localStorage.getItem('axLibMeta')||'null');
 if(m&&typeof m==='object')META={fav:m.fav||{},pin:m.pin||{},done:m.done||{}};
}catch{}
const saveMeta=()=>{try{localStorage.setItem('axLibMeta',JSON.stringify(META))}catch{}};

const ROOTS=new Map();
let L={name:'Library',items:[],subs:{},skip:0,scan:false,scanName:''};
let view=[],all=[],cwList=[],homeCache=[],more=240,hist={},scanId=0,lastP=0,lastLive=0,lastLiveN=0,userNav=0,pickClose=0,autoTried=0,backGuard=0,renSeq=0;
let selMode=false,ctxState=null,qTimer=0,lpSkip=0;
const SEL=new Set(),keyOf=new WeakMap();
const F={q:'',f:'all',wf:'all',s:'name',m:'tree',p:''};
const AF={tab:'folders',q:'',wf:'all',s:'name',p:''};
let appMode='classic',appView='auto',lastNavStr='',hasSavedNav=false,navReady=false;
try{if(localStorage.axlm==='flat'||localStorage.axlm==='tree')F.m=localStorage.axlm}catch{}
try{appMode=localStorage.axAppMode==='app'?'app':'classic'}catch{}
try{appView=['list','grid'].includes(localStorage.axAppView)?localStorage.axAppView:'auto'}catch{}
try{
 const nv=JSON.parse(localStorage.getItem('axLibNav')||'null');
 if(nv&&typeof nv==='object'){
  hasSavedNav=true;
  if(typeof nv.fp==='string')F.p=nv.fp;
  if(['all','v','a'].includes(nv.ff))F.f=nv.ff;
  if(typeof nv.ap==='string')AF.p=nv.ap;
  if(['folders','videos','audio','fav'].includes(nv.at))AF.tab=nv.at;
 }
}catch{}
const saveNav=()=>{
 const s=JSON.stringify({fp:F.p,ff:F.f,ap:AF.p,at:AF.tab});
 if(s===lastNavStr)return;lastNavStr=s;
 try{localStorage.setItem('axLibNav',s)}catch{}
};

function init(){
 document.head.insertAdjacentHTML('beforeend','<style>'+[
 '#lib{position:fixed;inset:0;z-index:60;display:flex;flex-direction:column;overflow:hidden;color:var(--tx);background:radial-gradient(700px 320px at 85% -8%,color-mix(in srgb,var(--ac) 16%,transparent),transparent),var(--bg);padding:max(10px,env(safe-area-inset-top)) max(12px,env(safe-area-inset-right)) max(8px,env(safe-area-inset-bottom)) max(12px,env(safe-area-inset-left))}',
 '#lib[hidden]{display:none!important}#lib>*{width:100%;max-width:1360px;margin-inline:auto;box-sizing:border-box;min-width:0}#lib .i{width:19px;height:19px;flex:none}',
 '#lib .hd{display:flex;align-items:center;gap:8px;margin-bottom:8px}',
 '#lib .ti{flex:1;min-width:0}#lib .ti b{display:block;font-size:17px;font-weight:800;line-height:1.2;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}#lib .ti small{display:block;color:var(--mut);font-size:12px;margin-top:1px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
 '#lib .ib{flex:none;width:38px;height:38px;padding:0;display:grid;place-items:center;border-radius:12px}',
 '#libsb.on{background:var(--grad);color:#171000}',
 '#lib .sr{position:relative;margin-bottom:8px;display:none}#lib .sr.open{display:block}#lib .sr>.i{position:absolute;left:12px;top:50%;margin-top:-9px;width:18px;height:18px;color:var(--mut);pointer-events:none}',
 '#lib .sr input{display:block;width:100%;box-sizing:border-box;background:var(--inp);color:var(--tx);border:1px solid var(--line);border-radius:12px;padding:9px 38px;font:inherit}#lib .sr input:focus{outline:0;border-color:var(--ac)}',
 '#libqx{position:absolute;right:5px;top:50%;transform:translateY(-50%);width:30px;height:30px;min-height:0;padding:0;display:grid;place-items:center;border-radius:8px;background:none;color:var(--mut)}#libqx:hover{background:var(--btn);color:var(--tx)}#libqx .i{width:16px;height:16px}',
 '#lib .ct{display:flex;flex-wrap:wrap;align-items:center;gap:6px;margin-bottom:6px}',
 '#lib .sg{display:flex;background:var(--btn);border-radius:11px;padding:3px;min-width:0}',
 '#lib .sg button{flex:1;min-width:0;min-height:0;display:inline-flex;align-items:center;justify-content:center;gap:5px;background:none;padding:5px 10px;border-radius:8px;font-size:12.5px;white-space:nowrap}#lib .sg button .i{width:15px;height:15px}',
 '#lib .sg button.on{background:var(--grad);color:#171000;font-weight:700}',
 '#libm{flex:1 1 100%}#libf{flex:1 1 0;min-width:140px}',
 '#libst,#axap-st{position:relative;display:inline-flex;align-items:center;gap:6px;height:35px;min-height:0;padding:0 11px;border-radius:11px;background:var(--btn);border:1px solid var(--line);color:var(--tx);font-size:12.5px;font-weight:600;white-space:nowrap;transition:border-color .15s,background-color .15s}',
 '#libst:hover,#axap-st:hover{background:var(--btnh);border-color:color-mix(in srgb,var(--ac) 45%,var(--line))}',
 '#libst.hasf,#axap-st.hasf{border-color:var(--ac);background:color-mix(in srgb,var(--ac) 14%,var(--panel))}',
 '#libst .i,#axap-st .i{width:14px;height:14px;color:var(--act)}#libst .ar,#axap-st .ar{width:14px;height:14px;color:var(--mut)}',
 '.af-chip{display:inline-flex;align-items:center;gap:5px;height:30px;min-height:0;padding:0 10px;border-radius:99px;background:color-mix(in srgb,var(--ac) 18%,var(--panel));border:1px solid var(--ac);color:var(--act);font-size:12px;font-weight:700;white-space:nowrap}.af-chip[hidden]{display:none!important}.af-chip .i{width:13px;height:13px}',
 '#libc{display:flex;align-items:center;gap:2px;overflow-x:auto;scrollbar-width:none;margin-bottom:6px;font-size:12.5px}#libc::-webkit-scrollbar{display:none}#libc:empty{display:none}',
 '#libc button{flex:none;min-height:0;display:inline-flex;align-items:center;gap:5px;background:none;padding:4px 8px;border-radius:8px;color:var(--mut);max-width:220px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}#libc button:hover{background:var(--btn);color:var(--tx)}#libc button:last-child{color:var(--tx);font-weight:700}#libc button .i{width:15px;height:15px}#libc i{display:inline-flex;color:var(--mut)}#libc i .i{width:13px;height:13px}',
 '#libr{flex:1;min-height:0;overflow:auto;display:grid;grid-template-columns:minmax(0,1fr);grid-auto-rows:max-content;gap:9px;align-content:start;padding:2px 1px 16px;overscroll-behavior:contain}',
 '#libr>h6,#libr>.lm,#libr>.rf,#libr>.ascan,#libr>.acw-w,#libr>.ahdr{grid-column:1/-1}',
 '#libr h6{margin:4px 4px 0;font-size:12px;font-weight:700;color:var(--mut);display:flex;gap:6px;align-items:center;white-space:nowrap;overflow:hidden}#libr h6::before{content:"";width:3px;height:12px;border-radius:2px;background:var(--grad);flex:none}',
 '#libr .li{position:relative;display:flex;gap:11px;align-items:center;width:100%;min-width:0;box-sizing:border-box;text-align:left;background:var(--panel);border:1px solid var(--line);border-radius:14px;padding:7px 36px 7px 7px;transition:transform .15s,border-color .15s,box-shadow .15s;-webkit-user-select:none;user-select:none}',
 '#libr .li:hover{transform:translateY(-2px);border-color:color-mix(in srgb,var(--ac) 55%,var(--line));box-shadow:0 10px 24px #0004}#libr .li.cur{border-color:var(--ac);background:color-mix(in srgb,var(--ac) 13%,var(--panel))}',
 '#libr .li.sel{border-color:var(--ac);box-shadow:0 0 0 2px color-mix(in srgb,var(--ac) 34%,transparent);background:color-mix(in srgb,var(--ac) 11%,var(--panel))}',
 '#libr .th{position:relative;flex:none;width:118px;height:67px;border-radius:10px;overflow:hidden;background:color-mix(in srgb,var(--ac) 10%,var(--inp));display:grid;place-items:center;color:var(--ac)}#libr .th .i{width:24px;height:24px}',
 '#libr .th .du{position:absolute;right:5px;bottom:5px;z-index:2;background:#0a0d18d8;color:#fff;font:600 10.5px/1 system-ui;padding:3px 5px;border-radius:5px;font-style:normal;font-variant-numeric:tabular-nums}#libr .th .du:empty{display:none}',
 '#libr .th .pg{position:absolute;left:0;bottom:0;z-index:2;height:3px;background:var(--grad)}',
 '#libr .fo .th{width:56px;height:56px;border-radius:14px;background:radial-gradient(circle at 50% 35%,color-mix(in srgb,var(--ac) 30%,transparent),transparent 74%),color-mix(in srgb,var(--ac) 9%,var(--inp));box-shadow:inset 0 0 0 1px color-mix(in srgb,var(--ac) 22%,transparent)}',
 '#libr .fo.au .th{background:radial-gradient(circle at 50% 35%,#8b5cf642,transparent 74%),color-mix(in srgb,#8b5cf6 12%,var(--inp));box-shadow:inset 0 0 0 1px #8b5cf638}',
 '#libr .fo.addf{padding-right:10px;border-style:dashed;background:color-mix(in srgb,var(--panel) 55%,transparent)}#libr .fo.addf .th{background:color-mix(in srgb,var(--tx) 5%,transparent);box-shadow:none;color:var(--mut)}#libr .fo.addf:hover{border-color:var(--ac);background:var(--panel)}#libr .fo.addf:hover .th{color:var(--act);background:color-mix(in srgb,var(--ac) 14%,transparent)}',
 '#libr .fo .fbg{display:none;position:absolute;left:8px;bottom:8px;z-index:2;padding:3px 8px;border-radius:99px;background:color-mix(in srgb,var(--panel) 88%,transparent);border:1px solid var(--line);color:var(--tx);font-size:11px;font-weight:700;font-style:normal}',
 '#libr .fo .fpl{display:none;position:absolute;right:10px;bottom:10px;z-index:2;width:36px;height:36px;border-radius:50%;place-items:center;background:var(--grad);color:#171000;border:2px solid color-mix(in srgb,var(--panel) 88%,transparent);box-shadow:0 8px 18px -4px rgba(0,0,0,.38);opacity:0;transform:translateY(8px) scale(.86);transition:opacity .18s,transform .22s}#libr .fo .fpl .i{width:14px!important;height:14px!important;margin-left:2px}#libr .fo.au .fpl{background:linear-gradient(135deg,#a78bfa,#7c3aed);color:#fff}#libr .fo:hover .fpl{opacity:1;transform:none}',
 '#libr .tx{flex:1;min-width:0;display:flex;flex-direction:column;gap:3px}',
 '#libr .nm{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;overflow-wrap:anywhere;font-weight:600;font-size:13.5px;line-height:1.28}',
 '#libr .fo .nm{-webkit-line-clamp:1;font-size:14.5px;font-weight:700}',
 '#libr .tx small{color:var(--mut);font-size:11.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
 '#libr .lm{text-align:center;color:var(--mut);padding:28px 10px}#libr .lm .big{display:grid;place-items:center;width:70px;height:70px;margin:0 auto 12px;border-radius:50%;color:var(--ac);background:color-mix(in srgb,var(--ac) 14%,transparent)}#libr .lm .big .i{width:32px;height:32px}',
 '#libr .rf{justify-self:center;min-width:200px;padding:10px 18px;border-radius:12px}',
 '#lib .ac{display:flex;gap:8px;padding-top:8px}#lib .ac .ib{width:42px;height:42px}#libp{flex:1;min-width:0;height:42px;display:inline-flex;align-items:center;justify-content:center;gap:7px;border-radius:12px;font-size:14px;font-weight:700}#libp .i{width:15px;height:15px}',
 '@media(min-width:700px){#libm,#libf{flex:0 0 auto}#lib .sg button{padding:5px 12px}#libr{grid-template-columns:repeat(auto-fill,minmax(206px,1fr));gap:10px}#libr .li{flex-direction:column;align-items:stretch;gap:7px;padding:7px}#libr .th,#libr .fo .th{width:100%;height:auto;aspect-ratio:16/9;border-radius:10px}#libr .fo .fbg{display:inline-block}#libr .fo .fpl{display:grid}#libr .nm{font-size:13px;line-height:1.25}#lib .ac{justify-content:center}#libp{flex:0 1 240px}}',
 '@media(min-width:820px){#lib{display:grid;grid-template-columns:minmax(0,1fr) auto;grid-template-rows:auto auto auto auto minmax(0,1fr);column-gap:10px;padding:8px max(16px,calc(50% - 680px)) 6px}#lib>*{max-width:none;margin-inline:0}#lib .hd{grid-column:1/-1;grid-row:1;margin-bottom:6px}#lib .ti{display:flex;align-items:baseline;gap:10px}#lib .ti small{margin-top:0}#lib .sr{grid-column:1/-1;grid-row:2}#lib .ct{grid-column:1;grid-row:3;margin-bottom:6px}#lib .ac{grid-column:2;grid-row:3;width:auto;padding-top:0;margin-bottom:6px;align-items:center;gap:6px}#lib .ac .ib{width:34px;height:34px;border-radius:10px}#libp{flex:none;height:34px;padding:0 14px;border-radius:10px;font-size:13px}#libc{grid-column:1/-1;grid-row:4}#libr{grid-column:1/-1;grid-row:5}}',
 '#lib.emp .sr,#lib.emp .ct,#lib.emp #libc,#lib.emp .ac,#lib.emp #libsb{display:none}',
 '#libr .li{content-visibility:auto;contain-intrinsic-size:auto 82px}@media(min-width:700px){#libr .li{contain-intrinsic-size:auto 206px}}@keyframes libsp{to{transform:rotate(360deg)}}#libr .big.spin{animation:libsp 1.6s linear infinite}',
 '#pl{display:none!important}#libb svg{width:20px;height:20px}#obf{display:inline-flex;align-items:center;gap:8px}#obf .i{width:18px;height:18px}',
 '.th img.cov{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;display:block;z-index:1;pointer-events:none}',
 '.th.has-art{background:#0b0f1c}.th.has-art .ic{display:none!important}',
 '.th .ic{position:relative;z-index:1;display:grid;place-items:center;width:100%;height:100%}',
 '.art-f{width:40px;height:35px;filter:drop-shadow(0 6px 10px rgba(0,0,0,.22));transition:transform .22s cubic-bezier(.22,1,.36,1)}.li.fo:hover .art-f{transform:translateY(-2px) scale(1.06)}',
 '@media(min-width:700px){#libr .fo .art-f{width:76px;height:66px}}',
 '#libr .th.au0:not(.has-art),#axapp-list .th.au0:not(.has-art){background:linear-gradient(135deg,#6366f1,#8b5cf6 52%,#ec4899)}',
 '#libr .th.au1:not(.has-art),#axapp-list .th.au1:not(.has-art){background:linear-gradient(135deg,#0ea5e9,#2563eb 55%,#7c3aed)}',
 '#libr .th.au2:not(.has-art),#axapp-list .th.au2:not(.has-art){background:linear-gradient(135deg,#f43f5e,#e11d48 48%,#9333ea)}',
 '#libr .th.au3:not(.has-art),#axapp-list .th.au3:not(.has-art){background:linear-gradient(135deg,#10b981,#0d9488 52%,#0284c7)}',
 '#libr .th.au4:not(.has-art),#axapp-list .th.au4:not(.has-art){background:linear-gradient(135deg,#f59e0b,#ea580c 52%,#db2777)}',
 '.th .art-a{width:48px;height:48px;filter:drop-shadow(0 6px 12px rgba(0,0,0,.32));transition:transform .28s cubic-bezier(.22,1,.36,1)}.li:hover .th .art-a{transform:scale(1.07) rotate(12deg)}',
 '@media(min-width:700px){#libr .th .art-a{width:68px;height:68px}}',
 '.bgs{position:absolute;top:5px;left:5px;display:flex;gap:3px;flex-wrap:wrap;max-width:calc(100% - 34px);pointer-events:none;z-index:2}',
 '.bg{padding:2px 5px;border-radius:5px;background:rgba(10,13,24,.78);color:#fff;font:700 9.5px/1.15 system-ui;letter-spacing:.02em;border:1px solid rgba(255,255,255,.14)}',
 '.bg.r4k{background:var(--grad);color:#171000;border-color:transparent}.bg.r2k{background:linear-gradient(135deg,#a78bfa,#7c3aed);color:#fff;border-color:transparent}',
 '.bg.r1080{background:linear-gradient(135deg,#38bdf8,#2563eb);color:#fff;border-color:transparent}.bg.r720{background:rgba(15,23,42,.85);color:#e2e8f0;border-color:rgba(255,255,255,.22)}',
 '.bg.sub{background:rgba(14,165,233,.92);color:#fff;border-color:transparent}.bg.ok{background:rgba(16,185,129,.92);color:#fff;border-color:transparent}',
 '.fv-dot{position:absolute;left:5px;bottom:6px;width:18px;height:18px;border-radius:50%;background:rgba(10,13,24,.76);color:#fb7185;display:grid;place-items:center;pointer-events:none;z-index:2}.fv-dot .i{width:11px!important;height:11px!important}',
 '.pin-ic{display:inline-flex;vertical-align:-2px;margin-right:4px;color:var(--act)}.pin-ic .i{width:12px!important;height:12px!important}',
 '.mb{position:absolute;top:50%;right:6px;transform:translateY(-50%);width:28px;height:28px;border-radius:9px;display:grid;place-items:center;background:transparent;color:var(--mut);z-index:3;transition:background-color .14s,color .14s,transform .12s}.mb:hover{background:var(--btn);color:var(--tx)}.mb:active{transform:translateY(-50%) scale(.9)}.mb .i{width:15px!important;height:15px!important}',
 '.sel-ck{position:absolute;top:50%;right:8px;transform:translateY(-50%);width:22px;height:22px;border-radius:50%;border:2px solid var(--mut);background:transparent;color:#171000;display:grid;place-items:center;z-index:4}.li.sel .sel-ck{background:var(--grad);border-color:transparent}.sel-ck .i{width:13px!important;height:13px!important;opacity:0}.li.sel .sel-ck .i{opacity:1}',
 '@media(min-width:700px){#libr .mb{top:11px;right:11px;transform:none;width:26px;height:26px;background:rgba(10,13,24,.64);color:#fff}#libr .mb:hover{background:var(--ac);color:#171000}#libr .mb:active{transform:scale(.92)}#libr .sel-ck{top:11px;right:11px;transform:none;border-color:#fff;background:rgba(10,13,24,.5)}}',
 '.acw-w{margin:0 0 6px}.acw-w h6{margin:2px 2px 6px!important}',
 '.acw{display:flex;gap:9px;overflow-x:auto;padding:2px 1px 6px;scroll-snap-type:x proximity;scrollbar-width:none}.acw::-webkit-scrollbar{display:none}',
 '.acw-c{flex:none;width:168px;scroll-snap-align:start;display:flex;flex-direction:column;gap:5px;padding:6px;border-radius:14px;background:var(--panel);border:1px solid var(--line);text-align:left;transition:transform .15s,border-color .15s}@media(min-width:700px){.acw-c{width:200px}}.acw-c:hover{transform:translateY(-2px);border-color:var(--ac)}',
 '.acw-c .th{position:relative;width:100%!important;height:auto!important;aspect-ratio:16/9;border-radius:9px;overflow:hidden;background:color-mix(in srgb,var(--ac) 12%,var(--inp));display:grid;place-items:center;color:var(--ac)}',
 '.acw-c .th .du{position:absolute;right:5px;bottom:6px;z-index:2;background:#0a0d18d8;color:#fff;font:600 10px/1 system-ui;padding:3px 6px;border-radius:5px;font-style:normal}.acw-c .th .pg{position:absolute;left:0;bottom:0;z-index:2;height:3.5px;background:var(--grad)}',
 '.acw-c .nm{font-size:12.5px;font-weight:600;line-height:1.25;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;padding:0 2px}.acw-c small{font-size:11px;color:var(--mut);padding:0 2px 1px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
 '#ax-ctxb{position:fixed;inset:0;z-index:94;background:rgba(7,10,19,.52);-webkit-backdrop-filter:blur(4px);backdrop-filter:blur(4px);opacity:0;visibility:hidden;pointer-events:none;transition:opacity .18s,visibility .18s}#ax-ctxb.on{opacity:1;visibility:visible;pointer-events:auto}',
 '@media(min-width:641px){#ax-ctxb{background:transparent;-webkit-backdrop-filter:none;backdrop-filter:none}}',
 '#ax-ctx{position:fixed;z-index:95;min-width:214px;max-width:270px;padding:6px;border-radius:16px;background:color-mix(in srgb,var(--panel) 96%,transparent);-webkit-backdrop-filter:blur(22px) saturate(1.5);backdrop-filter:blur(22px) saturate(1.5);border:1px solid color-mix(in srgb,var(--tx) 14%,var(--line));box-shadow:0 20px 50px -12px rgba(0,0,0,.62);display:none;flex-direction:column;gap:2px;transform-origin:top right}#ax-ctx.on{display:flex;animation:libpop .15s cubic-bezier(.2,.9,.3,1.1)}',
 '#ax-ctx .ct-h{display:none;padding:4px 10px 8px;border-bottom:1px solid var(--line);margin-bottom:4px}#ax-ctx .ct-h b{display:block;font-size:14px;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}#ax-ctx .ct-h small{display:block;font-size:11.5px;color:var(--mut);margin-top:2px}',
 '#ax-ctx .ct-lb{padding:6px 10px 3px;font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:.05em;color:var(--mut)}',
 '#ax-ctx .ct-pills{display:flex;flex-wrap:wrap;gap:5px;padding:3px 6px 6px}#ax-ctx .ct-pills button{flex:1 1 auto;justify-content:center;padding:6px 10px;border-radius:9px;background:var(--btn);font-size:12px;font-weight:600;border:1px solid transparent}#ax-ctx .ct-pills button.on{background:var(--grad);color:#171000}',
 '#ax-ctx button{display:flex;align-items:center;gap:10px;width:100%;min-height:0;padding:9px 10px;border-radius:10px;background:none;color:var(--tx);font-size:13px;font-weight:500;text-align:left;transition:background-color .12s}#ax-ctx button:hover{background:var(--btn)}#ax-ctx button.on{background:color-mix(in srgb,var(--ac) 16%,transparent);color:var(--act);font-weight:700}',
 '#ax-ctx button .i{width:16px;height:16px;color:var(--act);flex:none}#ax-ctx button.fav-on .i{color:#fb7185}#ax-ctx button.dng .i,#ax-ctx button.dng{color:#f87171}#ax-ctx hr{border:0;border-top:1px solid var(--line);margin:4px 6px}',
 '@media(max-width:640px){#ax-ctx{left:10px!important;right:10px!important;top:auto!important;bottom:max(10px,env(safe-area-inset-bottom))!important;max-width:none;border-radius:22px;padding:18px 10px 10px;max-height:78vh;overflow:auto;transform-origin:bottom center}#ax-ctx::before{content:"";position:absolute;top:7px;left:50%;width:38px;height:4px;margin-left:-19px;border-radius:99px;background:color-mix(in srgb,var(--tx) 24%,transparent)}#ax-ctx.on{animation:axSheetUp .22s cubic-bezier(.22,1,.36,1)}#ax-ctx .ct-h{display:block}#ax-ctx button{padding:11px 12px;font-size:14px;border-radius:12px}#ax-ctx .ct-pills button{padding:9px 10px;font-size:13px}}',
 '@keyframes axSheetUp{from{opacity:.4;transform:translateY(30px)}to{opacity:1;transform:none}}@keyframes libpop{from{opacity:0;transform:translateY(-4px) scale(.96)}to{opacity:1;transform:none}}',
 '#ax-info{position:fixed;inset:0;z-index:98;display:flex;align-items:center;justify-content:center;padding:16px;background:rgba(7,10,19,.62);-webkit-backdrop-filter:blur(6px);backdrop-filter:blur(6px);opacity:0;visibility:hidden;pointer-events:none;transition:opacity .16s,visibility .16s}#ax-info.on{opacity:1;visibility:visible;pointer-events:auto}',
 '#ax-info .inc{width:100%;max-width:400px;background:var(--panel);color:var(--tx);border:1px solid var(--line);border-radius:20px;padding:16px;box-shadow:var(--sh)}#ax-info .inh{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:12px}#ax-info .inh b{font-size:15.5px;font-weight:800}#ax-info .inh button{width:30px;height:30px;min-height:0;padding:0;border-radius:50%;display:grid;place-items:center;background:var(--btn)}#ax-info .inh button .i{width:15px;height:15px}',
 '#ax-info dl{display:grid;grid-template-columns:auto 1fr;gap:8px 14px;margin:0;font-size:13px}#ax-info dt{color:var(--mut);font-weight:600}#ax-info dd{margin:0;word-break:break-word;text-align:right;font-weight:500}',
 '#ax-selbar{position:fixed;left:50%;bottom:max(14px,env(safe-area-inset-bottom));transform:translate(-50%,24px);z-index:92;display:flex;align-items:center;gap:6px;padding:7px 9px;border-radius:16px;background:color-mix(in srgb,var(--panel) 95%,transparent);-webkit-backdrop-filter:blur(20px) saturate(1.5);backdrop-filter:blur(20px) saturate(1.5);border:1px solid color-mix(in srgb,var(--ac) 45%,var(--line));box-shadow:0 18px 44px -10px rgba(0,0,0,.6);opacity:0;visibility:hidden;pointer-events:none;transition:opacity .18s,transform .22s cubic-bezier(.22,1,.36,1),visibility .18s;max-width:calc(100vw - 20px)}#ax-selbar.on{opacity:1;visibility:visible;pointer-events:auto;transform:translate(-50%,0)}',
 '#ax-selbar .scnt{font-size:12.5px;font-weight:700;padding:0 6px;white-space:nowrap}#ax-selbar button{min-height:0;height:34px;padding:0 11px;border-radius:10px;display:inline-flex;align-items:center;gap:5px;font-size:12.5px;font-weight:600;white-space:nowrap;background:var(--btn);color:var(--tx)}#ax-selbar button .i{width:14px;height:14px}#ax-selbar button.go{background:var(--grad);color:#171000}',
 '.ascan{position:relative;overflow:hidden;display:flex;align-items:center;gap:10px;padding:9px 11px;border-radius:14px;background:color-mix(in srgb,var(--ac) 11%,var(--panel));border:1px solid color-mix(in srgb,var(--ac) 34%,var(--line));margin-bottom:2px}.ascan::after{content:"";position:absolute;left:0;bottom:0;height:2.5px;width:42%;background:var(--grad);border-radius:99px;animation:axScanBar 1.25s ease-in-out infinite}@keyframes axScanBar{0%{transform:translateX(-110%)}100%{transform:translateX(270%)}}',
 '.ascan .aspin{width:18px;height:18px;border-radius:50%;flex:none;border:2.5px solid color-mix(in srgb,var(--ac) 28%,transparent);border-top-color:var(--ac);animation:libsp .75s linear infinite}.ascan .astx{flex:1;min-width:0}.ascan .astx b{display:block;font-size:12.5px;font-weight:700;line-height:1.2}.ascan .astx small{display:block;font-size:11.5px;color:var(--mut);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-variant-numeric:tabular-nums}.ascan button{flex:none;min-height:0;height:28px;padding:0 11px;border-radius:8px;background:var(--btn);border:1px solid var(--line);color:var(--tx);font-size:12px;font-weight:600}.ascan button:hover{background:#e5484d;border-color:#e5484d;color:#fff}',
 '#ax-appm-row{flex-wrap:nowrap!important;align-items:center;gap:10px}#ax-appm-row>span:first-child{flex:1;min-width:0}',
 '.ax-msw{position:relative;flex:none;display:grid;grid-template-columns:1fr 1fr;padding:3px;border-radius:13px;background:color-mix(in srgb,var(--tx) 8%,transparent);border:1px solid color-mix(in srgb,var(--tx) 12%,var(--line));box-shadow:inset 0 1px 3px rgba(0,0,0,.16)}.ax-msw-th{position:absolute;top:3px;bottom:3px;left:3px;width:calc(50% - 3px);border-radius:10px;background:var(--grad);box-shadow:0 5px 14px -4px color-mix(in srgb,var(--ac) 80%,transparent);transform:translateX(calc(var(--mi,0) * 100%));transition:transform .32s cubic-bezier(.34,1.35,.64,1);pointer-events:none;z-index:0}',
 '.ax-msw button{position:relative;z-index:1;display:inline-flex;align-items:center;justify-content:center;gap:5px;min-height:0!important;height:30px;padding:0 11px!important;border:0!important;border-radius:10px!important;background:transparent!important;color:var(--mut)!important;font-size:12.5px!important;font-weight:700!important;white-space:nowrap;cursor:pointer;transition:color .2s,transform .12s}.ax-msw button.on{color:#171000!important}.ax-msw button .i{width:13.5px;height:13.5px;flex:none}',
 'body.ax-app{padding:0!important;overflow:hidden!important;background:#000!important}body.ax-app .wrap{width:100%!important;max-width:none!important;height:100vh!important;height:100dvh!important}body.ax-app .top,body.ax-app .panel,body.ax-app #recw{display:none!important}',
 'body.ax-app #stage,body.ax-app #stage.vert{width:100%!important;height:100vh!important;height:100dvh!important;aspect-ratio:auto!important;border-radius:0!important;margin:0!important;box-shadow:none!important}body.ax-app #ttl{padding-left:max(62px,calc(54px + env(safe-area-inset-left,0px)))}',
 '#axapp-back{display:none;position:absolute;top:calc(10px + env(safe-area-inset-top,0px));left:calc(10px + env(safe-area-inset-left,0px));z-index:45;width:42px;height:42px;min-height:0;padding:0;border-radius:50%;background:rgba(10,13,24,.72);-webkit-backdrop-filter:blur(6px);backdrop-filter:blur(6px);color:#fff;border:1px solid #ffffff2e;align-items:center;justify-content:center;touch-action:manipulation;transition:opacity .25s,background-color .15s,transform .12s}#axapp-back:hover{background:#000d}#axapp-back:active{transform:scale(.93)}#axapp-back .i{width:20px;height:20px}body.ax-app #axapp-back{display:inline-flex}body.ax-app #stage.idle:not(.failed) #axapp-back{opacity:0;pointer-events:none}',
 '#axapp{position:fixed;inset:0;z-index:65;display:grid;grid-template-columns:minmax(0,1fr);grid-template-rows:auto auto auto auto minmax(0,1fr) auto auto;overflow:hidden;color:var(--tx);background:radial-gradient(740px 320px at 85% -8%,color-mix(in srgb,var(--ac) 16%,transparent),transparent),var(--bg);padding:max(10px,env(safe-area-inset-top)) max(12px,env(safe-area-inset-right)) 0 max(12px,env(safe-area-inset-left))}',
 '#axapp[hidden],#axapp [hidden]{display:none!important}#axapp>*{min-width:0;box-sizing:border-box}#axapp button{touch-action:manipulation}#axapp .i{width:20px;height:20px;flex:none}',
 '#axapp .ahd{grid-column:1/-1;grid-row:1;display:flex;align-items:center;gap:9px;min-height:44px;margin-bottom:8px;position:relative;z-index:40}#axapp .alogo{width:36px;height:36px;border-radius:12px;flex:none;box-shadow:0 6px 16px -4px color-mix(in srgb,var(--ac) 65%,transparent)}',
 '#axapp .ati{flex:1;min-width:0}#axapp .ati b{display:block;font-size:18px;font-weight:800;line-height:1.15;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}#axapp .ati small{display:block;color:var(--mut);font-size:12px;line-height:1.25;margin-top:1px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
 '#axapp .aib{flex:none;width:40px;height:40px;min-height:0;padding:0;display:grid;place-items:center;border-radius:12px}#axapp .aib .i{width:19px;height:19px}#axapp .aib.on{background:var(--grad);color:#171000}',
 '#axap-fow{position:relative;flex:none;z-index:45}#axap-fow.open #axap-fo{background:var(--grad);color:#171000}',
 '#axap-fom{position:absolute;top:calc(100% + 8px);right:0;min-width:228px;padding:6px;border-radius:17px;background:color-mix(in srgb,var(--panel) 95%,transparent);-webkit-backdrop-filter:blur(22px) saturate(1.5);backdrop-filter:blur(22px) saturate(1.5);border:1px solid color-mix(in srgb,var(--tx) 14%,var(--line));box-shadow:0 22px 54px -12px rgba(0,0,0,.55);display:none;flex-direction:column;gap:4px;transform-origin:top right;z-index:50}.lite #axap-fom{-webkit-backdrop-filter:none;backdrop-filter:none;background:var(--panel)}#axap-fow.open #axap-fom{display:flex;animation:libpop .16s cubic-bezier(.2,.9,.3,1.1)}',
 '#axap-fom button{display:flex;align-items:center;gap:11px;width:100%;min-height:0;padding:9px 10px;border-radius:12px;background:transparent;color:var(--tx);text-align:left}#axap-fom button:hover{background:color-mix(in srgb,var(--tx) 7%,transparent)}#axap-fom .fmi{width:36px;height:36px;border-radius:11px;flex:none;display:grid;place-items:center;background:color-mix(in srgb,var(--ac) 16%,var(--inp));color:var(--act)}#axap-fom .fmi .i{width:18px;height:18px}#axap-fom .fmi.v{background:linear-gradient(145deg,#8b5cf62e,#38bdf81c);color:#7c3aed}:root[data-theme=dark] #axap-fom .fmi.v{color:#a78bfa}#axap-fom .fmt{flex:1;min-width:0}#axap-fom .fmt b{display:block;font-size:13.5px;font-weight:700}#axap-fom .fmt small{display:block;font-size:11.5px;color:var(--mut);margin-top:2px}',
 '#axapp .asr{grid-column:1/-1;grid-row:2;position:relative;margin-bottom:8px;display:none}#axapp .asr.open{display:block}#axapp .asr>.i{position:absolute;left:12px;top:50%;margin-top:-9px;width:18px;height:18px;color:var(--mut);pointer-events:none}#axapp .asr input{display:block;width:100%;box-sizing:border-box;background:var(--inp);color:var(--tx);border:1px solid var(--line);border-radius:13px;padding:10px 38px;font:inherit;font-size:14px}#axapp .asr input:focus{outline:0;border-color:var(--ac)}#axap-qx{position:absolute;right:5px;top:50%;transform:translateY(-50%);width:32px;height:32px;min-height:0;padding:0;display:grid;place-items:center;border-radius:8px;background:none;color:var(--mut)}#axap-qx .i{width:16px;height:16px}',
 '#axapp .act{grid-column:1/-1;grid-row:3;display:flex;align-items:center;gap:7px;margin-bottom:7px;min-height:36px}#axapp .asp{flex:1}#axap-vw,#axap-sh{width:35px;height:35px;min-height:0;padding:0;border-radius:10px;display:grid;place-items:center;flex:none}#axap-vw .i,#axap-sh .i{width:16px;height:16px}#axap-pl{height:35px;min-height:0;padding:0 13px;border-radius:10px;display:inline-flex;align-items:center;gap:6px;font-size:13px;font-weight:700;flex:none}#axap-pl .i{width:14px;height:14px}',
 '#axap-c{grid-column:1/-1;grid-row:4;display:flex;align-items:center;gap:2px;overflow-x:auto;scrollbar-width:none;margin-bottom:7px;font-size:13px}#axap-c::-webkit-scrollbar{display:none}#axap-c:empty{display:none}#axap-c button{flex:none;min-height:0;display:inline-flex;align-items:center;gap:5px;background:none;padding:5px 8px;border-radius:8px;color:var(--mut);max-width:200px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}#axap-c button:last-child{color:var(--tx);font-weight:700}#axap-c button .i{width:15px;height:15px}#axap-c i{display:inline-flex;color:var(--mut)}#axap-c i .i{width:13px;height:13px}#axapp.emp .asr,#axapp.emp .act,#axapp.emp #axap-c,#axapp.emp #axap-sb{display:none}',
 '#axapp-list{grid-column:1/-1;grid-row:5;min-height:0;overflow:auto;display:grid;grid-template-columns:minmax(0,1fr);grid-auto-rows:max-content;gap:9px;align-content:start;padding:3px 2px 18px;overscroll-behavior:contain;scrollbar-width:thin;scrollbar-color:var(--line) transparent}#axapp-list.tab-in{animation:axTabIn .22s cubic-bezier(.22,1,.36,1)}@keyframes axTabIn{from{opacity:.35;transform:translateY(7px)}to{opacity:1;transform:none}}',
 '#axapp-list::-webkit-scrollbar{width:6px}#axapp-list::-webkit-scrollbar-thumb{background:var(--line);border-radius:99px}#axapp-list>h6,#axapp-list>.ahdr,#axapp-list>.lm,#axapp-list>.rf,#axapp-list>.ahub,#axapp-list>.afg,#axapp-list>.ascan,#axapp-list>.acw-w{grid-column:1/-1}',
 '#axapp-list h6{margin:5px 2px 2px;font-size:12.5px;font-weight:700;color:var(--mut);display:flex;gap:6px;align-items:center;white-space:nowrap;overflow:hidden}#axapp-list h6::before{content:"";width:3px;height:13px;border-radius:2px;background:var(--grad);flex:none}.ahdr{display:flex;align-items:center;justify-content:space-between;gap:8px;margin:2px 2px 4px}.ahdr h6{margin:0!important}.apick{display:inline-flex;align-items:center;gap:6px;height:31px;min-height:0;padding:0 11px;border-radius:10px;background:var(--btn);border:1px solid var(--line);color:var(--tx);font-size:12px;font-weight:600}.apick .i{width:14px;height:14px;color:var(--act)}',
 '#axapp-list .afg{display:grid;grid-template-columns:minmax(0,1fr);gap:9px}',
 '#axapp-list .li{position:relative;display:flex;gap:11px;align-items:center;width:100%;min-width:0;box-sizing:border-box;text-align:left;background:var(--panel);border:1px solid var(--line);border-radius:15px;padding:8px 36px 8px 8px;transition:transform .16s cubic-bezier(.22,1,.36,1),border-color .16s,box-shadow .16s;content-visibility:auto;contain-intrinsic-size:auto 84px;-webkit-user-select:none;user-select:none}',
 '#axapp-list .li:hover{transform:translateY(-2px);border-color:color-mix(in srgb,var(--ac) 56%,var(--line));box-shadow:0 12px 26px -10px #0004}#axapp-list .li.cur{border-color:var(--ac);background:color-mix(in srgb,var(--ac) 13%,var(--panel))}#axapp-list .li.sel{border-color:var(--ac);box-shadow:0 0 0 2px color-mix(in srgb,var(--ac) 34%,transparent);background:color-mix(in srgb,var(--ac) 11%,var(--panel))}',
 '#axapp-list .th{position:relative;flex:none;width:118px;height:67px;border-radius:10px;overflow:hidden;background:color-mix(in srgb,var(--ac) 11%,var(--inp));display:grid;place-items:center;color:var(--ac)}#axapp-list .th .i{width:24px;height:24px}',
 '#axapp-list .th .du{position:absolute;right:5px;bottom:5px;z-index:2;background:#0a0d18d8;color:#fff;font:600 10.5px/1 system-ui;padding:3px 5px;border-radius:5px;font-style:normal;font-variant-numeric:tabular-nums}#axapp-list .th .du:empty{display:none}#axapp-list .th .pg{position:absolute;left:0;bottom:0;z-index:2;height:3px;background:var(--grad)}',
 '#axapp-list .fo .th{width:56px;height:56px;border-radius:14px;background:radial-gradient(circle at 50% 35%,color-mix(in srgb,var(--ac) 30%,transparent),transparent 74%),color-mix(in srgb,var(--ac) 9%,var(--inp));box-shadow:inset 0 0 0 1px color-mix(in srgb,var(--ac) 22%,transparent)}',
 '#axapp-list .fo.au .th{background:radial-gradient(circle at 50% 35%,#8b5cf642,transparent 74%),color-mix(in srgb,#8b5cf6 12%,var(--inp));box-shadow:inset 0 0 0 1px #8b5cf638}#axapp-list .fo.addf{padding-right:12px;border-style:dashed;background:color-mix(in srgb,var(--panel) 55%,transparent)}#axapp-list .fo.addf .th{background:color-mix(in srgb,var(--tx) 5%,transparent);box-shadow:none;color:var(--mut)}',
 '#axapp-list .fo .fbg{display:none;position:absolute;left:8px;bottom:8px;z-index:2;padding:3px 8px;border-radius:99px;background:color-mix(in srgb,var(--panel) 88%,transparent);border:1px solid var(--line);color:var(--tx);font-size:11px;font-weight:700;font-style:normal}',
 '#axapp-list .fo .fpl{display:none;position:absolute;right:10px;bottom:10px;z-index:2;width:36px;height:36px;border-radius:50%;place-items:center;background:var(--grad);color:#171000;border:2px solid color-mix(in srgb,var(--panel) 88%,transparent);opacity:0;transform:translateY(8px) scale(.86);transition:opacity .18s,transform .22s}#axapp-list .fo .fpl .i{width:14px!important;height:14px!important;margin-left:2px}#axapp-list .fo.au .fpl{background:linear-gradient(135deg,#a78bfa,#7c3aed);color:#fff}#axapp-list .fo:hover .fpl{opacity:1;transform:none}',
 '#axapp-list .tx{flex:1;min-width:0;display:flex;flex-direction:column;gap:3px}#axapp-list .nm{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;overflow-wrap:anywhere;font-weight:600;font-size:14px;line-height:1.3}#axapp-list .fo .nm{-webkit-line-clamp:1;font-size:15px;font-weight:700}#axapp-list .tx small{color:var(--mut);font-size:12px;line-height:1.25;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-variant-numeric:tabular-nums}',
 '#axapp-list .lm{text-align:center;color:var(--mut);padding:28px 10px}#axapp-list .lm .big{display:grid;place-items:center;width:62px;height:62px;margin:0 auto 10px;border-radius:50%;color:var(--ac);background:color-mix(in srgb,var(--ac) 14%,transparent)}#axapp-list .lm .big .i{width:30px;height:30px}#axapp-list .big.spin{animation:libsp 1.6s linear infinite}#axapp-list .rf{justify-self:center;min-width:190px;padding:10px 18px;border-radius:12px;font-size:13.5px}',
 '#axapp-list.v-grid{grid-template-columns:repeat(2,minmax(0,1fr));gap:9px}#axapp-list.v-grid .afg{grid-template-columns:repeat(2,minmax(0,1fr));gap:9px}#axapp-list.v-grid .li{flex-direction:column;align-items:stretch;gap:7px;padding:7px;contain-intrinsic-size:auto 178px}#axapp-list.v-grid .li .th{width:100%;height:auto;aspect-ratio:16/9;border-radius:10px}#axapp-list.v-grid .mb{top:11px;right:11px;transform:none;width:26px;height:26px;background:rgba(10,13,24,.66);color:#fff}#axapp-list.v-grid .sel-ck{top:11px;right:11px;transform:none;border-color:#fff;background:rgba(10,13,24,.5)}#axapp-list.v-grid .fo .art-f{width:58px;height:51px}#axapp-list.v-grid .th .art-a{width:56px;height:56px}#axapp-list.v-grid .fo .fbg{display:inline-block}#axapp-list.v-grid .tx{padding:0 2px 2px}#axapp-list.v-grid .nm{font-size:13px}#axapp-list.v-grid .fo .nm{font-size:13.5px}#axapp-list.v-grid .tx small{font-size:11.5px}',
 '#axapp .ahub{max-width:460px;width:100%;margin:16px auto 6px;padding:22px 18px 18px;border-radius:22px;background:var(--panel);border:1px solid var(--line);box-shadow:0 14px 36px -16px #0007;text-align:center}#axapp .ahub .ao{width:56px;height:56px;margin:0 auto 12px;border-radius:16px;display:grid;place-items:center;background:color-mix(in srgb,var(--ac) 18%,var(--inp));color:var(--act)}#axapp .ahub .ao .i{width:28px;height:28px}#axapp .ahub b{display:block;font-size:17.5px;font-weight:800;margin-bottom:5px}#axapp .ahub p{margin:0 0 16px;font-size:13px;line-height:1.5;color:var(--mut)}#axapp .ahub .ab{display:grid;grid-template-columns:1fr;gap:9px}#axapp .ahub .go,#axapp .ahub .ab2{width:100%;height:44px;min-height:0;display:inline-flex;align-items:center;justify-content:center;gap:8px;border-radius:13px;font-size:14px}#axapp .ahub .ab2{background:var(--btn);border:1px solid var(--line)}#axapp .ahub .ab2 .i{width:16px;height:16px;color:var(--act)}@media(min-width:440px){#axapp .ahub .ab{grid-template-columns:1.25fr 1fr}}',
 '#axapp-np{grid-column:1/-1;grid-row:6;display:none;align-items:center;gap:10px;margin:4px 0 4px;padding:8px 11px 10px;border-radius:14px;position:relative;overflow:hidden;background:var(--panel);border:1px solid color-mix(in srgb,var(--ac) 44%,var(--line));cursor:pointer}#axapp-np.on{display:flex}#axapp-np .npb{width:36px;height:36px;min-height:0;padding:0;border-radius:50%;display:grid;place-items:center;background:var(--grad);color:#171000;flex:none}#axapp-np .npb .i{width:16px;height:16px}#axapp-np .npt{flex:1;min-width:0}#axapp-np .npt b{display:block;font-size:13.5px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}#axapp-np .npt small{display:block;font-size:11.5px;color:var(--mut);font-variant-numeric:tabular-nums}#axapp-np .npg{position:absolute;left:0;right:0;bottom:0;height:3px;background:var(--btn)}#axapp-np .npg i{display:block;height:100%;background:var(--grad);width:0}',
 '#axapp-nav{position:relative;grid-column:1/-1;grid-row:7;display:grid;grid-template-columns:repeat(4,1fr);gap:0;margin:4px 0 max(10px,env(safe-area-inset-bottom));padding:5px;border-radius:22px;background:color-mix(in srgb,var(--panel) 90%,transparent);-webkit-backdrop-filter:blur(20px) saturate(1.55);backdrop-filter:blur(20px) saturate(1.55);border:1px solid color-mix(in srgb,var(--tx) 12%,var(--line));box-shadow:0 14px 34px -10px rgba(0,0,0,.42)}.lite #axapp-nav{-webkit-backdrop-filter:none;backdrop-filter:none;background:var(--panel)}',
 '#axapp-nav .nav-ind{position:absolute;top:5px;bottom:5px;left:5px;width:calc((100% - 10px)/4);border-radius:17px;background:var(--grad);box-shadow:0 8px 22px -6px color-mix(in srgb,var(--ac) 78%,transparent);transform:translateX(calc(var(--ni,0) * 100%));transition:transform .36s cubic-bezier(.34,1.34,.64,1);pointer-events:none;z-index:0}',
 '#axapp-nav button{position:relative;z-index:1;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:3px;min-height:52px;padding:6px 4px;border-radius:17px;background:transparent;color:var(--mut);font-size:11.5px;font-weight:700;-webkit-tap-highlight-color:transparent;transition:color .22s,transform .14s}#axapp-nav button .i{width:20px;height:20px;transition:transform .26s cubic-bezier(.34,1.56,.64,1)}#axapp-nav button:hover{color:var(--tx);background:transparent}#axapp-nav button:active{transform:scale(.93)}#axapp-nav button.on{background:transparent;color:#171000}#axapp-nav button.on .i{transform:translateY(-1.5px) scale(1.08)}',
 '@media(min-width:740px),(pointer:coarse) and (max-height:500px) and (orientation:landscape){'+
  'body.ax-app #ttl{padding-left:max(56px,calc(48px + env(safe-area-inset-left,0px)))}#axapp-back{width:36px;height:36px}#axapp-back .i{width:18px;height:18px}'+
  '#axapp{grid-template-columns:auto minmax(0,1fr);grid-template-rows:auto auto auto auto minmax(0,1fr) auto;column-gap:8px;padding:10px max(18px,calc(50% - 680px)) 8px}'+
  '#axapp .i{width:18px;height:18px}#axapp .ahd{min-height:38px;gap:8px;margin-bottom:8px}#axapp .alogo{width:32px;height:32px;border-radius:10px}#axapp .aib{width:36px;height:36px;border-radius:11px}#axapp .aib .i{width:18px;height:18px}#axapp .ati{display:flex;align-items:baseline;gap:10px}#axapp .ati b{font-size:17px}#axapp .ati small{margin-top:0;font-size:12.5px}'+
  '#axapp-nav{grid-column:1;grid-row:3;display:inline-flex;margin:0 0 7px;padding:3px;gap:2px;height:36px;border-radius:11px;background:var(--btn);-webkit-backdrop-filter:none;backdrop-filter:none;border:0;box-shadow:none;align-self:center}#axapp-nav .nav-ind{display:none!important}#axapp-nav button{flex-direction:row;gap:6px;min-height:0;height:30px;padding:0 12px;border-radius:8px;font-size:12.5px;font-weight:600}#axapp-nav button .i{width:14px;height:14px;transform:none}#axapp-nav button:hover{color:var(--tx);background:var(--btn)}#axapp-nav button.on{background:var(--grad);color:#171000}#axapp-nav button.on .i{transform:none}#axapp.emp #axapp-nav{display:none}'+
  '#axapp .act{grid-column:2;grid-row:3;gap:6px;margin-bottom:7px;min-height:36px}#axap-st,#axap-vw,#axap-sh,#axap-pl{height:36px;border-radius:10px}#axap-vw,#axap-sh{width:36px}#axap-pl{padding:0 14px;font-size:13px}#axap-c{grid-column:1/-1;grid-row:4;margin-bottom:6px;font-size:12.5px}#axapp-list{grid-column:1/-1;grid-row:5;padding:6px 4px 20px}'+
  '#axapp-list:not(.v-list){grid-template-columns:repeat(auto-fill,minmax(212px,1fr));gap:12px}#axapp-list:not(.v-list) .afg{grid-template-columns:repeat(auto-fill,minmax(224px,1fr));gap:12px;margin-bottom:4px}#axapp-list:not(.v-list) .li{flex-direction:column;align-items:stretch;gap:8px;padding:8px;border-radius:15px;contain-intrinsic-size:auto 214px}#axapp-list:not(.v-list) .mb{top:12px;right:12px;transform:none;width:26px;height:26px;background:rgba(10,13,24,.66);color:#fff}#axapp-list:not(.v-list) .mb:hover{background:var(--ac);color:#171000}#axapp-list:not(.v-list) .sel-ck{top:12px;right:12px;transform:none;border-color:#fff;background:rgba(10,13,24,.5)}#axapp-list:not(.v-list) .li .th{width:100%;height:auto;aspect-ratio:16/9;border-radius:10px}#axapp-list:not(.v-list) .fo .art-f{width:78px;height:68px}#axapp-list:not(.v-list) .th .art-a{width:70px;height:70px}#axapp-list:not(.v-list) .fo .fbg{display:inline-block}#axapp-list:not(.v-list) .fo .fpl{display:grid}#axapp-list:not(.v-list) .tx{padding:0 3px 2px;gap:3px}#axapp-list:not(.v-list) .nm{font-size:13.5px;line-height:1.28}#axapp-list:not(.v-list) .fo .nm{font-size:14.5px;font-weight:700}'+
  '#axapp-list.v-list{grid-template-columns:repeat(2,minmax(0,1fr));gap:9px}#axapp-list.v-list .afg{grid-template-columns:repeat(2,minmax(0,1fr));gap:9px}#axapp-list.v-list .li{padding:6px 36px 6px 8px;gap:10px;border-radius:12px}#axapp-list.v-list .th{width:104px;height:59px}#axapp-list.v-list .fo .th{width:48px;height:48px}#axapp-list.v-list .fo .art-f{width:36px;height:32px}#axapp-list.v-list .th .art-a{width:42px;height:42px}#axapp-np{grid-column:1/-1;grid-row:6;margin:4px 0 0;padding:6px 9px 8px;border-radius:12px}}',
 '#axapp-set{position:fixed;inset:0;z-index:85;display:flex;align-items:center;justify-content:center;padding:14px;background:rgba(7,10,19,.62);-webkit-backdrop-filter:blur(8px);backdrop-filter:blur(8px);opacity:0;visibility:hidden;pointer-events:none;transition:opacity .18s,visibility .18s}#axapp-set.on{opacity:1;visibility:visible;pointer-events:auto}',
 '#axapp-set .asc{position:relative;overflow:hidden;width:100%;max-width:368px;background:color-mix(in srgb,var(--panel) 94%,transparent);-webkit-backdrop-filter:blur(24px) saturate(1.5);backdrop-filter:blur(24px) saturate(1.5);color:var(--tx);border:1px solid color-mix(in srgb,var(--tx) 14%,var(--line));border-radius:22px;padding:15px;box-shadow:0 28px 70px -14px rgba(0,0,0,.72);transform:translateY(12px) scale(.96);transition:transform .24s cubic-bezier(.22,1,.36,1)}.lite #axapp-set .asc{-webkit-backdrop-filter:none;backdrop-filter:none;background:var(--panel)}#axapp-set.on .asc{transform:none}',
 '#axapp-set .ash{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:11px}#axapp-set .ash-l{display:flex;align-items:center;gap:9px}#axapp-set .ash-ic{width:30px;height:30px;border-radius:10px;display:grid;place-items:center;background:var(--grad);color:#171000}#axapp-set .ash-ic .i{width:16px;height:16px}#axapp-set .ash b{display:block;font-size:15px;font-weight:800}#axapp-set .ash button{width:32px;height:32px;min-height:0;padding:0;border-radius:50%;display:grid;place-items:center;background:var(--btn)}#axapp-set .ash button .i{width:15px;height:15px}',
 '#axapp-set .asr2{padding:10px 11px;margin-bottom:7px;border-radius:15px;background:color-mix(in srgb,var(--tx) 4.5%,transparent);border:1px solid color-mix(in srgb,var(--tx) 7%,transparent)}#axapp-set .asr2:last-child{margin-bottom:0}#axapp-set .asr2.row{display:flex;align-items:center;justify-content:space-between;gap:10px}#axapp-set .asr2.row>span{margin-bottom:0;flex:1;min-width:0}#axapp-set .asr2>span{display:block;font-size:13px;font-weight:700;margin-bottom:7px}#axapp-set .asr2>span small{display:block;font-size:11.5px;font-weight:400;color:var(--mut);margin-top:2px}',
 '#axapp-set .assg{display:grid;grid-auto-flow:column;grid-auto-columns:1fr;gap:3px;padding:3px;border-radius:12px;background:color-mix(in srgb,var(--tx) 8%,transparent)}#axapp-set .assg button{display:inline-flex;align-items:center;justify-content:center;gap:5px;min-height:31px;padding:5px 8px;border-radius:9px;background:none;color:var(--mut);font-size:12px;font-weight:600}#axapp-set .assg button .i{width:14px;height:14px}#axapp-set .assg button.on{background:var(--grad);color:#171000;font-weight:700}',
 '@media(max-width:640px){#axapp-set{align-items:flex-end;padding:10px 10px max(12px,env(safe-area-inset-bottom,0px))}#axapp-set .asc{max-width:none;border-radius:22px 22px 18px 18px;padding:20px 14px 14px;transform:translateY(26px)}#axapp-set .asc::after{content:"";position:absolute;top:7px;left:50%;width:38px;height:4px;margin-left:-19px;border-radius:99px;background:color-mix(in srgb,var(--tx) 24%,transparent)}#axapp-set.on .asc{transform:none}#axapp-set .assg button{min-height:36px;font-size:12.5px}#axapp-set .ax-msw button{height:34px}}',
 '@media(prefers-reduced-motion:reduce){*{animation:none!important;transition:none!important}}'
 ].join('')+'</style>');

 const o=document.createElement('div');o.id='lib';o.hidden=true;
 o.innerHTML='<div class="hd"><button id="libx" class="ib" aria-label="Back">'+ic('back')+'</button><div class="ti"><b id="libt">Library</b><small id="libi"></small></div>'+
  '<button id="libsb" class="ib" title="Search (Ctrl+F)" aria-label="Search">'+ic('search')+'</button>'+
  '<button id="libo" class="ib" title="Add / open folder" aria-label="Add or open folder">'+ic('folderOpen')+'</button></div>'+
  '<div class="sr">'+ic('search')+'<input id="libq" type="search" placeholder="Search across all loaded folders…" autocomplete="off"><button id="libqx" type="button" title="Close search" aria-label="Close search">'+ic('x')+'</button></div>'+
  '<div class="ct"><div class="sg" id="libm"><button data-m="tree">'+ic('tree')+'<span>Folders</span></button><button data-m="flat">'+ic('list')+'<span>All files</span></button></div>'+
  '<div class="sg" id="libf"><button data-f="all">All</button><button data-f="v">Video</button><button data-f="a">Audio</button></div>'+
  '<button id="libst" type="button" aria-haspopup="menu">'+ic('sort')+'<span id="libsl">Name</span><svg class="i ar" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+P.down+'</svg></button>'+
  '<button id="lib-actf" class="af-chip" type="button" hidden><span id="lib-actft"></span>'+ic('x')+'</button></div>'+
  '<div id="libc"></div><div id="libr"></div>'+
  '<div class="ac"><button id="libsh" class="ib" title="Shuffle" aria-label="Shuffle">'+ic('shuffle')+'</button><button id="libp" class="go">'+ic('play')+'<span>Play all</span></button></div>';
 document.body.appendChild(o);

 const axApp=document.createElement('div');axApp.id='axapp';axApp.hidden=true;
 axApp.innerHTML='<div class="ahd">'+
  '<button id="axap-bk" class="aib" aria-label="Back" hidden>'+ic('back')+'</button>'+
  '<svg id="axap-lg" class="alogo" viewBox="0 0 64 64" aria-hidden="true"><defs><linearGradient id="axalg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffd36b"/><stop offset="1" stop-color="#f08a24"/></linearGradient></defs><rect width="64" height="64" rx="16" fill="#10131f"/><path d="M23 16 49 32 23 48Z" fill="url(#axalg)" stroke="url(#axalg)" stroke-width="6" stroke-linejoin="round"/></svg>'+
  '<div class="ati"><b id="axap-t">Axion</b><small id="axap-i"></small></div>'+
  '<button id="axap-sb" class="aib" title="Search (Ctrl+F)" aria-label="Search">'+ic('search')+'</button>'+
  '<div id="axap-fow"><button id="axap-fo" class="aib" type="button" title="Open video or folder" aria-label="Open video or folder" aria-haspopup="menu" aria-expanded="false">'+ic('folderOpen')+'</button>'+
  '<div id="axap-fom" role="menu">'+
   '<button type="button" role="menuitem" data-act="files"><span class="fmi v">'+ic('film')+'</span><span class="fmt"><b>Pick video / audio</b><small>Select file directly to play</small></span></button>'+
   '<button type="button" role="menuitem" data-act="folder"><span class="fmi">'+ic('folderOpen')+'</span><span class="fmt"><b>Add / open folder</b><small>Keep all folders on Home</small></span></button>'+
  '</div></div>'+
  '<button id="axap-cfg" class="aib" title="Settings" aria-label="Settings">'+ic('cog')+'</button></div>'+
  '<div class="asr">'+ic('search')+'<input id="axap-q" type="search" placeholder="Search across all loaded folders…" autocomplete="off"><button id="axap-qx" type="button" aria-label="Close search">'+ic('x')+'</button></div>'+
  '<nav id="axapp-nav" aria-label="App navigation"><span class="nav-ind" aria-hidden="true"></span><button type="button" data-tab="folders">'+ic('tree')+'<span>Folders</span></button><button type="button" data-tab="videos">'+ic('film')+'<span>Videos</span></button><button type="button" data-tab="audio">'+ic('music')+'<span>Audio</span></button><button type="button" data-tab="fav">'+ic('heart')+'<span>Saved</span></button></nav>'+
  '<div class="act">'+
  '<button id="axap-st" type="button" aria-haspopup="menu">'+ic('sort')+'<span id="axap-sl">Name</span><svg class="i ar" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+P.down+'</svg></button>'+
  '<button id="axap-actf" class="af-chip" type="button" hidden><span id="axap-actft"></span>'+ic('x')+'</button>'+
  '<button id="axap-vw" type="button" title="Switch grid / list view" aria-label="Switch grid or list view">'+ic('list')+'</button>'+
  '<span class="asp"></span>'+
  '<button id="axap-sh" type="button" title="Shuffle" aria-label="Shuffle">'+ic('shuffle')+'</button>'+
  '<button id="axap-pl" type="button" class="go">'+ic('play')+'<span>Play all</span></button></div>'+
  '<div id="axap-c"></div>'+
  '<div id="axapp-list"></div>'+
  '<div id="axapp-np" role="button" tabindex="0" aria-label="Return to player"><button type="button" class="npb" id="axnp-b" aria-label="Play or pause">'+ic('play')+'</button><div class="npt"><b id="axnp-t"></b><small id="axnp-s"></small></div><span class="npg"><i id="axnp-p"></i></span></div>';
 document.body.appendChild(axApp);

 const ctxBg=document.createElement('div');ctxBg.id='ax-ctxb';document.body.appendChild(ctxBg);
 const ctxEl=document.createElement('div');ctxEl.id='ax-ctx';ctxEl.setAttribute('role','menu');document.body.appendChild(ctxEl);
 const infoEl=document.createElement('div');infoEl.id='ax-info';infoEl.setAttribute('role','dialog');infoEl.setAttribute('aria-modal','true');
 infoEl.innerHTML='<div class="inc"><div class="inh"><b>File Info</b><button type="button" id="ax-infx" aria-label="Close">'+ic('x')+'</button></div><dl id="ax-infd"></dl></div>';
 document.body.appendChild(infoEl);
 const selBar=document.createElement('div');selBar.id='ax-selbar';
 selBar.innerHTML='<span class="scnt" id="ax-scnt">0 selected</span>'+
  '<button type="button" class="go" data-sa="play">'+ic('play')+'<span>Play</span></button>'+
  '<button type="button" data-sa="queue">'+ic('queue')+'<span>Queue</span></button>'+
  '<button type="button" data-sa="fav" aria-label="Favorite">'+ic('heart')+'</button>'+
  '<button type="button" data-sa="all">All</button>'+
  '<button type="button" data-sa="cancel" aria-label="Cancel">'+ic('x')+'</button>';
 document.body.appendChild(selBar);

 const axSet=document.createElement('div');axSet.id='axapp-set';axSet.setAttribute('role','dialog');axSet.setAttribute('aria-modal','true');
 axSet.innerHTML='<div class="asc"><div class="ash"><div class="ash-l"><span class="ash-ic">'+ic('cog')+'</span><b>App Settings</b></div><button type="button" id="axsx" aria-label="Close">'+ic('x')+'</button></div>'+
  '<div class="asr2 row"><span>Mode<small>Classic or folder app</small></span>'+MODE_SW('axs-mode')+'</div>'+
  '<div class="asr2"><span>View style</span><div class="assg" id="axs-view"><button type="button" data-v="auto">'+ic('spark')+'<span>Auto</span></button><button type="button" data-v="list">'+ic('list')+'<span>List</span></button><button type="button" data-v="grid">'+ic('grid')+'<span>Grid</span></button></div></div>'+
  '<div class="asr2"><span>Theme</span><div class="assg" id="axs-th"><button type="button" data-v="dark">'+ic('moon')+'<span>Dark</span></button><button type="button" data-v="light">'+ic('sun')+'<span>Light</span></button><button type="button" data-v="auto">'+ic('contrast')+'<span>Auto</span></button></div></div></div>';
 document.body.appendChild(axSet);

 const appBack=document.createElement('button');appBack.id='axapp-back';appBack.type='button';appBack.title='Back to folders';appBack.setAttribute('aria-label','Back to folders');
 appBack.innerHTML=ic('back');
 st.appendChild(appBack);

 const cPane=document.querySelector('#set .pane[data-p="c"]');
 if(cPane){
  const appRow=document.createElement('div');appRow.className='it ic';appRow.id='ax-appm-row';
  appRow.style.setProperty('--ri',MASK(P.phone));
  appRow.innerHTML='<span>App mode<small>Classic or folder app</small></span>'+MODE_SW('ax-appm-sw');
  const thBtn=cPane.querySelector('[data-th]'),thRow=thBtn&&thBtn.closest('.it');
  if(thRow)thRow.after(appRow);else cPane.append(appRow);
  const sw=document.getElementById('ax-appm-sw');
  if(sw)sw.onclick=e=>{const b=e.target.closest('button[data-v]');if(b)setAppMode(b.dataset.v,true)}}

 const body=$('#libr'),srEl=o.querySelector('.sr'),sbBtn=$('#libsb'),qInp=$('#libq'),sBtn=$('#libst'),sLbl=$('#libsl'),libActF=$('#lib-actf'),libActFt=$('#lib-actft');
 const aBody=$('#axapp-list'),aSrEl=axApp.querySelector('.asr'),aSbBtn=$('#axap-sb'),aQInp=$('#axap-q'),aSBtn=$('#axap-st'),aSLbl=$('#axap-sl'),aActF=$('#axap-actf'),aActFt=$('#axap-actft'),aCfgBtn=$('#axap-cfg'),aVwBtn=$('#axap-vw'),aNav=$('#axapp-nav');
 const aFoWrap=$('#axap-fow'),aFoBtn=$('#axap-fo'),aFoMenu=$('#axap-fom');
 const aNp=$('#axapp-np'),aNpBtn=$('#axnp-b'),aNpT=$('#axnp-t'),aNpS=$('#axnp-s'),aNpP=$('#axnp-p');
 const inp=document.createElement('input');inp.type='file';inp.multiple=true;inp.hidden=true;inp.setAttribute('webkitdirectory','');document.body.appendChild(inp);

 const isGridNow=()=>appView==='grid'||(appView==='auto'&&DESK_MQ.matches);
 const pickFiles=()=>{pickClose=1;setPickMenu(false);const fBtn=$('#of2')||$('#file');fBtn&&fBtn.click()};
 const redraw=(top,live)=>appMode==='app'?renderApp(top,live):render(top,live);

 const isFav=f=>!!META.fav[hk(f)];
 const isPin=k=>!!META.pin[k];
 const watchPct=f=>{const h=hist[hk(f)];return h&&h.dur>0?Math.min(100,Math.round(100*h.pos/h.dur)):0};
 const isWatched=f=>!!META.done[hk(f)]||watchPct(f)>=92;
 const isInProg=f=>{const h=hist[hk(f)];if(!h||!h.dur||isWatched(f))return false;const p=h.pos/h.dur;return h.pos>5&&p>.03&&p<.92};
 const matchWF=(x,wf)=>wf==='all'||(wf==='fav'?isFav(x.f):wf==='unw'?!isWatched(x.f):isInProg(x.f));
 const rootOf=p=>p?p.split('/')[0]:'';
 const thumbKey=x=>(x.a?'a3|':'v2|')+x.f.name+'|'+x.f.size+'|'+x.f.lastModified;

 function setSelMode(on){
  selMode=!!on;if(!selMode)SEL.clear();
  syncSelBar();redraw(0,1)}
 function syncSelBar(){
  const show=selMode&&(!o.hidden||!axApp.hidden);
  selBar.classList.toggle('on',show);
  $('#ax-scnt').textContent=SEL.size+' selected'}

 function closeCtx(){ctxState=null;ctxEl.classList.remove('on');ctxBg.classList.remove('on')}
 function showSheet(html,anchor,state){
  ctxState=state;ctxEl.innerHTML=html;ctxEl.classList.add('on');ctxBg.classList.add('on');
  if(innerWidth>640&&anchor){
   const r=anchor.getBoundingClientRect(),mw=ctxEl.offsetWidth||220,mh=ctxEl.offsetHeight||240;
   let lx=r.right-mw,ty=r.bottom+6;
   if(lx<10)lx=Math.max(10,r.left);
   if(lx+mw>innerWidth-10)lx=innerWidth-mw-10;
   if(ty+mh>innerHeight-10)ty=Math.max(10,r.top-mh-6);
   ctxEl.style.left=lx+'px';ctxEl.style.top=ty+'px';
  }
  syncBackGuard()}

 function openSortMenu(anchor,isApp){
  const curS=isApp?AF.s:F.s,curW=isApp?AF.wf:F.wf,curP=isApp?AF.p:F.p;
  const rName=rootOf(curP),rt=rName?ROOTS.get(rName):null;
  const wfList=isApp&&AF.tab==='fav'?[]:(isApp?WFILT.slice(0,3):WFILT);
  let html='<div class="ct-h"><b>Sort &amp; Options</b><small>Keep your library clean</small></div>';
  html+='<div class="ct-lb">Sort by</div><div class="ct-pills">'+SORT.map(([k,l])=>'<button type="button" data-cs="'+k+'" class="'+(k===curS?'on':'')+'">'+l+'</button>').join('')+'</div>';
  if(wfList.length)html+='<div class="ct-lb">Filter</div><div class="ct-pills">'+wfList.map(([k,l])=>'<button type="button" data-cw="'+k+'" class="'+(k===curW?'on':'')+'">'+l.replace(' media','')+'</button>').join('')+'</div>';
  if(view.length||(rt&&rt.h)){
   html+='<hr>';
   if(rt&&rt.h)html+='<button type="button" data-ca="refresh">'+ic('refresh')+'<span>Refresh '+esc(cleanName(rName))+'</span></button>';
   if(view.length)html+='<button type="button" data-ca="sel">'+ic('checkSq')+'<span>'+(selMode?'Exit select mode':'Select multiple')+'</span></button>';
  }
  showSheet(html,anchor,{kind:'sort',isApp,rName})}

 function openItemMenu(x,anchor){
  const fav=isFav(x.f),wd=isWatched(x.f),pg=watchPct(x.f);
  const html='<div class="ct-h"><b>'+esc(x.f.name)+'</b><small>'+MB(x.f.size)+' · '+esc(cleanName(tail(x.dir||x.root)))+'</small></div>'+
   '<button type="button" data-ca="play">'+ic('play')+'<span>Play now</span></button>'+
   '<button type="button" data-ca="next">'+ic('listVideo')+'<span>Play next</span></button>'+
   '<button type="button" data-ca="queue">'+ic('queue')+'<span>Add to queue</span></button>'+
   '<hr><button type="button" data-ca="fav" class="'+(fav?'fav-on':'')+'">'+ic(fav?'heartFill':'heart')+'<span>'+(fav?'Remove favorite':'Save to favorites')+'</span></button>'+
   '<button type="button" data-ca="watch">'+ic('check')+'<span>'+(wd?'Mark unwatched':'Mark as watched')+'</span></button>'+
   (pg>1?'<button type="button" data-ca="reset">'+ic('refresh')+'<span>Reset progress ('+pg+'%)</span></button>':'')+
   '<hr><button type="button" data-ca="sel1">'+ic('checkSq')+'<span>Select multiple</span></button>'+
   '<button type="button" data-ca="info">'+ic('info')+'<span>File info</span></button>';
  showSheet(html,anchor,{kind:'item',x})}

 function openFolderMenu(k,anchor){
  const d=homeCache.find(z=>z.k===k)||{k,loaded:ROOTS.has(k),hasH:!!(ROOTS.get(k)&&ROOTS.get(k).h),pin:isPin(k)};
  const html='<div class="ct-h"><b>'+esc(cleanName(k))+'</b><small>'+(d.loaded?'Loaded in library':'Saved folder')+'</small></div>'+
   (d.loaded?'<button type="button" data-fa="play">'+ic('play')+'<span>Play folder</span></button>':'<button type="button" data-fa="open">'+ic('folderOpen')+'<span>Open folder</span></button>')+
   '<button type="button" data-fa="pin">'+ic('pin')+'<span>'+(d.pin?'Unpin folder':'Pin to top')+'</span></button>'+
   (d.loaded&&d.hasH?'<button type="button" data-fa="ref">'+ic('refresh')+'<span>Refresh folder</span></button>':'')+
   '<hr><button type="button" data-fa="rm" class="dng">'+ic('trash')+'<span>Remove from Home</span></button>';
  showSheet(html,anchor,{kind:'folder',k})}

 function openInfo(x){
  const c=TC.get(thumbKey(x)),hs=hist[hk(x.f)];
  const hasSub=!!L.subs[keyOf.get(x.f)],ri=!x.a?resInfo(c&&c.w,c&&c.h,x.f.name):null;
  const rows=[
   ['Name',x.f.name],['Folder',cleanName(x.dir||'Device files')],['Size',MB(x.f.size)],
   ['Format',extOf(x.f.name)||(x.a?'Audio':'Video')],
   !x.a&&c&&c.w&&c.h?['Resolution',c.w+' × '+c.h+(ri?' ('+ri.t+')':'')]:(ri?['Quality',ri.t]:null),
   x.a?['Cover art',c&&c.t?'Embedded artwork':'Default vinyl']:null,
   c&&c.d?['Duration',fmt(c.d)]:(hs&&hs.dur?['Duration',fmt(hs.dur)]:null),
   !x.a?['Subtitles',hasSub?L.subs[keyOf.get(x.f)].name:(x.hasSub?'Available in folder':'No external file')]:null,
   ['Progress',isWatched(x.f)?'Watched':(hs&&hs.dur?Math.round(100*hs.pos/hs.dur)+'% ('+fmt(hs.pos)+')':'Unwatched')],
   x.f.lastModified?['Modified',new Date(x.f.lastModified).toLocaleDateString()]:null
  ].filter(Boolean);
  $('#ax-infd').innerHTML=rows.map(([a,b])=>'<dt>'+esc(a)+'</dt><dd>'+esc(b)+'</dd>').join('');
  infoEl.classList.add('on');syncBackGuard()}
 function closeInfo(){infoEl.classList.remove('on')}

 function canGoBack(){
  if(infoEl.classList.contains('on')||ctxEl.classList.contains('on')||axSet.classList.contains('on')||selMode)return true;
  if(appMode==='app'){
   if(axApp.hidden)return true;
   if(aFoWrap.classList.contains('open')||aSrEl.classList.contains('open'))return true;
   if(AF.tab==='folders'&&AF.p)return true;
   if(AF.tab!=='folders')return true;
   return false;
  }
  return !o.hidden}
 function syncBackGuard(){if(canGoBack()&&!backGuard){try{history.pushState({axAppBack:1},'');backGuard=1}catch{}}}
 addEventListener('popstate',()=>{
  backGuard=0;
  if(infoEl.classList.contains('on')){closeInfo();return syncBackGuard()}
  if(ctxEl.classList.contains('on')){closeCtx();return syncBackGuard()}
  if(axSet.classList.contains('on')){setAppSet(false);return syncBackGuard()}
  if(selMode){setSelMode(false);return syncBackGuard()}
  if(appMode==='app'){
   if(axApp.hidden){
    if(!el.set.hidden){el.set.hidden=true;return syncBackGuard()}
    if(!el.qm.hidden){el.qm.hidden=true;return syncBackGuard()}
    backToApp();return;
   }
   if(aFoWrap.classList.contains('open')){setPickMenu(false);return syncBackGuard()}
   if(aSrEl.classList.contains('open')){setAppSearch(false);return syncBackGuard()}
   if(AF.tab==='folders'&&appUp())return syncBackGuard();
   if(AF.tab!=='folders'){AF.tab='folders';pulseTab();renderApp(1);return syncBackGuard()}
   return;
  }
  if(!o.hidden){
   if(srEl.classList.contains('open')){setSearch(false);return syncBackGuard()}
   if(F.m==='tree'&&F.p){F.p=F.p.includes('/')?F.p.slice(0,F.p.lastIndexOf('/')):'';render(1);return syncBackGuard()}
   close();
  }});

 function pulseTab(){if(DESK_MQ.matches)return;aBody.classList.remove('tab-in');void aBody.offsetWidth;aBody.classList.add('tab-in')}
 function setPickMenu(on){aFoWrap.classList.toggle('open',on);aFoBtn.setAttribute('aria-expanded',String(on));if(on){closeCtx();syncBackGuard()}}
 function setSearch(on){
  srEl.classList.toggle('open',on);sbBtn.classList.toggle('on',on);
  if(on){closeCtx();qInp.focus();qInp.select();syncBackGuard()}
  else if(F.q){F.q='';qInp.value='';render(1)}}
 function setAppSearch(on){
  aSrEl.classList.toggle('open',on);aSbBtn.classList.toggle('on',on);
  if(on){setPickMenu(false);closeCtx();aQInp.focus();aQInp.select();syncBackGuard()}
  else if(AF.q){AF.q='';aQInp.value='';renderApp(1)}}
 function setAppSet(on){
  axSet.classList.toggle('on',on);aCfgBtn.classList.toggle('on',on);
  if(on){setPickMenu(false);closeCtx();syncAppState();syncBackGuard()}}
 function syncAppState(){
  document.body.classList.toggle('ax-app',appMode==='app');
  aBody.classList.toggle('v-list',appView==='list');
  aBody.classList.toggle('v-grid',appView==='grid');
  const g=isGridNow();
  aVwBtn.innerHTML=ic(g?'list':'grid');
  aVwBtn.title=g?'Switch to list view':'Switch to grid view';
  const mi=appMode==='app'?1:0;
  document.querySelectorAll('.ax-msw').forEach(w=>{
   w.style.setProperty('--mi',mi);
   w.querySelectorAll('button[data-v]').forEach(b=>{const on=b.dataset.v===appMode;b.classList.toggle('on',on);b.setAttribute('aria-checked',String(on))})});
  $('#axs-view').querySelectorAll('button').forEach(b=>b.classList.toggle('on',b.dataset.v===appView));
  const curTh=(typeof S==='object'&&S.theme)||'light';
  $('#axs-th').querySelectorAll('button').forEach(b=>b.classList.toggle('on',b.dataset.v===curTh));
  const ti=['folders','videos','audio','fav'].indexOf(AF.tab);
  aNav.style.setProperty('--ni',ti<0?0:ti);
  aNav.querySelectorAll('button').forEach(b=>b.classList.toggle('on',b.dataset.tab===AF.tab))}
 DESK_MQ.addEventListener?DESK_MQ.addEventListener('change',syncAppState):DESK_MQ.addListener(syncAppState);

 function syncNP(){
  const active=appMode==='app'&&st.classList.contains('has')&&!!curUrl&&!st.classList.contains('web');
  aNp.classList.toggle('on',active);
  if(!active||axApp.hidden)return;
  aNpT.textContent=($('#ttl')&&$('#ttl').textContent.trim())||(pl[pi]&&pl[pi].name)||'Now playing';
  const d=v.duration;
  aNpS.textContent=(v.paused?'Paused':'Playing')+(isFinite(d)&&d>0?' · '+fmt(v.currentTime)+' / '+fmt(d):'');
  aNpBtn.innerHTML=ic(v.paused?'play':'pause');
  aNpP.style.width=(isFinite(d)&&d>0?Math.min(100,Math.round(100*v.currentTime/d)):0)+'%'}
 function setAppMode(mode,notify){
  appMode=mode==='app'?'app':'classic';
  try{localStorage.axAppMode=appMode}catch{}
  setAppSet(false);setPickMenu(false);closeCtx();setSelMode(false);el.set.hidden=true;el.qm.hidden=true;
  syncAppState();
  if(appMode==='app'){
   o.hidden=true;
   if(st.classList.contains('has')&&curUrl){axApp.hidden=true;syncBackGuard()}
   else openApp();
  }else{axApp.hidden=true;Q.length=0}
  if(notify)say(appMode==='app'?'App mode enabled':'Classic mode enabled',2000)}

 /* ---- IndexedDB v3: folders ('d'), thumbs/cover art ('t'), instant file catalog ('c') ---- */
 const DB=new Promise(r=>{try{const q=indexedDB.open('axion-lib',3);q.onupgradeneeded=()=>{const d=q.result;['d','t','c'].forEach(n=>d.objectStoreNames.contains(n)||d.createObjectStore(n,{keyPath:'k'}))};q.onsuccess=()=>r(q.result);q.onerror=()=>r(null)}catch{r(null)}}),
  tx=async(m,f,n='d')=>{const d=await DB;if(!d)return;return new Promise(r=>{const t=d.transaction(n,m),x=f(t.objectStore(n));t.oncomplete=()=>r(x&&x.result);t.onerror=t.onabort=()=>r()})};
 let DBH;
 const getDBH=()=>DBH||(DBH=new Promise(r=>{try{const q=indexedDB.open('axion');q.onsuccess=()=>r(q.result);q.onerror=()=>r(null)}catch{r(null)}}));
 async function loadHist(){
  hist={};
  try{
   const d=await getDBH();if(!d||!d.objectStoreNames.contains('h'))return;
   const a=await new Promise(r=>{const q=d.transaction('h').objectStore('h').getAll();q.onsuccess=()=>r(q.result);q.onerror=()=>r([])});
   a.forEach(x=>hist[x.k]=x)}catch{}}
 async function clearHistKey(k){
  delete hist[k];
  try{
   const d=await getDBH();if(!d||!d.objectStoreNames.contains('h'))return;
   await new Promise(r=>{const t=d.transaction('h','readwrite');t.objectStore('h').delete(k);t.oncomplete=t.onerror=r});
  }catch{}}

 /* ---- Multi-Root Pool, Instant Cache Hydration & Fast Progressive Scanning ---- */
 const syncing=new Map();
 function rebuildL(){
  L.items=[];L.subs={};
  for(const rt of ROOTS.values()){
   for(let i=0;i<rt.items.length;i++)L.items.push(rt.items[i]);
   Object.assign(L.subs,rt.subs);
  }}
 function prepRoot(name,h,enterPath){
  const rt={name,h:h||null,items:[],subs:{}};
  ROOTS.set(name,rt);rebuildL();
  L.skip=0;L.scanName=name;lastLive=0;lastLiveN=L.items.length;userNav=0;
  if(enterPath!==undefined){F.p=enterPath;AF.p=enterPath}
  F.q='';qInp.value='';srEl.classList.remove('open');sbBtn.classList.remove('on');
  AF.q='';aQInp.value='';aSrEl.classList.remove('open');aSbBtn.classList.remove('on');setPickMenu(false);
  return rt}
 function stopScan(){
  if(!L.scan)return;
  scanId++;L.scan=false;
  say('Stopped · '+L.items.length+' media ready',2400);
  redraw(0)}
 function prog(force){
  const now=performance.now();
  if(!force&&now-lastP<100)return;
  lastP=now;
  const rt=ROOTS.get(L.scanName),cnt=rt?rt.items.length:L.items.length;
  const txt=cnt+' media found'+(L.skip?' · '+L.skip+' non-media skipped':'');
  const e=document.getElementById(appMode==='app'?'axsc':'libsc');
  if(e)e.textContent=txt;
  if(L.scan&&L.items.length>lastLiveN){
   const wait=lastLiveN===0?90:(COARSE?520:300);
   if(force||now-lastLive>=wait){
    lastLive=now;lastLiveN=L.items.length;
    if(appMode==='app'&&!axApp.hidden)renderApp(0,1);
    else if(appMode!=='app'&&!o.hidden)render(0,1);
   }}}
 function addTo(rt,f,path){
  const n=f.name,cleanP=path.replace(/^\/+|\/+$/g,''),key=(cleanP+'/'+n).replace(/\.[^./]+$/,'').toLowerCase();
  if(SUB.test(n)){
   const cur=rt.subs[key];
   if(!cur||/\.vtt$/i.test(n)||(/\.srt$/i.test(n)&&!/\.(vtt|srt)$/i.test(cur.name))){rt.subs[key]=f;if(ROOTS.get(rt.name)===rt)L.subs[key]=f}
   return true}
  const vi=VID.test(n)||/^video\//i.test(f.type),a=AUD.test(n)||/^audio\//i.test(f.type);
  if(!vi&&!a)return false;
  keyOf.set(f,key);
  const item={f,a:a&&!vi,dir:cleanP||rt.name,root:rt.name};
  rt.items.push(item);if(ROOTS.get(rt.name)===rt)L.items.push(item);
  return true}
 async function walk(rt,h,p,id,silent){
  if(id!==scanId)return;
  const files=[],dirs=[];
  try{
   let k=0;
   for await(const [n,e] of h.entries()){
    if(id!==scanId)return;
    if(n[0]==='.')continue;
    if(e.kind==='file'){if(WANT(n))files.push([n,e]);else if(!silent)L.skip++}
    else if(!SKIP_DIR.test(n))dirs.push([n,e]);
    if((++k&255)===0){if(!silent)prog();await tick()}}
  }catch{return}
  const step=COARSE?18:48;
  for(let i=0;i<files.length;i+=step){
   if(id!==scanId)return;
   await Promise.all(files.slice(i,i+step).map(async([n,e])=>{
    if(id!==scanId)return;
    try{
     const f=await e.getFile();
     if(id!==scanId)return;
     if(addTo(rt,f,p)&&!SUB.test(f.name))(window.axH||(window.axH=new Map())).set(f.name+':'+f.size,e);
    }catch{}}));
   if(!silent)prog();await (COARSE?paint():tick())}
  if(!silent&&!files.length&&L.skip)prog();
  for(const [n,e] of dirs){if(id!==scanId)return;await walk(rt,e,p+n+'/',id,silent)}}
 async function walkE(rt,en,p,id){
  if(id!==scanId||en.name[0]==='.')return;
  if(en.isFile){
   if(!WANT(en.name)){L.skip++;return}
   const f=await new Promise(r=>en.file(r,()=>r()));
   if(f&&id===scanId)addTo(rt,f,p);
   return}
  if(SKIP_DIR.test(en.name))return;
  const rd=en.createReader(),files=[],dirs=[];let b;
  do{b=await new Promise(r=>rd.readEntries(r,()=>r([])));
   for(const c of b){
    if(c.name[0]==='.')continue;
    if(c.isFile){if(WANT(c.name))files.push(c);else L.skip++}
    else if(!SKIP_DIR.test(c.name))dirs.push(c)}}while(b.length&&id===scanId);
  const sub=p+en.name+'/',step=COARSE?18:48;
  for(let i=0;i<files.length;i+=step){
   if(id!==scanId)return;
   await Promise.all(files.slice(i,i+step).map(c=>new Promise(r=>c.file(f=>{if(f&&id===scanId)addTo(rt,f,sub);r()},()=>r()))));
   prog();await (COARSE?paint():tick())}
  if(!files.length&&L.skip)prog();
  for(const d of dirs){if(id!==scanId)return;await walkE(rt,d,sub,id)}}
 function showScan(){
  loadHist();
  if(appMode==='app'){axApp.hidden=false;renderApp(1)}
  else{o.hidden=false;render(1)}}
 function saveCatalog(rt){
  if(!rt||!rt.h)return;
  const items=rt.items.map(x=>({n:x.f.name,sz:x.f.size,lm:x.f.lastModified||0,a:x.a?1:0,dir:x.dir,sub:rt.subs[keyOf.get(x.f)]?1:0}));
  tx('readwrite',s=>s.put({k:rt.name,items,ts:Date.now()}),'c');
 }
 async function hydrateCache(){
  if(ROOTS.size||L.scan){navReady=true;return false}
  const [cats,rc]=await Promise.all([tx('readonly',s=>s.getAll(),'c'),tx('readonly',s=>s.getAll(),'d')]);
  navReady=true;
  if(!cats||!cats.length)return false;
  const hMap=new Map((rc||[]).map(d=>[d.k,d.h]));
  for(const c of cats){
   if(!c||!c.k||!Array.isArray(c.items)||!c.items.length)continue;
   const rt={name:c.k,h:hMap.get(c.k)||null,cached:true,items:[],subs:{}};
   for(const it of c.items){
    const stub={name:it.n,size:it.sz,lastModified:it.lm,_stub:1};
    rt.items.push({f:stub,a:!!it.a,dir:it.dir||c.k,root:c.k,hasSub:!!it.sub});
   }
   ROOTS.set(c.k,rt);
  }
  if(!ROOTS.size)return false;
  rebuildL();
  const okP=p=>!p||L.items.some(x=>x.dir===p||x.dir.startsWith(p+'/'));
  if(!okP(F.p))F.p=ROOTS.has(rootOf(F.p))?rootOf(F.p):'';
  if(!okP(AF.p))AF.p=ROOTS.has(rootOf(AF.p))?rootOf(AF.p):'';
  return true;
 }
 async function syncRootHandle(k,h,noDraw){
  if(syncing.has(k))return syncing.get(k);
  const p=(async()=>{
   const rt={name:k,h,items:[],subs:{}},myId=scanId;
   await walk(rt,h,k+'/',myId,true);
   if(myId!==scanId)return null;
   ROOTS.set(k,rt);rebuildL();
   const nv=rt.items.filter(x=>!x.a).length,na=rt.items.length-nv,sz=total(rt.items);
   tx('readwrite',s=>s.put({k:rt.name,h:rt.h,ts:Date.now(),nv,na,sz}));
   saveCatalog(rt);
   if(!noDraw&&(!o.hidden||!axApp.hidden))redraw(0,1);
   return rt;
  })().finally(()=>syncing.delete(k));
  syncing.set(k,p);
  return p;
 }
 function finishRoot(rt,silent){
  if(rt.h){
   const nv=rt.items.filter(x=>!x.a).length,na=rt.items.length-nv,sz=total(rt.items);
   tx('readwrite',s=>s.put({k:rt.name,h:rt.h,ts:Date.now(),nv,na,sz}));
   saveCatalog(rt);
  }
  if(!silent)say(rt.name+': '+rt.items.length+' media'+(L.skip?' ('+L.skip+' skipped)':''),2800);
  if(appMode==='app'){if(!axApp.hidden)renderApp(userNav?0:1);else syncNP()}
  else if(!o.hidden)render(userNav?0:1)}
 async function fromHandle(h,stayAt){
  const id=++scanId;
  const targetP=stayAt!==undefined?stayAt:h.name;
  const rt=prepRoot(h.name,h,targetP);
  L.scan=true;showScan();
  try{await walk(rt,h,h.name+'/',id)}finally{if(id===scanId)L.scan=false}
  if(id===scanId)finishRoot(rt)}
 async function refreshRoot(name){
  const rt=ROOTS.get(name);
  let h=rt&&rt.h;
  if(!h){const d=await tx('readonly',s=>s.get(name));h=d&&d.h}
  if(!h)return say('Re-open folder to refresh',2500);
  try{
   let p=h.queryPermission?await h.queryPermission({mode:'read'}):'prompt';
   if(p!=='granted'&&h.requestPermission)p=await h.requestPermission({mode:'read'});
   if(p!=='granted')return say('Permission not granted',3000);
  }catch{}
  say('Refreshing '+name+'…',2000);
  await fromHandle(h,appMode==='app'?AF.p:F.p)}
 async function tryAutoOpen(){
  if(autoTried||L.scan)return false;
  autoTried=1;
  const rc=((await tx('readonly',s=>s.getAll()))||[]).sort((a,b)=>b.ts-a.ts);
  const granted=[];
  for(const d of rc){
   const cur=ROOTS.get(d.k);
   if(cur&&!cur.cached)continue;
   if(d.h&&d.h.queryPermission){
    try{if((await d.h.queryPermission({mode:'read'}))==='granted')granted.push(d)}catch{}}}
  if(!granted.length)return false;
  const hadCache=ROOTS.size>0;
  for(const d of granted){
   if(L.scan)return true;
   await syncRootHandle(d.k,d.h,false);
  }
  if(!hadCache&&!hasSavedNav&&!userNav&&granted.length===1){
   F.p=granted[0].k;AF.p=granted[0].k;redraw(1);
  }
  return true}
 async function pick(){
  setPickMenu(false);closeCtx();
  if(window.showDirectoryPicker){
   try{
    const h=await showDirectoryPicker({id:'axion',mode:'read'});
    tx('readwrite',s=>s.put({k:h.name,h,ts:Date.now()}));
    await fromHandle(h);
   }catch(e){if(e.name!=='AbortError')say('Could not open folder ('+e.name+')',4000)}}
  else inp.click()}
 inp.onchange=async()=>{
  const a=[...inp.files];inp.value='';if(!a.length)return;
  const id=++scanId,r0=a[0].webkitRelativePath||'',root0=r0.includes('/')?r0.split('/')[0]:'Selected files';
  const rt=prepRoot(root0,null,root0);
  L.scan=true;showScan();
  let t0=performance.now();
  try{
   for(let i=0;i<a.length;i++){
    if(id!==scanId)return;
    const f=a[i],n=f.name;
    if(n[0]!=='.'){
     if(!WANT(n)&&!/^(video|audio)\//i.test(f.type))L.skip++;
     else{
      const r=f.webkitRelativePath||root0+'/'+n;
      if(!/(^|\/)\./.test(r))addTo(rt,f,r.slice(0,r.length-n.length));
     }}
    if((i&31)===31&&performance.now()-t0>12){prog();await paint();t0=performance.now()}}
  }finally{if(id===scanId)L.scan=false}
  if(id===scanId)finishRoot(rt)};
 async function openRecent(k,stayAt){
  if(ROOTS.has(k)&&stayAt===undefined){
   userNav=1;
   if(appMode==='app'){AF.p=k;renderApp(1)}else{F.p=k;render(1)}
   return}
  const d=await tx('readonly',s=>s.get(k));if(!d)return;
  try{
   let p=d.h.queryPermission?await d.h.queryPermission({mode:'read'}):'prompt';
   if(p!=='granted'&&d.h.requestPermission)p=await d.h.requestPermission({mode:'read'});
   if(p!=='granted')return say('Permission not granted',3000)
  }catch{}
  try{await fromHandle(d.h,stayAt)}
  catch{say('Folder is no longer available',4000);tx('readwrite',s=>s.delete(k));tx('readwrite',s=>s.delete(k),'c');redraw(1)}}

 /* ---- Lazy Thumbnails: Video Frame + 1080p/4K Probe + Real Audio Cover Art ---- */
 const TC=new Map(),Q=[];let run=0,io;

 async function genVideo(f,metaOnly){
  const u=URL.createObjectURL(f),p=document.createElement('video');
  const w=(ev,fn)=>new Promise((ok,no)=>{p.addEventListener(ev,ok,{once:true});p.addEventListener('error',no,{once:true});setTimeout(no,metaOnly?4000:8000);fn&&fn()});
  p.muted=true;p.playsInline=true;p.preload='metadata';
  let d=0,vw=0,vh=0;
  try{
   await w('loadedmetadata',()=>{p.src=u});
   d=isFinite(p.duration)?p.duration:0;vw=p.videoWidth||0;vh=p.videoHeight||0;
   if(metaOnly||!vw||!vh)return{t:'',d,w:vw,h:vh,np:!vw&&!vh?1:0};
   await w('seeked',()=>{p.currentTime=d>0?Math.min(d*.1,120):0});
   const c=document.createElement('canvas');c.width=320;c.height=180;
   const s=Math.max(320/vw,180/vh);
   c.getContext('2d').drawImage(p,(320-vw*s)/2,(180-vh*s)/2,vw*s,vh*s);
   return{t:c.toDataURL('image/jpeg',.74),d,w:vw,h:vh}
  }catch{return{t:'',d,w:vw,h:vh,np:!vw&&!vh?1:0}}
  finally{p.removeAttribute('src');p.load();URL.revokeObjectURL(u)}}

 async function decodeImgBlob(blob){
  const u=URL.createObjectURL(blob);
  try{return await new Promise((ok,no)=>{const i=new Image();i.onload=()=>ok(i);i.onerror=no;i.src=u})}
  finally{URL.revokeObjectURL(u)}}

 async function renderCoverArt(hit){
  if(!hit||!hit.bytes||!hit.bytes.length)return'';
  let img=null;
  try{img=await decodeImgBlob(new Blob([hit.bytes],{type:hit.type}))}catch{}
  if(!img){try{img=await decodeImgBlob(new Blob([deUnsync(hit.bytes)],{type:hit.type}))}catch{return''}}
  const iw=img.naturalWidth||img.width,ih=img.naturalHeight||img.height;
  if(!iw||!ih)return'';
  const c=document.createElement('canvas');c.width=320;c.height=180;
  const ctx=c.getContext('2d'),ratio=iw/ih;
  if(ratio>=1.45&&ratio<=2.1){
   const s=Math.max(320/iw,180/ih);
   ctx.drawImage(img,(320-iw*s)/2,(180-ih*s)/2,iw*s,ih*s);
  }else{
   const bs=Math.max(320/iw,180/ih)*1.15;
   ctx.save();if('filter' in ctx)ctx.filter='blur(14px) brightness(0.55) saturate(1.25)';
   ctx.drawImage(img,(320-iw*bs)/2,(180-ih*bs)/2,iw*bs,ih*bs);ctx.restore();
   const fs=Math.min(286/iw,164/ih),fw=iw*fs,fh=ih*fs;
   ctx.save();ctx.shadowColor='rgba(0,0,0,.55)';ctx.shadowBlur=16;ctx.shadowOffsetY=4;
   ctx.drawImage(img,(320-fw)/2,(180-fh)/2,fw,fh);ctx.restore();
  }
  return c.toDataURL('image/jpeg',.8);
 }

 async function genAudio(f){
  let d=0,t='';
  const hit=await extractAudioArt(f);
  if(hit)t=await renderCoverArt(hit);
  const u=URL.createObjectURL(f),au=document.createElement('audio');
  au.preload='metadata';
  try{
   await new Promise((ok,no)=>{au.addEventListener('loadedmetadata',ok,{once:true});au.addEventListener('error',no,{once:true});setTimeout(no,3500);au.src=u});
   if(isFinite(au.duration)&&au.duration>0)d=au.duration;
  }catch{}
  finally{au.removeAttribute('src');au.load();URL.revokeObjectURL(u)}
  return{t,d,np:1}}

 function applyThumbDom(elTh,r,x){
  if(!elTh||!elTh.isConnected||!r)return;
  if(r.t){
   elTh.classList.add('has-art');
   let img=elTh.querySelector('img.cov');
   if(!img){img=document.createElement('img');img.className='cov';img.alt='';img.decoding='async';elTh.prepend(img)}
   if(img.src!==r.t)img.src=r.t;
  }
  const du=elTh.querySelector('.du');
  if(du&&r.d&&!du.dataset.keep)du.textContent=fmt(r.d);
  if(!x.a){
   const ri=resInfo(r.w,r.h,x.f.name);
   if(ri){
    const bgs=elTh.querySelector('.bgs');
    if(bgs){
     const ex=bgs.querySelector('.r4k,.r2k,.r1080,.r720');
     if(ex){ex.className='bg '+ri.c;ex.textContent=ri.t}
     else bgs.insertAdjacentHTML('afterbegin','<span class="bg '+ri.c+'">'+ri.t+'</span>');
    }}}}

 function pump(){
  while((!o.hidden||!axApp.hidden)&&run<(COARSE||!v.paused?1:2)&&Q.length){
   const j=Q.shift();if(!j.t.isConnected)continue;
   run++;
   (async()=>{
    let r=TC.get(j.k)||await tx('readonly',s=>s.get(j.k),'t');
    if(r){
     TC.set(j.k,r);
     applyThumbDom(j.t,r,j.x);
     if(!j.x.a&&!r.w&&!r.h&&!r.np&&!j.cacheOnly&&!L.scan&&!j.x.f._stub){
      const m=await genVideo(j.x.f,true);
      r={k:j.k,t:r.t||'',d:r.d||m.d||0,w:m.w||0,h:m.h||0,np:m.np||0};
      TC.set(j.k,r);
      tx('readwrite',s=>s.put(r),'t');
      applyThumbDom(j.t,r,j.x);
     }
     return;
    }
    if(j.cacheOnly||L.scan||j.x.f._stub)return;
    r=j.x.a?await genAudio(j.x.f):await genVideo(j.x.f,false);
    r.k=j.k;
    TC.set(j.k,r);
    if(r.t||r.w||r.d||r.np)tx('readwrite',s=>s.put(r),'t');
    applyThumbDom(j.t,r,j.x);
   })().finally(()=>{run--;pump()})}}

 function watch(rootEl,cacheOnly){
  io&&io.disconnect();
  io=new IntersectionObserver(es=>es.forEach(e=>{
   if(!e.isIntersecting)return;io.unobserve(e.target);
   const th=e.target,src=th.dataset.cw!==undefined?cwList[+th.dataset.cw]:view[+th.dataset.i];
   if(!src)return;
   const k=thumbKey(src),c=TC.get(k);
   if(c&&(src.a||c.w||c.h||c.np)){applyThumbDom(th,c,src);return}
   if(c)applyThumbDom(th,c,src);
   Q.push({t:th,x:src,k,cacheOnly:!!cacheOnly});pump()}),{root:rootEl,rootMargin:'280px'});
  rootEl.querySelectorAll('.th[data-i],.th[data-cw]').forEach(t=>{
   const src=t.dataset.cw!==undefined?cwList[+t.dataset.cw]:view[+t.dataset.i];
   if(src)io.observe(t)})}

 function mediaBadges(x){
  const c=TC.get(thumbKey(x)),nm=x.f.name,ri=!x.a?resInfo(c&&c.w,c&&c.h,nm):null,tags=[];
  if(ri)tags.push('<span class="bg '+ri.c+'">'+ri.t+'</span>');
  if(!x.a&&/\b(hevc|x265|h\.?265)\b/i.test(nm))tags.push('<span class="bg">HEVC</span>');
  else if(x.a){const ex=extOf(nm);if(ex)tags.push('<span class="bg">'+ex+'</span>')}
  else if(!ri){const ex=extOf(nm);if(ex&&ex!=='MP4')tags.push('<span class="bg">'+ex+'</span>')}
  if(!x.a&&(x.hasSub||L.subs[keyOf.get(x.f)]))tags.push('<span class="bg sub">SUB</span>');
  if(isWatched(x.f))tags.push('<span class="bg ok">✓</span>');
  return'<span class="bgs">'+tags.slice(0,3).join('')+'</span>';
 }

 function buildContinueWatching(){
  cwList=L.items.filter(x=>!x.a&&isInProg(x.f)).sort((a,b)=>((hist[hk(b.f)]&&hist[hk(b.f)].ts)||0)-((hist[hk(a.f)]&&hist[hk(a.f)].ts)||0)).slice(0,12);
  if(!cwList.length)return'';
  return'<div class="acw-w"><h6>Continue watching</h6><div class="acw">'+cwList.map((x,i)=>{
   const h=hist[hk(x.f)],pg=watchPct(x.f),left=Math.max(1,Math.round((h.dur-h.pos)/60));
   return'<button type="button" class="acw-c" data-cw="'+i+'"><span class="th" data-cw="'+i+'"><span class="ic">'+ic('film')+'</span>'+mediaBadges(x)+'<em class="du" data-keep="1">'+left+'m left</em><i class="pg" style="width:'+pg+'%"></i></span>'+
    '<span class="nm">'+esc(x.f.name)+'</span><small>'+esc(cleanName(tail(x.dir)))+' · '+pg+'%</small></button>';
  }).join('')+'</div></div>';
 }

 const row=(x,i,showDir)=>{
  const pg=watchPct(x.f),fav=isFav(x.f),sel=selMode&&SEL.has(x.f),auCls=x.a?(' au au'+(strHash(x.f.name)%5)):'';
  return'<button class="li'+(pl[pi]===x.f?' cur':'')+(sel?' sel':'')+'" data-i="'+i+'">'+
   '<span class="th'+auCls+'" data-i="'+i+'"><span class="ic">'+(x.a?artAudio():ic('film'))+'</span>'+mediaBadges(x)+(fav?'<span class="fv-dot">'+ic('heartFill')+'</span>':'')+'<em class="du"></em>'+(pg>1?'<i class="pg" style="width:'+pg+'%"></i>':'')+'</span>'+
   '<span class="tx"><span class="nm">'+esc(x.f.name)+'</span><small>'+MB(x.f.size)+(showDir?' · '+esc(cleanName(tail(x.dir||x.root))):'')+'</small></span>'+
   (selMode?'<span class="sel-ck">'+ic('check')+'</span>':'<span class="mb" data-menu="'+i+'" title="Options" aria-label="Options">'+ic('dots')+'</span>')+
   '</button>'};

 const total=a=>a.reduce((s,x)=>s+x.f.size,0);
 const cmpMap={name:(a,b)=>nat(a.dir+'/'+a.f.name,b.dir+'/'+b.f.name),new:(a,b)=>b.f.lastModified-a.f.lastModified,size:(a,b)=>b.f.size-a.f.size,small:(a,b)=>a.f.size-b.f.size};
 const scanBanner=id=>'<div class="ascan"><span class="aspin" aria-hidden="true"></span><div class="astx"><b>Scanning '+esc(cleanName(L.scanName))+'…</b><small id="'+id+'">'+L.items.length+' media found'+(L.skip?' · '+L.skip+' skipped':'')+'</small></div><button type="button" data-stop="1">Stop</button></div>';

 async function getHomeFolders(){
  const rc=((await tx('readonly',s=>s.getAll()))||[]).sort((a,b)=>b.ts-a.ts);
  const map=new Map();
  for(const rt of ROOTS.values()){
   const nv=rt.items.filter(x=>!x.a).length,na=rt.items.length-nv,sz=total(rt.items);
   map.set(rt.name,{k:rt.name,loaded:true,hasH:!!rt.h,nv,na,sz,ts:Date.now(),pin:isPin(rt.name)});
  }
  for(const d of rc){
   const ex=map.get(d.k);
   if(ex){ex.saved=true;ex.ts=d.ts||ex.ts}
   else map.set(d.k,{k:d.k,loaded:false,saved:true,hasH:!!d.h,nv:d.nv||0,na:d.na||0,sz:d.sz||0,ts:d.ts||0,pin:isPin(d.k)});
  }
  homeCache=[...map.values()].sort((a,b)=>(b.pin-a.pin)||(b.loaded-a.loaded)||(b.ts-a.ts)||nat(a.k,b.k));
  return homeCache;
 }

 function homeFolderCard(d){
  const auOnly=d.na>0&&!d.nv,
   pill=d.nv&&d.na?(d.nv+' vid · '+d.na+' aud'):d.nv?(d.nv+' video'+(d.nv>1?'s':'')):d.na?(d.na+' audio'):(d.loaded?'0 files':'Saved'),
   sub=(d.nv||d.na)?(pill+(d.sz?' · '+MB(d.sz):'')):(d.loaded?'Empty folder':'Saved · tap to open');
  const attr=d.loaded?'data-d="'+esc(d.k)+'"':'data-r="'+esc(d.k)+'"';
  return'<button class="li fo'+(auOnly?' au':'')+'" '+attr+'>'+
   '<span class="th"><span class="ic">'+artFolder(auOnly)+'</span><em class="fbg">'+esc(pill)+'</em>'+
   (d.loaded&&(d.nv+d.na)>0?'<span class="fpl" data-playd="'+esc(d.k)+'" title="Play folder">'+ic('play')+'</span>':'')+
   '</span>'+
   '<span class="tx"><span class="nm">'+(d.pin?'<span class="pin-ic">'+ic('pin')+'</span>':'')+esc(cleanName(d.k))+'</span><small>'+esc(sub)+'</small></span>'+
   '<span class="mb" data-fmenu="'+esc(d.k)+'" title="Folder options" aria-label="Folder options">'+ic('dots')+'</span></button>';
 }

 function subFolderCard(d){
  const auOnly=d.na>0&&!d.nv,
   pill=d.nv&&d.na?(d.nv+' vid · '+d.na+' aud'):d.nv?(d.nv+' video'+(d.nv>1?'s':'')):(d.na+' audio');
  return'<button class="li fo'+(auOnly?' au':'')+'" data-d="'+esc(d.p)+'">'+
   '<span class="th"><span class="ic">'+artFolder(auOnly)+'</span><em class="fbg">'+esc(pill)+'</em><span class="fpl" data-playd="'+esc(d.p)+'" title="Play folder">'+ic('play')+'</span></span>'+
   '<span class="tx"><span class="nm">'+esc(cleanName(d.n))+'</span><small>'+esc(pill)+(d.sz?' · '+MB(d.sz):'')+'</small></span></button>';
 }

 /* ---- Classic Library Render (#lib) ---- */
 async function render(top,live){
  const seq=++renSeq,prevTop=live?body.scrollTop:0;
  if(top){more=240;body.scrollTop=0}
  const homeDirs=await getHomeFolders();
  if(seq!==renSeq)return;

  const hasAny=L.items.length>0||homeDirs.length>0;
  if(navReady)saveNav();
  o.classList.toggle('emp',!hasAny&&!L.scan);
  $('#libm').querySelectorAll('button').forEach(b=>b.classList.toggle('on',b.dataset.m===F.m));
  $('#libf').querySelectorAll('button').forEach(b=>b.classList.toggle('on',b.dataset.f===F.f));
  const curS=SORT.find(x=>x[0]===F.s)||SORT[0];
  sLbl.textContent=curS[1];
  sBtn.classList.toggle('hasf',F.wf!=='all');
  const wfObj=WFILT.find(z=>z[0]===F.wf);
  libActF.hidden=F.wf==='all';
  if(wfObj)libActFt.textContent=wfObj[1];

  if(!hasAny&&!L.scan){
   $('#libt').textContent='Library';$('#libi').textContent='';$('#libc').innerHTML='';
   body.innerHTML='<div class="lm"><div class="big">'+ic('folderOpen')+'</div><p>Choose folders to browse videos &amp; audio. All selected folders stay on Home.</p></div><button class="go rf" id="libch">Choose folder</button>';
   syncSelBar();return}

  if(!L.items.length&&L.scan){
   $('#libt').textContent=cleanName(L.scanName);$('#libi').textContent='Scanning…';$('#libc').innerHTML='';
   body.innerHTML='<div class="lm"><div class="big spin">'+ic('folderOpen')+'</div><p>Scanning audio &amp; video…</p><p id="libsc">0 media found</p></div>';
   return}

  const q=F.q.toLowerCase(),isHome=F.m==='tree'&&!q&&!F.p&&F.wf==='all';
  let h=L.scan?scanBanner('libsc'):'';

  if(isHome){
   all=L.items.filter(x=>(F.f==='all'||(F.f==='a')===x.a)).sort(cmpMap[F.s]);
   view=[];
   h+=buildContinueWatching();
   h+='<div class="ahdr"><h6>All folders ('+homeDirs.length+')</h6></div>';
   h+=homeDirs.map(d=>homeFolderCard(d)).join('');
   h+='<button type="button" class="li fo addf" id="libch"><span class="th"><span class="ic">'+ic('plus')+'</span></span><span class="tx"><span class="nm">Add folder</span><small>Add another folder to Home</small></span></button>';
   body.innerHTML=h;
   if(live)body.scrollTop=prevTop;
   const nv=all.filter(x=>!x.a).length,na=all.length-nv;
   $('#libt').textContent='All Folders';
   $('#libi').textContent=homeDirs.length+' folder'+(homeDirs.length===1?'':'s')+(all.length?' · '+nv+' video'+(nv===1?'':'s')+(na?' · '+na+' audio':''):'');
   $('#libc').innerHTML='<button data-d="" aria-label="Home">'+ic('home')+'<span>Home</span></button>';
   watch(body,!!L.scan);syncSelBar();return}

  const tree=F.m==='tree'&&!q&&F.wf==='all',curP=F.p,
   ok=x=>(F.f==='all'||(F.f==='a')===x.a)&&matchWF(x,F.wf)&&(!q||x.f.name.toLowerCase().includes(q)),
   inP=x=>!curP||x.dir===curP||x.dir.startsWith(curP+'/');
  all=L.items.filter(x=>ok(x)&&(!tree||inP(x))).sort(cmpMap[F.s]);
  if(tree){
   const D=new Map();view=[];
   for(const x of all){
    const r=curP?(x.dir===curP?'':x.dir.slice(curP.length+1)):x.dir;
    if(!r)view.push(x);else{const n=r.split('/')[0],d=D.get(n)||{n,p:(curP?curP+'/':'')+n,c:0,nv:0,na:0,sz:0};d.c++;if(x.a)d.na++;else d.nv++;d.sz+=x.f.size;D.set(n,d)}}
   h+=[...D.values()].sort((a,b)=>nat(a.n,b.n)).map(subFolderCard).join('')}
  else view=all;
  let g;
  view.slice(0,more).forEach((x,i)=>{
   if(!tree&&F.s==='name'&&x.dir!==g){g=x.dir;h+='<h6>'+esc(cleanName(x.dir||x.root))+'</h6>'}
   h+=row(x,i,!tree||!!F.q)});
  if(view.length>more)h+='<button class="rf" id="libmore">Show more ('+(view.length-more)+')</button>';
  body.innerHTML=h||'<p class="lm">No matching media found</p>';
  if(live)body.scrollTop=prevTop;
  const nv=all.filter(x=>!x.a).length,na=all.length-nv;
  $('#libt').textContent=q?'Search results':(tree&&curP?cleanName(tail(curP)):(F.wf!=='all'&&wfObj?wfObj[1]:'All Files'));
  $('#libi').textContent=nv+' video'+(nv===1?'':'s')+' · '+na+' audio · '+MB(total(all));
  const c=$('#libc');
  if(!tree)c.innerHTML='';
  else{
   let acc='',s='<button data-d="" aria-label="Home">'+ic('home')+'<span>Home</span></button>';
   (curP?curP.split('/'):[]).forEach(n=>{acc+=(acc?'/':'')+n;s+='<i>'+ic('chev')+'</i><button data-d="'+esc(acc)+'">'+esc(cleanName(n))+'</button>'});
   c.innerHTML=s;c.scrollLeft=c.scrollWidth}
  watch(body,!!L.scan);syncSelBar()}

 /* ---- Switchable App UI Render (#axapp) ---- */
 async function renderApp(top,live){
  const seq=++renSeq,prevTop=live?aBody.scrollTop:0;
  if(top){more=240;aBody.scrollTop=0}
  const homeDirs=await getHomeFolders();
  if(seq!==renSeq)return;

  const hasAny=L.items.length>0||homeDirs.length>0;
  if(navReady)saveNav();
  axApp.classList.toggle('emp',!hasAny&&!L.scan);
  syncAppState();syncNP();syncBackGuard();
  const curS=SORT.find(x=>x[0]===AF.s)||SORT[0];
  aSLbl.textContent=curS[1];
  const activeWf=AF.tab==='fav'?'all':AF.wf;
  aSBtn.classList.toggle('hasf',activeWf!=='all');
  const wfObj=WFILT.find(z=>z[0]===activeWf);
  aActF.hidden=activeWf==='all';
  if(wfObj)aActFt.textContent=wfObj[1];

  const atHome=!AF.p,canUp=!!(AF.tab==='folders'&&!AF.q&&!atHome);
  $('#axap-bk').hidden=!canUp;
  $('#axap-lg').style.display=canUp?'none':'';

  if(!hasAny&&!L.scan){
   $('#axap-t').textContent='Axion';$('#axap-i').textContent='Folder & media player';$('#axap-c').innerHTML='';
   const canDir=!!window.showDirectoryPicker;
   aBody.innerHTML='<div class="ahub"><div class="ao">'+ic('shield')+'</div><b>Folder &amp; media access</b>'+
    '<p>'+(canDir?'Allow read-only access to browse your folders, videos and audio like a native app. Everything stays on your device.':'Choose folders or pick videos from your device to browse and play.')+'</p>'+
    '<div class="ab"><button type="button" class="go" id="axap-ch">'+ic('folderOpen')+'<span>'+(canDir?'Add folder':'Choose folder')+'</span></button>'+
    '<button type="button" class="ab2" id="axap-pf">'+ic('film')+'<span>Pick videos</span></button></div></div>';
   syncSelBar();return}

  if(!L.items.length&&L.scan){
   $('#axap-t').textContent=cleanName(L.scanName);$('#axap-i').textContent='Scanning…';$('#axap-c').innerHTML='';
   aBody.innerHTML='<div class="lm"><div class="big spin">'+ic('folderOpen')+'</div><p>Finding videos &amp; audio…</p><p id="axsc">0 media found</p></div>';
   return}

  const q=AF.q.toLowerCase(),isHome=AF.tab==='folders'&&!q&&atHome&&activeWf==='all';
  let h=L.scan?scanBanner('axsc'):'';

  if(isHome){
   all=L.items.slice().sort(cmpMap[AF.s]);
   view=[];
   h+=buildContinueWatching();
   h+='<div class="ahdr"><h6>Your folders ('+homeDirs.length+')</h6><button type="button" class="apick" id="axap-pf">'+ic('film')+'<span>Pick videos</span></button></div><div class="afg">'+
    homeDirs.map(d=>homeFolderCard(d)).join('')+
    '<button type="button" class="li fo addf" id="axap-ch"><span class="th"><span class="ic">'+ic('plus')+'</span></span><span class="tx"><span class="nm">Add folder</span><small>Browse another folder</small></span></button></div>';
   aBody.innerHTML=h;
   if(live)aBody.scrollTop=prevTop;
   $('#axap-t').textContent='Axion';
   const nv=L.items.filter(x=>!x.a).length,na=L.items.length-nv;
   $('#axap-i').textContent=homeDirs.length+' folder'+(homeDirs.length===1?'':'s')+(L.items.length?' · '+nv+' vid'+(na?' · '+na+' aud':''):' · tap to open');
   $('#axap-c').innerHTML='';
   watch(aBody,!!L.scan);syncSelBar();return}

  const tree=AF.tab==='folders'&&!q&&activeWf==='all',curP=AF.p,
   ok=x=>{
    if(AF.tab==='videos'&&x.a)return false;
    if(AF.tab==='audio'&&!x.a)return false;
    if(AF.tab==='fav'&&!isFav(x.f))return false;
    if(AF.tab!=='fav'&&!matchWF(x,AF.wf))return false;
    return!q||x.f.name.toLowerCase().includes(q);
   },
   inP=x=>!curP||x.dir===curP||x.dir.startsWith(curP+'/');
  all=L.items.filter(x=>ok(x)&&(!tree||inP(x))).sort(cmpMap[AF.s]);

  if(AF.tab==='videos'&&!q&&AF.wf==='all')h+=buildContinueWatching();

  if(tree){
   const D=new Map();view=[];
   for(const x of all){
    const r=curP?(x.dir===curP?'':x.dir.slice(curP.length+1)):x.dir;
    if(!r)view.push(x);
    else{
     const n=r.split('/')[0],d=D.get(n)||{n,p:(curP?curP+'/':'')+n,c:0,nv:0,na:0,sz:0,mt:0};
     d.c++;if(x.a)d.na++;else d.nv++;d.sz+=x.f.size;if(x.f.lastModified>d.mt)d.mt=x.f.lastModified;D.set(n,d)}}
   const dCmp={name:(a,b)=>nat(a.n,b.n),new:(a,b)=>b.mt-a.mt||nat(a.n,b.n),size:(a,b)=>b.sz-a.sz||nat(a.n,b.n),small:(a,b)=>a.sz-b.sz||nat(a.n,b.n)}[AF.s];
   const dirs=[...D.values()].sort(dCmp);
   if(dirs.length){
    h+='<div class="afg">'+dirs.map(subFolderCard).join('')+'</div>';
    if(view.length)h+='<h6>Media ('+view.length+')</h6>'}}
  else view=all;

  let g;
  view.slice(0,more).forEach((x,i)=>{
   if(!tree&&AF.s==='name'&&x.dir!==g){g=x.dir;h+='<h6>'+esc(cleanName(x.dir||x.root))+'</h6>'}
   h+=row(x,i,!tree||!!AF.q)});
  if(view.length>more)h+='<button class="rf" id="axap-more">Show more ('+(view.length-more)+')</button>';
  aBody.innerHTML=h||'<p class="lm">'+(AF.tab==='fav'?'Tap ⋮ on any video or audio to save favorites':'No matching media found here')+'</p>';
  if(live)aBody.scrollTop=prevTop;

  const nv=all.filter(x=>!x.a).length,na=all.length-nv;
  $('#axap-t').textContent=q?'Search results':(tree&&curP?cleanName(tail(curP)):(AF.tab==='videos'?'Videos':AF.tab==='audio'?'Audio':AF.tab==='fav'?'Saved':'Axion'));
  $('#axap-i').textContent=(AF.tab==='videos'?nv+' video'+(nv===1?'':'s'):AF.tab==='audio'?na+' audio':nv+' video'+(nv===1?'':'s')+(na?' · '+na+' audio':''))+' · '+MB(total(all));
  const c=$('#axap-c');
  if(!tree||atHome)c.innerHTML='';
  else{
   let acc='',s='<button data-d="">'+ic('home')+'<span>Home</span></button>';
   curP.split('/').forEach(n=>{acc+=(acc?'/':'')+n;s+='<i>'+ic('chev')+'</i><button data-d="'+esc(acc)+'">'+esc(cleanName(n))+'</button>'});
   c.innerHTML=s;c.scrollLeft=c.scrollWidth}
  watch(aBody,!!L.scan);syncSelBar()}

 function appUp(){
  if(!AF.p)return false;
  userNav=1;
  AF.p=AF.p.includes('/')?AF.p.slice(0,AF.p.lastIndexOf('/')):'';
  renderApp(1);return true}
 async function openLib(){
  if(appMode==='app')return openApp();
  const c=pl[pi];
  if(pl.length&&!L.items.some(x=>x.f===c)){
   const rt=prepRoot('Playlist',null,'Playlist');
   pl.forEach(f=>addTo(rt,f,'Playlist/'));
  }
  o.hidden=false;syncBackGuard();
  if(!ROOTS.size&&!L.scan)await hydrateCache();
  await loadHist();
  const it=L.items.find(x=>x.f===c);
  if(it&&F.m==='tree'&&!F.p)F.p=it.dir;
  await render(1);
  const g=body.querySelector('.li.cur');g&&g.scrollIntoView({block:'center'});
  tryAutoOpen()}
 async function openApp(){
  const c=pl[pi];
  if(pl.length&&!L.items.some(x=>x.f===c)){
   const rt=prepRoot('Device files',null,'Device files');
   pl.forEach(f=>addTo(rt,f,'Device files/'));
  }
  o.hidden=true;axApp.hidden=false;syncAppState();syncNP();syncBackGuard();
  if(!ROOTS.size&&!L.scan)await hydrateCache();
  await loadHist();
  await renderApp(1);
  const g=aBody.querySelector('.li.cur');g&&g.scrollIntoView({block:'center'});
  tryAutoOpen()}
 function close(){if(L.scan){scanId++;L.scan=false}closeCtx();setSelMode(false);o.hidden=true;Q.length=0}
 function backToApp(){
  if(document.fullscreenElement)document.exitFullscreen?.().catch(()=>{});
  el.set.hidden=true;el.qm.hidden=true;
  if(v.videoWidth&&!v.paused)v.pause();
  openApp()}

 async function unlockItems(list,target){
  if(!list.some(x=>x&&x.f&&x.f._stub))return{list,idx:Math.max(0,list.indexOf(target))};
  const tItem=target||list[0],needRoots=[];
  if(tItem&&tItem.f&&tItem.f._stub&&tItem.root)needRoots.push(tItem.root);
  for(const x of list){if(x&&x.f&&x.f._stub&&x.root&&!needRoots.includes(x.root))needRoots.push(x.root)}
  const toScan=[];
  for(let ri=0;ri<needRoots.length;ri++){
   const rk=needRoots[ri],rt=ROOTS.get(rk);
   let h=rt&&rt.h;
   if(!h){const d=await tx('readonly',s=>s.get(rk));h=d&&d.h}
   if(!h){if(ri===0){say('Re-open "'+cleanName(rk)+'" folder to play',3000);return null}continue}
   try{
    let p=h.queryPermission?await h.queryPermission({mode:'read'}):'prompt';
    if(p!=='granted'&&ri===0&&h.requestPermission)p=await h.requestPermission({mode:'read'});
    if(p==='granted')toScan.push([rk,h]);
    else if(ri===0){say('Allow folder access to play',2800);return null}
   }catch{if(ri===0){say('Could not unlock '+cleanName(rk),2800);return null}}
  }
  if(toScan.length){
   say('Opening '+cleanName(toScan[0][0])+'…',2000);
   for(const [rk,h] of toScan)await syncRootHandle(rk,h,true);
  }
  const byKey=new Map();
  for(const x of L.items)byKey.set(x.root+'|'+x.dir+'|'+x.f.name+'|'+x.f.size,x);
  const out=[];let idx=0;
  for(const x of list){
   if(!x||!x.f)continue;
   const live=x.f._stub?byKey.get(x.root+'|'+x.dir+'|'+x.f.name+'|'+x.f.size):x;
   if(!live||live.f._stub)continue;
   if(x===tItem)idx=out.length;
   out.push(live);
  }
  if(!out.length){say('File not found in folder anymore',3000);redraw(1);return null}
  return{list:out,idx};
 }
 async function play(i,list){
  if(!list.length)return;
  const target=list[i]||list[0],live=await unlockItems(list,target);
  if(!live||!live.list.length)return;
  pl=live.list.map(x=>x.f);playIdx(live.idx);
  closeCtx();setSelMode(false);
  if(appMode==='app'){setPickMenu(false);setAppSet(false);axApp.hidden=true;Q.length=0;syncBackGuard()}
  else close();
  window.axSave&&window.axSave(pl[pi])}
 async function queueAdd(items,next){
  if(!items.length)return;
  const hadStub=items.some(x=>x&&x.f&&x.f._stub);
  const live=hadStub?await unlockItems(items,items[0]):{list:items,idx:0};
  if(!live||!live.list.length)return;
  const files=live.list.map(x=>x.f||x);
  if(!pl.length||!curUrl){pl=files.slice();playIdx(0);closeCtx();setSelMode(false);if(appMode==='app')axApp.hidden=true;else close();return}
  if(next){pl.splice(pi+1,0,...files);say('Playing next: '+(files.length===1?files[0].name:files.length+' items'),2200)}
  else{pl.push(...files);say('Added '+files.length+' to queue ('+pl.length+' total)',2200)}
  if(hadStub)redraw(0,1)}

 function bindLongPress(elBox){
  let tm=0,sx=0,sy=0;
  const clr=()=>{clearTimeout(tm);tm=0};
  elBox.addEventListener('pointerdown',e=>{
   if(e.button>0||e.target.closest('[data-menu],[data-fmenu],[data-playd]'))return;
   const b=e.target.closest('button.li[data-i]');if(!b)return;
   sx=e.clientX;sy=e.clientY;
   tm=setTimeout(()=>{
    tm=0;const x=view[+b.dataset.i];if(!x)return;
    lpSkip=performance.now()+450;SEL.add(x.f);setSelMode(true);
    try{navigator.vibrate&&navigator.vibrate(18)}catch{}
   },460);
  },{passive:true});
  elBox.addEventListener('pointermove',e=>{if(tm&&(Math.abs(e.clientX-sx)>10||Math.abs(e.clientY-sy)>10))clr()},{passive:true});
  ['pointerup','pointercancel','scroll'].forEach(ev=>elBox.addEventListener(ev,clr,{passive:true}));
 }
 bindLongPress(body);bindLongPress(aBody);

 function handleCardClick(b,e){
  if(performance.now()<lpSkip)return true;
  const pd=e.target.closest('[data-playd]');
  if(pd){e.stopPropagation();const dp=pd.dataset.playd,lst=L.items.filter(x=>x.dir===dp||x.dir.startsWith(dp+'/')).sort(cmpMap[appMode==='app'?AF.s:F.s]);play(0,lst);return true}
  const fm=e.target.closest('[data-fmenu]');
  if(fm){e.stopPropagation();openFolderMenu(fm.dataset.fmenu,fm);return true}
  const mn=e.target.closest('[data-menu]');
  if(mn){e.stopPropagation();const x=view[+mn.dataset.menu];if(x)openItemMenu(x,mn);return true}
  if(b.dataset.cw!==undefined){const x=cwList[+b.dataset.cw];if(x)play(0,[x]);return true}
  if(b.dataset.i!==undefined){
   const idx=+b.dataset.i,x=view[idx];if(!x)return true;
   if(selMode){
    if(SEL.has(x.f))SEL.delete(x.f);else SEL.add(x.f);
    b.classList.toggle('sel',SEL.has(x.f));syncSelBar();return true}
   play(idx,view);return true}
  return false}

 ctxBg.onclick=closeCtx;
 ctxEl.onclick=async e=>{
  const b=e.target.closest('button');if(!b||!ctxState)return;
  const st0=ctxState;
  if(st0.kind==='sort'){
   if(b.dataset.cs){if(st0.isApp)AF.s=b.dataset.cs;else F.s=b.dataset.cs;closeCtx();return redraw(1)}
   if(b.dataset.cw){if(st0.isApp)AF.wf=b.dataset.cw;else F.wf=b.dataset.cw;closeCtx();return redraw(1)}
   if(b.dataset.ca==='refresh'){closeCtx();return refreshRoot(st0.rName)}
   if(b.dataset.ca==='sel'){closeCtx();return setSelMode(!selMode)}
   return}
  if(st0.kind==='folder'){
   const k=st0.k;closeCtx();
   if(b.dataset.fa==='play'){
    const lst=L.items.filter(x=>x.root===k).sort(cmpMap[appMode==='app'?AF.s:F.s]);
    return play(0,lst);
   }
   if(b.dataset.fa==='open')return openRecent(k);
   if(b.dataset.fa==='pin'){
    if(META.pin[k])delete META.pin[k];else META.pin[k]=1;
    saveMeta();say(META.pin[k]?'Pinned: '+k:'Unpinned: '+k,1800);return redraw(0,1);
   }
   if(b.dataset.fa==='ref')return refreshRoot(k);
   if(b.dataset.fa==='rm'){
    ROOTS.delete(k);rebuildL();delete META.pin[k];saveMeta();
    await Promise.all([tx('readwrite',s=>s.delete(k),'d'),tx('readwrite',s=>s.delete(k),'c')]);
    if(rootOf(F.p)===k)F.p='';
    if(rootOf(AF.p)===k)AF.p='';
    say('Removed: '+k,1800);return redraw(1);
   }
   return}
  if(st0.kind==='item'){
   const x=st0.x,act=b.dataset.ca;closeCtx();
   if(act==='play')play(Math.max(0,view.indexOf(x)),view.includes(x)?view:[x]);
   else if(act==='next')queueAdd([x],true);
   else if(act==='queue')queueAdd([x],false);
   else if(act==='fav'){
    const k=hk(x.f);if(META.fav[k])delete META.fav[k];else META.fav[k]=1;
    saveMeta();say(META.fav[k]?'Saved to favorites':'Removed from favorites',1800);redraw(0,1);
   }else if(act==='watch'){
    const k=hk(x.f);
    if(isWatched(x.f)){delete META.done[k];await clearHistKey(k);say('Marked as unwatched',1800)}
    else{META.done[k]=1;say('Marked as watched',1800)}
    saveMeta();redraw(0,1);
   }else if(act==='reset'){
    const k=hk(x.f);delete META.done[k];saveMeta();await clearHistKey(k);
    say('Progress reset',1800);redraw(0,1);
   }else if(act==='sel1'){SEL.add(x.f);setSelMode(true)}
   else if(act==='info')openInfo(x);
  }};
 $('#ax-infx').onclick=closeInfo;
 infoEl.onclick=e=>{if(e.target===infoEl)closeInfo()};

 selBar.onclick=async e=>{
  const b=e.target.closest('button[data-sa]');if(!b)return;
  const act=b.dataset.sa,picked=[...SEL];
  if(act==='cancel')return setSelMode(false);
  if(act==='all'){
   if(SEL.size>=view.length)SEL.clear();else view.forEach(x=>SEL.add(x.f));
   syncSelBar();redraw(0,1);return}
  if(!picked.length)return say('Select at least 1 item',1800);
  const items=picked.map(f=>L.items.find(x=>x.f===f)||{f});
  if(act==='play')play(0,items);
  else if(act==='queue'){await queueAdd(items,false);setSelMode(false)}
  else if(act==='fav'){
   picked.forEach(f=>{META.fav[hk(f)]=1});saveMeta();
   say('Saved '+picked.length+' to favorites',2000);setSelMode(false)}};

 sBtn.onclick=e=>{e.stopPropagation();openSortMenu(sBtn,false)};
 libActF.onclick=()=>{F.wf='all';render(1)};
 body.onclick=e=>{
  const b=e.target.closest('button');if(!b)return;
  if(handleCardClick(b,e))return;
  if(b.dataset.stop)return stopScan();
  if(b.id==='libch')return pick();
  if(b.id==='libmore'){more+=240;return render(0,1)}
  if(b.dataset.r)return openRecent(b.dataset.r);
  if(b.dataset.d!==undefined){userNav=1;F.p=b.dataset.d;return render(1)}};
 $('#libc').onclick=e=>{const b=e.target.closest('button');if(b){userNav=1;F.p=b.dataset.d;render(1)}};
 $('#libm').onclick=e=>{const b=e.target.closest('button');if(!b)return;F.m=b.dataset.m;try{localStorage.axlm=F.m}catch{}render(1)};
 $('#libf').onclick=e=>{const b=e.target.closest('button');if(!b)return;F.f=b.dataset.f;render(1)};
 sbBtn.onclick=()=>setSearch(!srEl.classList.contains('open'));
 $('#libqx').onclick=()=>setSearch(false);
 qInp.oninput=e=>{clearTimeout(qTimer);const val=e.target.value.trim();qTimer=setTimeout(()=>{F.q=val;render(1)},120)};
 $('#libo').onclick=pick;$('#libx').onclick=close;
 $('#libp').onclick=()=>play(0,all);
 $('#libsh').onclick=()=>{const a=[...all];for(let i=a.length;i>1;){const j=Math.random()*i--|0;[a[i],a[j]]=[a[j],a[i]]}play(0,a)};

 axApp.addEventListener('click',e=>{if(!e.target.closest('#axap-fow'))setPickMenu(false)});
 aSBtn.onclick=e=>{e.stopPropagation();openSortMenu(aSBtn,true)};
 aActF.onclick=()=>{AF.wf='all';renderApp(1)};
 aFoBtn.onclick=e=>{e.stopPropagation();setPickMenu(!aFoWrap.classList.contains('open'))};
 aFoMenu.onclick=e=>{
  const b=e.target.closest('button[data-act]');if(!b)return;
  e.stopPropagation();
  if(b.dataset.act==='files')pickFiles();else pick()};
 aVwBtn.onclick=()=>{appView=isGridNow()?'list':'grid';try{localStorage.axAppView=appView}catch{}syncAppState()};
 aBody.onclick=e=>{
  const b=e.target.closest('button');if(!b)return;
  if(handleCardClick(b,e))return;
  if(b.dataset.stop)return stopScan();
  if(b.id==='axap-ch')return pick();
  if(b.id==='axap-pf')return pickFiles();
  if(b.id==='axap-more'){more+=240;return renderApp(0,1)}
  if(b.dataset.r)return openRecent(b.dataset.r);
  if(b.dataset.d!==undefined){userNav=1;AF.p=b.dataset.d;return renderApp(1)}};
 $('#axap-c').onclick=e=>{const b=e.target.closest('button');if(b){userNav=1;AF.p=b.dataset.d;renderApp(1)}};
 $('#axap-bk').onclick=appUp;
 aSbBtn.onclick=()=>setAppSearch(!aSrEl.classList.contains('open'));
 $('#axap-qx').onclick=()=>setAppSearch(false);
 aQInp.oninput=e=>{clearTimeout(qTimer);const val=e.target.value.trim();qTimer=setTimeout(()=>{AF.q=val;renderApp(1)},120)};
 $('#axap-pl').onclick=()=>play(0,all);
 $('#axap-sh').onclick=()=>{const a=[...all];for(let i=a.length;i>1;){const j=Math.random()*i--|0;[a[i],a[j]]=[a[j],a[i]]}play(0,a)};
 aNav.onclick=e=>{const b=e.target.closest('button[data-tab]');if(!b||b.dataset.tab===AF.tab)return;AF.tab=b.dataset.tab;pulseTab();renderApp(1)};
 aCfgBtn.onclick=()=>setAppSet(!axSet.classList.contains('on'));
 $('#axsx').onclick=()=>setAppSet(false);
 axSet.onclick=e=>{if(e.target===axSet)setAppSet(false)};
 $('#axs-mode').onclick=e=>{const b=e.target.closest('button[data-v]');if(b)setAppMode(b.dataset.v,true)};
 $('#axs-view').onclick=e=>{const b=e.target.closest('button[data-v]');if(!b)return;appView=b.dataset.v;try{localStorage.axAppView=appView}catch{}syncAppState()};
 $('#axs-th').onclick=e=>{const b=e.target.closest('button[data-v]');if(!b)return;if(typeof S==='object'&&typeof applyS==='function'){S.theme=b.dataset.v;applyS()}syncAppState()};
 aNp.onclick=e=>{
  if(e.target.closest('#axnp-b')){e.stopPropagation();v.paused?v.play().catch(()=>{}):v.pause();syncNP();return}
  axApp.hidden=true;Q.length=0;syncBackGuard()};
 aNp.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();axApp.hidden=true;Q.length=0;syncBackGuard()}};
 ['pointerdown','pointerup','touchstart','touchend'].forEach(ev=>appBack.addEventListener(ev,e=>e.stopPropagation(),{passive:true}));
 appBack.onclick=e=>{e.preventDefault();e.stopPropagation();backToApp()};

 $('#ob').insertAdjacentHTML('afterend','<button id="obf">'+ic('folderOpen')+'Open folder</button>');
 $('#obf').onclick=openLib;
 const lb=document.createElement('button');lb.id='libb';lb.title='Library / playlist (Alt+L)';
 lb.innerHTML=ic('listVideo');
 $('#pip').before(lb);lb.onclick=openLib;
 addEventListener('keydown',e=>{
  if(e.key==='Escape'&&infoEl.classList.contains('on')){e.preventDefault();e.stopPropagation();return closeInfo()}
  if(e.key==='Escape'&&ctxEl.classList.contains('on')){e.preventDefault();e.stopPropagation();return closeCtx()}
  if(e.key==='Escape'&&axSet.classList.contains('on')){e.preventDefault();e.stopPropagation();return setAppSet(false)}
  if(e.key==='Escape'&&selMode){e.preventDefault();e.stopPropagation();return setSelMode(false)}
  if(appMode==='app'){
   if(!axApp.hidden&&(e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='f'&&L.items.length){e.preventDefault();setAppSearch(true);return}
   if(!axApp.hidden&&e.key==='/'&&L.items.length&&document.activeElement!==aQInp){e.preventDefault();setAppSearch(true);return}
   if(e.key==='Escape'){
    if(!axApp.hidden){if(aFoWrap.classList.contains('open'))setPickMenu(false);else if(aSrEl.classList.contains('open'))setAppSearch(false);else if(AF.tab==='folders')appUp()}
    else if(el.set.hidden&&el.qm.hidden&&!document.fullscreenElement){e.preventDefault();backToApp()}
    return}
   if(e.altKey&&e.key.toLowerCase()==='l'){if(axApp.hidden)openApp();else if(st.classList.contains('has')&&curUrl){axApp.hidden=true;syncBackGuard()}}
   return}
  if(!o.hidden&&(e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='f'&&L.items.length){e.preventDefault();setSearch(true);return}
  if(!o.hidden&&e.key==='/'&&L.items.length&&document.activeElement!==qInp){e.preventDefault();setSearch(true);return}
  if(e.key==='Escape'&&!o.hidden){if(srEl.classList.contains('open'))setSearch(false);else close()}
  else if(e.altKey&&e.key.toLowerCase()==='l'){if(o.hidden)openLib();else close()}});

 st.addEventListener('drop',async e=>{
  const en=[...(e.dataTransfer.items||[])].map(i=>i.webkitGetAsEntry&&i.webkitGetAsEntry()).filter(Boolean);
  const dirs=en.filter(x=>x.isDirectory);
  if(!dirs.length)return;
  e.preventDefault();e.stopImmediatePropagation();st.classList.remove('drag');
  const id=++scanId;L.scan=true;showScan();
  try{
   for(const d of dirs){
    if(id!==scanId)return;
    const rt=prepRoot(d.name,null,dirs.length===1?d.name:'');
    await walkE(rt,d,'',id);
   }
  }finally{if(id===scanId)L.scan=false}
  if(id===scanId){say('Loaded '+dirs.length+' folder'+(dirs.length>1?'s':'')+' · '+L.items.length+' media',2800);redraw(1)}},true);

 v.addEventListener('loadstart',()=>{
  if(appMode==='app'&&curUrl&&st.classList.contains('has')){
   if(pickClose&&pl.length&&!L.items.some(x=>x.f===pl[0])){
    const rt=prepRoot('Device files',null,'Device files');
    pl.forEach(f=>addTo(rt,f,'Device files/'));
    AF.tab='videos';
   }
   pickClose=0;axApp.hidden=true;syncBackGuard()}
  syncNP()});
 ['play','pause','ended','emptied','loadedmetadata'].forEach(n=>v.addEventListener(n,syncNP));
 v.addEventListener('timeupdate',()=>{if(appMode==='app'&&!axApp.hidden)syncNP()});
 v.addEventListener('loadedmetadata',()=>{
  const f=pl[pi],s=f&&L.subs[keyOf.get(f)];
  if(!s||!/^blob:/.test(curUrl))return;
  try{const d=new DataTransfer();d.items.add(s);$('#sub').files=d.files;$('#sub').dispatchEvent(new Event('change'))}catch{}});

 syncAppState();
 if(appMode==='app'&&!st.classList.contains('has')&&!/[?&](u|url|link|src|video)=/.test(location.search))openApp();
}
document.readyState==='loading'?document.addEventListener('DOMContentLoaded',init):init();
})();