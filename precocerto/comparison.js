// Comparison uses recorded checkout prices, never shelf prices or the shopping list.
import {line} from './money.js?v=7.3';
const norm=v=>String(v??'').trim().replace(/\s+/g,' ').toLocaleLowerCase('pt-BR');
export const marketKey=v=>norm(v);
export const dayKey=date=>{const d=new Date(date);if(!Number.isFinite(+d))return '';return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')};
export function marketOptions(history){
 const markets=new Map();
 for(const h of history){const key=marketKey(h.store);if(key&&!markets.has(key))markets.set(key,String(h.store).trim())}
 return [...markets].map(([key,label])=>({key,label})).sort((a,b)=>a.label.localeCompare(b.label,'pt-BR'));
}
export function periodPurchases(history,start,end){
 if(!start||!end||start>end)throw Error('Selecione datas inicial e final válidas.');
 return history.filter(h=>{const date=dayKey(h.date);return date&&date>=start&&date<=end});
}
// Different units (kg/L/un) or different barcode IDs are intentionally distinct.
// Old backups without barcode match only other no-barcode items by exact normalized name.
export function productKey(i){
 const unit=norm(i.unit||'un'),code=String(i.barcode??'').trim();
 return JSON.stringify([unit,code?'codigo':'nome',code||norm(i.name)]);
}
function summarize(history){
 const products=new Map();
 let total=0,unknown=0;
 for(const h of history){
  total+=Math.round(h.total*100);
  for(const i of h.items){
   const price=Object.hasOwn(i,'checkout')?i.checkout:i.market;
   if(typeof price!=='number'||!Number.isFinite(price)){unknown++;continue;}
   const key=productKey(i),qty=Math.round(i.qty*1000);
   // Use recorded line totals in integer cents, including original rounding.
   if(qty<=0)continue;
   const value=line(i.qty,price);
   let p=products.get(key);
   if(!p){p={name:i.name,unit:i.unit||'un',barcode:String(i.barcode??'').trim(),qty:0,value:0};products.set(key,p)}
   p.qty+=qty;p.value+=value;
  }
 }
 return {total,count:history.length,products,unknown};
}
function safeCents(v){if(!Number.isSafeInteger(v))throw Error('Valores acima do limite da comparação.');return v}
export function comparePurchases(a,b){
 const A=summarize(a),B=summarize(b);
 safeCents(A.total);safeCents(B.total);
 const common=[];
 for(const [key,p] of A.products){
  const q=B.products.get(key);
  if(!q)continue;
  const qty=Math.min(p.qty,q.qty),unitA=p.value/p.qty*1000,unitB=q.value/q.qty*1000;
  // Same quantity in both baskets; weighted average paid-price and cent rounding.
  const centsA=safeCents(Math.round(unitA*qty/1000)),centsB=safeCents(Math.round(unitB*qty/1000));
  common.push({name:p.name,unit:p.unit,barcode:p.barcode,qty:qty/1000,unitA,unitB,centsA,centsB});
 }
 common.sort((p,q)=>p.name.localeCompare(q.name,'pt-BR'));
 const commonA=safeCents(common.reduce((v,i)=>v+i.centsA,0)),commonB=safeCents(common.reduce((v,i)=>v+i.centsB,0));
 const difference=Math.abs(commonA-commonB),higher=Math.max(commonA,commonB);
 return {aTotal:A.total,bTotal:B.total,aCount:A.count,bCount:B.count,unknownA:A.unknown,unknownB:B.unknown,common,commonA,commonB,excludedA:A.products.size-common.length,excludedB:B.products.size-common.length,
  difference,savingPercent:higher?difference/higher*100:0,winner:common.length?(commonA===commonB?'tie':commonA<commonB?'a':'b'):null};
}
