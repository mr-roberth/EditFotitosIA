import test from "node:test";
import assert from "node:assert/strict";
import { createHandler, createWebHandler, outputSize } from "../api/edit.js";

const env={OPENAI_API_KEY:"test-api-key",APP_PASSWORD:"test-password-123"};
const input={image:"data:image/webp;base64,AA==",prompt:"Mejora la luz.",quality:"medium",transparent:false,width:1200,height:900};
const req=(body=input,auth="Bearer "+env.APP_PASSWORD)=>({method:"POST",headers:{authorization:auth,"content-type":"application/json"},body});
function response(){
  return {statusCode:0,headers:{},data:null,setHeader(key,val){this.headers[key]=val},end(body){this.data=body}};
}
test("size uses supported dimensions and respects bounds",()=>{
  assert.equal(outputSize(1500,1000),"1536x1024");
  assert.equal(outputSize(1000,1500),"1024x1536");
  assert.equal(outputSize(1,10),"512x1536");
});
test("GET reports status without exposing credentials",async()=>{
  const res=response();await createHandler({env})({method:"GET"},res);
  assert.equal(res.statusCode,200);assert.deepEqual(JSON.parse(res.data),{ready:true});
});
test("unconfigured backend rejects POST",async()=>{
  const res=response();await createHandler({env:{}})(req(),res);assert.equal(res.statusCode,503);
});
test("invalid password prevents upstream API call",async()=>{
  const res=response();await createHandler({env,fetchImpl:()=>assert.fail("must not call API")})(req(input,"Bearer wrong"),res);assert.equal(res.statusCode,401);
});
test("invalid payload prevents upstream API call",async()=>{
  const res=response();await createHandler({env,fetchImpl:()=>assert.fail("must not call API")})(req({...input,image:"https://unknown.example/foto"}),res);assert.equal(res.statusCode,400);
});
test("valid request uses image edit API and returns binary image",async()=>{
  const res=response();
  await createHandler({env,fetchImpl:async (url,opts)=>{
    assert.equal(url,"https://api.openai.com/v1/images/edits");
    const body=JSON.parse(opts.body);
    assert.equal(opts.headers.Authorization,"Bearer test-api-key");
    assert.equal(body.images[0].image_url,input.image);
    assert.equal(body.store,false);assert.equal(body.model,"gpt-image-2.6-flare");assert.equal(body.output_format,"webp");
    return {ok:true,json:async()=>({data:[{b64_json:Buffer.from("fake image").toString("base64")}]})};
  }})(req(),res);
  assert.equal(res.statusCode,200);assert.equal(res.headers["Content-Type"],"image/webp");assert.equal(res.data.toString(),"fake image");
});
test("upstream failure is returned safely without credentials",async()=>{
  const res=response();await createHandler({env,fetchImpl:async()=>({ok:false,status:429})})(req(),res);
  assert.equal(res.statusCode,429);assert.ok(!res.data.includes(env.OPENAI_API_KEY));
});

test("web handler adapts Vercel standard Request and Response",async()=>{
  const web=createWebHandler(createHandler({env,fetchImpl:async()=>({ok:true,json:async()=>({data:[{b64_json:"AA=="}]})})}));
  const response=await web(new Request("https://example.test/api/edit",{method:"POST",headers:{"content-type":"application/json",authorization:"Bearer "+env.APP_PASSWORD},body:JSON.stringify(input)}));
  assert.equal(response.status,200);
  assert.equal(response.headers.get("content-type"),"image/webp");
  assert.equal((await response.arrayBuffer()).byteLength,1);
});
