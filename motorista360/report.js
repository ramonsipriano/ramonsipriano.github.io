// Relatórios somente de leitura. Valores monetários permanecem em centavos.
import {csvCell} from './backup.js?v=portfolio6';
import {localDateKey} from './station-week.js?v=6';

export const REPORT_METHOD = 'Jornadas encerradas pela data local do fechamento. Econômico: receita gerada menos consumo, despesas avulsas, manutenção provisionada, depreciação, fixos rateados e juros. Caixa: recebimentos menos compras, pagamentos e retiradas registrados; não é saldo bancário.';
export function validDay(day){
 const m=/^(\d{4})-(\d{2})-(\d{2})$/.exec(day||'');
 if(!m)return false;
 const d=new Date(day+'T12:00:00Z');
 return Number.isFinite(d.getTime())&&d.toISOString().slice(0,10)===day;
}
function shiftDay(day,offset){
 if(!validDay(day))throw Error('Data inválida.');
 const d=new Date(day+'T12:00:00Z');d.setUTCDate(d.getUTCDate()+offset);
 return d.toISOString().slice(0,10);
}
const weekStart=day=>{
 const d=new Date(day+'T12:00:00Z');
 return shiftDay(day,-((d.getUTCDay()+6)%7));
};
export function reportPeriod(preset,day=localDateKey(new Date())){
 if(!validDay(day))throw Error('Data inválida.');
 switch(preset){
 case 'day':return {from:day,to:day};
 case 'week':{const from=weekStart(day);return {from,to:shiftDay(from,6)};}
 case 'month':{const from=day.slice(0,7)+'-01',d=new Date(from+'T12:00:00Z');d.setUTCMonth(d.getUTCMonth()+1,0);return {from,to:d.toISOString().slice(0,10)};}
 case 'year':return {from:day.slice(0,4)+'-01-01',to:day.slice(0,4)+'-12-31'};
 case 'all':return {from:'',to:''};
 default:throw Error('Período inválido.');
 }
}
export function previousPeriod(from,to){
 if(!from||!to)return null;
 if(!validDay(from)||!validDay(to)||from>to)throw Error('Intervalo de datas inválido.');
 const days=Math.round((Date.parse(to)-Date.parse(from))/86400000)+1;
 return {from:shiftDay(from,-days),to:shiftDay(from,-1)};
}
const MONEY=['revenue','received','purchase','expense','maintenance','consumed','provision','dep','fixed','interest','principal','personal','operating','economic','cash','food','pass','fixedPaid','economicCost','cashOut','cashOperational'];
const QUANTITIES=['total','professional','paid','unpaid','hours'];
export function summarize(rows){
 const totals=Object.fromEntries([...MONEY,...QUANTITIES].map(k=>[k,0]));
 for(const r of rows)for(const k of [...MONEY,...QUANTITIES])totals[k]+=r[k];
 for(const k of MONEY)if(!Number.isSafeInteger(totals[k]))throw Error('Total monetário fora do limite.');
 if(!QUANTITIES.every(k=>Number.isFinite(totals[k])))throw Error('Distância ou horário fora do limite.');
 const div=(a,b)=>b>0?a/b:null;
 return {...totals,count:rows.length,days:new Set(rows.map(r=>r.day)).size,efficiency:div(totals.paid*100,totals.professional),economicPerKm:div(totals.economic,totals.professional),cashPerKm:div(totals.cash,totals.professional),costPerKm:div(totals.economicCost,totals.professional),revenuePerHour:div(totals.revenue,totals.hours),economicPerHour:div(totals.economic,totals.hours),margin:div(totals.economic*100,totals.revenue)};
}
function filterPeriod(filters){
 const {from='',to='',vehicle='',group='day'}=filters||{};
 if((from&&!validDay(from))||(to&&!validDay(to))||(from&&to&&from>to))throw Error('Confira as datas: a inicial não pode ser maior que a final.');
 if(!['day','week','month','year'].includes(group))throw Error('Agrupamento inválido.');
 return {from,to,vehicle,group};
}
export function buildReport(state,filters={}){
 const f=filterPeriod(filters);
 const vehicles=new Map(state.vehicles.map(v=>[v.id,v.name]));
 if(f.vehicle&&!vehicles.has(f.vehicle))throw Error('Veículo não localizado.');
 const kinds=new Map();
 for(const e of state.entries){
  if(!kinds.has(e.journey))kinds.set(e.journey,{});
  const k=kinds.get(e.journey);k[e.kind]=(k[e.kind]||0)+e.amount;
 }
 const rows=state.journeys.filter(j=>j.end&&(!f.vehicle||j.vehicle===f.vehicle)).map(j=>{
  const day=localDateKey(new Date(j.end));
  if((f.from&&day<f.from)||(f.to&&day>f.to))return null;
  const kindsForJourney=kinds.get(j.id)||{},r=j.result;
  return {id:j.id,day,vehicle:vehicles.get(j.vehicle)||'Veículo indisponível',startKm:j.startKm,endKm:j.endKm,paid:j.paid,...r,
   food:kindsForJourney.food||0,pass:kindsForJourney.pass||0,fixedPaid:kindsForJourney.fixed||0,
   economicCost:r.revenue-r.economic,cashOut:r.received-r.cash,cashOperational:r.cash+r.personal,
   goal:j.dailyGoal??null,fuelSource:j.manualFuel==null?'Estimado':'Manual'};
 }).filter(Boolean).sort((a,b)=>a.day.localeCompare(b.day)||a.id.localeCompare(b.id));
 const groups=new Map();
 const bucket=day=>f.group==='week'?weekStart(day):f.group==='month'?day.slice(0,7):f.group==='year'?day.slice(0,4):day;
 for(const r of rows){
  const key=bucket(r.day);if(!groups.has(key))groups.set(key,[]);groups.get(key).push(r);
 }
 return {filters:f,method:REPORT_METHOD,rows,totals:summarize(rows),groups:[...groups].map(([period,rows])=>({period,...summarize(rows)}))};
}
const COLUMNS=[
 ['Data de encerramento','day'],['Veículo','vehicle'],['KM inicial','startKm'],['KM final','endKm'],['KM rodados','total'],['KM profissionais','professional'],['KM remunerados','paid'],['KM não remunerados','unpaid'],['Horas ativas','hours'],
 ['Faturamento gerado R$','revenue',true],['Recebido R$','received',true],['Combustível consumido R$','consumed',true],['Combustível comprado R$','purchase',true],['Método combustível','fuelSource'],['Alimentação (incluída em despesas) R$','food',true],['Passe (incluído em despesas) R$','pass',true],['Despesas avulsas R$','expense',true],['Manutenção provisionada R$','provision',true],['Manutenção paga R$','maintenance',true],['Fixos rateados R$','fixed',true],['Fixos pagos R$','fixedPaid',true],['Depreciação R$','dep',true],['Juros R$','interest',true],['Principal R$','principal',true],['Retiradas pessoais R$','personal',true],['Custos econômicos totais R$','economicCost',true],['Resultado econômico R$','economic',true],['Saídas registradas R$','cashOut',true],['Fluxo caixa registrado R$','cash',true],['Caixa sem retiradas pessoais R$','cashOperational',true],['Meta econômica R$','goal',true]
];
export function reportCsv(report,issued=new Date()){
 if(!report.rows.length)throw Error('Nenhuma jornada no período selecionado: não há relatório para exportar.');
 const c=(r,k,monetary)=>r[k]===null||r[k]===undefined?'':monetary?r[k]/100:r[k];
 const lines=[
  ['Motorista360 — relatório de demonstração (dados fictícios)'],
  ['Período',report.filters.from||'Sem início',report.filters.to||'Sem fim'],['Emissão',issued.toISOString()],
  ['Metodologia',report.method],COLUMNS.map(x=>x[0]),
  ...report.rows.map(r=>COLUMNS.map(([,k,m])=>c(r,k,m))),
  COLUMNS.map(([,k,m],i)=>i===0?'TOTAL DO PERÍODO':['startKm','endKm','vehicle','fuelSource','goal'].includes(k)?'':c(report.totals,k,m)),
  ['Assinatura do motorista (manual)','________________________________']
 ];
 return '\uFEFF'+lines.map(r=>r.map(csvCell).join(';')).join('\r\n');
}
