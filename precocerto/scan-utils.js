export function priceCandidates(text) {
  // Accept only explicit centavos; no guessing decimal position or treating an EAN as a price.
  const out=[];
  const re=/(?:^|[^\d.,])((?:\d{1,3}(?:\.\d{3})+|\d+)[ \t]*[,.][ \t]*\d[ \t]*\d)(?![\d.,])/g;
  for(const m of String(text).matchAll(re)){
    const s=m[1].replace(/\s/g,'');
    const n=Number(s.includes(',')?s.replace(/\./g,'').replace(',','.'):s);
    if(Number.isFinite(n)&&n>=0&&n<=1e9&&!out.includes(n))out.push(n);
  }
  return out;
}
export function isGTIN(code) {
  if(!/^(?:\d{8}|\d{12}|\d{13}|\d{14})$/.test(code))return false;
  const digits=[...code].reverse().map(Number);
  return (digits[0]+digits.slice(1).reduce((sum,n,i)=>sum+n*(i%2===0?3:1),0))%10===0;
}
export function lookupProduct(state,code) {
  const key=c=>String(c??'').replace(/^0+(?=\d)/,'');
  if(!code)return null;
  const candidates=[...state.items,...state.lists.flatMap(l=>l.items),...state.history.flatMap(h=>h.items)];
  return candidates.find(i=>key(i.barcode)===key(code))||null;
}
