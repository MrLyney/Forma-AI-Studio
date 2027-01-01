import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {createLlmService} from "../services/llm-service.js";
for(const status of [404,429,503,400,401]){
    const calls=[];
    const service=createLlmService({defaultModel:"primary",client:{models:{async generateContent({model}){
        calls.push(model);
        if(model==="primary")throw Object.assign(Error(status===400?"unsupported tool":""),{status});
        return {text:"ok"};
    }}}});
    const job=service.generateEvidence({model:"primary",config:{tools:[{googleSearch:{}}]}});
    if(status===401){await assert.rejects(job);assert.equal(calls.length,1)}
    else {assert.equal((await job).text,"ok");assert.deepEqual(calls,["primary","gemini-3.5-flash-lite"])}
}
const src=readFileSync("routes/chat.js","utf8");
const part=(a,b)=>{const i=src.indexOf(a),j=src.indexOf(b,i);assert(i>=0&&j>i);return src.slice(i,j)};
const meta=Function("historySlice","originalUserMessage","hasImages","effectiveUserAttachments",part("const previousReply=","const personal=")+"return searchExplanation");
const history=[{role:"assistant",text:"Поисковый сервис временно недоступен."}];
for(const query of ["Почему?","В плане почему он тебе недоступен?","Почему не работает?"])assert(meta(history,query,false,[]));
assert(!meta(history,"Почему не работает Steam сегодня?",false,[]));
assert(!meta([],"Почему?",false,[]));
const AsyncFunction=Object.getPrototypeOf(async()=>{}).constructor;
const route=new AsyncFunction("briefFact","exampleRequest","runDeepResearch",`
    let checked=null,searchRequest=true,requestSystemPrompt="";
    const generalSearch=true,requestedResearchMode="auto",signals={},listSubject="",weatherResult=null,
        boundedResearch=async()=>null,opts={status:{provider:true}},shortReference=null,freshSearch=null,
        controller=new AbortController(),directRequired=false,webSearchMode="auto",req={user:{preferences:{}}},
        originalUserMessage="question",responseLanguage="ru",requestPolicy=()=>"",contextualSystemPrompt="",
        styleInstruction=()=>"",isContinuation=false,hasImages=false,historySlice=[],shoppingSearch=false,
        visualSearch=false,llmService={},citationRegistry={},groundedResults={sources:[],images:[]},noEvidence=()=>"empty";
    ${part("if(generalSearch){","if(checked){")}
    return checked || (searchRequest?"researched":"direct");
`);
let calls=0;
const search=async()=>{calls++;return {sources:[{url:"https://example.org"}]}};
assert.equal(await route(false,()=>false,search),"researched");
assert.equal(calls,1);
assert.equal(await route(false,()=>false,async()=>({sources:[]})),"empty");
assert.equal(await route(true,()=>false,search),"direct");
assert.equal(await route(false,()=>true,search),"direct");
assert.equal(calls,1);
console.log("PASS model fallback, search failure follow-ups, direct facts, lists, research and empty results");
