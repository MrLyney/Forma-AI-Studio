import {readResponseBufferLimited,sanitizeUntrustedWebText} from "./security-guard.js";
import {decodeHtmlEntities} from "./browser-engine.js";
export function videoId(raw){
    try{
        const u=new URL(raw);
        if(!/^https?:$/.test(u.protocol))return "";
        const id=u.hostname==="youtu.be"?u.pathname.slice(1):
            /^(?:(?:www|m)\.)?youtube\.com$/.test(u.hostname)?
            (u.pathname==="/watch"?u.searchParams.get("v"):u.pathname.match(/^\/(?:shorts|embed|live)\/([^/]+)/)?.[1]):"";
        return /^[\w-]{11}$/.test(id||"")?id:"";
    }catch{return "";}
}
export function parseCues(raw,q){
    const cues=[];
    const terms=new Set(q.toLowerCase().match(/[\p{L}\d]{4,}/gu)||[]);
    function add(seconds,text){
        if(!Number.isFinite(seconds)||seconds<0||seconds>86400||!text||cues.length>=12000)return;
        const start=Math.floor(seconds);
        const clean=sanitizeUntrustedWebText(decodeHtmlEntities(text.replace(/<[^>]+>/g," ")),300).replace(/\s+/g," ");
        if(!clean||cues.at(-1)?.text===clean)return;
        const score=[...terms].filter(t=>clean.toLowerCase().includes(t)).length;
        cues.push({start,score,text:clean});
    }
    if(raw.trimStart().startsWith("{")){
        for(const item of JSON.parse(raw).events||[])if(item.segs)add(item.tStartMs/1000,item.segs.map(s=>s.utf8).join(""));
    }else for(const m of raw.matchAll(/<(text|p)\s+[^>]*?\b(start|t)="([\d.]+)"[^>]*>([\s\S]*?)<\/\1>/gi))
        add(Number(m[3])/(m[2]==="t"?1000:1),m[4]);
    // Sample the whole timeline and include context around relevant matches.
    const ids=new Set();
    for(let i=0;i<24&&i<cues.length;i++)ids.add(cues.length<=24?i:Math.round(i*(cues.length-1)/23));
    for(const {i} of cues.map((c,i)=>({...c,i})).filter(c=>c.score).sort((a,b)=>b.score-a.score).slice(0,7))
        for(const j of [i-1,i,i+1])if(cues[j])ids.add(j);
    return [...ids].sort((a,b)=>a-b).map(i=>{
        const {start,text}=cues[i];
        return Math.floor(start/60)+":"+String(start%60).padStart(2,"0")+" "+text;
    }).join("\n");
}
export async function captions(tracks,query,signal,fetchImpl=fetch){
    const preferred=/[іїєґ]/iu.test(query)?"uk":/[а-яё]/iu.test(query)?"ru":"en";
    const score=t=>(t.languageCode===preferred?2:0)+(t.kind!=="asr"?1:0);
    for(const t of [...(tracks||[])].sort((a,b)=>score(b)-score(a)).slice(0,2)){
        if(signal.aborted)return "";
        try{
            const url=new URL(t.baseUrl);
            if(url.origin!=="https://www.youtube.com"||url.pathname!=="/api/timedtext"||url.username||url.password)continue;
            const r=await fetchImpl(url.href,{redirect:"error",signal});
            if(!r.ok)continue;
            const cues=parseCues((await readResponseBufferLimited(r,1500000)).toString("utf8"),query.slice(0,400));
            if(cues)return (t.kind==="asr"?"Automatic captions (may contain errors)":"Captions")+" mm:ss\n"+cues;
        }catch{}
    }
    return "";
}
export async function openVideo(raw,query,signal,fetchImpl=fetch){
    const id=videoId(raw);
    if(!id)return null;
    const url="https://www.youtube.com/watch?v="+id;
    const stop=AbortSignal.any([signal,AbortSignal.timeout(4500)]);
    const res=await fetchImpl(url,{signal:stop,redirect:"error"});
    if(!res.ok)return null;
    const html=(await readResponseBufferLimited(res,4000000)).toString("utf8");
    const payload=html.match(/var ytInitialPlayerResponse\s*=\s*(\{[\s\S]+?\});\s*<\/script>/)?.[1];
    if(!payload)return null;
    const p=JSON.parse(payload);
    if(p.videoDetails?.videoId!==id)return null;
    const cues=await captions(p.captions?.playerCaptionsTracklistRenderer?.captionTracks,query,stop,fetchImpl);
    if(!cues)return null;
    return {ok:true,url,domain:"youtube.com",title:sanitizeUntrustedWebText(p.videoDetails.title,160),text:cues,excerpt:cues,hasCaptions:true};
}
