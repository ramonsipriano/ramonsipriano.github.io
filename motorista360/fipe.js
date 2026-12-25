// Optional third-party lookup; no authentication token, no persistence of plate/raw response.
export const FIPE_BASE='https://fipe.parallelum.com.br/api/v2';
const TYPES=['cars','motorcycles','trucks'];
export const isLocalHost=host=>['localhost','127.0.0.1','[::1]','::1'].includes(host);
export const canQueryPlate=host=>isLocalHost(host)||host==='ramonsipriano.github.io';
export function normalizePlate(value){const s=String(value||'').toUpperCase().replace(/[\s-]/g,'');if(!/^[A-Z]{3}\d(?:\d|[A-Z])\d{2}$/.test(s))throw Error('Placa inválida (formato antigo ou Mercosul).');return s}
const numberPart=value=>{const s=String(value||'');if(!/^\d+$/.test(s))throw Error('Seleção inválida');return s};
const yearPart=value=>{const s=String(value||'');if(!/^\d{4,5}-\d$/.test(s))throw Error('Ano inválido');return s};
const kind=value=>{if(!TYPES.includes(value))throw Error('Tipo de veículo inválido');return value};
export function parseFipePrice(value){const s=String(value||'').trim().replace(/^R\$\s*/,'');if(!/^(?:\d{1,3}(?:\.\d{3})+|\d+),\d{2}$/.test(s))throw Error('Valor FIPE indisponível');const n=Number(s.replace(/\./g,'').replace(',','.'));if(!Number.isFinite(n)||n<=0||n>1e9)throw Error('Valor FIPE inválido');return n}
const clean=x=>typeof x==='string'?x.trim().slice(0,200):'';
export function selectPlateResults(raw){
 if(!raw||typeof raw!=='object')throw Error('Resposta de veículo inválida');
 const brand=clean(raw.brand),year=clean(raw.year),model=clean(raw.model);
 if(!brand||!model)throw Error('Modelo não encontrado');
 const options=(Array.isArray(raw.fipePrices)?raw.fipePrices:[]).slice(0,40).flatMap(x=>{try{const name=clean(x.model),code=clean(x.codeFipe);if(!name||!code)return [];return [{name:[brand,name,year].filter(Boolean).join(' '),code,price:parseFipePrice(x.price),reference:'Referência não informada pelo serviço de placa'}]}catch{return []}});
 return options.length?options:[{name:[brand,model,year].filter(Boolean).join(' '),code:'',price:null,reference:'Sem cotação FIPE para esta placa'}];
}
export function selectModelResult(raw){
 if(!raw||typeof raw!=='object'||!clean(raw.brand)||!clean(raw.model))throw Error('Modelo não encontrado');
 return {name:[clean(raw.brand),clean(raw.model),String(raw.modelYear??'')].filter(Boolean).join(' '),code:clean(raw.codeFipe),price:parseFipePrice(raw.price),reference:clean(raw.referenceMonth)||'Referência não informada'};
}
const errors={400:'Consulta inválida.',404:'Veículo não encontrado.',429:'Limite gratuito atingido. Use cadastro manual.',503:'Serviço temporariamente indisponível.'};
export async function fipeGet(path,fetcher=globalThis.fetch){
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),10000);
 try{const res=await fetcher(FIPE_BASE+path,{method:'GET',credentials:'omit',cache:'no-store',referrerPolicy:'no-referrer',signal:controller.signal});if(!res.ok)throw Error(errors[res.status]||'Serviço indisponível.');return await res.json()}
 catch(e){if(e.name==='AbortError')throw Error('Consulta demorou demais. Cadastre manualmente.');throw e}
 finally{clearTimeout(timer)}
}
function list(raw){if(!Array.isArray(raw))throw Error('Lista indisponível');return raw.slice(0,6000).flatMap(x=>/^[\d]+(?:-\d)?$/.test(String(x.code??''))&&clean(x.name)?[{code:String(x.code),name:clean(x.name)}]:[])}
export const fipeBrands=(type,fetcher)=>fipeGet('/'+kind(type)+'/brands',fetcher).then(list);
export const fipeModels=(type,brand,fetcher)=>fipeGet('/'+kind(type)+'/brands/'+numberPart(brand)+'/models',fetcher).then(list);
export const fipeYears=(type,brand,model,fetcher)=>fipeGet('/'+kind(type)+'/brands/'+numberPart(brand)+'/models/'+numberPart(model)+'/years',fetcher).then(list);
export const fipeModel=(type,brand,model,year,fetcher)=>fipeGet('/'+kind(type)+'/brands/'+numberPart(brand)+'/models/'+numberPart(model)+'/years/'+yearPart(year),fetcher).then(selectModelResult);
export async function fipePlate(plate,{host,consent,fetcher}={}){
 if(!canQueryPlate(host)||consent!==true)throw Error('A consulta exige autorização e deve ser feita no Motorista360 oficial ou local.');
 return selectPlateResults(await fipeGet('/plates/'+normalizePlate(plate),fetcher));
}
