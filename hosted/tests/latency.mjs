import assert from "node:assert/strict";
import {discover} from "../services/retrieval.js";
import {sourcePlan} from "../services/research-policy.js";
import {factualPolicy} from "../services/answer-quality.js";

const query="git fetch";
const one={title:"Git fetch",url:"https://git-scm.com/docs/git-fetch"};
const two={title:"Git fetch",url:"https://docs.github.com/en/git-fetch"};
const three={title:"Git fetch",url:"https://docs.gitlab.com/git-fetch"};
const slow={title:"Git fetch notes",url:"https://git-scm.com/notes"};
const signals={prior:[]};
const run=(discoverTasks,extra={})=>discover({query,signals,signal:new AbortController().signal,
    discoveryTimeout:800,discover:()=>discoverTasks,...extra},query,false,false);
let stopped=false;
const start=performance.now();
const hits=await run([()=>[one,two],()=>[three],()=>new Promise(()=>{})],{
    discover:(term,{signal})=>{
        signal.addEventListener("abort",()=>{stopped=true});
        return [()=>[one,two],()=>[three],()=>new Promise(()=>{})];
    }
});
assert.equal(hits.length,3);
assert.ok(stopped);
console.log("Three relevant domains with a stalled provider:",Math.round(performance.now()-start),"ms (deadline 800 ms)");
for(const [current,strict] of [[true,false],[false,true]]){
    const rows=await discover({query,signals,signal:new AbortController().signal,
        discover:()=>[()=>[one,two],()=>[three],()=>new Promise(r=>setTimeout(()=>r([slow]),20))]},query,current,strict);
    assert.equal(rows.length,4);
}
const ranked=await run([()=>[{title:"Git",url:"https://git-scm.com/"},one],()=>{throw Error("offline")}]);
assert.equal(ranked[0].url,one.url);
assert.ok(!sourcePlan("git fetch").some(p=>p.domains.includes("github.com.invalid")));
assert.ok(sourcePlan("git pull").some(p=>p.domains.includes("git-scm.com")));
assert.match(factualPolicy,/every explicit question/);
