import assert from "node:assert/strict";
import {analyzeSearchNeed,isShoppingSearch,wantsVisualImages,weatherCity,fetchLiveWeather} from "../web-search.js";
import {addEvidence,collectEvidence,composeSections,researchEvidence,verifyEvidence} from "../services/evidence.js";
import {sourcePlan,wantsCurrent,domainMatch} from "../services/research-policy.js";
import {independentSources,sortEvidence,metadata,hydrateEvidence,recentlySupported} from "../services/source-integrity.js";
import {supportedQuantities} from "../services/answer-quality.js";
import {planFeeds,readFeeds} from "../services/source-feeds.js";

const now=new Date("2026-03-19T12:00:00Z");
const signal=new AbortController().signal;
const q="Какая последняя версия Node.js LTS?";
const feed=async(query,body)=>readFeeds(query,{now,signal,fetchImpl:async(url,options)=>{
    assert.equal(options.redirect,"error");
    assert.equal(options.cache,"no-store");
    return Response.json(body);
}});
const nodeRows=[
    {version:"v99.0.0-alpha.1",date:"2026-03-19",lts:false},
    {version:"v12.9.0",date:"2026-02-15",lts:"Fixture"},
    {version:"v12.10.0",date:"2026-03-18",lts:"Fixture"},
    {version:"v13.0.0",date:"2026-02-01",lts:false},
    {version:"v14.0.0",date:new Date(Date.now()+365*86400000).toISOString().slice(0,10),lts:"Future"}
];
assert.match((await feed(q,nodeRows))[0].fact,/v12\.10\.0/);
assert.match((await feed("latest Node.js",nodeRows))[0].fact,/v13\.0\.0/);
assert.equal(planFeeds("latest Node.js in 2020").length,0);
assert.equal((await feed("latest npm react",{name:"react-dom",version:"1.0.0"})).length,0);
assert.equal((await feed("latest npm react",{name:"react",version:"1.0.0"})).length,1);
assert.equal((await feed("latest npm react",{name:"react",version:"1.0.0",deprecated:"gone"})).length,0);
assert(!planFeeds("latest npm hello@domain.org").length);
const project={info:{name:"test-project",version:"2.0.0"},urls:[{upload_time_iso_8601:"2026-02-01T00:00:00Z"}]};
assert.equal((await feed("latest PyPI test_project",project)).length,1);
assert.equal((await feed("latest PyPI other_project",project)).length,0);
const release={draft:false,prerelease:false,tag_name:"v1.2.3",html_url:"https://github.com/team/test/releases/tag/v1.2.3",published_at:"2026-03-17T01:00:00Z"};
assert.equal((await feed("latest github team/test",release)).length,1);
for(const wrong of [{draft:true},{prerelease:true},{html_url:"https://github.com/other/test/releases/tag/v1"}]){
    assert.equal((await feed("latest github team/test",{...release,...wrong})).length,0);
}
const nbu=[{cc:"USD",exchangedate:"19.03.2026",rate_per_unit:42.55}];
assert.equal((await feed("Курс доллара НБУ сегодня",nbu)).length,1);
assert.equal((await feed("Курс евро НБУ сегодня",nbu)).length,0);
assert.equal((await feed("Курс доллара НБУ 2026-03-17",nbu)).length,0);
assert.equal(planFeeds("Курс доллара НБУ завтра",now).length,0);
assert(planFeeds("Курс НБУ USD",new Date("2026-03-19T23:15:00Z"))[0].url.includes("20260320"));
const stat=[{},[{country:{id:"UA",value:"Ukraine"},indicator:{id:"SP.POP.TOTL",value:"Population"},value:100,date:"2024"}]];
assert.match((await feed("Население Украины",stat))[0].fact,/2024/);
assert.equal((await feed("Население Германии",stat)).length,0);
assert.equal((await feed("Население Украины 2020",stat)).length,0);
assert.equal(planFeeds("ВВП на душу населения Украины").length,0);
const work={message:{DOI:"10.1234/demo",title:["Example study"],published:{"date-parts":[[2020,2]]}}};
assert.equal((await feed("doi 10.1234/demo",work)).length,1);
assert.equal((await feed("doi 10.1234/wrong",work)).length,0);
const book={"ISBN:9780140328721":{title:"Book",identifiers:{isbn_13:["9780140328721"]}}};
assert.equal((await feed("ISBN 978-0-140-32872-1",book)).length,1);
assert.equal((await feed("ISBN 9780140328722",book)).length,0);
assert.deepEqual(await readFeeds(q,{signal,fetchImpl:async()=>{throw Error("timeout")}}),[]);
assert.deepEqual(await readFeeds(q,{signal,fetchImpl:async()=>new Response("Not JSON")}),[]);
let cancelledCalls=0;
assert.deepEqual(await readFeeds(q,{signal:AbortSignal.abort(),fetchImpl:async()=>{cancelledCalls++}}),[]);
assert.equal(cancelledCalls,0);
console.log("PASS eight public feed adapters, identity, time zones, missing data and failure handling");

