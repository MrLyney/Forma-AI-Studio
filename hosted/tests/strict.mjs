import assert from "node:assert/strict";
import {composeSections,freshSearch,strictLookup} from "../services/evidence.js";
import {supportedQuantities} from "../services/answer-quality.js";

for(const q of ["точная дата запуска","Какая дозировка препарата?","Закон о налогах","Без домыслов","exact price"])assert(strictLookup(q),q);
for(const q of ["Здорово","Я закончил работу","Придумай сказку"])assert(!strictLookup(q),q);
const src={origin:"page",domain:"agency.test",url:"https://agency.test/news",publishedAt:"2026-06-15",
    facts:["Start 2024-06-01 and end 2025-07-02.","The estimated cost is 500 USD."]};
assert(!supportedQuantities("Дата 2024-07-02",[src]));
assert(!supportedQuantities("Дата 2026-06-15",[src]));
assert(supportedQuantities("Дата 2025-07-02",[src]));
const write=(text,span=src.facts[1])=>composeSections([{text,ids:[1],spans:[span]}],[src],{requireSpans:true});
assert(!write("Стоимость 500 USD."));
assert(!write("Стоимость около 500 EUR."));
assert(!write("Стоимость около 500 USD.","The price was about 500 USD."));
assert(write("Стоимость около 500 USD."));
const claim="Запуск состоялся 2026-06-15.";
let searches=0,writes=0;
const opts={query:"Какая точная дата запуска?",lang:"ru",report(){},signals:{prior:[]},signal:new AbortController().signal,
    service:{async generateEvidence({config}){
        if(config.tools){
            searches++;
            return {text:claim,candidates:[{groundingMetadata:{groundingChunks:[{web:{uri:src.url}}],
                groundingSupports:[{segment:{text:claim},groundingChunkIndices:[0]}]}}]};
        }
        writes++;
        return {text:JSON.stringify({sections:[{text:claim,ids:[1],spans:[src.facts[0]]},
            {text:"Начало 2024-06-01.",ids:[1],spans:[src.facts[0]]}]})};
    }}};
assert.equal(await freshSearch(opts),null);
assert.equal(writes,0);
const answer=await freshSearch({...opts,browser:{async openUrl(url){return {ok:true,url,title:"News",text:src.facts[0].repeat(6)}}}});
assert.equal(answer.reply,"Начало 2024-06-01. [1]");
assert.equal(searches,2);
assert.equal(writes,1);
console.log("PASS direct evidence, date integrity, qualifiers, partial answers and search count");
