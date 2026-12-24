// Uma transação por alteração; revisão otimista impede sobrescrita entre abas.
const request=r=>new Promise((ok,no)=>{r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)});
export async function openDB(){const r=indexedDB.open('motorista360-portfolio-v1',1);r.onupgradeneeded=()=>r.result.createObjectStore('state');return request(r)}
export const empty=()=>({version:1,revision:0,costProfile:null,vehicles:[],platforms:[],journeys:[],entries:[],fuel:[],maintenance:[],goals:[],reserves:[],audit:[]});
export async function load(db){return (await request(db.transaction('state').objectStore('state').get('main')))||empty()}
export async function save(db,state,expected){return new Promise((ok,no)=>{const tx=db.transaction('state','readwrite'),store=tx.objectStore('state');const r=store.get('main');r.onsuccess=()=>{if((r.result?.revision||0)!==expected){tx.abort();return}store.put(state,'main')};tx.oncomplete=ok;tx.onabort=()=>no(Error('Conflito ou falha de gravação. Recarregue a página.'));tx.onerror=()=>no(tx.error)})}
