import {canonicalizeSourceUrl,textSimilarity} from "./citation-engine.js";
import {sanitizeUntrustedWebText} from "./security-guard.js";
import {domainMatch} from "./research-policy.js";

const day = 86400000;
export function sourceDate(value){
    if(typeof value!=="string"||!/^\d{4}-\d\d-\d\d(?:T|$)/.test(value))return "";
    const ms=Date.parse(value);
    if(!Number.isFinite(ms)||new Date(value.slice(0,10)).toISOString().slice(0,10)!==value.slice(0,10))return "";
    return new Date(ms).toISOString();
}
export function metadata(source,now=Date.now()){
    const publishedAt=sourceDate(source.publishedAt||source.metadata?.publishedAt);
    const modifiedAt=sourceDate(source.modifiedAt||source.metadata?.modifiedAt);
    // Never interpret a scheduled article or a clock error as the newest report.
    return {
        ...(publishedAt?{publishedAt}:{}),
        ...(modifiedAt&&Date.parse(modifiedAt)<=now&&(!publishedAt||modifiedAt>=publishedAt)?{modifiedAt}:{})
    };
}
export function futureSource(s,now=Date.now()){
    return Date.parse(s.publishedAt)>now;
}

function publisher(domain){
    const parts=domain.split(".");
    const suffix=/(?:^|\.)(?:co\.uk|com\.au|com\.ua|gov\.ua|ac\.uk|edu\.ua|com\.br|co\.jp|com\.cn)$/i.test(domain);
    return parts.slice(suffix?-3:-2).join(".");
}
function duplicate(a,b){
    const left=a.facts.join(" ").toLowerCase().replace(/\s+/g," ").trim();
    const right=b.facts.join(" ").toLowerCase().replace(/\s+/g," ").trim();
    return left===right || (Math.min(left.length,right.length)>140&&textSimilarity(left,right)>=0.85);
}
export function independentSources(list){
    const result=[];
    for(const src of list){
        if(src.community||futureSource(src)||src.origin==="snippet")continue;
        if(!result.some(s=>publisher(src.domain)===publisher(s.domain)||duplicate(src,s)))result.push(src);
    }
    return result;
}
export function sortEvidence(list,plan=[],current=false,now=Date.now()){
    const topics=plan.flatMap(p=>p.domains);
    function score(s){
        const age=now-Date.parse(s.publishedAt);
        const recent=current&&age>=0?(age<2*day?4:age<45*day?2:age>365*day?-3:0):0;
        const relevant=topics.some(d=>domainMatch(s.domain,d))?2:0;
        return (s.origin==="registry"?14:s.origin==="page"?5:s.origin==="snippet"?-4:0)+relevant+recent+(s.component?2:0)-(s.community?9:0);
    }
    return list.filter(s=>!futureSource(s,now)).sort((a,b)=>score(b)-score(a));
}

export function evidencePacket(s,i){
    return {id:i+1,domain:s.domain,title:s.title,origin:s.origin||"snippet",community:Boolean(s.community),
        ...metadata(s),facts:s.facts.join("\n").slice(0,3900)};
}
export function exportSource(s){
    return {url:s.url,domain:s.domain,title:s.title,snippet:s.facts[0].slice(0,300),
        opened:s.origin==="page"||s.origin==="registry",...metadata(s)};
}

