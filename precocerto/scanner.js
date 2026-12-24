import {priceCandidates,isGTIN} from './scan-utils.js';
const $=id=>document.getElementById(id);
const dialog=$('scanDialog'),video=$('scanVideo'),file=$('scanFile'),status=$('scanStatus'),result=$('scanResult'),choices=$('scanChoices'),confirm=$('scanConfirm'),camera=$('scanCamera'),capture=$('scanCapture'),raw=$('scanRaw');
const base=new URL('./',import.meta.url);
let mode='barcode',callback=null,stream=null,timer=null,worker=null,epoch=0,busy=false;
const reader=()=>new globalThis.ZXingBrowser.BrowserMultiFormatOneDReader();
function note(text){status.textContent=text}
function stopCamera(){clearTimeout(timer);timer=null; if(stream)stream.getTracks().forEach(t=>t.stop());stream=null;video.pause();video.srcObject=null;video.hidden=true;capture.hidden=true;camera.disabled=false;}
function stopWorker(){if(worker){worker.terminate().catch(()=>{});worker=null}}
function reset(){epoch++;busy=false;stopCamera();stopWorker();file.value='';result.value='';choices.replaceChildren();raw.textContent='';raw.hidden=true;confirm.disabled=true;result.hidden=true; $('scanResultLabel').hidden=true;}
function showValue(value){ result.hidden=false;$('scanResultLabel').hidden=false;result.value=String(value);confirm.disabled=!valid(value); }
function valid(value){return mode==='barcode'?isGTIN(String(value).trim()):/^\d+(?:[.,]\d{1,2})?$/.test(String(value).trim())&&Number(String(value).replace(',','.'))<=1e9;}
function canvasFor(source){
  const w=source.videoWidth||source.naturalWidth||source.width,h=source.videoHeight||source.naturalHeight||source.height;
  if(!w||!h)throw Error('Imagem vazia');
  const ratio=Math.min(1,1800/Math.max(w,h));const c=document.createElement('canvas');c.width=Math.round(w*ratio);c.height=Math.round(h*ratio);
  c.getContext('2d',{willReadFrequently:true}).drawImage(source,0,0,c.width,c.height);return c;
}
function decode(canvas,decoder){try{const r=decoder.decodeFromCanvas(canvas);const code=r.getText();return isGTIN(code)?code:null}catch{return null}}
function found(code){stopCamera();busy=false;note('Código identificado. Confira e confirme.');showValue(code);}
async function startCamera(){
  const token=++epoch;stopCamera();stopWorker();busy=false;camera.disabled=true;confirm.disabled=true;result.hidden=true;$('scanResultLabel').hidden=true;choices.replaceChildren();raw.hidden=true;
  try{
    if(!navigator.mediaDevices?.getUserMedia)throw Error('Câmera não disponível');
    note('Autorize a câmera, se o navegador solicitar.');
    const s=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'},width:{ideal:1280},height:{ideal:720}},audio:false});
    if(token!==epoch||!dialog.open){s.getTracks().forEach(t=>t.stop());return}
    stream=s;video.srcObject=s;video.hidden=false;await video.play();
    if(token!==epoch||!dialog.open)return;
    capture.hidden=false;capture.textContent=mode==='price'?'Fotografar etiqueta':'Capturar código';
    note(mode==='price'?'Enquadre somente um preço, com boa luz. Toque em Fotografar etiqueta.':'Aproxime o código das barras inteiras, sem reflexo. A leitura é automática.');
    if(mode==='barcode'){
      const decoder=reader();
      const loop=()=>{if(token!==epoch||!dialog.open||!stream)return;if(video.readyState>=2){const code=decode(canvasFor(video),decoder);if(code){found(code);return}}timer=setTimeout(loop,250)};
      loop();
    }
  }catch(e){if(token===epoch){stopCamera();note('Câmera indisponível ou sem permissão. Use uma foto ou digite manualmente.');}}
}
async function photo(c,token){
  stopCamera();
  if(token!==epoch||!dialog.open)return;
  if(mode==='barcode'){const code=decode(c,reader());if(code)found(code);else note('Não foi possível ler um EAN/UPC válido. Tente outra foto ou digite o código.');return}
  busy=true;camera.disabled=true;file.disabled=true;note('Preparando reconhecimento de texto no aparelho…');
  let own, timeout;
  try{
    // Only local assets; no images or OCR text leave the browser.
    const pending=globalThis.Tesseract.createWorker('eng',1,{workerPath:new URL('worker.min.js',base).href,corePath:new URL('tesseract-core-lstm.wasm.js',base).href,langPath:base.href,workerBlobURL:false,cacheMethod:'none',logger:m=>{if(token===epoch&&dialog.open)note(m.status==='recognizing text'?'Lendo preço… '+Math.round(m.progress*100)+'%':'Preparando reconhecimento local…')}});
    pending.then(w=>{if(token!==epoch||!dialog.open)w.terminate().catch(()=>{})}).catch(()=>{});
    const limit=new Promise((_,reject)=>{timeout=setTimeout(()=>reject(Error('Tempo limite')),45000)});
    own=await Promise.race([pending,limit]);
    if(token!==epoch||!dialog.open){await own.terminate();return}
    worker=own;
    await own.setParameters({tessedit_pageseg_mode:'6',tessedit_char_whitelist:'0123456789R$., '});
    const r=await Promise.race([own.recognize(c),limit]);
    if(token!==epoch||!dialog.open)return;
    const text=r.data.text.trim();const values=priceCandidates(text);
    raw.textContent=text?'Texto lido: '+text:'Nenhum texto reconhecido.';raw.hidden=false;
    if(values.length){for(const v of values){const b=document.createElement('button');b.type='button';b.textContent=v.toLocaleString('pt-BR',{style:'currency',currency:'BRL'});b.onclick=()=>{showValue(v.toFixed(2));note('Confira o valor e a unidade da etiqueta antes de confirmar.');};choices.append(b)}
      note(values.length===1?'Preço encontrado. Toque no valor e confirme.':'Mais de um preço encontrado. Escolha o preço correto.');
    }else{note('Não consegui identificar centavos com segurança. Digite o preço ou tente uma foto mais próxima.');}
    showValue('');
  }catch(e){if(token===epoch&&dialog.open){note('Não foi possível reconhecer o preço. Tente outra foto ou digite o valor.');showValue('');epoch++;}}
  finally{clearTimeout(timeout);if(own)await own.terminate().catch(()=>{});if(worker===own)worker=null;if(dialog.open){busy=false;camera.disabled=false;file.disabled=false}}
}
export function openScanner(kind,onConfirm){
  reset(); mode=kind;callback=onConfirm;file.disabled=false;
  $('scanTitle').textContent=kind==='barcode'?'Escanear código de barras':'Ler preço da etiqueta';
  $('scanHelp').textContent=kind==='barcode'?'Aponte a câmera para o código de barras do produto ou use uma foto.':'Fotografe um preço por vez, com todos os dígitos e centavos visíveis. Se houver promoção, confira a condição e a unidade.';
  $('scanResultLabel').textContent=kind==='barcode'?'Código identificado':'Preço unitário confirmado (R$)';
  result.inputMode=kind==='barcode'?'numeric':'decimal';result.maxLength=kind==='barcode'?14:16;
  note('Escolha abrir a câmera ou selecionar uma foto. Você também pode digitar.');
  dialog.showModal();
}
camera.onclick=()=>{if(!busy)startCamera()};
capture.onclick=()=>{if(stream&&!busy&&video.readyState>=2){const c=canvasFor(video);photo(c,++epoch)}};
file.onchange=async()=>{const f=file.files[0];if(!f||busy)return;const token=++epoch;stopCamera();choices.replaceChildren();raw.hidden=true;result.hidden=true;$('scanResultLabel').hidden=true;confirm.disabled=true;let url;
  try{if(!f.type.startsWith('image/')||f.size>20*1024*1024)throw Error('Foto inválida ou maior que 20 MB');url=URL.createObjectURL(f);const img=new Image();img.src=url;await img.decode();if(token===epoch&&dialog.open)await photo(canvasFor(img),token)}
  catch(e){if(token===epoch)note('Não foi possível abrir essa foto. Tente JPG ou PNG de até 20 MB.')}
  finally{if(url)URL.revokeObjectURL(url);file.value=''}
};
$('scanManual').onclick=()=>{reset();file.disabled=false;showValue('');note('Digite e confira antes de confirmar.');result.focus()};
result.oninput=()=>{confirm.disabled=!valid(result.value)};
confirm.onclick=()=>{if(!valid(result.value)||!callback)return;const value=mode==='barcode'?result.value.trim():Number(result.value.replace(',','.'));const fn=callback;dialog.close();fn(value)};
$('scanClose').onclick=()=>dialog.close();
dialog.addEventListener('close',()=>{reset();callback=null});
document.addEventListener('visibilitychange',()=>{if(document.hidden&&dialog.open){reset();file.disabled=false;note('Leitura interrompida. Abra a câmera ou selecione uma foto novamente.')}});
addEventListener('pagehide',reset);
