import {line} from './money.js?v=7.3';
import {hasPrice,paidPrice} from './shopping.js?v=7.3';
import {dayKey,marketKey} from './comparison.js?v=7.3';
export const norm=v=>String(v??'').trim().toLocaleLowerCase('pt-BR').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/\s+/g,' ');
export function divergence(item,price=paidPrice(item)){
 if(!hasPrice(item.shelf)||!hasPrice(price))return {cents:null,status:'Não conferido'};
 const cents=line(item.qty,price)-line(item.qty,item.shelf);
 return {cents,status:cents>0?'Cobrança a maior':cents<0?'Cobrança a menor':'Conforme'};
}
export function purchaseReport(p){
 const lines=p.items.map(item=>({item,paid:paidPrice(item),...divergence(item)}));
 const counts={above:0,below:0,matched:0,unknown:0},totals={above:0,below:0,registered:0};
 for(const l of lines){
  if(l.cents===null)counts.unknown++;
  else if(l.cents>0){counts.above++;totals.above+=l.cents}
  else if(l.cents<0){counts.below++;totals.below-=l.cents}
  else counts.matched++;
  if(hasPrice(l.paid))totals.registered+=line(l.item.qty,l.paid);
 }
 return {lines,counts,totals,missingPrice:lines.filter(l=>!hasPrice(l.paid)).length};
}
export function filterHistory(history,{query='',start='',end='',market='',status='all'}={}){
 if(start&&end&&start>end)throw Error('A data inicial não pode ser depois da final.');
 const search=norm(query),selectedMarket=marketKey(market);
 return history.map((p,index)=>({p,index})).filter(({p})=>{
  const day=dayKey(p.date);
  if((start&&day<start)||(end&&day>end)||(selectedMarket&&marketKey(p.store)!==selectedMarket))return false;
  if(search&&![p.store,p.listName,...p.items.flatMap(i=>[i.name,i.sector,i.barcode])].some(v=>norm(v).includes(search)))return false;
  const counts=purchaseReport(p).counts;
  return status==='all'||(status==='above'&&counts.above>0)||(status==='below'&&counts.below>0)||(status==='unknown'&&counts.unknown>0)||(status==='matched'&&counts.matched===p.items.length&&p.items.length>0);
 });
}
const quote=v=>{let s=String(v??'');if(typeof v!=='number'&&/^[\s]*[=+@-]/.test(s))s="'"+s;return '"'+s.replaceAll('"','""')+'"';};
export function csvReport(records){
 const rows=[['Data','Mercado','Produto','Quantidade','Unidade','Prateleira','Caixa','Total cobrado','Lista','Setor','Diferença subtotal','Resultado da conferência']];
 for(const p of records)for(const l of purchaseReport(p).lines){const i=l.item;rows.push([p.date,p.store||'',i.name,i.qty,i.unit||'un',i.shelf,l.paid,hasPrice(l.paid)?line(i.qty,l.paid)/100:'',p.listName||'',i.sector||'',l.cents===null?'':l.cents/100,l.status]);}
 return '\ufeff'+rows.map(r=>r.map(quote).join(';')).join('\r\n');
}
