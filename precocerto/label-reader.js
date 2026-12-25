// Lightweight color geometry and label interpretation. No network or image persistence.
import {isGTIN,priceCandidates} from './scan-utils.js?v=6';
export function findYellow(data,w,h){
 const n=w*h,mask=new Uint8Array(n),queue=new Int32Array(n);
 for(let i=0;i<n;i++){const j=i*4,r=data[j],g=data[j+1],b=data[j+2];mask[i]=r>95&&g>90&&r>1.15*b&&g>1.25*b&&g>.70*r?1:0}
 let best=null;
 for(let i=0;i<n;i++){if(!mask[i])continue;let start=0,end=1;queue[0]=i;mask[i]=0;
  let minX=w,maxX=0,minY=h,maxY=0;const top=new Int32Array(w).fill(h),bottom=new Int32Array(w).fill(-1);
  while(start<end){const j=queue[start++],x=j%w,y=Math.floor(j/w);minX=Math.min(x,minX);maxX=Math.max(x,maxX);minY=Math.min(y,minY);maxY=Math.max(y,maxY);top[x]=Math.min(top[x],y);bottom[x]=Math.max(bottom[x],y);
   for(const k of [x>0?j-1:-1,x<w-1?j+1:-1,y>0?j-w:-1,y<h-1?j+w:-1])if(k>=0&&mask[k]){mask[k]=0;queue[end++]=k}
  }
  const bw=maxX-minX+1,bh=maxY-minY+1;
  if(end<n*.025||end>n*.65||bw<.12*w||bh<.06*h||bw/bh>6||bw/bh<.55||end/(bw*bh)<.42)continue;
  let pts=[];for(let x=Math.ceil(minX+bw*.15);x<maxX-bw*.15;x++)if(bottom[x]-top[x]>bh*.35)pts.push([x,(top[x]+bottom[x])/2]);
  let slope=0;if(pts.length>=8){let mx=pts.reduce((s,p)=>s+p[0],0)/pts.length,my=pts.reduce((s,p)=>s+p[1],0)/pts.length;const den=pts.reduce((s,p)=>s+(p[0]-mx)**2,0);if(den)slope=pts.reduce((s,p)=>s+(p[0]-mx)*(p[1]-my),0)/den}
  const angle=Math.max(-12,Math.min(12,Math.atan(slope)*180/Math.PI));
  if(!best||end>best.area)best={x:minX/w,y:minY/h,w:bw/w,h:bh/h,angle,area:end};
 }
 return best;
}
export function regionBoxes(b){
 if(!b)return null;
 const clamp=(x,y,w,h)=>{const x2=Math.min(1,x+w),y2=Math.min(1,y+h);x=Math.max(0,x);y=Math.max(0,y);return{x,y,w:x2-x,h:y2-y}};
 return {label:clamp(b.x-b.w*1.06,b.y-b.h*.37,b.w*2.12,b.h*1.64),price:clamp(b.x+b.w*.065,b.y+b.h*.13,b.w*.87,b.h*.61),angle:b.angle};
}
const normalize=s=>String(s).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toUpperCase();
export function interpretLabel(text,highlightText='',decodedCode=null){
 const lines=String(text).split(/\n+/).map(x=>x.trim()).filter(Boolean);
 const clean=lines.map(normalize),ref=[],prices=[],codes=[];
 let refUnit=null;
 for(let i=0;i<clean.length;i++){
  const l=clean[i],vals=priceCandidates(l);
  const per=l.match(/(?:POR|\/|PRE[CÇG][O0]\s*(?:POR)?)[\s:]*\b(KG|KILO(?:GRAMA)?S?|LITROS?|L|UN(?:IDADE)?)\b/);
  if(per&&vals.length){ref.push(...vals);refUnit=/^(KG|KILO)/.test(per[1])?'kg':/^L/.test(per[1])?'L':'un';}
  else if(!/\d{1,2}\/\d{1,2}\/\d{2,4}/.test(l))prices.push(...vals);
  for(const m of l.matchAll(/\b\d{8,14}\b/g))if(isGTIN(m[0]))codes.push(m[0]);
 }
 const names=lines.map((l,i)=>({l,l2:clean[i]})).filter(({l2})=>/[A-Z]{3}/.test(l2)&&!/(?:POR\s*(?:KG|L\b|LITRO|UN)|PRE[CÇG][O0]\s+POR|COD\s*:|C[OÓ]DIGO|VALIDADE|OFERTA|TOTAL|R\$|\d{8,})/.test(l2));
 const measured=names.filter(({l2})=>/\d+(?:[.,]\d+)?\s*(?:KG|G|ML|LITROS?|L)\b/.test(l2));
 const chosen=(measured.length?measured:names).sort((a,b)=>b.l.length-a.l.length)[0];
 const name=chosen?.l.replace(/^[^\p{L}\d]+|[^\p{L}\d]+$/gu,'').slice(0,100)||'';
 const pack=normalize(name).match(/\b(\d+(?:[.,]\d+)?)\s*(KG|G|ML|LITROS?|L)\b/);
 const size=pack?pack[1]+' '+({LITRO:'L',LITROS:'L'}[pack[2]]||pack[2]):'';
 const hs=priceCandidates(highlightText),unique=v=>[...new Set(v.filter(n=>Number.isFinite(n)&&n>=0&&n<=1e9))];
 // Highlighted price is separate from the explicitly labeled price per measure.
 const candidates=unique([...hs,...prices.filter(v=>!ref.includes(v))]);
 let primary=hs.length===1?hs[0]:candidates.length===1?candidates[0]:null;
 const reference=unique(ref).length===1?ref[0]:null;
 if(!size&&primary===null&&candidates.length===0&&reference!==null&&refUnit)primary=reference;
 const unit=!size&&reference!==null&&primary===reference&&refUnit?refUnit:'un';
 return {name,size,barcode:isGTIN(decodedCode||'')?decodedCode:uniqueCodes(codes).length===1?codes[0]:'',unit,reference,referenceUnit:refUnit,price:primary,candidates};
}
function uniqueCodes(codes){return [...new Set(codes)]}
