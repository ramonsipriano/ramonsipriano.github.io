import {METRIC_INFO,DEFAULT_RULES,sanitizeRules,validateRule,calculateOffer,parseUberOffer} from './offer.js?v=6.2';
export function renderOffer(parent,{storage,costDefault=0.95,onStatus=()=>{}}){
 const make=(tag,t,owner)=>{const e=document.createElement(tag);if(t!==undefined)e.textContent=t;owner.append(e);return e};
 const b=(t,owner,fn)=>{const x=make('button',t,owner);x.type='button';x.addEventListener('click',fn);return x};
 const format=v=>Number(v).toLocaleString('pt-BR',{minimumFractionDigits:2,maximumFractionDigits:2});
 const colors={green:'Boa',yellow:'Intermediária',red:'Ruim',gray:'Sem critérios'};
 let rules;try{rules=sanitizeRules(JSON.parse(storage.getItem('offerRules')||'null'))}catch{rules=sanitizeRules(null)}
 const box=make('section',undefined,parent);box.className='panel semaphore';
 make('h3','Semáforo de ofertas — teste gratuito',box);
 make('p','Simulação manual e leitura de texto copiado. O site não lê outros aplicativos automaticamente. Nenhum anúncio, cobrança ou ação de aceitar/recusar. Use somente com o veículo estacionado.',box);
 const form=make('form',undefined,box);form.className='offer-form';
 const inputs={};for(const [key,label,value] of [
 ['revenue','Valor oferecido R$',''],['pickupKm','KM até passageiro','0'],['pickupMinutes','Minutos até passageiro','0'],['tripKm','KM da corrida',''],['tripMinutes','Minutos da corrida',''],['extraKm','KM adicionais (ex.: retorno vazio)','0'],['extraMinutes','Minutos adicionais','0'],['costKm','Custo econômico R$/km',String(costDefault)],['extraCost','Outros custos da oferta R$','0']]){
 const l=make('label',label,form),x=make('input',undefined,l);x.type='number';x.min='0';x.max='1000000';x.step='any';x.required=true;x.inputMode='decimal';x.value=value;inputs[key]=x;
 }
 const analyze=make('button','Avaliar semáforo',form);analyze.type='submit';
 const actions=make('div',undefined,box);actions.className='home-controls';
 const setValues=v=>{for(const [k,val] of Object.entries(v))if(inputs[k])inputs[k].value=String(val)};
 const summary=make('section',undefined,box);summary.setAttribute('aria-live','polite');summary.className='offer-result';
 const testSamples=[
 {revenue:35,pickupKm:2,pickupMinutes:5,tripKm:10,tripMinutes:20},
 {revenue:23,pickupKm:3,pickupMinutes:8,tripKm:10,tripMinutes:28},
 {revenue:11,pickupKm:5,pickupMinutes:12,tripKm:9,tripMinutes:24}
 ];
 function analyzeOffer(){
  summary.replaceChildren();
  try{
   const result=calculateOffer(Object.fromEntries(Object.entries(inputs).map(([k,v])=>[k,v.value])),rules);
   const d=make('div',undefined,summary);d.className='semaphore-result sem-'+result.color;
   make('h3',colors[result.color]+' • '+(result.color==='green'?'Metas atendidas':result.color==='red'?'Abaixo do mínimo':result.color==='yellow'?'Entre os limites':'Adicione critérios'),d);
   const grid=make('div',undefined,d);grid.className='offer-metrics';
   const m=result.metrics;
   for(const [label,val] of [['Receita / km','R$ '+format(m.grossKm)],['Receita / hora','R$ '+format(m.grossHour)],['Receita / minuto','R$ '+format(m.grossMinute)],['Distância total',format(m.totalKm)+' km'],['Tempo total',format(m.totalMinutes)+' min'],['Custo estimado','R$ '+format(result.cost)],['Lucro estimado','R$ '+format(m.net)],['Lucro / hora','R$ '+format(m.netHour)]]){
    const tile=make('div',undefined,grid);make('span',label,tile);make('strong',val,tile);
   }
   for(const r of result.results){const p=make('p',r.name+': '+format(r.value)+' '+METRIC_INFO[r.metric].unit+' — '+colors[r.color],d);p.className='rule-'+r.color}
   make('p','Valores estimados. Não é garantia de ganhos e a decisão é sempre do motorista.',d);
  }catch(e){summary.className='offer-result';make('p',e.message,summary);}
 }
 form.onsubmit=e=>{e.preventDefault();analyzeOffer()};
 testSamples.forEach((v,i)=>b('Exemplo fictício '+(i+1),actions,()=>{setValues({...v,extraKm:0,extraMinutes:0,extraCost:0});analyzeOffer()}));
 const reader=make('details',undefined,box);make('summary','Preencher a partir do texto de oferta Uber (experimental)',reader);make('p','Cole somente o texto do cartão, sem conversas, nomes ou endereços. Nada do texto será salvo. Se não houver os dois trechos, digite os campos manualmente.',reader);
 const text=make('textarea',undefined,reader);text.rows=5;text.maxLength=8000;text.autocomplete='off';text.setAttribute('aria-label','Texto do cartão de oferta Uber');
 const msg=make('p','',reader);msg.setAttribute('role','status');
 b('Ler texto e calcular',reader,()=>{try{const r=parseUberOffer(text.value);setValues(r);text.value='';msg.textContent='Campos preenchidos. Confira os dados antes de decidir.';analyzeOffer()}catch(e){text.value='';msg.textContent=e.message;}});
 const config=make('details',undefined,box);make('summary','Personalizar critérios e cores',config);make('p','Verde: todos os critérios atingem o limite bom. Amarelo: nenhum abaixo do mínimo, mas pelo menos um não atingiu a meta. Vermelho: pelo menos um fora do mínimo. Critérios de distância ou tempo máximo funcionam ao contrário.',config);
 const ruleBox=make('div',undefined,config);ruleBox.className='rule-list';
 function commit(next){try{const valid=next.map(validateRule);storage.setItem('offerRules',JSON.stringify(valid));rules=valid;drawRules();onStatus('Critérios salvos neste navegador.');if(inputs.revenue.value&&inputs.tripKm.value&&inputs.tripMinutes.value)analyzeOffer()}catch(e){onStatus(e.message,true)}}
 function drawRules(){
  ruleBox.replaceChildren();rules.forEach((rule,index)=>{
   const row=make('div',undefined,ruleBox);row.className='rule-row';
   const name=make('input',undefined,make('label','Nome do critério',row));name.value=rule.name;name.maxLength=70;
   const select=make('select',undefined,make('label','Indicador',row));
   for(const [k,v] of Object.entries(METRIC_INFO)){const op=make('option',v.label,select);op.value=k}select.value=rule.metric;
   const lowLabel=make('label',METRIC_INFO[rule.metric].direction==='min'?'Mínimo aceitável':'Máximo aceitável',row),low=make('input',undefined,lowLabel);low.type='number';low.min='0';low.step='any';low.value=rule.low;
   const goodLabel=make('label','Meta boa',row),good=make('input',undefined,goodLabel);good.type='number';good.min='0';good.step='any';good.value=rule.good;
   select.onchange=()=>{lowLabel.firstChild.textContent=METRIC_INFO[select.value].direction==='min'?'Mínimo aceitável':'Máximo aceitável'};
   b('Salvar critério',row,()=>commit(rules.map((v,i)=>i===index?{name:name.value,metric:select.value,low:low.value,good:good.value}:v)));
   b('Remover critério',row,()=>commit(rules.filter((_,i)=>i!==index))).className='secondary';
  });
 }
 b('Adicionar critério',config,()=>{if(rules.length>=20){onStatus('Limite de 20 critérios.',true);return}commit([...rules,{name:'Novo critério',metric:'grossMinute',low:.5,good:.8}]);});
 b('Restaurar critérios de exemplo',config,()=>commit(DEFAULT_RULES)).className='secondary';
 drawRules();
}
