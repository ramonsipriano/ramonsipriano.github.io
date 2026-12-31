import {DATA,accepted,validate} from './storage.js?v=7.3';
import {line} from './money.js?v=7.3';
import {paidPrice,hasPrice} from './shopping.js?v=7.3';
export const RECOVERY='precocerto.portfolio.recovery';
export const UPGRADE='precocerto.portfolio.upgrade.v7.3';
export const FORMAT='precocerto.backup';
export const MAX_BYTES=5_000_000;
const bytes=s=>new TextEncoder().encode(s);
const unique=values=>new Set(values).size===values.length;
const own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
const text=(v,n)=>typeof v==='string' && v.length<=n;
const finitePrice=v=>v===null||(typeof v==='number'&&Number.isFinite(v)&&v>=0&&Math.abs(v*100-Math.round(v*100))<1e-4);
function assertNoDangerousKeys(o){
 if(!o||typeof o!=='object')return;
 for(const k of Object.keys(o)){if(['__proto__','prototype','constructor'].includes(k))throw Error('Chave não permitida no backup.');assertNoDangerousKeys(o[k]);}
}
/** Reject malformed, duplicate or inconsistent purchases instead of silently changing historic totals. */
export function assertBackupState(s){
 if(!validate(s))throw Error('Formato de dados inválido.');
 assertNoDangerousKeys(s);
 const lists=[{name:s.active||'Principal',items:s.items,store:s.store},...(s.lists||[])];
 if(!unique(lists.map(l=>l.name)))throw Error('Nomes de lista duplicados.');
 if(!unique(s.history.filter(h=>typeof h.id==='string'&&h.id).map(h=>h.id)))throw Error('Compras duplicadas no arquivo.');
 function checkItems(items,active=false){
  let currentTotal=0;
  if(!unique(items.map(i=>i.id)))throw Error('Produtos com identificadores repetidos na mesma lista ou compra.');
  for(const i of items){
   if(Math.abs(i.qty*1000-Math.round(i.qty*1000))>1e-4)throw Error('Quantidade com precisão inválida.');
   for(const k of ['expected','shelf','market','checkout'])if(own(i,k)&&i[k]!==undefined){if(!finitePrice(i[k]))throw Error('Preço com precisão inválida.');if(hasPrice(i[k])){const subtotal=line(i.qty,i[k]);if(active&&subtotal>1e11)throw Error('Subtotal acima do limite permitido.');}}
   if(active&&i.checked&&hasPrice(i.market))currentTotal+=line(i.qty,i.market);
  }
  if(active&&(!Number.isSafeInteger(currentTotal)||currentTotal>1e11))throw Error('Total de carrinho acima do limite permitido.');
 }
 for(const l of lists){if(l.store!==undefined&&!text(l.store,100))throw Error('Nome do mercado inválido.');checkItems(l.items,true);}
 for(const h of s.history){
  if(h.store!==undefined&&!text(h.store,100))throw Error('Mercado histórico inválido.');
  checkItems(h.items);if(h.planned)checkItems(h.planned);
  const sum=h.items.reduce((total,i)=>total+(hasPrice(paidPrice(i))?line(i.qty,paidPrice(i)):0),0);
  if(!Number.isSafeInteger(sum)||Math.round(h.total*100)!==sum)throw Error('Total histórico não confere com os itens; arquivo não alterado.');
 }
 return s;
}
async function hash(value){
 if(!globalThis.crypto?.subtle)throw Error('Verificação de integridade indisponível neste navegador.');
 const buffer=await globalThis.crypto.subtle.digest('SHA-256',bytes(JSON.stringify(value)));
 return Array.from(new Uint8Array(buffer),b=>b.toString(16).padStart(2,'0')).join('');
}
export async function makeBackup(state,date=new Date().toISOString()){
 assertBackupState(state);
 const body={format:FORMAT,version:1,exportedAt:date,data:state};
 // Snapshot before async hashing so a UI edit cannot change data during export.
 const immutable=JSON.parse(JSON.stringify(body));
 const result={...immutable,sha256:await hash(immutable)};
 if(bytes(JSON.stringify(result)).length>MAX_BYTES)throw Error('Backup ultrapassa 5 MB; reduza os dados locais com cautela ou baixe uma cópia original para preservação.');
 return result;
}
export async function decodeBackup(raw){
 if(typeof raw!=='string'||bytes(raw).length>MAX_BYTES)throw Error('Arquivo muito grande (máximo 5 MB).');
 const parsed=JSON.parse(raw);
 assertNoDangerousKeys(parsed);
 if(parsed?.format===FORMAT){
  const {format,version,exportedAt,data,sha256}=parsed;
  if(version!==1||!Number.isFinite(Date.parse(exportedAt))||!/^[a-f0-9]{64}$/.test(String(sha256)))throw Error('Versão ou assinatura de integridade inválida.');
  if(await hash({format,version,exportedAt,data})!==sha256)throw Error('O conteúdo do backup foi alterado ou está corrompido.');
  return {data:assertBackupState(data),verified:true,date:exportedAt};
 }
 return {data:assertBackupState(parsed),verified:false,date:null};
}
export function summary(s){return {lists:1+(s.lists||[]).length,items:s.items.length+(s.lists||[]).reduce((n,l)=>n+l.items.length,0),purchases:s.history.length}}
export function setRecovery(raw,reason,storage=localStorage){
 storage.setItem(RECOVERY,JSON.stringify({date:new Date().toISOString(),reason,raw}));
}
export function getRecovery(storage=localStorage){
 try{const r=JSON.parse(storage.getItem(RECOVERY));return r&&typeof r.raw==='string'?r:null}catch{return null}
}
/** Single-key writes preserve old state if the browser denies a write. The exact original is retained first. */
export function replaceWithRecovery(candidate,write,reason='restauração',storage=localStorage){
 if(!accepted())throw Error('Aceite necessário.');
 assertBackupState(candidate);
 const raw=storage.getItem(DATA);
 if(raw!==null&&raw===JSON.stringify(candidate))return false;
 if(raw!==null){try{setRecovery(raw,reason,storage)}catch{throw Error('Sem espaço para guardar a cópia anterior. Exporte o backup antes de tentar novamente.');}}
 write(candidate);
 return true;
}
/** Preserve first upgrade copy without overwriting any existing restore recovery. */
export function keepUpgradeRecovery(storage=localStorage){
 if(!accepted())return false;
 if(storage.getItem(UPGRADE))return false;
 const raw=storage.getItem(DATA);
 if(raw!==null&&!getRecovery(storage))setRecovery(raw,'antes da atualização V7.3',storage);
 storage.setItem(UPGRADE,'1');
 return true;
}
