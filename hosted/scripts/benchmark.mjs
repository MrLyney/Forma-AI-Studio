// Optional guest benchmark. Only built-in prompts, ephemeral session, no saved chat.
import {performance} from "node:perf_hooks";
import {pathToFileURL} from "node:url";
export async function measure(response,started=performance.now()){
    if(!response.ok)throw Error("HTTP "+response.status);
    let first=null,final,buffer="";
    for await(const chunk of response.body.pipeThrough(new TextDecoderStream())){
        buffer+=chunk;
        const frames=buffer.replaceAll("\r\n","\n").split("\n\n");
        buffer=frames.pop();
        for(const frame of frames){
            const event=frame.match(/^event:\s*(\S+)/m)?.[1];
            const raw=frame.match(/^data: *(.*)$/m)?.[1];
            if(!raw)continue;
            const data=JSON.parse(raw);
            if(event==="error")throw Error("response error");
            if(((event==="chunk"&&data.text?.trim())||(["reply_ready","verified_preview","final"].includes(event)&&data.reply?.trim()))&&first===null)
                first=Math.round(performance.now()-started);
            if(event==="final")final=data;
        }
    }
    if(!final?.reply||first===null)throw Error("missing answer");
    return {firstMs:first,totalMs:Math.round(performance.now()-started),answer:final.reply,sources:final.searchResults?.sources||[]};
}
const probes=[
    ["Привет",/^Привет/i],
    ["15% от 1299",/^194[,.]85$/],
    ["Объясни, что такое кэш, в одном предложении.",/хран|памят|данн/iu],
    ["Какая последняя версия Node.js LTS?",/v?\d+\.\d+\.\d+/,"nodejs.org"],
    ["Какая последняя версия npm react?",/\d+\.\d+\.\d+/,"npmjs.com"],
    ["Сколько спутников у Марса? Укажи источник.",/два|двух|2/u],
    ["Кто такой The Ghoul в Dead by Daylight?",/kaneki|канеки|канэки/i],
    ["Сравни игры Oxide и Rust в двух предложениях.",/^(?=[\s\S]*oxide)(?=[\s\S]*rust)/i]
];
async function run(origin){
    const u=new URL(origin);
    if(u.protocol!=="https:"||u.origin!==origin||u.username||u.password)throw Error("Use an HTTPS site origin");
    const headers={Origin:origin,"Content-Type":"application/json",Accept:"text/event-stream"};
    const session=await fetch(origin+"/api/guest/session",{redirect:"error",signal:AbortSignal.timeout(12000)});
    if(!session.ok||!(await session.json()).guest)throw Error("Guest session unavailable");
    headers.Cookie=session.headers.getSetCookie().map(v=>v.split(";")[0]).join("; ");
    const results=[];
    for(const [message,expected,host] of probes){
        const start=performance.now();
        try{
            const res=await fetch(origin+"/api/chat",{method:"POST",headers,redirect:"error",signal:AbortSignal.timeout(50000),
                body:JSON.stringify({chatId:crypto.randomUUID(),incognito:true,language:"ru",message})});
            const {firstMs,totalMs,answer,sources}=await measure(res,start);
            const matched=expected.test(answer);
            const sourceMatch=host?sources.some(s=>new URL(s.url).hostname.replace(/^www\./,"")===host):null;
            results.push({message,firstMs,totalMs,matched,sourceMatch,sources:sources.length});
        }catch(e){results.push({message,error:e.name});}
    }
    console.log(JSON.stringify(results,null,2));
    if(results.some(r=>!r.matched||r.sourceMatch===false))process.exitCode=1;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)await run(process.argv[2]);
