import {blank,replay,apply} from './core.js?v=111';
const DB='Financas360.local.v1',STORE='ledger',KEY='main';
function open(){return new Promise((resolve,reject)=>{const r=indexedDB.open(DB,1);r.onupgradeneeded=()=>r.result.createObjectStore(STORE);r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(Error('Não foi possível abrir o banco local.'));r.onblocked=()=>reject(Error('Feche outras abas do aplicativo e tente novamente.'))})}
function tx(db,mode,fn){return new Promise((resolve,reject)=>{const t=db.transaction(STORE,mode),store=t.objectStore(STORE),r=store.get(KEY);let out,err;r.onsuccess=()=>{try{out=fn(r.result||[]);if(mode==='readwrite')store.put(out.log,KEY)}catch(e){err=e;t.abort()}};t.oncomplete=()=>resolve(out);t.onabort=t.onerror=()=>reject(err||Error('Não foi possível gravar. Nenhum lançamento foi alterado.'))})}
export async function load(){const db=await open();try{return await tx(db,'readonly',replay)}finally{db.close()}}
export async function commit(command){const db=await open();try{return await tx(db,'readwrite',log=>apply(replay(log),command))}finally{db.close()}}
export async function replace(log,expected){const verified=replay(log),db=await open();try{return await tx(db,'readwrite',current=>{if(JSON.stringify(current)!==expected)throw Error('Dados alterados em outra aba. Recarregue antes de substituir.');return verified})}finally{db.close()}}
