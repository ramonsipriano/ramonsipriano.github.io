// Optional visual lock, not database encryption. The PIN itself is never stored.
const KEY='Financas360.pin.v1', enc=new TextEncoder();
const hex=b=>Array.from(new Uint8Array(b),v=>v.toString(16).padStart(2,'0')).join('');
const parse=s=>Uint8Array.from(s.match(/../g),x=>parseInt(x,16));
const check=p=>{if(typeof p!=='string'||!/^\d{6,8}$/.test(p))throw Error('Escolha um PIN de 6 a 8 dígitos.');};
async function derive(p,salt){check(p);const material=await crypto.subtle.importKey('raw',enc.encode(p),'PBKDF2',false,['deriveBits']);return hex(await crypto.subtle.deriveBits({name:'PBKDF2',salt,iterations:250000,hash:'SHA-256'},material,256))}
export function pinConfigured(){return !!localStorage.getItem(KEY)}
export async function setPin(p){check(p);const salt=crypto.getRandomValues(new Uint8Array(16));localStorage.setItem(KEY,JSON.stringify({salt:hex(salt),hash:await derive(p,salt)}))}
export async function verifyPin(p){const x=JSON.parse(localStorage.getItem(KEY)||'null');if(!x||!/^[0-9a-f]{32}$/.test(x.salt)||!/^[0-9a-f]{64}$/.test(x.hash))return false;try{return await derive(p,parse(x.salt))===x.hash}catch{return false}}
export function removePin(){localStorage.removeItem(KEY)}
