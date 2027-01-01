// Offline regression questions. Test contracts, not a claimed model IQ score.
import assert from "node:assert/strict";
import {layout,relevantHistory,correctionHint} from "../services/response-plan.js";
import {sourcePlan,wantsCurrent} from "../services/research-policy.js";
import {instantAnswer} from "../services/quick-replies.js";
import {readFeeds} from "../services/source-feeds.js";
import {composeSections,searchSignals} from "../services/evidence.js";
import {discoveryTerms} from "../services/retrieval.js";
import {parseCues,videoId,openVideo,captions} from "../services/video-cues.js";
import {createLlmService} from "../services/llm-service.js";
const cases=new Map(),groups={};
function check(group,q,expected,actual){
    assert(!cases.has(q),"Duplicate "+q);
    cases.set(q,{group,expected,actual});
    assert.deepEqual(actual,expected,q);
    groups[group]=(groups[group]||0)+1;
}
const domains={
    "Dead by Daylight":"deadbydaylight.com","Dota 2":"dota2.com","CS2":"counter-strike.net","Minecraft":"minecraft.net",
    "Python":"docs.python.org","Docker":"docs.docker.com","PostgreSQL":"postgresql.org","git rebase":"git-scm.com",
    "JavaScript":"developer.mozilla.org","GitHub":"github.com","Linux":"kernel.org","Windows":"learn.microsoft.com",
    "NASA":"science.nasa.gov","DOI":"crossref.org","вакцины":"who.int","футбол":"uefa.com","климат":"noaa.gov",
    "мониторы":"rtings.com","кино":"imdb.com","новости":"reuters.com","поезда":"uz.gov.ua","акции":"sec.gov",
    "Bitcoin":"bitcoin.org","теоремы":"dlmf.nist.gov","Gemini":"ai.google.dev","Rust Facepunch":"rust.facepunch.com"
};
for(const [subject,domain] of Object.entries(domains)){
    for(const prompt of ["Где проверить информацию по теме ","Что нового по теме ","Найди первоисточники по теме ","Чем известна тема "]){
        const q=prompt+subject+"?";
        check("source routing",q,true,sourcePlan(q).some(x=>x.domains.includes(domain)));
    }
}
const countries={Ukraine:"UA",USA:"US",Poland:"PL",Germany:"DE",France:"FR",Canada:"CA",Japan:"JP",India:"IN",China:"CN",Italy:"IT",Spain:"ES","United Kingdom":"GB"};
for(const [country,code] of Object.entries(countries))for(const [metric,id] of [["population","SP.POP.TOTL"],["GDP","NY.GDP.MKTP.CD"]]){
    for(const year of ["2018","2022"]){
        const q="What was the "+metric+" of "+country+" in "+year+"?";
        const fake=async url=>{
            assert(url.includes("/"+code+"/indicator/"+id+"?")&&url.includes("date="+year));
            return Response.json([{},[{country:{id:code,value:country},indicator:{id,value:metric},date:year,value:321}]]);
        };
        const records=await readFeeds(q,{fetchImpl:fake});
        check("registry decoding",q,true,records.length===1&&records[0].fact.includes("321")&&records[0].fact.includes(year));
    }
}
for(const [pattern,format] of [["Сравни X и Y","compare"],["Объясни X кратко","brief"],["Дай пошаговую инструкцию по теме X","steps"],["Что такое X одним предложением","custom"],["Хронология развития X","timeline"],["Что ты знаешь про X?","natural"]]){
    for(const [x,y] of [["Rust","Go"],["Плутон","Марс"],["Steam","Epic"],["CSS","HTML"],["ДБД","Rust"],["Python","Julia"],["Земля","Венера"],["SQLite","PostgreSQL"]]){
        const q=pattern.replace("X",x).replace("Y",y);
        check("layout",q,format,layout(q));
    }
}
for(const x of [1,3,7,11,25,50,80,99,123,567]){
    for(const [q,n] of [["Сколько будет "+x+" × 19?",x*19],[x+"% от 200",x*2],["Calculate "+x+" + 12",x+12],["Обчисли "+x+" - 125",x-125]]){
        check("arithmetic",q,String(n),instantAnswer(q,[],"ru")?.reply);
    }
}
for(const noun of ["новости","курс","погода","версия","матч","цена","рейтинг","обновление","расписание","результат"]){
    for(const suffix of ["сегодня","на этой неделе","сейчас"]){
        const q=noun+" "+suffix+"?";
        check("freshness",q,true,wantsCurrent(q));
    }
}
for(const name of ["Марс","Сатурн","Нептун","Юпитер","Уран","Меркурий","Плутон","Титан","Фобос","Деймос"]){
    const history=[{role:"user",text:"Что за спутник или планета "+name+"?"},{role:"assistant",text:"Ответ",searchResults:{sources:[{}]}}];
    for(const follow of ["А какая у него масса?","Ты ошибся","А где он находится?"]){
        const s=searchSignals(follow,history);
        check("follow-ups",history[0].text+" → "+follow,true,s.follow&&s.prior.includes(history[0].text));
    }
}
for(const name of ["Alpha","Beta","Gamma","Delta","Epsilon","Zeta","Sigma","Omega","Theta","Lambda"]){
    const span=name+" cost is estimated at 500 USD.";
    const src={domain:"agency.test",url:"https://agency.test/",facts:[span],origin:"page"};
    for(const [answer,ok] of [["около 500 USD",true],["500 USD",false],["около 500 EUR",false],["около 501 USD",false]]){
        const q="Сколько стоит "+name+"? → "+answer;
        check("claim validation",q,ok,!!composeSections([{text:name+" "+answer,ids:[1],spans:[span]}],[src],{requireSpans:true}));
    }
}
assert(cases.size>=300);
console.log(cases.size,"unique offline cases",groups);

