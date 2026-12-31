import {n,positive,cents} from './finance.js';
export function compareFuel(a,b,c,d){const gas=positive(a)/positive(b),ethanol=positive(c)/positive(d);return {gas,ethanol,best:Math.abs(gas-ethanol)<=Math.max(gas,ethanol)*1e-12?'Empate':gas<ethanol?'Gasolina':'Etanol'}}
// Sem consumo informado, use a hipótese de rendimento relativo de 70%, não km/L fictícios.
export function fuelRecommendation({a,b,c,d,km}){
 const gasPrice=positive(a),ethanolPrice=positive(c),distance=positive(km);
 const blank=v=>v===undefined||v===null||String(v).trim()==='';
 if(blank(b)!==blank(d))throw Error('Informe os dois consumos em km/L ou deixe ambos em branco para uma estimativa.');
 const estimated=blank(b);
 const gasKm=estimated?1:positive(b),ethanolKm=estimated?0.7:positive(d);
 const ratio=ethanolKm/gasKm,base=compareFuel(gasPrice,gasKm,ethanolPrice,ethanolKm);
 const cheaper=Math.min(base.gas,base.ethanol),dearer=Math.max(base.gas,base.ethanol);
 const saving=base.best==='Empate'?0:(1-cheaper/dearer)*100;
 const priceRatio=ethanolPrice/gasPrice*100,breakEven=gasPrice*ratio;
 if(![base.gas,base.ethanol,saving,priceRatio,breakEven,ratio].every(Number.isFinite)||cheaper<=0)throw Error('Os valores informados estão fora dos limites de cálculo.');
 const gasTotal=estimated?null:cents(base.gas*distance),ethanolTotal=estimated?null:cents(base.ethanol*distance);
 return {best:base.best,saving,estimated,priceRatio,threshold:ratio*100,breakEven,distance,gas:estimated?null:base.gas,ethanol:estimated?null:base.ethanol,gasTotal,ethanolTotal,savingTotal:estimated?null:Math.abs(gasTotal-ethanolTotal)};
}
export function budget(x){const km=positive(x.km),days=positive(x.days),hours=positive(x.hours);const total=cents(n(x.fixed)+n(x.variable)*km+n(x.obligations)+n(x.withdrawal)+n(x.reserve));return {total,daily:total/days,hourly:total/days/hours,perKm:total/km}}
export function financing(x){const count=positive(x.count),paid=n(x.paid);if(!Number.isInteger(count)||!Number.isInteger(paid)||paid>count)throw Error('Quantidade de parcelas inválida');return {remaining:count-paid,projection:cents(n(x.installment))*(count-paid),paid:cents(n(x.installment))*paid+cents(n(x.down)),daily:cents(n(x.installment))/positive(x.days)}}

// Simuladores: não contabilizam nem movimentam valores.
export function fuelTarget(spent,maxPercent,revenue){
 const p=positive(maxPercent);
 if(p>100)throw Error('Percentual deve estar entre 0 e 100.');
 const cost=cents(n(spent)),gross=cents(n(revenue));
 const minimum=Math.ceil(cost*100/p);
 if(!Number.isSafeInteger(minimum))throw Error('Meta fora dos limites.');
 return {cost,gross,minimum,actual:gross?cost/gross*100:null,additional:Math.max(0,minimum-gross)};
}
export function savingsSuggestion(received,percent){
 const p=n(percent);if(p>100)throw Error('Percentual deve estar entre 0 e 100.');
 const amount=cents(n(received)),reserved=Math.round(amount*p/100);
 return {amount,reserved,remaining:amount-reserved};
}
export function simpleCash({received,purchase,food,pass,other,km}){
 const gross=cents(n(received)),spent=[purchase,food,pass,other].reduce((r,v)=>r+cents(n(v)),0);
 const distance=n(km);
 return {gross,spent,net:gross-spent,netPerKm:distance?(gross-spent)/distance:null};
}
