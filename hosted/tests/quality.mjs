import assert from "node:assert/strict";
import {analyzeSearchNeed} from "../web-search.js";
import {composeSections,searchSignals,researchEvidence} from "../services/evidence.js";
import {loadVisualContext} from "../services/vision-context.js";
const history=[{role:"user",text:"Какая последняя версия Rust?"},{role:"assistant",text:"версия",searchResults:{sources:[{}]}}];
for(const text of ["Добавь в текст немного юмора","Сократи до одного предложения","Переведи на английский","Make it shorter","Перефразуй це"]){
    assert.equal((await analyzeSearchNeed(text,{recentHistory:history})).shouldSearch,false,text);
}
assert((await analyzeSearchNeed("Сократи и проверь факты",{recentHistory:history})).shouldSearch);
assert((await analyzeSearchNeed("Сократи",{webSearchMode:"on"})).shouldSearch);
assert.deepEqual(searchSignals("Кто открыл Нептун?",history).prior,[]);
assert(searchSignals("А на Windows?",history).prior.length);
const sources=[{facts:["Рост составил 12.5%, итог 2 500 единиц."],domain:"data.test",title:"Report",url:"https://data.test/"}];
const cite=(text,ids=[1])=>composeSections([{text,ids}],sources);
assert(cite("Рост 12,5 %, итог 2500."));
assert(!cite("Рост 12%"));
assert(!cite("Рост 25%"));
assert(!cite("Рост 12,5%",[1,5]));
const file={kind:"image",name:"x.png"};
const args={files:[],history:[{role:"user",attachments:[file]}],read:async()=>({mimeType:"image/png",data:"abcd"})};
for(const text of ["Что написано в центре?","А что слева?","Есть ли в ней мораль?"]){
    assert.equal((await loadVisualContext({...args,text,regenerate:true})).length,1);
}
assert.equal((await loadVisualContext({...args,text:"А что слева?",history:[...args.history,{role:"user",text:"Напиши письмо"}]})).length,0);
await assert.rejects(loadVisualContext({...args,files:[file,{...file,name:"missing"}],regenerate:true,read:async f=>f===file?args.read():null}),/IMAGE_CONTEXT_MISSING/);
let calls=0,edits=0;
const service={
    searchInteractions:async()=>{throw Error("unavailable")},
    generateEvidence:async({config,contents})=>{
        if(config.tools){
            calls++;
            return {candidates:[{groundingMetadata:{groundingChunks:[{web:{uri:"https://agency.test/a"}},{web:{uri:"https://press.test/b"}}],
              groundingSupports:[{groundingChunkIndices:[0,1],segment:{text:"Orion launched in 2024."}}]}}]};
        }
        if(JSON.parse(contents).latest)return {text:JSON.stringify({english:"Orion",name:"Orion"})};
        edits++;
        return {text:JSON.stringify({sections:[{text:edits===1?"Запуск Orion в 2025 году":"Запуск Orion в 2024 году",ids:[1],spans:["Orion launched in 2024."]}]})};
    }
};
const result=await researchEvidence({service,browser:{async openUrl(url){return {ok:true,url,title:"Orion",text:"Orion launched in 2024. ".repeat(6)}}},query:"Ты перепутал, проверь Orion",signals:{correction:true,prior:[]},signal:new AbortController().signal,report(){},lang:"ru"});
assert.equal(calls,2);
assert.equal(edits,2);
assert.match(result.reply,/2024/);
console.log("PASS routing, citations, visual follow-ups, correction audit and fallback");
