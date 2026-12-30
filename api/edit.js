import { createHash, timingSafeEqual } from "node:crypto";

const MAX_BODY = 3_000_000;
const OPENAI_ENDPOINT = "https://api.openai.com/v1/images/edits";

function reply(res, status, value, mime="application/json; charset=utf-8"){
  res.statusCode=status;
  res.setHeader("Content-Type",mime);
  res.setHeader("Cache-Control","no-store");
  res.setHeader("X-Content-Type-Options","nosniff");
  res.end(mime.startsWith("application/json")?JSON.stringify(value):value);
}
function constantTimeEquals(a,b){
  return timingSafeEqual(createHash("sha256").update(a).digest(),createHash("sha256").update(b).digest());
}
async function readBody(req){
  if(req.body!==undefined){
    if(typeof req.body==="object" && !Buffer.isBuffer(req.body)) {
      if(Buffer.byteLength(JSON.stringify(req.body))>MAX_BODY)throw Object.assign(new Error("request too large"),{httpStatus:413});
      return req.body;
    }
    const raw=String(req.body);
    if(Buffer.byteLength(raw)>MAX_BODY)throw Object.assign(new Error("request too large"),{httpStatus:413});
    return JSON.parse(raw);
  }
  const chunks=[];let len=0;
  for await(const chunk of req){
    len+=Buffer.byteLength(chunk);if(len>MAX_BODY)throw Object.assign(new Error("request too large"),{httpStatus:413});
    chunks.push(Buffer.from(chunk));
  }
  return JSON.parse(Buffer.concat(chunks).toString("utf8"));
}
export function outputSize(width,height){
  // GPT Image accepts multiples of 16, max 3:1 and at least 655,360 pixels.
  const aspect=Math.max(1/3,Math.min(3,width/height));
  const long=1536,short=Math.max(512,Math.round(long/Math.max(aspect,1/aspect)/16)*16);
  return aspect>=1?long+"x"+short:short+"x"+long;
}
function validate(input){
  if(!input||typeof input!=="object")return "Solicitud inválida.";
  const {image,prompt,quality,transparent,width,height}=input;
  if(typeof image!=="string"||image.length>2_500_000||!/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(image))return "La imagen no es válida o supera el tamaño permitido.";
  if(typeof prompt!=="string"||!prompt.trim()||prompt.length>2500)return "Las indicaciones no son válidas.";
  if(!["medium","high"].includes(quality))return "Calidad inválida.";
  if(typeof transparent!=="boolean")return "Formato de fondo inválido.";
  if(!Number.isInteger(width)||!Number.isInteger(height)||width<1||height<1||width>6000||height>6000)return "Dimensiones inválidas.";
  return null;
}
const apiErrors={
  400:"OpenAI no pudo procesar esta imagen o instrucción. Prueba otra edición.",
  401:"La configuración de acceso a OpenAI no es válida. Revisa OPENAI_API_KEY.",
  403:"Tu proyecto de OpenAI no tiene permiso para esta operación o modelo.",
  404:"El modelo configurado no está disponible. Revisa OPENAI_IMAGE_MODEL.",
  429:"La cuenta API llegó a un límite de solicitudes o crédito. Revisa tu proyecto de OpenAI.",
  500:"OpenAI no pudo completar la edición. Inténtalo de nuevo."
};

export function createHandler({env=process.env,fetchImpl=globalThis.fetch}={}){
  return async function handler(req,res){
    const configured=Boolean(env.OPENAI_API_KEY&&env.APP_PASSWORD&&env.APP_PASSWORD.length>=12);
    if(req.method==="GET")return reply(res,200,{ready:configured});
    if(req.method!=="POST"){res.setHeader("Allow","GET, POST");return reply(res,405,{error:"Método no permitido."})}
    if(!configured)return reply(res,503,{error:"El servidor todavía no tiene configurada la API y una contraseña de acceso segura."});
    const auth=typeof req.headers.authorization==="string"?req.headers.authorization:"";
    if(!auth.startsWith("Bearer ")||!constantTimeEquals(auth.slice(7),env.APP_PASSWORD))return reply(res,401,{error:"Contraseña de la aplicación incorrecta."});
    if(!String(req.headers["content-type"]||"").includes("application/json"))return reply(res,415,{error:"Envía los datos en formato JSON."});
    if(Number(req.headers["content-length"]||0)>MAX_BODY)return reply(res,413,{error:"La imagen supera el tamaño máximo permitido por el servidor."});
    let input;
    try{input=await readBody(req)}catch(error){return reply(res,error.httpStatus||400,{error:error.httpStatus===413?"La imagen es demasiado grande.":"No se pudo leer la solicitud."})}
    const error=validate(input);if(error)return reply(res,400,{error});
    const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),240_000);
    try{
      const payload={
        model:env.OPENAI_IMAGE_MODEL||"gpt-image-2.6-flare",
        images:[{image_url:input.image}],prompt:input.prompt,quality:input.quality,
        size:outputSize(input.width,input.height),n:1,
        background:input.transparent?"transparent":"auto",
        output_format:"webp",output_compression:82,store:false
      };
      const response=await fetchImpl(OPENAI_ENDPOINT,{
        method:"POST",headers:{"Authorization":"Bearer "+env.OPENAI_API_KEY,"Content-Type":"application/json"},body:JSON.stringify(payload),signal:controller.signal
      });
      if(!response.ok){
        // Never return upstream diagnostics: they may contain private request data.
        return reply(res,response.status===429?429:502,{error:apiErrors[response.status]||"No se pudo completar la edición con OpenAI."});
      }
      const data=await response.json(),encoded=data.data?.[0]?.b64_json;
      if(typeof encoded!=="string"||!encoded.length)return reply(res,502,{error:"OpenAI no devolvió una imagen válida."});
      const result=Buffer.from(encoded,"base64");
      if(result.length>4_000_000)return reply(res,502,{error:"La imagen resultante es demasiado grande para el servidor. Prueba calidad estándar."});
      return reply(res,200,result,"image/webp");
    }catch(error){
      return reply(res,502,{error:error.name==="AbortError"?"La edición tardó demasiado. Prueba de nuevo.":"No se pudo conectar con OpenAI."});
    }finally{clearTimeout(timer)}
  };
}
export const nodeHandler=createHandler();

// Vercel standalone functions use the standard Web Request/Response interface.
// Adapt the same tested handler so local and serverless deployments share validation.
export function createWebHandler(handler=nodeHandler){
  return async function webHandler(request){
    const headers=new Headers();let body=null;
    const res={statusCode:200,setHeader:(name,value)=>headers.set(name,value),end:value=>{body=value}};
    const req={
      method:request.method,
      headers:Object.fromEntries(request.headers),
      async *[Symbol.asyncIterator](){if(request.body)for await(const chunk of request.body)yield chunk}
    };
    await handler(req,res);
    return new Response(body,{status:res.statusCode,headers});
  };
}
export default {fetch:createWebHandler()};