const llm=createLlmService({client:{},fixedModels:["gemini-3.5-flash-lite","gemini-3.5-flash"]});
const route=(q,m="auto")=>llm.selectOptimalResources(q,[],[],"gemini-3.5-flash-lite",m,"auto").model;
assert.equal(route("Привет"),"gemini-3.5-flash-lite");
assert.equal(route("Докажи теорему"),"gemini-3.5-flash");
assert.equal(route("Докажи теорему","gemini-3.5-flash-lite"),"gemini-3.5-flash-lite");
llm.markModelFailure("gemini-3.5-flash","429");
assert.equal(route("Докажи теорему"),"gemini-3.5-flash-lite");
const q="Посоветуй билд на гуля в дбд";
assert(discoveryTerms(q,searchSignals(q),[]).some(t=>t.includes("The Ghoul")));
assert(!discoveryTerms("гуль в мультфильме",{prior:[]},[]).some(t=>t.includes("Daylight")));
const many=Array.from({length:15},(_,i)=>[{role:"user",text:i===5?"особый фильтр":String(i)},{role:"assistant",text:"фраза ".repeat(400)}]).flat();
const slim=relevantHistory(many,"повтори особый фильтр");
assert(slim.includes(many[10])&&slim.includes(many[11])&&slim.length<20);
assert.deepEqual(relevantHistory(many,"всю переписку"),many);
const msg={role:"assistant",verifiedCorrectionAt:Date.now(),searchResults:{sources:[{opened:true,domain:"publisher.test",title:"Orion launch",snippet:"Launch delayed."}]}};
assert(correctionHint([{messages:[msg]}],"Orion launch").includes("delayed"));
assert(!correctionHint([{messages:[msg]}],"Orion weather"));
assert(!correctionHint([{messages:[msg]}],"Orion launch",Date.now()+8*86400000));
assert(!correctionHint([],"Orion launch"));
let calls=0;
const fake=async()=>{calls++;return Response.json([{version:"v22.0.0",date:"2025-01-02",lts:"A"},{version:"v23.0.0",date:"2025-01-03",lts:false}]);};
const read=(extra="",refresh=false,offset=0)=>readFeeds("latest Node.js "+extra,{fetchImpl:fake,refresh,now:new Date(1750000000000+offset)});
(await read("LTS"))[0].record.value="bad";
assert.equal((await read("LTS"))[0].record.value,"v22.0.0");
assert.equal(calls,1);
assert.equal((await read())[0].record.value,"v23.0.0");
await read("LTS",true);
await read("LTS",false,130000);
assert.equal(calls,4);
const id="abcdefghijk";
assert(!videoId("https://youtube.com.invalid/watch?v="+id));
const raw='<text start="65.2">Hello &amp; world</text><text start="125">Next</text>';
assert.match(parseCues(raw,""),/1:05 Hello & world\n2:05 Next/);
assert.match(parseCues('{"events":[{"tStartMs":80000,"segs":[{"utf8":"Test"}]}]}',""),/1:20 Test/);
const signal=new AbortController().signal;
let hits=0;
assert.equal(await captions([{baseUrl:"https://invalid.test/api/timedtext"}],"",signal,()=>hits++),"");
assert.equal(hits,0);
const player={videoDetails:{videoId:id,title:"Test"},captions:{playerCaptionsTracklistRenderer:{captionTracks:[{baseUrl:"https://www.youtube.com/api/timedtext?x=1",kind:"asr"}]}}};
const video=await openVideo("https://youtu.be/"+id,"test",signal,async url=>new Response(url.includes("timedtext")?raw:"var ytInitialPlayerResponse = "+JSON.stringify(player)+";</script>"));
assert.match(video.text,/Automatic captions.*\n1:05/);
console.log("PASS memory, cache, context, model selection, video cues, entity disambiguation");
const {measure}=await import("../scripts/benchmark.mjs");
const frames=new TextEncoder().encode('event: status\ndata: {"task":"search"}\n\nevent: chunk\ndata: {"text":"Ответ"}\n\nevent: final\ndata: {"reply":"Ответ","searchResults":{"sources":[{"url":"https://test.invalid"}]}}\n\n');
const stats=await measure(new Response(new ReadableStream({start(c){for(const b of frames)c.enqueue(Uint8Array.of(b));c.close();}})));
assert.equal(stats.answer,"Ответ");assert.equal(stats.sources.length,1);assert(stats.firstMs<=stats.totalMs);
await assert.rejects(measure(new Response("event: status\ndata: {}\n\n")),/missing answer/);