const unusable=/captcha|access denied|just a moment|page not found|enable javascript|error 404|robot check|sign in to continue|verify you are human|checking your browser|страница не найдена/i;
function readCandidate(src,opts){
    return opts.browser.openUrl(src.url,{query:[opts.subject?.english,opts.query].filter(Boolean).join(" ").slice(0,450),
        maxExcerptChars:3900,useCache:!opts.current&&!opts.signals.correction&&!opts.correctionHint});
}
export async function hydrateEvidence(list,opts){
    const {signal,report,plan,current,browser}=opts;
    if(!browser?.openUrl||signal.aborted)return;
    const candidates=sortEvidence(list,plan,current).filter(s=>s.origin==="grounding"&&!s.attempted&&!s.community);
    const picks=Array.from(new Set([...independentSources(candidates),...candidates])).slice(0,3);
    if(!picks.length)return;
    report("Читаю страницы и сверяю даты…");
    const results=await Promise.allSettled(picks.map(async src=>{
        src.attempted=true;
        let timer;
        try{
            const page=await Promise.race([readCandidate(src,opts),new Promise(resolve=>{timer=setTimeout(resolve,opts.pageTimeout??5000,null)})]);
            if(signal.aborted||!page?.ok||page.blockedReason||page.status>=400||page.text?.length<110||!page.text||unusable.test(page.title))return;
            const url=canonicalizeSourceUrl(page.finalUrl||page.url||src.url);
            if(!url)return;
            const domain=new URL(url).hostname.replace(/^www\./,"");
            if(/(^|\.)(?:consent\.google\.com|accounts\.google\.com|vertexaisearch\.cloud\.google\.com|youtube\.com|youtu\.be|tiktok\.com|facebook\.com|instagram\.com|x\.com|reddit\.com|quora\.com)$/.test(domain))return;
            const excerpt=sanitizeUntrustedWebText(page.excerpt?.length>100?page.excerpt:page.text,3900);
            if(excerpt.length<100||unusable.test(excerpt.slice(0,100)))return;
            return {url,domain,title:sanitizeUntrustedWebText(page.title||src.title,155),facts:[excerpt],
                origin:"page",community:false,attempted:true,...metadata(page)};
        }finally{clearTimeout(timer);}
    }));
    if(signal.aborted)return;
    for(const [i,item] of results.entries()){
        if(item.status!=="fulfilled"||!item.value)continue;
        const idx=list.indexOf(picks[i]);
        if(idx<0)continue;
        const opened=item.value;
        if(futureSource(opened)||list.some((s,j)=>j!==idx&&s.url===opened.url&&s.origin!=="grounding"))list.splice(idx,1);
        else list[idx]=opened;
    }
}

const normalizeSpan=s=>s.normalize("NFKC").replace(/[\u200B-\u200F]/g,"").replace(/\s+/g," ").trim().toLowerCase();
export function anchoredSources(part,sources){
    // Span offsets from different providers use different encodings. Require a
    // literal excerpt from each cited evidence packet instead of trusting offsets.
    if(!Array.isArray(part.spans)||!Array.isArray(part.ids)||part.ids.length!==part.spans.length||part.ids.length>4)return null;
    const anchored=[];
    for(const [i,id] of part.ids.entries()){
        const src=sources[id-1],span=part.spans[i];
        if(!Number.isInteger(id)||!src||typeof span!=="string"||span.length>900)return null;
        const needle=normalizeSpan(span);
        const packet=normalizeSpan(src.facts.join("\n").slice(0,3900));
        if(needle.length<Math.min(12,packet.length)||!packet.includes(needle))return null;
        anchored.push({...src,facts:[span]});
    }
    return anchored;
}

export function freshnessLimit(q){
    if(/сегодня|сейчас|сутки|за 24|вчера|сьогодні|зараз|вчора|today|yesterday|right now|last 24/iu.test(q))return 2;
    if(/недел|тижд|week/iu.test(q))return 8;
    return 45;
}
export function recentlySupported(src,days,now=Date.now()){
    if(src.origin==="registry")return true;
    if(src.origin==="snippet"||futureSource(src,now))return false;
    const stamp=Date.parse(src.publishedAt||"");
    // A timestamp in page metadata is not proof of the event date. A change
    // to a footer or article template cannot renew the original publication.
    if(Number.isFinite(stamp)&&now-stamp<=days*day)return true;
    if(src.origin!=="page")return false;
    const dates=src.facts.join(" ").match(/\b20\d\d-\d\d-\d\d\b/g)||[];
    return dates.some(d=>{
        const elapsed=now-Date.parse(sourceDate(d));
        return elapsed>=0&&elapsed<=days*day;
    });
}
export function freshnessNote(lang){
    if(lang==="uk")return "Актуальність на момент запиту підтвердити не вдалося. Нижче — дані з доступних джерел.";
    if(lang==="en")return "I couldn’t verify the current status. The available sources establish the following.";
    return "Актуальность на момент запроса подтвердить не удалось. Вот что известно по доступным источникам.";
}
