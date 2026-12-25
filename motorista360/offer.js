// Núcleo de ofertas: margem estimada, critérios determinísticos; não aceita nem recusa corridas.
export const METRIC_INFO={
 grossKm:{label:'Receita R$/km',unit:'R$/km',direction:'min'},
 grossHour:{label:'Receita R$/hora',unit:'R$/h',direction:'min'},
 grossMinute:{label:'Receita R$/minuto',unit:'R$/min',direction:'min'},
 netKm:{label:'Lucro estimado R$/km',unit:'R$/km',direction:'min'},
 netHour:{label:'Lucro estimado R$/hora',unit:'R$/h',direction:'min'},
 net:{label:'Lucro estimado por corrida',unit:'R$',direction:'min'},
 revenue:{label:'Valor oferecido',unit:'R$',direction:'min'},
 pickupKm:{label:'Distância até passageiro',unit:'km',direction:'max'},
 pickupMinutes:{label:'Tempo até passageiro',unit:'min',direction:'max'},
 totalKm:{label:'Distância total',unit:'km',direction:'max'},
 totalMinutes:{label:'Tempo total',unit:'min',direction:'max'}
};
export const DEFAULT_RULES=[
 {name:'Ganho por quilômetro',metric:'grossKm',low:1.5,good:2},
 {name:'Ganho por hora',metric:'grossHour',low:35,good:50},
 {name:'Cobertura dos custos',metric:'net',low:0,good:5}
];
export function number(v,label='Valor'){
 if(v===null||v===undefined||String(v).trim()==='')throw Error(label+' não informado.');
 const s=String(v).trim().replace(',','.');if(!/^\d+(?:\.\d+)?$/.test(s))throw Error(label+' inválido.');
 const n=Number(s);if(!Number.isFinite(n)||n>1000000)throw Error(label+' fora do limite.');return n;
}
export function validateRule(x){
 if(!x||!Object.hasOwn(METRIC_INFO,x.metric))throw Error('Indicador inválido.');
 const name=String(x.name||'').trim();if(!name||name.length>70)throw Error('Nome do critério inválido.');
 const low=number(x.low,'Limite intermediário'),good=number(x.good,'Limite bom');
 if(METRIC_INFO[x.metric].direction==='min'?good<low:good>low)throw Error('Os limites devem seguir a direção do critério.');
 return {name,metric:x.metric,low,good};
}
export function sanitizeRules(raw){
 if(!Array.isArray(raw)||raw.length>20)return DEFAULT_RULES.map(x=>({...x}));
 try{return raw.map(validateRule)}catch{return DEFAULT_RULES.map(x=>({...x}))}
}
export function calculateOffer(input,rules){
 const revenue=number(input.revenue,'Oferta'),pickupKm=number(input.pickupKm,'KM até passageiro'),tripKm=number(input.tripKm,'KM da viagem'),extraKm=number(input.extraKm,'KM adicionais'),pickupMinutes=number(input.pickupMinutes,'Minutos até passageiro'),tripMinutes=number(input.tripMinutes,'Minutos da viagem'),extraMinutes=number(input.extraMinutes,'Minutos adicionais'),costKm=number(input.costKm,'Custo por km'),extraCost=number(input.extraCost,'Custo adicional');
 const totalKm=pickupKm+tripKm+extraKm,totalMinutes=pickupMinutes+tripMinutes+extraMinutes;
 if(totalKm<=0||totalMinutes<=0)throw Error('Distância e tempo totais precisam ser maiores que zero.');
 const cost=Math.round((totalKm*costKm+extraCost)*100)/100,net=Math.round((revenue-cost)*100)/100;
 const metrics={revenue,pickupKm,pickupMinutes,totalKm,totalMinutes,grossKm:revenue/totalKm,grossHour:revenue/totalMinutes*60,grossMinute:revenue/totalMinutes,net,netKm:net/totalKm,netHour:net/totalMinutes*60};
 const results=rules.map(validateRule).map(rule=>{
  const v=metrics[rule.metric],min=METRIC_INFO[rule.metric].direction==='min';const ok=t=>min?v>=t-1e-9:v<=t+1e-9;
  return {...rule,value:v,color:ok(rule.good)?'green':ok(rule.low)?'yellow':'red'};
 });
 const color=!results.length?'gray':results.some(x=>x.color==='red')?'red':results.some(x=>x.color==='yellow')?'yellow':'green';
 return {cost,metrics,results,color};
}
// Extrator de texto de oferta: exige categoria, valor principal e exatamente duas linhas de tempo/distância.
// Não usa endereço, nota, conversa de fundo ou valor de bônus. Falha fechada em formato ambíguo.
export function parseUberOffer(text){
 const t=String(text??'').replace(/\u00a0/g,' ').trim();
 if(t.length>8000)throw Error('Texto muito longo. Cole somente o cartão da oferta.');
 const rows=t.split(/\r?\n/).map(x=>x.trim()).filter(Boolean);
 const start=rows.findIndex(x=>/^(?:UberX|Uber\s*Comfort|Comfort|Priority|Uber\s*Black|Black|Uber\s*Flash|Flash)\b/i.test(x));
 if(start<0)throw Error('Categoria Uber não identificada. Preencha manualmente.');
 const card=rows.slice(start);
 const prices=card.filter(x=>/^R\$\s*[\d.]+,\d{2}$/.test(x));
 if(prices.length!==1)throw Error('Valor principal ambíguo. Preencha manualmente.');
 const re=/^(\d+(?:[.,]\d+)?)\s*(?:min(?:utos?)?\.?)[\s•·–-]+(\d+(?:[.,]\d+)?)\s*km\b/i;
 const legs=card.map(x=>x.match(re)).filter(Boolean);
 if(legs.length!==2)throw Error('Não identifiquei as duas etapas da viagem. Preencha manualmente.');
 return {revenue:Number(prices[0].replace(/^R\$\s*/,'').replace(/\./g,'').replace(',','.')),pickupMinutes:number(legs[0][1]),pickupKm:number(legs[0][2]),tripMinutes:number(legs[1][1]),tripKm:number(legs[1][2]),extraKm:0,extraMinutes:0};
}
