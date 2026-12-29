import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import {fetchLiveWeather} from "../web-search.js";
const read=name=>fs.readFileSync("public/scripts/"+name+".js","utf8");
for(const script of ["revisions","studio","gemini-client","ui-controls"])new vm.Script(read(script));
const html=fs.readFileSync("views/index.html","utf8");
for(const id of read("revisions").matchAll(/get\("([a-zA-Z]+)"\)/g))assert(html.includes('id="agCanvas'+id[1]+'"'),id[1]);
const real=globalThis.fetch;
try{
 const time=new Date().toISOString().slice(0,13);
 globalThis.fetch=async url=>Response.json(url.includes("geocoding")?{results:[{name:"Kyiv",latitude:50,longitude:30}]}:
 {utc_offset_seconds:0,current:{time:time+":00",temperature_2m:0},hourly:{time:[time+":00",time+":10",time+":20"],temperature_2m:[0,null,-2],precipitation_probability:[0,null,15]}});
 const result=await fetchLiveWeather("Погода в Киеве");
 assert.deepEqual(result.weather.hours.map(h=>h.temp),[0,-2]);
 assert.equal(result.weather.hours[0].rain,0);
}finally{globalThis.fetch=real}
const scripts=read("revisions"),store=new Map();
const context={window:{formaUser:{id:"a"}},localStorage:{setItem:(k,v)=>store.set(k,v),getItem:k=>store.get(k)},bridge:{getState:()=>({})}};
vm.runInNewContext(scripts.slice(scripts.indexOf("const key="),scripts.indexOf("let width=")),context);
const target={chatId:"1",index:0,key:"0-0",revision:0};
for(let i=0;i<12;i++)context.remember(target,"c"+i,target.revision++);
assert.deepEqual(Array.from(context.load(target),v=>v.code),["c11","c10","c9","c8","c7","c6","c5","c4"]);
context.window.formaUser.id="b";assert.equal(context.load(target).length,0);
context.remember({...target,chatId:"incognito"},"secret",4);assert.equal(store.size,1);
console.log("PASS scripts, Canvas controls and revision isolation, hourly data and gaps");
const client=read("gemini-client");
const choose=vm.runInNewContext("("+client.slice(client.indexOf("function chooseConversation"),client.indexOf("async function loadChats"))+")");
assert.equal(choose([{id:"old"}],null,true),null);
assert.equal(choose([{id:"old"}],null,false),"old");
assert.equal(choose([{id:"old"},{id:"picked"}],"picked",true),"picked");
