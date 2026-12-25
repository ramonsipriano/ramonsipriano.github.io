import {empty} from './db.js';
import {cost} from './cost.js';
import {close} from './finance.js';
const fail=m=>{throw Error(m)};
const obj=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const str=x=>typeof x==='string'&&x.trim().length>0&&x.length<=10000;
const num=x=>typeof x==='number'&&Number.isFinite(x)&&x>=0&&x<=1e15;
const money=x=>num(x)&&Number.isSafeInteger(x);
const date=x=>typeof x==='string'&&Number.isFinite(Date.parse(x));
const req=(ok,msg)=>{if(!ok)fail(msg)};
function safeTree(v,depth=0){req(depth<12,'Estrutura excessivamente profunda');if(v&&typeof v==='object'){for(const [k,x] of Object.entries(v)){req(!['__proto__','constructor','prototype'].includes(k),'Chave proibida');safeTree(x,depth+1)}}else if(typeof v==='number')req(Number.isFinite(v),'Número inválido');else if(typeof v==='string')req(v.length<=10000,'Texto muito longo')}
function checkVehicle(v){req(obj(v)&&str(v.name)&&['Próprio','Financiado','Alugado'].includes(v.ownership),'Veículo inválido');for(const k of ['energyCost','maintenanceRate','depreciationRate','fixedMonthly','monthlyKm'])req(num(v[k])&&v[k]<=1e9,'Parâmetro de veículo inválido: '+k);req(v.monthlyKm>0,'KM mensal inválido')}
export function validate(s){
 req(obj(s)&&s.version===1&&Number.isSafeInteger(s.revision)&&s.revision>=0,'Versão inválida');
 safeTree(s);
 const base=empty(),keys=Object.keys(base),ids=new Set();
 req(Object.keys(s).every(k=>keys.includes(k)),'Campo desconhecido');
 for(const k of keys.filter(k=>Array.isArray(base[k]))){
  req(Array.isArray(s[k])&&s[k].length<=20000,'Coleção inválida: '+k);
  for(const r of s[k]){req(obj(r)&&str(r.id)&&r.id.length<=100&&!ids.has(r.id),'ID inválido ou duplicado');ids.add(r.id);if('amount' in r)req(money(r.amount),'Valor monetário inválido')}
 }
 if(s.costProfile!=null){req(obj(s.costProfile),'Perfil de custos inválido');cost(s.costProfile)}
 const vehicles=new Map(s.vehicles.map(v=>[v.id,v])),journeys=new Map(s.journeys.map(j=>[j.id,j]));
 for(const v of s.vehicles)checkVehicle(v);
 for(const r of [...s.journeys,...s.fuel,...s.maintenance])req(vehicles.has(r.vehicle),'Veículo inexistente');
 for(const r of s.platforms)req(str(r.name),'Plataforma inválida');
 for(const r of s.goals)req(str(r.name)&&money(r.amount)&&num(r.days)&&r.days>0,'Meta inválida');
 for(const r of s.reserves)req(str(r.name)&&money(r.amount)&&money(r.target),'Reserva inválida');
 for(const r of s.fuel)req(['Gasolina','Etanol','Diesel','kWh'].includes(r.energy)&&num(r.quantity)&&r.quantity>0&&num(r.price)&&num(r.odometer)&&typeof r.full==='boolean'&&date(r.date)&&(r.station===undefined||(typeof r.station==='string'&&r.station.length<=100)),'Abastecimento inválido');
 for(const r of s.maintenance)req(str(r.name)&&num(r.odometer)&&num(r.interval)&&r.interval>0&&money(r.amount),'Manutenção inválida');
 for(const e of s.entries)req(journeys.has(e.journey)&&['revenue','received','expense','maintenance','fixed','principal','interest','personal','fuel','food','pass'].includes(e.kind)&&money(e.amount)&&str(e.description)&&date(e.date),'Lançamento inválido');
 const intervals=[];
 for(const j of s.journeys){
  req(date(j.start)&&num(j.startKm)&&num(j.pauseMs),'Jornada inválida');if(j.dailyGoal!=null)req(money(j.dailyGoal),'Meta da jornada inválida');if(j.manualFuel!=null)req(num(j.manualFuel)&&j.manualFuel<=1e9,'Consumo manual inválido');
  req(j.paused==null||(date(j.paused)&&Date.parse(j.paused)>=Date.parse(j.start)),'Pausa inválida');
  if(j.end){
   req(date(j.end)&&Date.parse(j.end)>Date.parse(j.start)&&j.pauseMs<Date.parse(j.end)-Date.parse(j.start)&&j.paused==null,'Horários inválidos');
   req(num(j.endKm)&&num(j.personal)&&num(j.paid)&&j.endKm-j.startKm>=j.personal+j.paid,'Quilometragem inválida');
   const r=j.result;req(obj(r),'Fechamento inválido');
   for(const k of ['total','professional','unpaid','hours','revenue','received','purchase','expense','maintenance','consumed','provision','dep','fixed','interest','principal','personal'])req(num(r[k]),'Indicador inválido: '+k);
   for(const k of ['operating','economic','cash'])req(Number.isSafeInteger(r[k]),'Resultado inválido: '+k);
   req(r.efficiency===null||num(r.efficiency)&&r.efficiency<=100,'Eficiência inválida');req(Math.abs(r.total-(j.endKm-j.startKm))<1e-6&&Math.abs(r.professional-(r.total-j.personal))<1e-6&&Math.abs(r.unpaid-(r.professional-j.paid))<1e-6,'Distâncias de fechamento divergentes');
   if(j.vehicleSnapshot){checkVehicle(j.vehicleSnapshot);const calculated=close(j,j.vehicleSnapshot,s.entries.filter(e=>e.journey===j.id));for(const [k,v] of Object.entries(calculated))req(r[k]===v,'Fechamento divergente: '+k)}
  }
  intervals.push([Date.parse(j.start),j.end?Date.parse(j.end):Infinity]);
 }
 intervals.sort((a,b)=>a[0]-b[0]);for(let i=1;i<intervals.length;i++)req(intervals[i][0]>=intervals[i-1][1],'Jornadas sobrepostas');
 for(const a of s.audit)req(date(a.date)&&str(a.action),'Auditoria inválida');
 return s;
}
export async function digest(s){if(!globalThis.crypto?.subtle)throw new Error('Backup do app indisponível neste endereço HTTP. Use HTTPS ou localhost.');const b=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(s)));return Array.from(new Uint8Array(b),x=>x.toString(16).padStart(2,'0')).join('')}
export async function pack(s){validate(s);return {format:'Motorista360',data:s,sha256:await digest(s)}}
export async function unpack(text){if(text.length>10000000)fail('Arquivo muito grande');const b=JSON.parse(text);if(!obj(b)||b.format!=='Motorista360'||!obj(b.data)||await digest(b.data)!==b.sha256)fail('Integridade inválida');return validate(b.data)}
export const csvCell=v=>typeof v==='number'&&Number.isFinite(v)?String(v).replace('.',','):'"'+String(v??'').replace(/^[\s\u0000-\u001f]*[=+@-]/,m=>"'"+m).replaceAll('"','""')+'"';