const cite=(text,fact)=>supportedQuantities(text,[{facts:[fact]}]);
for(const [claim,fact,expected] of [
    ["12,5 %","12.5%",true],["−12%","12%",false],["+12%","-12%",false],["12%","12",false],
    ["200 км","200 km",true],["200 м","200 km",false],["5 мг","5 g",false],
    ["15 минут","15 seconds",false],["20 евро","$20",false],["50 ГБ","50 MB",false],
    ["12 500","12,500",true],["v1.4.2","v1.4.20",false],["5 млн","5 billion",false]
])assert.equal(cite(claim,fact),expected,claim);
assert.equal(domainMatch("fake.nasa.gov.evil.org","nasa.gov"),false);
assert.equal(domainMatch("science.nasa.gov","nasa.gov"),true);
assert(sourcePlan("Про спутники Марса")[0].domains.includes("science.nasa.gov"));
assert(sourcePlan("Посоветуй билд на гуля в дбд")[0].domains.includes("deadbydaylight.com"));
const fact="Orion model A weighs 100 kg. Orion model B weighs 200 kg.";
const src={url:"https://data.test/report",domain:"data.test",title:"Report",facts:[fact],origin:"page",
    publishedAt:"2018-01-01T00:00:00Z",modifiedAt:new Date().toISOString()};
const paragraph={text:"Orion A весит 100 кг.",ids:[1],spans:["Orion model A weighs 100 kg."]};
const compose=(part,extra={})=>composeSections([part],[src],{requireSpans:true,...extra});
assert.equal(compose(paragraph).reply,"Orion A весит 100 кг. [1]");
assert(!compose({...paragraph,text:"Orion A весит 200 кг."}));
assert(!compose({...paragraph,spans:["Orion model A weighs 200 kg."]}));
assert(!compose({...paragraph,ids:[1,99]}));
assert(!compose({...paragraph,text:"[Ссылка](javascript:void(0))"}));
assert(!compose({...paragraph,text:"Сейчас Orion A весит 100 кг."},{current:true}));
assert.match(compose(paragraph,{current:true}).reply,/Актуальность/);
assert.equal(recentlySupported(src,2),false);
assert.equal(metadata({publishedAt:"2026-02-30"}).publishedAt,undefined);
assert.equal(metadata({modifiedAt:"2999-01-01"}).modifiedAt,undefined);
assert.equal(sortEvidence([{...src,publishedAt:"2999-01-01"}]).length,0);
assert.equal(independentSources([src,{...src,domain:"copy.test"},{...src,domain:"blog.data.test",facts:["Different text"]}]).length,1);
assert.equal(independentSources([src,{...src,domain:"other.test",facts:["Other research"]}]).length,2);
const raw=collectEvidence({candidates:[{groundingMetadata:{groundingChunks:[{web:{uri:src.url}}],groundingSupports:[{groundingChunkIndices:[0],segment:{text:"Guess about Orion"}}]}}]},"Orion");
assert.equal(raw[0].origin,"grounding");
await hydrateEvidence(raw,{browser:{async openUrl(url,options){
    assert.equal(options.useCache,false);
    return {ok:true,url,text:fact.repeat(4),title:"Record",publishedAt:src.publishedAt};
}},query:"latest Orion",current:true,signal,report(){},signals:{}});
assert.equal(raw[0].origin,"page");
assert(!raw[0].facts[0].includes("Guess"));
addEvidence(raw,{url:src.url,origin:"grounding"},"A later guess","Orion");
assert.equal(raw[0].facts.length,1);
console.log("PASS numbers, signs, units, dates, copied articles, source replacement and exact spans");

