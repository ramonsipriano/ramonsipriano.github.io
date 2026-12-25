import {pack,unpack} from './backup.js?v=portfolio6';

const FORMAT='Motorista360.Protegido', VERSION=1, ITERATIONS=600000;
const encoding=new TextEncoder(), header=encoding.encode(FORMAT+':'+VERSION);
export const MAX_BACKUP_BYTES=14_000_000;
const MAX_PLAINTEXT=10_000_000;
const context=()=>{
 if(!globalThis.crypto?.subtle)throw Error('Backup do app indisponível neste endereço HTTP. Use HTTPS ou localhost.');
 return globalThis.crypto;
};
const base64=bytes=>{
 let result='';
 for(let i=0;i<bytes.length;i+=32768)result+=String.fromCharCode(...bytes.subarray(i,i+32768));
 return btoa(result);
};
function from64(value,min,max){
 if(typeof value!=='string'||value.length>4*Math.ceil(max/3)||!/^[A-Za-z0-9+/]+={0,2}$/.test(value))throw Error('Arquivo protegido inválido.');
 let out;
 try{out=Uint8Array.from(atob(value),x=>x.charCodeAt(0))}catch{throw Error('Arquivo protegido inválido.')}
 if(out.length<min||out.length>max)throw Error('Arquivo protegido inválido.');
 return out;
}
function checkPhrase(phrase,writing){
 if(typeof phrase!=='string'||!phrase.trim()||phrase.length>256)throw Error('Informe a senha do backup (até 256 caracteres).');
 if(writing&&phrase.trim().length<14)throw Error('Crie uma senha com pelo menos 14 caracteres; prefira várias palavras aleatórias.');
}
async function keyFor(web,phrase,salt,usage){
 const material=await web.subtle.importKey('raw',encoding.encode(phrase),'PBKDF2',false,['deriveKey']);
 return web.subtle.deriveKey({name:'PBKDF2',salt,iterations:ITERATIONS,hash:'SHA-256'},material,{name:'AES-GCM',length:256},false,[usage]);
}
export async function protect(state,phrase){
 const web=context();
 checkPhrase(phrase,true);
 const plain=encoding.encode(JSON.stringify(await pack(state)));
 if(plain.byteLength>MAX_PLAINTEXT)throw Error('Histórico acima do limite de tamanho do backup.');
 const salt=web.getRandomValues(new Uint8Array(16)),iv=web.getRandomValues(new Uint8Array(12));
 const key=await keyFor(web,phrase,salt,'encrypt');
 const cipher=await web.subtle.encrypt({name:'AES-GCM',iv,additionalData:header},key,plain);
 return JSON.stringify({format:FORMAT,version:VERSION,salt:base64(salt),iv:base64(iv),data:base64(new Uint8Array(cipher))});
}
export async function restoreBackup(text,phrase=''){
 const web=context();
 if(typeof text!=='string'||text.length>MAX_BACKUP_BYTES)throw Error('Arquivo muito grande.');
 let doc;
 try{doc=JSON.parse(text)}catch{throw Error('Arquivo de backup inválido.')}
 if(doc?.format!=='Motorista360.Protegido'){
  if(encoding.encode(text).byteLength>MAX_PLAINTEXT)throw Error('Arquivo antigo muito grande.');
  return unpack(text);
 }
 if(doc.version!==VERSION)throw Error('Versão de backup protegido não suportada.');
 const salt=from64(doc.salt,16,16),iv=from64(doc.iv,12,12),cipher=from64(doc.data,16,MAX_PLAINTEXT+16);
 checkPhrase(phrase,false);
 const key=await keyFor(web,phrase,salt,'decrypt');
 let plain;
 try{plain=await web.subtle.decrypt({name:'AES-GCM',iv,additionalData:header},key,cipher)}catch{throw Error('Senha incorreta ou arquivo protegido danificado. Nenhum dado foi alterado.')}
 return unpack(new TextDecoder('utf-8',{fatal:true}).decode(plain));
}
