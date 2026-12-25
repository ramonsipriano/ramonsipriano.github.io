const dateKey=d=>[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
export const stationName=v=>String(v??'').trim().replace(/\s+/g,' ').slice(0,100);
export const localDateKey=date=>dateKey(new Date(date));
export function weekRange(day=new Date()){
 const d=typeof day==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(day)?new Date(day+'T12:00:00'):new Date(day);
 if(!Number.isFinite(+d))throw Error('Data inválida');
 d.setHours(0,0,0,0);d.setDate(d.getDate()-(d.getDay()+6)%7);
 const end=new Date(d);end.setDate(end.getDate()+7);
 const last=new Date(end);last.setDate(last.getDate()-1);
 return {start:d,end,last,startKey:dateKey(d),endKey:dateKey(last)};
}
export function weeklyStations(rows,day=new Date()){
 const week=weekRange(day), groups=new Map();let unnamed=0;
 for(const r of rows){const t=Date.parse(r.date);
  if(!Number.isFinite(t)||t<+week.start||t>=+week.end||!['Gasolina','Etanol','Diesel','kWh'].includes(r.energy)||!Number.isFinite(r.price)||r.price<0)continue;
  const name=stationName(r.station);if(!name){unnamed++;continue}
  const key=name.toLocaleLowerCase('pt-BR');if(!groups.has(r.energy))groups.set(r.energy,new Map());const map=groups.get(r.energy);
  const previous=map.get(key);if(!previous){map.set(key,{name,price:r.price,date:r.date,count:1});continue}
  previous.count++;if(r.price<previous.price||(r.price===previous.price&&Date.parse(r.date)>Date.parse(previous.date))){previous.price=r.price;previous.date=r.date}
 }
 const fuels=[...groups].map(([energy,map])=>{const stations=[...map.values()].sort((a,b)=>a.price-b.price||a.name.localeCompare(b.name,'pt-BR'));return {energy,unit:energy==='kWh'?'kWh':'L',stations,best:stations.filter(x=>Math.abs(x.price-stations[0].price)<1e-9)}});
 return {week,fuels,unnamed};
}
