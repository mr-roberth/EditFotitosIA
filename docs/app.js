"use strict";

const $ = id => document.getElementById(id);
const AI_TOOLS = [
  {id:"enhance", icon:"✦", title:"Mejorar foto", desc:"Más nitidez, luz y color sin perder naturalidad.", prompt:"Mejora técnicamente la foto: corrige exposición, balance de blancos, ruido y nitidez de forma realista. No cambies la identidad, los objetos ni la composición."},
  {id:"restore", icon:"◴", title:"Restaurar foto", desc:"Recupera detalles, manchas y daños de fotos antiguas.", prompt:"Restaura la fotografía cuidadosamente. Corrige rayones, manchas, deterioro y ruido; recupera detalles plausibles sin inventar rasgos ni modificar la identidad."},
  {id:"background", icon:"▣", title:"Cambiar fondo", desc:"Sustituye el entorno sin alterar el sujeto.", prompt:"Reemplaza exclusivamente el fondo según las indicaciones, preservando el sujeto principal, sus rasgos, ropa, proporciones y pose. Usa iluminación y sombras coherentes.", required:true, label:"Describe el nuevo fondo", placeholder:"Ej. Una playa al atardecer con luz suave."},
  {id:"remove-bg", icon:"◌", title:"Quitar fondo", desc:"Aísla el sujeto principal con fondo transparente.", prompt:"Recorta y aísla al sujeto principal con bordes naturales y precisos, incluyendo cabello y detalles finos. Elimina todo el fondo sin alterar el sujeto.", transparent:true},
  {id:"remove", icon:"⌫", title:"Eliminar objeto", desc:"Retira un elemento y reconstruye el área.", prompt:"Elimina únicamente el elemento indicado. Reconstruye el espacio de manera fotorealista y conserva todo el contenido no indicado.", required:true, label:"¿Qué objeto quieres eliminar?", placeholder:"Ej. La botella azul de la esquina inferior derecha."},
  {id:"portrait", icon:"◎", title:"Retrato profesional", desc:"Luz de estudio y retoque natural.", prompt:"Mejora el retrato con calidad de estudio, iluminación favorecedora y suave, color natural y retoque sutil. Conserva la identidad, rasgos faciales y proporciones."},
  {id:"colorize", icon:"◈", title:"Colorear", desc:"Da color natural a fotografías antiguas o en blanco y negro.", prompt:"Colorea la foto de forma realista y plausible, preservando textura, encuadre, caras y elementos originales. No inventes elementos nuevos."},
  {id:"style", icon:"✧", title:"Cambiar estilo", desc:"Transforma el look de la foto.", prompt:"Aplica el estilo visual que se describa, manteniendo reconocibles los sujetos y la composición original salvo indicaciones explícitas.", required:true,label:"Describe el estilo",placeholder:"Ej. Retrato editorial cinematográfico, luz cálida."},
  {id:"product", icon:"▱", title:"Foto de producto", desc:"Acabado comercial, iluminación limpia y detalle.", prompt:"Transforma la foto en una fotografía de producto profesional. Conserva exactamente la forma, proporciones, etiqueta y texto del producto. Usa iluminación de estudio y un fondo neutro limpio."},
  {id:"custom", icon:"✎", title:"Personalizada", desc:"Escribe lo que quieres cambiar.", prompt:"Edita la fotografía siguiendo exactamente las indicaciones del usuario. Conserva cualquier elemento que no se haya pedido cambiar.", required:true,label:"¿Qué quieres hacer con tu foto?",placeholder:"Ej. Cambia el cielo por uno despejado y conserva todo lo demás."}
];
const sliders = [
  {id:"brightness",label:"Luminosidad",min:50,max:150,def:100, suffix:"%"},
  {id:"contrast",label:"Contraste",min:50,max:160,def:100,suffix:"%"},
  {id:"saturation",label:"Saturación",min:0,max:180,def:100,suffix:"%"},
  {id:"sepia",label:"Tono sepia",min:0,max:100,def:0,suffix:"%"},
  {id:"gray",label:"Blanco y negro",min:0,max:100,def:0,suffix:"%"}
];
const presets = [
  {id:"natural", name:"Natural", sub:"Color original", values:{}},
  {id:"auto", name:"Mejora rápida", sub:"Luz y contraste", values:{brightness:108,contrast:111,saturation:112}},
  {id:"portrait", name:"Retrato", sub:"Suave y luminoso", values:{brightness:110,contrast:96,saturation:104,sepia:7}},
  {id:"vibrant", name:"Vibrante", sub:"Color intenso", values:{brightness:104,contrast:116,saturation:148}},
  {id:"warm", name:"Cálido", sub:"Tonos dorados", values:{brightness:105,contrast:105,saturation:115,sepia:28}},
  {id:"bw", name:"Monocromo", sub:"Blanco y negro", values:{contrast:115,gray:100}},
  {id:"cinema", name:"Cinematográfico", sub:"Contraste profundo", values:{brightness:94,contrast:125,saturation:80,sepia:14}},
  {id:"soft", name:"Suave", sub:"Acabado pastel", values:{brightness:111,contrast:87,saturation:82}}
];
const ratios = [
  {id:"original",name:"Original",ratio:0,w:26,h:20},
  {id:"square",name:"1:1",ratio:1,w:22,h:22},
  {id:"instagram",name:"4:5",ratio:4/5,w:19,h:24},
  {id:"portrait",name:"9:16",ratio:9/16,w:14,h:25},
  {id:"classic",name:"4:3",ratio:4/3,w:26,h:19},
  {id:"wide",name:"16:9",ratio:16/9,w:27,h:15}
];
const MAX_FILE = 25 * 1024 * 1024;
const MAX_EXPORT = 6000;
const MAX_HISTORY = 24;
const API_URL = "/api/edit";
let sourceOriginal = null, state = null, history = [], pointer = -1;
let activeTool = AI_TOOLS[0], activeTab = "ai", fileName = "", compare = false, busy = false, backendReady = false;
let zoom = 1, zoomMode = "fit", toastTimer = 0, loadSerial = 0;
let aiMode = "free", backendCheckId = 0;

