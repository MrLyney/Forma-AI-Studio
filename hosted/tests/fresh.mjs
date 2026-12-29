import assert from "node:assert/strict";
import {freshSearch} from "../services/evidence.js";
import {boundedResearch} from "../services/quick-replies.js";
const date=n=>new Date(Date.now()+n*86400000).toISOString().slice(0,10);
const opts={signal:new AbortController().signal,lang:"ru",query:"Какие новости миссии сегодня?",signals:{prior:[],correction:false},report(){}};
const fact="Миссия завершила наблюдения "+date(0)+".";
const fixture=(publishedAt,text=fact)=>({text,candidates:[{groundingMetadata:{
    groundingChunks:[{web:{uri:"https://science.nasa.gov/mission/test",publishedAt}}],
    groundingSupports:[{segment:{text},groundingChunkIndices:[0]}]
}}]});
async function run(result,page,correction=false){
    let searches=0,reads=0,writes=0,cache;
    const answer=await freshSearch({...opts,signals:{prior:[],correction},browser:{async openUrl(url,options){
        reads++;cache=options.useCache;
        return page&&{url,ok:true,text:fact.repeat(5),publishedAt:page};
    }},service:{async generateEvidence({config}){
        if(config.tools){searches++;return result;}
        writes++;
        return {text:JSON.stringify({sections:[{text:fact,ids:[1],spans:[fact]}]})};
    }}});
    assert.equal(searches,1);
    assert.equal(writes,page===date(0)?1:0);
    assert(reads<=1);
    if(reads)assert.equal(cache,false);
    return answer;
}
assert.equal((await run(fixture(date(0)))).reply,fact+" [1]");
assert.equal(await run(fixture(date(-90))),null);
assert.equal(await run(fixture(date(1))),null);
assert.equal(await run(fixture(),date(-90)),null);
assert.equal(await run(fixture(date(0)),undefined,true),null);
assert.equal((await run(fixture(),date(0),true)).sources[0].opened,true);
assert.match((await run(fixture())).reply,/Актуальность/);
assert.equal(await run(fixture(undefined,"Вчера опубликованы результаты "+date(-80))),null);
assert.equal(await run({}),null);
let calls=0;
const result=await freshSearch({...opts,signals:{prior:[]},query:"Какая последняя версия Node.js LTS?",
    fetchImpl:async()=>Response.json([{version:"v12.1.0",date:date(-7),lts:"Fixture"}]),
    service:{generateEvidence(){calls++}}});
assert.equal(calls,0);
assert.match(result.reply,/12\.1\.0/);
let aborted=false;
assert.equal(await boundedResearch({...opts,service:{generateEvidence({config}){
    config.abortSignal.addEventListener("abort",()=>aborted=true);
    return new Promise(()=>{});
}}},freshSearch,20),null);
assert(aborted);
console.log("PASS one search, correction, stale and future dates, live records, cancellation");
