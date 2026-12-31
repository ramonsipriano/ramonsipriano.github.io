import {line} from './money.js?v=7.3';
export const SECTORS=['Mercearia','Hortifrúti','Padaria','Frios e laticínios','Açougue e aves','Congelados','Bebidas','Higiene pessoal','Limpeza','Pet','Utilidades domésticas','Outros'];
const norm=s=>String(s||'').trim().replace(/\s+/g,' ').toLocaleLowerCase('pt-BR').normalize('NFD').replace(/[\u0300-\u036f]/g,'');
export function sectorFor(name){
 const n=norm(name);
 const rules=[['Limpeza',/sabao liquido|detergente|desinfetante|amaciante|agua sanitaria|sabao em po|limpador/],['Higiene pessoal',/shampoo|sabonete|creme dental|desodorante|papel higienico/],['Açougue e aves',/carne|frango|peito de|patinho|paleta|bife|linguica|peixe|costela/],['Frios e laticínios',/leite|queijo|iogurte|presunto|manteiga|requeijao/],['Mercearia',/arroz|feijao|biscoito|macarrao|farinha|cuscuz|cafe|acucar|oleo|chocolate|sal\b/],['Padaria',/pao\b|bolo|croissant/],['Hortifrúti',/banana|maca\b|batata|tomate|alface|cebola|laranja|cenoura/],['Congelados',/congelad|sorvete/],['Bebidas',/refrigerante|suco|agua mineral|cerveja/],['Pet',/racao|areia sanitaria/]];
 return rules.find(([,r])=>r.test(n))?.[0]||'Outros';
}
export const hasPrice=p=>typeof p==='number'&&Number.isFinite(p)&&p>=0;
export const paidPrice=i=>Object.hasOwn(i,'checkout')?i.checkout:i.market;
export const priceTotal=(items,get)=>items.reduce((s,i)=>s+(hasPrice(get(i))?line(i.qty,get(i)):0),0)/100;
export function migrateState(s){
 const sectorNames=[...SECTORS];for(const name of s.sectors||[])if(typeof name==='string'&&name.trim()&&!sectorNames.some(x=>norm(x)===norm(name)))sectorNames.push(name.trim());
 const annotate=i=>({...i,sector:sectorNames.includes(i.sector)?i.sector:sectorFor(i.name)});
 const planning=i=>({...annotate(i),checked:i.checked===true,expected:i.expected??null,shelf:i.shelf??null,market:i.market??null});
 return {...s,sectors:sectorNames,items:(s.items||[]).map(planning),lists:(s.lists||[]).map(l=>({...l,items:l.items.map(planning)})),history:(s.history||[]).map(h=>({...h,items:h.items.map(annotate),...(h.planned?{planned:h.planned.map(annotate)}:{})}))};
}
export function newItem(id,name,qty,unit,sector){
 if(!name.trim()||name.length>100||!Number.isFinite(qty)||qty<=0||qty>100000||Math.abs(qty*1000-Math.round(qty*1000))>1e-6||!['un','kg','L'].includes(unit))throw Error('Informe nome, quantidade e unidade válidos.');
 return {id,name:name.trim(),qty,unit,sector,checked:false,barcode:'',expected:null,shelf:null,market:null};
}
// A lista em casa não exige quantidade ou unidade; 1 unidade é só o valor inicial no mercado.
export function plannedItem(id,name,qtyText,unitText,sector,expectedText=''){
 const qtyMissing=String(qtyText??'').trim()==='', unitMissing=!unitText;
 const item=newItem(id,name,qtyMissing?1:Number(String(qtyText).replace(',','.')),unitMissing?'un':unitText,sector);
 const raw=String(expectedText??'').trim().replace(',','.');
 if(raw&&(!/^\d+(?:\.\d{1,2})?$/.test(raw)||Number(raw)>1e9))throw Error('Informe um preço previsto válido.');
 return {...item,qtySpecified:!qtyMissing,unitSpecified:!unitMissing,expected:raw?Number(raw):null};
}
export function activeSectors(names,items){return names.filter(name=>items.some(i=>i.sector===name));}
export function adjustQuantity(qty,unit,direction){
 if(!Number.isFinite(qty)||qty<=0||!['un','kg','L'].includes(unit)||![1,-1].includes(direction))throw Error('Quantidade inválida.');
 const step=unit==='un'?1000:100;const n=Math.round(qty*1000), min=unit==='un'?1000:1;
 // Uma quantidade fracionária existente não deve ser aumentada pelo botão de diminuir.
 return Math.min(100000000, direction>0?n+step:Math.max(Math.min(n,min),n-step))/1000;
}
export function validQuantity(raw){
 const t=String(raw??'').trim().replace(',','.');if(!/^\d+(?:\.\d{1,3})?$/.test(t))return null;
 const n=Number(t);return n>0&&n<=100000?n:null;
}
export function addSector(names,name){
 const clean=String(name||'').trim().replace(/\s+/g,' ');
 if(!clean||clean.length>50||names.length>=60||names.some(n=>norm(n)===norm(clean)))throw Error('Escolha um nome de setor novo, de até 50 caracteres.');
 return [...names,clean];
}
export function basket(items){
 const checked=items.filter(i=>i.checked===true);
 return {checked:checked.length,all:items.length,unknown:checked.filter(i=>!hasPrice(i.market)).length,total:priceTotal(checked,i=>i.market)};
}
export function finishPurchase({items,store,listName,prices,date,makeId}){
 const clean=String(store??'').trim();if(!clean||clean.length>100)throw Error('Informe o nome do mercado.');
 const checked=items.filter(i=>i.checked===true);if(!checked.length)throw Error('Marque os produtos que foram para o carrinho.');
 if(checked.some(i=>!prices.has(i.id)||(prices.get(i.id)!==null&&!hasPrice(prices.get(i.id)))))throw Error('Confira os valores informados.');
 const purchased=checked.map(i=>({...i,checkout:prices.get(i.id)}));
 const planned=items.map(i=>({...i}));
 const total=priceTotal(purchased,paidPrice);
 return {purchase:{id:makeId(),listName,store:clean,date,total,items:purchased,planned},remaining:items.filter(i=>!i.checked).map(i=>({...i}))};
}
export function reusePurchase(p,makeId){
 return (p.planned||p.items).map(i=>({...i,id:makeId(),checked:false,expected:null,shelf:null,market:null,checkout:undefined}));
}
export function fictionalItems(makeId){return [['Arroz 1 kg',4,'un'],['Feijão',3,'un'],['Carne bovina paleta',2.5,'kg'],['Carne bovina patinho bife',1.5,'kg'],['Carne bovina panela',1,'kg'],['Frango a passarinho 1 kg',5,'un'],['Peito de frango 1 kg',2,'un'],['Sabão líquido',1,'un']].map(([name,qty,unit])=>newItem(makeId(),name,qty,unit,sectorFor(name)))}
