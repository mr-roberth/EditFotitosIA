import http from "node:http";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { nodeHandler as handler } from "./api/edit.js";

const root=fileURLToPath(new URL("./docs/",import.meta.url));
const files={"/":"index.html","/index.html":"index.html","/styles.css":"styles.css","/app.js":"app.js","/logo-rd.svg":"logo-rd.svg"};
const types={".html":"text/html; charset=utf-8",".css":"text/css; charset=utf-8",".js":"text/javascript; charset=utf-8",".svg":"image/svg+xml"};
const server=http.createServer(async (req,res)=>{
  const path=new URL(req.url,"http://localhost").pathname;
  if(path==="/api/edit")return handler(req,res);
  if(!["GET","HEAD"].includes(req.method)){res.writeHead(405);return res.end("Método no permitido")}
  if(!Object.hasOwn(files,path)){res.writeHead(404);return res.end("No encontrado")}
  try{
    const name=files[path],data=await readFile(root+name),ext=name.slice(name.lastIndexOf("."));
    res.writeHead(200,{"Content-Type":types[ext],"X-Content-Type-Options":"nosniff","Cache-Control":"no-cache"});
    res.end(req.method==="HEAD"?undefined:data);
  }catch{res.writeHead(500);res.end("No se pudo abrir el archivo")}
});
server.listen(Number(process.env.PORT||3000),"127.0.0.1",()=>console.log("EditFotitos IA: http://localhost:"+server.address().port));

