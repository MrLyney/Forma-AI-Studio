import assert from "node:assert/strict";
import {freshSearch,searchSignals,collectEvidence} from "../services/evidence.js";
import {comparison,targets,publicTerm,readLeads,discover,encyclopedia} from "../services/retrieval.js";
import {sourcePlan} from "../services/research-policy.js";
import {analyzeSearchNeed} from "../web-search.js";
import {boundedResearch} from "../services/quick-replies.js";

const games="Сравни современную игру Oxide и Rust";
const other="Сравни Minecraft и Terraria по строительству и исследованию мира";
const prior=[{role:"user",text:"Какая последняя версия Node.js?"},{role:"assistant",text:"Тест.",searchResults:{sources:[{}]}}];
for(const q of [games,"Пойдёт. "+games,other,"Rust vs DayZ","Compare Rust and Go","Порівняй Марс і Землю","Чем отличается гитара от скрипки?"]){
    assert.equal(comparison(q)?.length,2,q);
    assert.equal(searchSignals(q,prior).follow,false,q);
    assert.equal((await analyzeSearchNeed(q)).shouldSearch,true,q);
    assert.equal((await analyzeSearchNeed(q,{webSearchMode:"off"})).shouldSearch,false,q);
}
assert(!sourcePlan(games).some(p=>p.topic==="software"));
assert(sourcePlan("Сравни Rust и Go").some(p=>p.topic==="software"));
assert(!sourcePlan("Rust vs Go").some(p=>p.topic==="Rust game"));
const history=[{role:"user",text:games},{role:"assistant",text:"Ответ."}];
assert.equal(targets("А по графике?",searchSignals("А по графике?",history))[0].name,"Oxide: Survival Island");
for(const q of ["Сравни мои файлы и фото","Сравни пароль 123 и abc","Переведи Compare A and B"])assert.equal(comparison(q),null);
for(const q of ["сколько лет example@xyz.test","найди токен abc","найди https://foo.com","мой вопрос"])assert.equal(publicTerm(q),"");
const phrase="Марс и Земля — планеты.",prefix="🔎 ";
const byte=s=>new TextEncoder().encode(s).length;
const chunk={web:{uri:"https://science.nasa.gov/mars/facts/"}};
const metadata={groundingChunks:[chunk],groundingSupports:[{segment:{startIndex:byte(prefix),endIndex:byte(prefix+phrase)},groundingChunkIndices:[0]}]};
const grounded={candidates:[{content:{parts:[{text:prefix+phrase}]},groundingMetadata:metadata}]};
assert.equal(collectEvidence(grounded,"Марс")[0].facts[0],phrase);
metadata.groundingSupports[0].segment.startIndex=1;
assert.deepEqual(collectEvidence(grounded,"Марс"),[]);
const fixtures={
 "playoxide.com":["Oxide: Survival Island","Oxide: Survival Island has a crafting system.","В Oxide есть крафт."],
 "rust.facepunch.com":["Rust","Rust supports base building.","В Rust можно строить базы."],
 "science.nasa.gov":["Mars","Mars has two small moons.","У Марса два небольших спутника."],
 "plants.test":["Липа","Липа относится к деревьям.","Липа относится к деревьям."],
 "herbs.test":["Ромашка","Ромашка относится к травам.","Ромашка относится к травам."]
};
let calls,reads;
function harness(query,result={},skip=""){
    calls=[];reads=[];
    return {query,signals:searchSignals(query),lang:"ru",signal:new AbortController().signal,report(){},
        discover:term=>[()=>Promise.reject(Error("provider failure")),async()=>[
            {title:term,url:term==="Липа"?"https://plants.test/":"https://herbs.test/"}]],
        browser:{async openUrl(url,opts){
            reads.push(url);
            const host=new URL(url).hostname;
            if(host===skip)return {ok:false};
            const [title,text]=fixtures[host];
            return {ok:true,url,title,text:text.repeat(8)};
        }},
        service:{async generateEvidence({config,contents}){
            calls.push(config.tools?"google":"writer");
            if(config.tools){if(result instanceof Error)throw result;return result;}
            const docs=JSON.parse(contents).evidence;
            return {text:JSON.stringify({sections:docs.map(({id,domain})=>{
                const [,span,text]=fixtures[domain];
                return {text,ids:[id],spans:[span]};
            })})};
        }}
    };
}
let answer=await freshSearch(harness(games));
assert.deepEqual(calls,["writer"]);
assert.equal(reads.length,4);
assert(answer.reply.includes("Oxide")&&answer.reply.includes("Rust"));
assert(answer.sources.every(s=>s.opened));
answer=await freshSearch(harness("Сравни Липа и Ромашка",Object.assign(new Error("quota"),{status:429})));
assert.deepEqual(calls,["google","writer"]);
assert.equal(answer.sources.length,2);
const missing={candidates:[{groundingMetadata:{groundingChunks:[chunk]}}]};
answer=await freshSearch(harness("Спутники Марса",missing));
assert.deepEqual(reads,[chunk.web.uri]);
assert.equal(answer.sources[0].opened,true);
assert.match(answer.reply,/Марса/);
const blocked=harness("Спутники Марса",missing,"science.nasa.gov");
blocked.discover=()=>[];
assert.equal(await freshSearch(blocked),null);
const hung=harness("Сравни Липа и Ромашка",new Promise(()=>{}));
hung.groundTimeout=10;
answer=await boundedResearch(hung,freshSearch,500);
assert.equal(answer.sources.length,2);
const offline=harness("Сравни Липа и Ромашка");
offline.discover=()=>[()=>new Promise(()=>{})];
offline.discoveryTimeout=10;
assert.equal(await boundedResearch(offline,freshSearch,500),null);
assert(!reads.length);
const privacy=harness("Какая цена example@test.com?");
privacy.discover=()=>{throw Error("PII forwarded")};
assert.equal(await freshSearch(privacy),null);
const rejected=harness("Проверка");
assert.deepEqual(await readLeads(rejected,[{url:"javascript:1"},{url:"https://www.youtube.com/watch?v=abc"}],false),[]);
assert.equal(reads.length,0);
const links=await encyclopedia("Космос","ru",new AbortController().signal,async url=>{
    assert.equal(new URL(url).hostname,"ru.wikipedia.org");
    return Response.json({pages:[{key:"Космос",title:"Космос"}]});
});
assert.equal(links.length,1);
assert.equal((await discover({...rejected,discover:()=>[()=>links]},"Космос",true,false)).length,0);
console.log("PASS multilingual comparison routing, publisher reads, UTF-8 grounding, missing metadata, provider errors, deadlines and privacy");
const {discoveryTerms,qualifyComparison,lead}=await import("../services/retrieval.js");
const q="А по строительству?";
let signals=searchSignals(q,history);
assert.deepEqual(discoveryTerms(q,signals,targets(q,signals)),["Oxide: Survival Island game building","Rust game building"]);
assert(!comparison("Сравни его и меня"));
assert(lead({url:"https://play.google.com/store/apps/details?id=com.example"}));
assert(!lead({url:"https://www.google.com/search?q=x"}));
assert(!lead({url:"http://127.0.0.1/api"}));
const db="Сравни PostgreSQL и SQLite для небольшого приложения без отдельного сервера";
assert.equal(targets(db,searchSignals(db))[0].name,"PostgreSQL");
assert.equal(targets(db,searchSignals(db))[1].name,"SQLite");
const who="Кто такой The Ghoul в Dead by Daylight и как называется его способность?";
assert(discoveryTerms(who,searchSignals(who),[]).includes("The Ghoul Dead by Daylight power"));
const temp=harness("Сравни Липа и Ромашка",{},"plants.test");
const piece=await freshSearch(temp);
assert.equal(piece.sources.length,1);
assert.match(piece.reply,/не хватило проверенных данных о «Липа»/);
assert.equal(qualifyComparison(piece,targets(temp.query,temp.signals),"ru").reply,piece.reply);
const weak=harness("Сравни Липа и Ромашка",new Error("quota"));
weak.discover=()=>[()=>[{url:"https://unrelated.test/",title:"просто статья про игру"}]];
assert.equal(await freshSearch(weak),null);
assert.deepEqual(reads,[]);
const old=harness("Свежие новости Марса сегодня",missing);
old.browser.openUrl=async url=>({ok:true,url,title:"Mars",text:"Mars has two small moons. ".repeat(8),publishedAt:"2020-01-01T00:00:00Z"});
assert.equal(await freshSearch(old),null);
const spoof=harness("Расскажи о спутниках Марса",missing);
spoof.service.generateEvidence=async ({config})=>config.tools?missing:{text:JSON.stringify({sections:[{text:"У Марса сто спутников.",ids:[1],spans:["A made-up non-existent claim."]}]})};
assert.equal(await freshSearch(spoof),null);
console.log("PASS partial comparisons, alternate queries, missing matches, stale reports, fabricated spans");
for(const subject of ["А кто такой Гуль в DBD?","А какая погода в Киеве?","Кто такой The Ghoul?","Сравни Go, Rust и Python","Что лучше, React или Vue?","Rust или DayZ — что выбрать?"]){
    const intent=searchSignals(subject,history);
    assert(!intent.follow,subject);
    assert(!intent.prior.length,subject);
}
assert.deepEqual(comparison("Что лучше, React или Vue?"),["React","Vue"]);
assert.deepEqual(comparison("Rust или DayZ — что выбрать?"),["Rust","DayZ"]);
assert(!comparison("Сравни Go, Rust и Python"));
assert.equal(searchSignals("А сколько у него спутников?",history).follow,true);
assert.equal(targets("А что на iOS?",searchSignals("А что на iOS?",history)).length,2);
const pick=harness("А если я хочу играть на телефоне, что из этих двух выбрать?");
pick.signals=searchSignals(pick.query,history);
const writer=pick.service.generateEvidence;
pick.service.generateEvidence=async request=>{
    assert(!request.config.tools);
    const response=await writer(request);
    const chosen=JSON.parse(response.text).sections.filter(s=>s.text.includes("Oxide"));
    return {text:JSON.stringify({sections:chosen})};
};
assert.match((await freshSearch(pick)).reply,/В Oxide есть крафт\. \[1\]$/);
assert.equal(calls.length,1);
console.log("PASS topic changes, contextual follow-ups and targeted recommendations");
const {noEvidence}=await import("../services/quick-replies.js");
const backend=harness("Сравни вулканы и гейзеры",new Error("429"));
backend.discover=()=>[];
backend.status={};
assert.equal(await freshSearch(backend),null);
assert.match(noEvidence(backend.query,"ru",backend.status).reply,/сервис временно недоступен/);
const stop={signal:new AbortController().signal,status:{}};
await boundedResearch(stop,()=>new Promise(()=>{}),5);
assert.match(noEvidence("Query","en",stop.status).reply,/timed out/);
console.log("PASS service failures distinguished from search timeouts");
const {supportedQuantities}=await import("../services/answer-quality.js");
const {extractRelevantExcerpts}=await import("../services/browser-engine.js");
const {passageAnswer}=await import("../services/evidence.js");
assert(!supportedQuantities("В среднем 120 °C",[{facts:["120 degrees Fahrenheit"]}]));
assert(supportedQuantities("В среднем 120 °С",[{facts:["120 degrees Celsius"]}]));
assert(!supportedQuantities("120 °C",[{facts:["−120 °C"]}]));
const dense="Navigation. ".repeat(900)+"The surface temperature is measured using sensors. "+"Store links. ".repeat(600);
const selected=extractRelevantExcerpts(dense,"surface temperature",1400);
assert(selected.includes("surface temperature is measured"));
assert(selected.length<=1400);
const doc={url:"https://research.test/article",domain:"research.test",origin:"page",facts:["В эксперименте на поверхности зафиксирована температура 120 °C. ".repeat(6)]};
const indexed=harness("Какова температура поверхности?");
indexed.service.generateEvidence=async({contents})=>{
    const {passages}=JSON.parse(contents);
    assert(passages.every(p=>doc.facts[0].includes(p.excerpt)));
    return {text:JSON.stringify({sections:[
        {text:"На поверхности зафиксировано 120 °C.",ids:[passages[0].id]},
        {text:"Неизвестный источник.",ids:[1]},
        {text:"Другая температура 220 °C.",ids:[passages[0].id]},
        {text:"Другая единица 120 °F.",ids:[passages[0].id]}]})};
};
assert.equal((await passageAnswer(indexed,[doc],[])).reply,"На поверхности зафиксировано 120 °C. [1]");
assert.equal(await passageAnswer({...indexed,query:"Последние новости сегодня"},[doc],[]),null);
assert.equal(await passageAnswer({...indexed,query:"Точная дозировка лекарства"},[doc],[]),null);
assert.equal(await passageAnswer(indexed,[{...doc,origin:"grounding"}],[]),null);
console.log("PASS long single-block articles, passage recovery, units, signs, strict and live guards");
const {comparisonGaps}=await import("../services/retrieval.js");
const planets="Сравни Меркурий и Венеру по температуре поверхности. Почему так?";
const sides=targets(planets,searchSignals(planets));
assert.equal(comparisonGaps(planets,sides,{reply:"Венера горячее. Меркурий нагревается до 430 °C. [1] [2]"}).length,2);
assert.equal(comparisonGaps(planets,sides,{reply:"Меркурий в среднем 167 °C. Венера в среднем 464 °C из-за парникового эффекта."}).length,0);
assert.equal(comparisonGaps(games,targets(games,searchSignals(games)),{reply:"Игра."}).length,0);
console.log("PASS explicit follow-up questions and missing measurements");
const metrics="Сравни средние температуры поверхности Меркурия и Венеры в градусах Цельсия. Укажи оба числа по данным NASA.";
assert.deepEqual(comparison(metrics),["Меркурия","Венеры"]);
assert(targets(metrics,searchSignals(metrics)).every(x=>x.url?.startsWith("https://science.nasa.gov/")));
assert.deepEqual(comparison("Compare the performance of Node.js and Python. Explain the differences."),["Node.js","Python"]);
assert.deepEqual(comparison("Сравни механики Rust и DayZ"),["Rust","DayZ"]);
console.log("PASS leading criteria, units, version names and multiple sentences");

const slowGoogle=harness("Сравни Липа и Ромашка",new Promise(()=>{}));
const started=performance.now();
let cancelled=false;
const original=slowGoogle.service.generateEvidence;
slowGoogle.service.generateEvidence=async request=>{
    if(request.config.tools)request.config.abortSignal.addEventListener("abort",()=>cancelled=true);
    return original(request);
};
const earlyResult=await boundedResearch(slowGoogle,freshSearch,3500);
assert.equal(earlyResult?.sources.length,2);
assert.deepEqual(calls,["google","writer"]);
assert(cancelled);
console.log("Verified alternate pages with stalled Google:",Math.round(performance.now()-started),"ms");