function defaults() {
  return Object.fromEntries(sliders.map(s => [s.id,s.def]));
}
function newState(source, label="Foto original") {
  return {source, adjust:defaults(), rotation:0, flipH:false, flipV:false, ratio:"original", label, preset:"natural"};
}
function clone(s) {return {...s, adjust:{...s.adjust}};}
function same(a,b) {
  return a && b && a.source===b.source && a.rotation===b.rotation && a.flipH===b.flipH && a.flipV===b.flipV &&
    a.ratio===b.ratio && sliders.every(s => a.adjust[s.id]===b.adjust[s.id]);
}
function record(next,label) {
  if(!state || busy && label!=="Edición IA") return;
  const snapshot = clone(next); snapshot.label=label || next.label;
  if(same(snapshot, history[pointer])) {state=snapshot; sync();return;}
  history=history.slice(0,pointer+1);
  history.push(snapshot);
  if(history.length>MAX_HISTORY) history.shift();
  pointer=history.length-1;state=clone(snapshot);compare=false;sync();
}
function info(msg,error=false) {
  const t=$("toast");t.textContent=msg;t.classList.toggle("error",error);t.classList.remove("hidden");
  clearTimeout(toastTimer);toastTimer=setTimeout(()=>t.classList.add("hidden"),6500);
}
function buildTools() {
  for(const tool of AI_TOOLS){
    const b=document.createElement("button");b.type="button";b.className="tool";b.dataset.tool=tool.id;
    const icon=document.createElement("span");icon.className="tool-icon";icon.textContent=tool.icon;
    const name=document.createElement("span");name.textContent=tool.title;
    b.append(icon,name);b.addEventListener("click",()=>chooseTool(tool));$("aiTools").append(b);
  }
  for(const preset of presets){
    const b=document.createElement("button");b.type="button";b.className="preset";b.dataset.preset=preset.id;
    const name=document.createElement("span"),desc=document.createElement("small");name.textContent=preset.name;desc.textContent=preset.sub;
    b.append(name,desc);b.addEventListener("click",()=>{if(!state||busy)return needPhoto();record({...state,adjust:{...defaults(),...preset.values},preset:preset.id},preset.name)});$("presets").append(b);
  }
  for(const slider of sliders){
    const row=document.createElement("div");row.className="slider-row";
    const label=document.createElement("label");label.htmlFor=slider.id;label.textContent=slider.label;
    const out=document.createElement("output");out.id=slider.id+"Value";label.append(out);
    const input=document.createElement("input");Object.assign(input,{type:"range",id:slider.id,min:slider.min,max:slider.max,step:1,value:slider.def});
    input.addEventListener("input",()=>{if(!state||busy)return;state={...state,adjust:{...state.adjust,[slider.id]:Number(input.value)},preset:"custom"};compare=false;sync(false)});
    input.addEventListener("change",()=>{if(state&&!busy)record(state,slider.label)});
    row.append(label,input);$("sliders").append(row);
  }
  for(const r of ratios){
    const b=document.createElement("button");b.type="button";b.className="ratio";b.dataset.ratio=r.id;
    const shape=document.createElement("span");shape.className="ratio-shape";shape.style.width=r.w+"px";shape.style.height=r.h+"px";
    const name=document.createElement("span");name.textContent=r.name;b.append(shape,name);
    b.addEventListener("click",()=>{if(!state||busy)return needPhoto();record({...state,ratio:r.id},"Encuadre "+r.name)});$("ratios").append(b);
  }
  chooseTool(AI_TOOLS[0]);
}
function chooseTool(tool){
  if(busy)return;
  activeTool=tool;
  document.querySelectorAll("[data-tool]").forEach(b=>{b.classList.toggle("active",b.dataset.tool===tool.id);b.setAttribute("aria-pressed",String(b.dataset.tool===tool.id))});
  $("selectedIcon").textContent=tool.icon;$("selectedTitle").textContent=tool.title;$("selectedDesc").textContent=tool.desc;
  $("promptLabel").textContent=tool.label||"Indicaciones adicionales (opcional)";
  $("promptInput").placeholder=tool.placeholder||"Ej. Mantén el rostro y los colores naturales.";
  $("promptInput").value="";$("promptInput").required=Boolean(tool.required);$("manualPrompt").classList.add("hidden");updateControls();
}
function setAiMode(mode){
  if(busy||!["free","api"].includes(mode))return;
  aiMode=mode;backendCheckId++;backendReady=false;
  document.querySelectorAll("[data-ai-mode]").forEach(b=>{const active=b.dataset.aiMode===mode;b.classList.toggle("active",active);b.setAttribute("aria-pressed",String(active))});
  $("freeActions").classList.toggle("hidden",mode!=="free");
  $("apiActions").classList.toggle("hidden",mode!=="api");
  $("manualPrompt").classList.add("hidden");
  $("aiStatus").classList.remove("ready","offline","local");
  if(mode==="free"){
    $("aiStatus").textContent="Sin API";$("aiStatus").classList.add("local");
  }else{
    $("aiStatus").textContent="Comprobando…";
    $("aiHint").textContent="Verificando el servidor. Las ediciones con API pueden generar cargos.";
    checkBackend();
  }
  updateControls();
}
function setTab(tab){
  activeTab=tab;
  document.querySelectorAll("[data-tab]").forEach(b=>{const on=b.dataset.tab===tab;b.classList.toggle("active",on);b.setAttribute("aria-selected",String(on));});
  for(const id of ["ai","adjust","crop"]) $(id+"Panel").classList.toggle("hidden",id!==tab);
}
function needPhoto(){if(!state)info("Primero sube una fotografía.");}
function sync(render=true) {
  const s = state;
  for(const slider of sliders){
    const value=s?s.adjust[slider.id]:slider.def;
    $(slider.id).value=value;$(slider.id+"Value").textContent=value+slider.suffix;
  }
  document.querySelectorAll("[data-preset]").forEach(b=>{const on=s?.preset===b.dataset.preset;b.classList.toggle("active",on);b.setAttribute("aria-pressed",String(on))});
  document.querySelectorAll("[data-ratio]").forEach(b=>{const on=(s?.ratio||"original")===b.dataset.ratio;b.classList.toggle("active",on);b.setAttribute("aria-pressed",String(on))});
  updateControls();
  if(render)paint();else schedulePaint();
}
function updateControls(){
  const has=!!state, locked=busy;
  for(const id of ["openBtn","uploadCenter","fileInput","resultInput"])$(id).disabled=locked;
  for(const id of ["downloadTop","downloadBottom","compareBtn","resetAll","zoomOut","zoomIn","zoomFit","resetAdjust","resetCrop"])$(id).disabled=!has||locked;
  $("undoBtn").disabled=locked||pointer<=0;$("redoBtn").disabled=locked||pointer<0||pointer>=history.length-1;
  const invalidPrompt=activeTool.required&&!$("promptInput").value.trim();
  $("applyAi").disabled=aiMode!=="api"||!has||!backendReady||locked||!$("accessPassword").value.trim()||invalidPrompt;
  $("copyChatPrompt").disabled=aiMode!=="free"||!has||locked||invalidPrompt;
  $("downloadForChat").disabled=!has||locked;
  $("importResult").disabled=!has||locked;
  document.querySelectorAll("[data-preset],[data-ratio],[data-transform], .slider-row input").forEach(el=>el.disabled=!has||locked);
  document.querySelectorAll("[data-tool],[data-ai-mode],#aiQuality,#promptInput,#accessPassword").forEach(el=>el.disabled=locked);
  $("compareBtn").setAttribute("aria-pressed",String(compare));
  $("compareBtn").innerHTML=compare?"◐ <span>Ver resultado</span>":"◐ <span>Ver original</span>";
  $("busy").classList.toggle("hidden",!locked);
  $("historyInfo").textContent=has?(compare?"Vista original":state.label+" · "+(pointer+1)+"/"+history.length):"Sube una imagen para empezar";
}
function dims(s){
  const sideways=Math.abs(s.rotation%180)===90;
  const sw=s.source.naturalWidth||s.source.width,sh=s.source.naturalHeight||s.source.height;
  const rw=sideways?sh:sw,rh=sideways?sw:sh;
  const ratio=ratios.find(r=>r.id===s.ratio)?.ratio||0;
  let w=rw,h=rh;if(ratio>0){if(w/h>ratio)w=h*ratio;else h=w/ratio;}
  return {sw,sh,w:Math.max(1,Math.round(w)),h:Math.max(1,Math.round(h))};
}
function renderTo(canvas,s,maxEdge=0){
  const {sw,sh,w,h}=dims(s);
  const cap=maxEdge>0?Math.min(maxEdge,MAX_EXPORT):MAX_EXPORT;
  const scale=Math.min(1,cap/Math.max(w,h));
  canvas.width=Math.max(1,Math.round(w*scale));canvas.height=Math.max(1,Math.round(h*scale));
  const ctx=canvas.getContext("2d");if(!ctx)throw new Error("El navegador no permite dibujar la imagen.");
  const a=s.adjust;
  ctx.clearRect(0,0,canvas.width,canvas.height);ctx.imageSmoothingQuality="high";
  ctx.translate(canvas.width/2,canvas.height/2);ctx.scale(scale,scale);
  ctx.scale(s.flipH?-1:1,s.flipV?-1:1);ctx.rotate(s.rotation*Math.PI/180);
  ctx.filter="brightness("+a.brightness+"%) contrast("+a.contrast+"%) saturate("+a.saturation+"%) sepia("+a.sepia+"%) grayscale("+a.gray+"%)";
  ctx.drawImage(s.source,-sw/2,-sh/2,sw,sh);return canvas;
}
function fitPreview(){
  if(!state)return;
  const stage=$("stage"),canvas=$("preview"),gut=window.innerWidth<=740?24:44;
  const fit=Math.min(Math.max(1,stage.clientWidth-gut)/canvas.width,Math.max(1,stage.clientHeight-gut)/canvas.height,1);
  const factor=fit*(zoomMode==="fit"?1:zoom);
  canvas.style.width=Math.max(1,Math.round(canvas.width*factor))+"px";canvas.style.height=Math.max(1,Math.round(canvas.height*factor))+"px";
  $("zoomFit").textContent=zoomMode==="fit"?"Ajustar":Math.round(zoom*100)+"%";
}
function paint(){
  if(!state)return;
  const s=compare?newState(sourceOriginal):state,canvas=$("preview");
  renderTo(canvas,s,1600);fitPreview();
  $("previewLabel").textContent=compare?"Original":"Resultado";
  const d=dims(state),scale=Math.min(1,MAX_EXPORT/Math.max(d.w,d.h));
  $("imageMeta").textContent=Math.round(d.w*scale)+" × "+Math.round(d.h*scale)+" px"+(scale<1?" · exportación limitada":"");
}
let paintFrame=0;function schedulePaint(){if(!paintFrame)paintFrame=requestAnimationFrame(()=>{paintFrame=0;paint()})}
function fromBlob(blob){
  return new Promise((resolve,reject)=>{const url=URL.createObjectURL(blob),img=new Image();img.onload=()=>{URL.revokeObjectURL(url);resolve(img)};img.onerror=()=>{URL.revokeObjectURL(url);reject(new Error("No se pudo abrir la imagen."))};img.src=url});
}
async function openFile(file,asResult=false){
  if(!file||busy)return;
  if(!["image/jpeg","image/png","image/webp"].includes(file.type)){info("Selecciona una foto JPG, PNG o WebP.",true);return;}
  if(file.size>MAX_FILE){info("La foto supera los 25 MB.",true);return;}
  const serial=++loadSerial;
  try{
    const image=await fromBlob(file);if(serial!==loadSerial||busy)return;
    if(image.naturalWidth*image.naturalHeight>100_000_000){info("La imagen excede los 100 megapíxeles. Redúcela antes de cargarla.",true);return;}
    if(asResult&&state){
      record(newState(image,"Resultado de ChatGPT"),"Resultado de ChatGPT");
      if(file.type==="image/png")$("format").value="image/png";
      info("Resultado importado. Compara, ajusta o descarga la fotografía.");return;
    }
    sourceOriginal=image;fileName=file.name;state=newState(image);history=[clone(state)];pointer=0;compare=false;zoom=1;zoomMode="fit";
    $("filename").textContent=fileName;$("empty").classList.add("hidden");$("canvasWrap").classList.remove("hidden");sync();info("Foto cargada. Elige una herramienta.");
  }catch(e){info(e.message,true)}
}
const load=()=>$("fileInput").click();
function stepHistory(dir){if(busy||pointer+dir<0||pointer+dir>=history.length)return;pointer+=dir;state=clone(history[pointer]);compare=false;sync();}
function transform(action){
  if(!state||busy)return;
  const s=clone(state);let label="";
  if(action==="left"){s.rotation=(s.rotation+270)%360;label="Girar izquierda"}
  if(action==="right"){s.rotation=(s.rotation+90)%360;label="Girar derecha"}
  if(action==="flipH"){s.flipH=!s.flipH;label="Voltear horizontal"}
  if(action==="flipV"){s.flipV=!s.flipV;label="Voltear vertical"}
  record(s,label);
}
const canvasBlob=(canvas,type,quality)=>new Promise((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(new Error("No se pudo exportar la imagen.")),type,quality));
async function download(){
  if(!state||busy)return;
  try{
    const type=$("format").value;
    let c=renderTo(document.createElement("canvas"),state,Number($("resolution").value));
    if(type==="image/jpeg"){
      const bg=document.createElement("canvas");bg.width=c.width;bg.height=c.height;
      const ctx=bg.getContext("2d");ctx.fillStyle="#fff";ctx.fillRect(0,0,bg.width,bg.height);ctx.drawImage(c,0,0);c=bg;
    }
    const blob=await canvasBlob(c,type,.93);
    const ext=blob.type==="image/jpeg"?"jpg":blob.type==="image/webp"?"webp":"png";
    const url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download=(fileName.replace(/\.[^.]+$/,"")||"foto")+"-editada."+ext;
    document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),2000);info("Foto descargada.");
  }catch(e){info(e.message,true)}
}
function blobDataURL(blob){return new Promise((resolve,reject)=>{const read=new FileReader();read.onload=()=>resolve(read.result);read.onerror=reject;read.readAsDataURL(blob)})}
async function prepareAI(){
  // Compress a copy; the local original is never overwritten.
  let edge=1536,blob;
  for(let i=0;i<5;i++){
    const c=renderTo(document.createElement("canvas"),state,edge);blob=await canvasBlob(c,"image/webp",.84);
    if(blob.size<1_800_000)return {image:await blobDataURL(blob),width:c.width,height:c.height};
    edge=Math.round(edge*.72);
  }
  throw new Error("La imagen es demasiado grande para el servidor. Reduce su resolución.");
}
function buildEditPrompt(tool,extra=""){
  return tool.prompt+"\nMantén la relación de aspecto y la composición de la fotografía tanto como sea posible. Conserva los detalles que no se solicite modificar."+(extra?"\nIndicaciones del usuario: "+extra:"");
}
async function copyChatInstructions(){
  if(aiMode!=="free"||busy||!state)return;
  const extra=$("promptInput").value.trim();
  if(activeTool.required&&!extra){info("Escribe las indicaciones para la edición.",true);$("promptInput").focus();return}
  const prompt="Edita la fotografía que adjunto. "+buildEditPrompt(activeTool,extra)+"\nDevuelve la imagen editada, lista para descargar.";
  const manual=$("manualPrompt"),field=$("promptToCopy");
  field.value=prompt;
  try{
    if(!navigator.clipboard?.writeText)throw new Error("Clipboard no disponible");
    await navigator.clipboard.writeText(prompt);
    manual.classList.add("hidden");
    info("Instrucciones copiadas. Abre ChatGPT, adjunta la foto y pega el texto.");
  }catch{
    manual.classList.remove("hidden");field.focus();field.select();
    info("Copia el texto seleccionado y pégalo en ChatGPT.");
  }
}
async function checkBackend(){
  const checkId=backendCheckId;let ready=false;
  try{
    const response=await fetch(API_URL,{headers:{Accept:"application/json"},cache:"no-store"});
    if(!response.ok)throw new Error("Sin conexión");
    const data=await response.json();ready=data.ready===true;
  }catch{ready=false}
  if(checkId!==backendCheckId||aiMode!=="api")return;
  backendReady=ready;
  $("aiStatus").textContent=backendReady?"IA conectada":"IA sin conectar";
  $("aiStatus").classList.toggle("ready",backendReady);$("aiStatus").classList.toggle("offline",!backendReady);
  $("aiHint").textContent=backendReady?"La foto se enviará a OpenAI para editarse. Cada solicitud usa créditos de tu API.":"Activa el servidor de OpenAI para usar esta sección. Los ajustes locales funcionan ahora mismo.";
  updateControls();
}
async function applyAI(){
  if(aiMode!=="api"||!state||busy||!backendReady)return;
  const extra=$("promptInput").value.trim(),password=$("accessPassword").value;
  if(activeTool.required&&!extra){info("Escribe las indicaciones para la edición.",true);$("promptInput").focus();return;}
  if(!password.trim()){info("Escribe la contraseña de la aplicación.",true);return;}
  const tool=activeTool,quality=$("aiQuality").value;
  busy=true;updateControls();
  try{
    const prepared=await prepareAI();
    const prompt=buildEditPrompt(tool,extra);
    const response=await fetch(API_URL,{method:"POST",headers:{"Content-Type":"application/json","Authorization":"Bearer "+password},body:JSON.stringify({...prepared,prompt,quality,transparent:!!tool.transparent})});
    if(!response.ok){
      let msg="No se pudo completar la edición ("+response.status+").";
      try{const data=await response.json();if(data.error)msg=data.error}catch{}
      throw new Error(msg);
    }
    if(!response.headers.get("content-type")?.startsWith("image/"))throw new Error("El servidor devolvió una respuesta inesperada.");
    const edited=await fromBlob(await response.blob());
    busy=false;record(newState(edited,tool.title),tool.title);if(tool.transparent)$("format").value="image/png";info("Edición lista. Puedes seguir ajustándola y descargarla.");
  }catch(e){info(e.message||"No fue posible procesar la foto.",true)}
  finally{busy=false;updateControls()}
}
buildTools();setAiMode("free");sync();
document.querySelectorAll("[data-ai-mode]").forEach(t=>t.addEventListener("click",()=>setAiMode(t.dataset.aiMode)));
document.querySelectorAll("[data-tab]").forEach(t=>t.addEventListener("click",()=>setTab(t.dataset.tab)));
for(const id of ["openBtn","uploadCenter"])$(id).addEventListener("click",load);
$("empty").addEventListener("click",e=>{if(e.target.closest("button"))return;load()});
$("empty").addEventListener("keydown",e=>{if(e.target===$("empty")&&(e.key===" "||e.key==="Enter")){e.preventDefault();load()}});
$("fileInput").addEventListener("change",e=>{openFile(e.target.files[0]);e.target.value=""});
$("resultInput").addEventListener("change",e=>{openFile(e.target.files[0],true);e.target.value=""});
$("copyChatPrompt").addEventListener("click",copyChatInstructions);
$("downloadForChat").addEventListener("click",download);
$("importResult").addEventListener("click",()=>{if(state&&!busy)$("resultInput").click()});
$("stage").addEventListener("dragover",e=>{e.preventDefault();if(!busy)$("stage").classList.add("dragging")});
$("stage").addEventListener("dragleave",e=>{if(!$("stage").contains(e.relatedTarget))$("stage").classList.remove("dragging")});
$("stage").addEventListener("drop",e=>{e.preventDefault();$("stage").classList.remove("dragging");openFile(e.dataTransfer.files[0])});
$("undoBtn").addEventListener("click",()=>stepHistory(-1));$("redoBtn").addEventListener("click",()=>stepHistory(1));
$("compareBtn").addEventListener("click",()=>{compare=!compare;sync()});
$("resetAll").addEventListener("click",()=>{if(state&&sourceOriginal){record(newState(sourceOriginal),"Restaurar original")}});
$("resetAdjust").addEventListener("click",()=>{if(state)record({...state,adjust:defaults(),preset:"natural"},"Ajustes restablecidos")});
$("resetCrop").addEventListener("click",()=>{if(state)record({...state,ratio:"original",rotation:0,flipH:false,flipV:false},"Encuadre restablecido")});
document.querySelectorAll("[data-transform]").forEach(b=>b.addEventListener("click",()=>transform(b.dataset.transform)));
$("downloadTop").addEventListener("click",download);$("downloadBottom").addEventListener("click",download);
$("promptInput").addEventListener("input",()=>{$("manualPrompt").classList.add("hidden");updateControls()});$("accessPassword").addEventListener("input",updateControls);$("applyAi").addEventListener("click",applyAI);
$("zoomIn").addEventListener("click",()=>{zoomMode="custom";zoom=Math.min(4,zoom*1.25);fitPreview()});
$("zoomOut").addEventListener("click",()=>{zoomMode="custom";zoom=Math.max(.4,zoom/1.25);fitPreview()});
$("zoomFit").addEventListener("click",()=>{zoomMode="fit";zoom=1;fitPreview()});
window.addEventListener("resize",fitPreview);
document.addEventListener("keydown",e=>{if(e.target.matches("input,textarea,select")||busy)return;if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==="z"){e.preventDefault();stepHistory(e.shiftKey?1:-1)}else if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==="y"){e.preventDefault();stepHistory(1)}});