for(const input of ["Что изменилось за последние сутки?","Які новини сьогодні?","Who won yesterday?","Яка зараз версія Node.js?"]){
    assert(wantsCurrent(input));
    assert((await analyzeSearchNeed(input)).shouldSearch);
}
for(const input of ["Переведи на русский: latest version","Без поиска расскажи новости","Придумай какой-нибудь тост","Не ищи в интернете, объясни как работает фотосинтез"]){
    assert(!(await analyzeSearchNeed(input)).shouldSearch);
}
assert(!wantsVisualImages("Как устроен фотосинтез?"));
assert(!isShoppingSearch("Какая сцена в фильме последняя?"));
assert(wantsVisualImages("Покажи фото Луны"));
assert(isShoppingSearch("Какая цена у нового телефона?"));
for(const [input,place] of [["Погода в Киеве завтра","Киев"],["Погода у Львові","Львів"],["weather in New York today","New York"],["Температура процессора",""],["Прогноз курса валют",""],["Какая погода?",""],["погода в Украине",""]])assert.equal(weatherCity(input),place);
const realFetch=globalThis.fetch;
try{
    let time=new Date().toISOString().slice(0,16);
    globalThis.fetch=async url=>Response.json(url.includes("geocoding")?{results:[{name:"Kyiv",latitude:50,longitude:30}]}:
        {utc_offset_seconds:0,current:{time,temperature_2m:0},daily:{time:["2026-03-01"]}});
    const weather=await fetchLiveWeather("Погода в Киеве");
    assert(weather.source.url.includes("latitude=50"));
    assert(!/undefined|по данным станции|осадков 0%/.test(weather.summary));
    time="2001-01-01T00:00";
    assert.equal(await fetchLiveWeather("Погода в Киеве"),null);
}finally{globalThis.fetch=realFetch;}
console.log("PASS multilingual routing, ambiguous requests, weather location and stale observations");

const base={
    signal,query:q,lang:"ru",signals:{prior:[],correction:false},report(){},
    fetchImpl:async()=>Response.json(nodeRows),service:{generateEvidence(){throw Error("unavailable")}}
};
const answer=await researchEvidence({...base});
assert.match(answer.reply,/Node.js LTS — v12.10.0/);
assert.equal(answer.sources.length,1);
assert.equal(answer.sources[0].domain,"nodejs.org");
const rate=await researchEvidence({...base,query:"Курс доллара НБУ 2026-03-19",fetchImpl:async()=>Response.json(nbu)});
assert.match(rate.reply,/42,55 UAH/);
const {exactLookup}=await import("../services/source-feeds.js");
for(const extra of [" и что нового?"," с примерами"," vs Bun"," для Windows?"," и какая была раньше?"]){
    assert.equal(exactLookup(q+extra,await feed(q,nodeRows)),null);
}
let calls=0;
const verified=await verifyEvidence({...base,query:"Сколько весит Orion A?",subject:{name:"Orion"},
    service:{generateEvidence:async({contents,config})=>{
        calls++;
        const request=JSON.parse(contents);
        assert.equal(request.evidence[0].origin,"page");
        assert.match(request.evidence[0].publishedAt,/2018/);
        assert(config.responseSchema.properties.sections.items.required.includes("spans"));
        return {text:JSON.stringify({sections:[paragraph,{...paragraph,text:"Orion A весит 200 кг."}]})};
    }}},[src]);
assert.equal(verified.reply,"Orion A весит 100 кг. [1]");
assert.equal(calls,1);
assert(!verified.reply.includes("spans"));
console.log("PASS authoritative direct output without model access and isolation of unsupported claims");

const news={appid:381210,feedname:"steam_community_announcements",date:Math.floor(now.getTime()/1000)-3600,url:"https://steamcommunity.com/games/381210/announcements/detail/42",title:"Test patch",contents:"[b]Public test build[/b] — The hypothetical example update is available only in a test environment."};
const feedBody={appnews:{appid:381210,newsitems:[news,{...news,date:news.date+7200},{...news,feedname:"other"},{...news,appid:730}]}};
const articles=await feed("Последний патч ДБД",feedBody);
assert.equal(articles.length,1);
assert.match(articles[0].fact,/Public test build/);
assert.equal(articles[0].origin,"page");
assert.equal((await feed("Патч CS2",feedBody)).length,0);
assert.equal(planFeeds("latest Rust compiler update").length,0);
assert.equal(planFeeds("latest update steam appid 123456")[0].url.includes("appid=123456"),true);
const study={result:{"12345":{uid:"12345",title:"Trial with limitations",pubtype:["Randomized Controlled Trial"]}}};
assert.equal((await feed("PMID: 12345",study)).length,1);
assert.equal((await feed("PMID: 12346",study)).length,0);
console.log("PASS Steam publisher feed, future and foreign articles rejected, PubMed identifiers");

const {extractMetadataFromHtml}=await import("../services/browser-engine.js");
const event='<time datetime="2032-01-01">Upcoming event</time>';
assert(!extractMetadataFromHtml(event).publishedAt);
assert.match(extractMetadataFromHtml(event+'<time itemprop="datePublished" datetime="2025-03-04">Date</time>').publishedAt,/2025-03-04/);
const oldPost=extractMetadataFromHtml('<meta property="article:published_time" content="2021-01-01T12:00:00Z"><meta property="article:modified_time" content="'+new Date().toISOString()+'">');
assert(!recentlySupported({...src,...oldPost},2));
console.log("PASS future events and recent cosmetic changes do not redate an old story");
