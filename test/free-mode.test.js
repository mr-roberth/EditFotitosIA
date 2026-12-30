import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import vm from "node:vm";

const source=await readFile(new URL("../docs/app.js",import.meta.url),"utf8");

function fixture(){
  const elements=new Map(),calls=[],copied=[];
  function element(id=""){
    const classes=new Set();
    return {id,value:"",textContent:"",dataset:{},style:{},disabled:false,
      classList:{add:(...items)=>items.forEach(x=>classes.add(x)),remove:(...items)=>items.forEach(x=>classes.delete(x)),toggle:(x,force)=>{const on=force===undefined?!classes.has(x):force;if(on)classes.add(x);else classes.delete(x);return on},contains:x=>classes.has(x)},
      append(){},addEventListener(){},setAttribute(){},focus(){},select(){},click(){}};
  }
  const get=id=>{if(!elements.has(id))elements.set(id,element(id));return elements.get(id)};
  const context=vm.createContext({
    document:{getElementById:get,createElement:()=>element(),querySelectorAll:()=>[],addEventListener(){}},
    window:{addEventListener(){}},
    navigator:{clipboard:{writeText:async text=>copied.push(text)}},
    fetch:async(...args)=>{calls.push(args);return {ok:true,json:async()=>({ready:true})}},
    setTimeout:()=>1,clearTimeout(){},console
  });
  vm.runInContext(source,context);
  const run=code=>vm.runInContext(code,context);
  return {run,get,calls,copied};
}

test("free mode is the default and makes no request to the API backend",()=>{
  const {get,calls,run}=fixture();
  assert.equal(run("aiMode"),"free");
  assert.equal(get("aiStatus").textContent,"Sin API");
  assert.equal(get("apiActions").classList.contains("hidden"),true);
  assert.equal(calls.length,0);
});

test("free mode uses selected instructions and copies them locally without API",async()=>{
  const {get,calls,copied,run}=fixture();
  run('state=newState({naturalWidth:800,naturalHeight:600}); chooseTool(AI_TOOLS.find(t=>t.id==="background"));');
  assert.equal(get("copyChatPrompt").disabled,true);
  get("promptInput").value="Una playa de Cancún";
  run("updateControls()");
  assert.equal(get("copyChatPrompt").disabled,false);
  await run("copyChatInstructions()");
  assert.equal(copied.length,1);
  assert.match(copied[0],/Una playa de Cancún/);
  assert.match(copied[0],/Reemplaza exclusivamente el fondo/);
  await run("applyAI()");
  assert.equal(calls.length,0);
});

test("backend is checked only after explicitly selecting API mode",async()=>{
  const {get,calls,run}=fixture();
  run('setAiMode("api")');
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(calls.length,1);
  assert.equal(get("aiStatus").textContent,"IA conectada");
  run('setAiMode("free")');
  assert.equal(get("aiStatus").textContent,"Sin API");
  assert.equal(get("applyAi").disabled,true);
});

test("importing a ChatGPT result preserves the original and history",async()=>{
  const {get,run}=fixture();
  run('paint=()=>{}; sourceOriginal={naturalWidth:800,naturalHeight:600}; state=newState(sourceOriginal); history=[clone(state)]; pointer=0; fromBlob=async()=>({naturalWidth:1024,naturalHeight:768});');
  await run('openFile({type:"image/png",size:1024},true)');
  assert.equal(run("history.length"),2);
  assert.equal(run("sourceOriginal.naturalWidth"),800);
  assert.equal(run("state.source.naturalWidth"),1024);
  assert.equal(run("state.label"),"Resultado de ChatGPT");
  assert.equal(get("format").value,"image/png");
});
