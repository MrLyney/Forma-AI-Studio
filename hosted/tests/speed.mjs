import assert from "node:assert/strict";
import {instantAnswer,boundedResearch,listContext,exampleRequest} from "../services/quick-replies.js";
import {names} from "../services/language-index.js";
const q="Сколько языков програмирования существует в мире на данный момент, в эту минуту. Перечисли абсолютно все длинным списком без новой строки на каждое название";
const next="Перечисли большую их часть";
const messages=[{role:"user",text:q},{role:"assistant",text:"Существуют тысячи языков."}];
assert.equal(instantAnswer("Привет",[],"ru").reply,"Привет!");
assert(!instantAnswer("Привет, помоги с кодом",[],"ru"));
assert(!instantAnswer("Привет",[],"ru",{personal:true}));
assert(!instantAnswer(next,[],"ru"));
assert.equal(listContext(next,messages),q);
assert(!instantAnswer(next,[...messages,{role:"user",text:"Назови марки машин"}],"ru"));
assert(!instantAnswer("Назови все языки программирования для микроконтроллеров",[],"ru"));
assert(exampleRequest(next,"Назови популярные музыкальные жанры"));
assert(!exampleRequest(next,"Назови лекарства для лечения"));
assert.equal(new Set(names).size,names.length);
for(const answer of [instantAnswer(q,[],"ru"),instantAnswer(next,messages,"ru")]){
    assert.equal(answer.sources.length,1);
    assert.equal(answer.reply.includes("\n"),false);
    assert(names.length>=500&&answer.reply.endsWith(names.join(", ")));
}
let stopped=false;
const ctrl=new AbortController();
const result=await boundedResearch({signal:ctrl.signal,report(){}},async opts=>{
    opts.partial={reply:"partial"};
    opts.signal.addEventListener("abort",()=>{stopped=true});
    return new Promise(()=>{});
},25);
assert(stopped);
assert.equal(result.reply,"partial");
console.log("PASS local greetings, single-line catalogue, follow-up context, deadlines and partial results");
const {referenceQuestion}=await import("../services/quick-replies.js");
const {shortReference}=await import("../services/evidence.js");
const query="Сколько спутников у Марса и как они называются?";
assert(referenceQuestion(query));
assert(!referenceQuestion("Сколько сейчас стоит доллар?"));
assert(!referenceQuestion("Какая последняя версия Rust?"));
const sentence="У Марса два естественных спутника.";
const opts={query,signals:{prior:[]},lang:"ru",signal:new AbortController().signal,
    service:{generateEvidence:async()=>({text:sentence,candidates:[{groundingMetadata:{
        groundingSupports:[{segment:{text:sentence},groundingChunkIndices:[0]}],
        groundingChunks:[{web:{uri:"https://science.nasa.gov/mars/moons/"}}]
    }}]})}};
const one=await shortReference(opts);
assert.equal(one.reply,sentence+" [1]");
assert.equal(one.sources.length,1);
console.log("PASS direct fact grounding and exclusions");
const {searchSignals}=await import("../services/evidence.js");
const earlier=[{role:"user",text:"Какая планета ближе всего к Солнцу?"},{role:"assistant",text:"Меркурий",searchResults:{sources:[{}]}}];
for(const text of ["Какая последняя версия Node.js LTS?","Что такое СССР?","Как работает DNS?","How many moons does Mars have?"]){
  const signals=searchSignals(text,earlier);
  assert.equal(signals.correction,false,text);
  assert.equal(signals.follow,false,text);
}
assert(searchSignals("А сколько у него спутников?",earlier).follow);
assert(searchSignals("Ты перепутал",earlier).correction);
assert(!instantAnswer("Перечисли все преимущества языков программирования",[],"ru"));
console.log("PASS independent acronym questions and genuine corrections");

for(const [input,expected] of [["Сколько будет 12 + 30?","42"],["15% от 1299","194,85"],["0.1+0.2","0,3"],["-4 × -5","20"],["0 / 2","0"],["2÷8","0,25"],["1 - 5","-4"],["2,05 * 0,25","0,5125"]]){
    assert.equal(instantAnswer(input,[],"ru")?.reply,expected,input);
}
for(const input of ["1/0","2/3","2025-2026","2+2 объясни решение","2+2 найди в интернете","10%","-3^2","1,000+1"])
    assert.equal(instantAnswer(input,[],"ru"),null,input);
const {composeSections:compose}=await import("../services/evidence.js");
const source={url:"https://science.nasa.gov/",domain:"science.nasa.gov",facts:["Mars and Venus"]};
assert.equal(compose(["- Mars","- Venus"].map(text=>({text,ids:[1]})),[source]).reply,"- Mars [1]\n- Venus [1]");
const partial=text=>shortReference({...opts,service:{generateEvidence:async()=>({text,candidates:[{groundingMetadata:{
    groundingSupports:[{segment:{text:sentence},groundingChunkIndices:[0]}],
    groundingChunks:[{web:{uri:source.url}}]
}}]})}});
assert.equal(await partial("Неверно, что "+sentence),null);
assert.equal((await partial(sentence+" Ещё одно утверждение.")).reply,sentence+" [1]");
console.log("PASS decimal arithmetic, compact lists and incomplete citations");
const numeric={...source,facts:["12 месяцев в году."]};
assert.equal(compose([{text:numeric.facts[0],ids:[1]}],[numeric],{guest:true}).reply,"12 месяцев в году. [1]");
