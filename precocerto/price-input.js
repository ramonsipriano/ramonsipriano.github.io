// Entrada em reais (vírgula explícita, duas casas decimais visíveis).
export const MAX_PRICE=1e9;
export const displayPrice=v=>v==null?'0,00':Number(v).toFixed(2).replace('.',',');
export function parseMoneyDraft(raw){
 const s=String(raw).trim().replace('.',',');
 if(s==='')return {raw:'',value:null};
 if(!/^\d*(?:,\d{0,2})?$/.test(s)||!s)return null;
 const value=Number((s.startsWith(',')?'0':'')+s.replace(',','.'));
 if(!Number.isFinite(value)||value>MAX_PRICE)return null;
 return {raw:s,value};
}
export function editMoney(draft, start, end, type, data='', pristine=false){
 const raw=String(draft??'');
 let a=Math.min(Math.max(start??0,0),raw.length),b=Math.min(Math.max(end??a,a),raw.length);
 if(type==='deleteContentBackward'||type==='deleteContentForward'||type==='deleteByCut'){
  if(a===b){if(type==='deleteContentBackward')a=Math.max(0,a-1);else if(type==='deleteContentForward')b=Math.min(raw.length,b+1);}
  const next=raw.slice(0,a)+raw.slice(b);
  const parsed=parseMoneyDraft(next);
  return parsed&&{...parsed,caret:a};
 }
 if(!type.startsWith('insert'))return null;
 let inserted=String(data??'').trim().replace('.',',');
 if(!inserted||!/^\d*[,]?\d*$/.test(inserted))return null;
 if(pristine&&a===0){a=0;b=raw.length;}
 // Digit separator can be entered explicitly even when the formatted display already contains it.
 if(inserted===','&&a===b&&raw[a]===',')return {...parseMoneyDraft(raw),caret:a+1};
 const next=raw.slice(0,a)+inserted+raw.slice(b);
 const parsed=parseMoneyDraft(next);
 return parsed&&{...parsed,caret:a+inserted.length};
}
export function priceDraftDisplay(raw){
 if(!raw)return '0,00';
 const [whole='',fraction='']=raw.split(',');
 return (whole||'0')+','+fraction.padEnd(2,'0');
}
