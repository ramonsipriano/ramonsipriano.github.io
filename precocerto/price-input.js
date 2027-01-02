// Valores em centavos inteiros: 9 → 0,09; 92 → 0,92; 922 → 9,22.
export const MAX_PRICE=1e9;
const MAX_CENTS=100000000000;
export const displayPrice=v=>v==null?'0,00':Number(v).toFixed(2).replace('.',',');
export const rawPrice=v=>v==null?'':String(Math.round(Number(v)*100));
export function priceDraftDisplay(raw){
 const digits=String(raw??'').replace(/^0+(?=\d)/,'').padStart(3,'0');
 return digits.slice(0,-2)+','+digits.slice(-2);
}
export function fromCents(raw){
 const s=String(raw??'');if(!/^\d*$/.test(s))return null;
 if(s==='')return {raw:'',value:null,caret:4};
 const normalized=s.replace(/^0+(?=\d)/,'');if(normalized.length>12)return null;
 const cents=Number(normalized);if(!Number.isSafeInteger(cents)||cents>MAX_CENTS)return null;
 return {raw:normalized,value:cents/100,caret:priceDraftDisplay(normalized).length};
}
// Valores explícitos (colar/autofill ou integração legada) são reais, sem deslocar a vírgula.
export function parseMoneyDraft(raw){
 const s=String(raw).trim().replace('.',',');if(s==='')return fromCents('');
 if(!/^\d+(?:,\d{0,2})?$/.test(s))return null;
 const [whole,fraction='']=s.split(',');
 return fromCents(whole+fraction.padEnd(2,'0'));
}
export function editMoney(draft,start,end,type,data='',pristine=false){
 const raw=String(draft??''),full=start===0&&end>=priceDraftDisplay(raw).length;
 if(['deleteContentBackward','deleteContentForward','deleteByCut'].includes(type)){
  if(full||type==='deleteByCut')return fromCents('');
  return fromCents(raw.slice(0,-1));
 }
 if(!type.startsWith('insert'))return null;
 const inserted=String(data??'').trim();
 if(!inserted||inserted===','||inserted==='.')return null;
 if(['insertFromPaste','insertFromDrop','insertReplacementText'].includes(type)&&/[,.]/.test(inserted))return parseMoneyDraft(inserted);
 if(!/^\d+$/.test(inserted))return null;
 return fromCents((pristine||full?'':raw)+inserted);
}
