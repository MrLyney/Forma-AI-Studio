// Direct, bounded reads of named public records. No conversation text or model-
// supplied URLs are sent to these services. A failed lookup is not negative evidence.
import {readResponseBufferLimited,sanitizeUntrustedWebText} from "./security-guard.js";
import {wantsCurrent} from "./research-policy.js";

const providers = new Set(["nodejs.org","registry.npmjs.org","pypi.org","api.github.com",
    "bank.gov.ua","api.worldbank.org","api.crossref.org","openlibrary.org","api.steampowered.com","eutils.ncbi.nlm.nih.gov"]);
const isoDay = d=>d.toISOString().slice(0,10);
const clean = v=>sanitizeUntrustedWebText(String(v??""),200).replace(/<[^>]*>/g,"").trim();
const semver=/^v?\d+\.\d+\.\d+$/;
const packageName=/^[a-z0-9][a-z0-9._-]{0,85}$/i;
const validDay=(s,now)=>/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s))&&isoDay(new Date(s))===s&&s<=isoDay(now);
const byVersion=(a,b)=>{
    const x=a.version.slice(1).split(".").map(Number), y=b.version.slice(1).split(".").map(Number);
    return y[0]-x[0]||y[1]-x[1]||y[2]-x[2];
};
function lookup(url,title,fact,publishedAt="",record=null){
    return {url,title,origin:"registry",fact,publishedAt,record};
}
function nodeRelease(q,now){
    const lts=/\blts\b|долгосрочн|довгостроков/iu.test(q);
    const major=q.match(/\bnode(?:\.js|js)?\s+v?(\d{1,2})(?:\.x)?(?![\d.])/i)?.[1];
    return {variant:[lts,major].join("-"),url:"https://nodejs.org/dist/index.json",decode:data=>{
        if(!Array.isArray(data))return;
        const release=data.filter(r=>semver.test(r?.version)&&validDay(r.date,now)&&
            (!lts||typeof r.lts==="string"&&r.lts)&&(!major||r.version.startsWith("v"+major+"."))).sort(byVersion)[0];
        if(!release)return;
        const {version,date}=release;
        return lookup("https://nodejs.org/dist/index.json","Node.js release index",
            "Node.js highest non-prerelease version"+(major?" in major "+major:"")+(lts?" with LTS designation":"")+
            " as of "+isoDay(now)+": "+version+", released "+date+". LTS label: "+(clean(release.lts)||"none")+". This index does not certify continued support.",date,{label:"Node.js"+(lts?" LTS":""),value:version,date});
    }};
}
function github(slug,now){
    return {url:"https://api.github.com/repos/"+slug+"/releases/latest",decode:r=>{
        if(!r||r.draft!==false||r.prerelease!==false||!r.tag_name||!validDay(r.published_at?.slice(0,10),now))return;
        const link=new URL(r.html_url);
        if(link.origin!=="https://github.com"||!link.pathname.toLowerCase().startsWith("/"+slug.toLowerCase()+"/releases/tag/"))return;
        return lookup(link.href,"GitHub · "+slug,"GitHub release designated latest for "+slug+" at "+isoDay(now)+": "+
            clean(r.tag_name)+", published "+r.published_at.slice(0,10)+". Excludes drafts and prereleases.",r.published_at,{label:slug+" (GitHub)",value:r.tag_name,date:r.published_at.slice(0,10)});
    }};
}
function pythonPackage(name,now){
    const norm=s=>s.toLowerCase().replace(/[-_.]+/g,"-");
    return {url:"https://pypi.org/pypi/"+name+"/json",decode:r=>{
        if(!r?.info||norm(r.info.name)!==norm(name)||r.info.yanked||!r.info.version)return;
        const dates=r.urls.filter(f=>!f.yanked).map(f=>f.upload_time_iso_8601?.slice(0,10)).filter(d=>validDay(d,now)).sort();
        if(!dates.length)return;
        return lookup("https://pypi.org/project/"+name+"/","PyPI · "+name,"PyPI project "+name+
            " shows version "+clean(r.info.version)+" as of "+isoDay(now)+". First available file uploaded "+dates[0]+
            (r.info.requires_python?". Requires Python "+clean(r.info.requires_python):""),dates[0],{label:name+" (PyPI)",value:r.info.version,date:dates[0]});
    }};
}
function npmPackage(name,now){
    return {url:"https://registry.npmjs.org/"+name+"/latest",decode:r=>{
        if(r?.name!==name||!r.version||r.deprecated)return;
        return lookup("https://www.npmjs.com/package/"+name,"npm · "+name,
          "The npm registry latest tag for "+name+" points to "+clean(r.version)+" as of "+isoDay(now)+". Tag is not a publication date.","",{label:name+" (npm latest)",value:r.version});
    }};
}
function centralBank(code,day){
    const compact=day.replaceAll("-","");
    const date=day.split("-").reverse().join(".");
    const url="https://bank.gov.ua/NBU_Exchange/exchange_site?start="+compact+"&end="+compact+"&valcode="+code.toLowerCase()+"&sort=exchangedate&order=desc&json";
    return {url,decode:data=>{
        if(!Array.isArray(data))return;
        const row=data.find(x=>x?.cc===code&&x.exchangedate===date);
        if(!Number.isFinite(row?.rate_per_unit)||row.rate_per_unit<=0)return;
        return lookup(url,"НБУ · "+code+"/UAH · "+day,
            "National Bank of Ukraine (НБУ): official rate effective "+day+" for 1 "+code+" = "+row.rate_per_unit+" UAH. Not a retail buy or sell rate.","",{code,date:day,value:row.rate_per_unit});
    }};
}
const countryCodes=[
    ["UA",/укра[иї]н|\bukraine\b/iu],["US",/сша|\busa\b|united states/iu],
    ["PL",/польш|польщ|\bpoland\b/iu],["DE",/германи|німеччин|\bgermany\b/iu],
    ["GB",/великобритани|великобритані|united kingdom|\buk\b/iu],["FR",/франци|франці|\bfrance\b/iu],
    ["CA",/канад|\bcanada\b/iu],["JP",/япони|японі|\bjapan\b/iu],
    ["IN",/инди[ияю]|інді[яїю]|\bindia\b/iu],["CN",/кита[йяюї]|\bchina\b/iu],
    ["IT",/итали|італі|\bitaly\b/iu],["ES",/испани|іспані|\bspain\b/iu]
];
function worldBank(country,indicator,year,now){
    const url="https://api.worldbank.org/v2/country/"+country+"/indicator/"+indicator+"?format=json&"+(year?"date="+year:"mrnev=1");
    return {url,decode:data=>{
        const row=data?.[1]?.[0];
        if(row?.country?.id!==country||row.indicator?.id!==indicator||!Number.isFinite(row.value)
            ||!/^\d{4}$/.test(row.date)||Number(row.date)>now.getUTCFullYear()||year&&row.date!==year)return;
        return lookup(url,"World Bank · "+clean(row.country.value)+" · "+row.date,
            clean(row.country.value)+" ("+country+"), "+clean(row.indicator.value)+" ["+indicator+"]: "+row.value+
            ". Observation year "+row.date+". "+(year?"":"Latest non-empty observation returned at "+isoDay(now)+". ")+"Not a real-time figure.");
    }};
}
function crossref(doi){
    return {url:"https://api.crossref.org/works/"+doi.split("/").map(encodeURIComponent).join("/"),decode:r=>{
        const work=r?.message;
        if(!work?.title?.[0]||work.DOI?.toLowerCase()!==doi.toLowerCase())return;
        const date=work.published?.["date-parts"]?.[0]?.map(x=>String(x).padStart(2,"0")).join("-")||"unknown";
        const authors=work.author?.slice(0,4).map(a=>clean(a.family||a.name)).join(", ");
        return lookup("https://doi.org/"+doi,"Crossref · "+clean(work.title[0]),
            "DOI "+doi+" — "+clean(work.title[0])+". Publication date: "+date+". Publisher: "+clean(work.publisher)+
            ". Authors (up to 4): "+(authors||"not listed")+". Bibliographic record only; does not establish the findings.");
    }};
}
function book(isbn){
    const url="https://openlibrary.org/api/books?bibkeys=ISBN:"+isbn+"&format=json&jscmd=data";
    return {url,decode:r=>{
        const b=r?.["ISBN:"+isbn];
        if(!b?.title||![...(b.identifiers?.isbn_10||[]),...(b.identifiers?.isbn_13||[])].includes(isbn))return;
        return lookup("https://openlibrary.org/isbn/"+isbn,"Open Library · "+clean(b.title),
            "Edition ISBN "+isbn+": "+clean(b.title)+". Edition publication: "+clean(b.publish_date)+
            ". Authors: "+(b.authors||[]).map(a=>clean(a.name)).join(", ")+". Edition metadata only.");
    }};
}

// Steam news is publisher communication, not proof a build is already live.
// Known IDs are used only for unambiguous names. An explicit AppID works for other games.
const games=[
    [/dead by daylight|(?<!\p{L})(?:дбд|dbd)(?!\p{L})/iu,"381210","Dead by Daylight"],
    [/\bdota\s*2\b|дот[аеуы]\s*2/iu,"570","Dota 2"],
    [/\b(?:cs\s*2|counter[- ]strike 2)\b|кс\s*2(?!\d)/iu,"730","Counter-Strike 2"],
    [/(?:\brust\b|раст[аеу]?).{0,30}(?:facepunch|survival|рейд|вайп|steam)|(?:игр[аыеу]|facepunch|steam).{0,20}\brust\b/iu,"252490","Rust (Facepunch)"]
];
function steamNews(id,name,now){
    const url="https://api.steampowered.com/ISteamNews/GetNewsForApp/v2/?appid="+id+"&count=6&maxlength=3900&feeds=steam_community_announcements";
    return {url,decode:data=>{
        const feed=data?.appnews;
        if(String(feed?.appid)!==id||!Array.isArray(feed.newsitems))return [];
        return feed.newsitems.filter(row=>row?.feedname==="steam_community_announcements"&&
            (!row.appid||String(row.appid)===id)&&Number.isInteger(row.date)&&row.date>0&&row.date*1000<=now.getTime()&&
            typeof row.contents==="string"&&row.contents.length>60&&/^https?:\/\/(?:store\.steampowered\.com|steamcommunity\.com)\//i.test(row.url))
          .sort((a,b)=>b.date-a.date).slice(0,3).map(row=>{
            const date=new Date(row.date*1000).toISOString();
            const body=sanitizeUntrustedWebText(row.contents.replace(/\[img\][\s\S]*?\[\/img\]|\[\/?[a-z][^\]]*\]|<[^>]+>|https?:\/\/\S+/gi," "),3200);
            return {url:row.url.replace(/^http:/,"https:"),title:name+" · "+clean(row.title),origin:"page",publishedAt:date,
                fact:name+" — Steam announcement published "+date.slice(0,10)+": "+clean(row.title)+". "+body};
        });
    }};
}
function pubmed(id){
    return {url:"https://eutils.ncbi.nlm.nih.gov/entrez/eutils/esummary.fcgi?db=pubmed&id="+id+"&retmode=json",decode:r=>{
        const entry=r?.result?.[id];
        if(entry?.uid!==id||!entry.title||entry.error)return;
        const authors=(entry.authors||[]).slice(0,4).map(x=>clean(x.name)).join(", ");
        const type=(entry.pubtype||[]).map(clean).join(", ");
        return lookup("https://pubmed.ncbi.nlm.nih.gov/"+id+"/","PubMed · "+clean(entry.title),
            "PubMed PMID "+id+" — "+clean(entry.title)+". "+clean(entry.fulljournalname)+" "+clean(entry.pubdate)+
            ". Authors: "+authors+". Type: "+type+". Bibliographic metadata only. Do not infer clinical findings or recommendations.");
    }};
}

export function planFeeds(query,now=new Date()){
    const q=String(query||"").slice(0,1600);
    const jobs=[];
    const pmid=q.match(/\bpmid[:\s]+(\d{1,9})(?!\d)/i)?.[1];
    if(pmid)jobs.push(pubmed(pmid));
    if(/патч|обновлени|оновлен|новост|новин|patch|update|changelog|баланс|нерф|баф[фы]?|\bnews\b/iu.test(q)){
        const appId=q.match(/\b(?:steam\s+)?appid[:=\s]+([1-9]\d{0,9})(?!\d)/i)?.[1];
        if(appId&&Number(appId)<=4294967295)jobs.push(steamNews(appId,"Steam App "+appId,now));
        else for(const [pattern,id,name] of games)if(pattern.test(q))jobs.push(steamNews(id,name,now));
    }
    const doi=q.match(/\b10\.\d{4,9}\/[a-z0-9._;()/-]{2,115}/i)?.[0].replace(/[.,;]+$/,"");
    if(doi&&!doi.split("/").some(s=>!s||s==="."||s===".."))jobs.push(crossref(doi));
    const isbn=q.match(/\bisbn(?:-1[03])?[:\s]*([\d-]{9,19}[\dX])/i)?.[1].replaceAll("-","").toUpperCase();
    if(isbn&&[10,13].includes(isbn.length))jobs.push(book(isbn));
    const year=q.match(/\b(?:19|20)\d\d\b/)?.[0];
    const latest=wantsCurrent(q)||/стабил|версі|release|релиз|реліз|верси|\blts\b|\bversion\b/iu.test(q);
    if(latest&&!year&&!/yesterday|вчера|вчора|прошл|предыдущ|попередн|nightly|альфа|бета|\balpha\b|\bbeta\b|preview/iu.test(q)){
        if(/\bnode\.?js\b/i.test(q))jobs.push(nodeRelease(q,now));
        const slug=q.match(/\bgithub[:\s]+([a-z0-9][a-z0-9-]{0,38}\/[a-z0-9][a-z0-9._-]{0,90})/i)?.[1]?.replace(/\.+$/,"");
        if(slug)jobs.push(github(slug,now));
        for(const match of q.matchAll(/\b(pypi|npm)(?:\s+package)?[:\s]+([a-z0-9][a-z0-9_.-]{0,85})(?![\w@/])/gi)){
            const name=match[2].replace(/\.+$/,"");
            if(packageName.test(name)&&!["latest","version","package","for","and","in","is"].includes(name.toLowerCase()))
                jobs.push(match[1].toLowerCase()==="npm"?npmPackage(name.toLowerCase(),now):pythonPackage(name,now));
            if(jobs.length>=3)break;
        }
    }
    if(/нбу|\bnbu\b|гривн|uah|нацбанк/iu.test(q)&&/курс|rate|usd|eur|pln/iu.test(q)&&!/(?:вчера|вчора|завтра|yesterday|tomorrow|недел|тижд|месяц|місяц|минул|прошл|динамік|динамик)/iu.test(q)){
        const kyiv=new Intl.DateTimeFormat("sv-SE",{timeZone:"Europe/Kyiv"}).format(now);
        const day=q.match(/\b\d{4}-\d{2}-\d{2}\b/)?.[0]||(!year&&!/\d[./]\d|январ|феврал|март|апрел|мая|июн|июл|август|сентябр|октябр|ноябр|декабр/iu.test(q)?kyiv:"");
        if(day&&day<=kyiv&&validDay(day,new Date(kyiv)))for(const [code,re] of [["USD",/дол[л]?ар|usd/iu],["EUR",/евро|євро|eur/iu],["PLN",/злот|pln/iu],["GBP",/фунт|gbp/iu]]){
            if(re.test(q))jobs.push(centralBank(code,day));
        }
    }
    const indicator=/ввп|\bgdp\b/iu.test(q)?"NY.GDP.MKTP.CD":/населен|\bpopulation\b/iu.test(q)?"SP.POP.TOTL":"";
    if(indicator&&!/на душу|паритет|ппс|\bppp\b|capita|growth|рост|реальн|щільність|плотность|density/iu.test(q))
        for(const [code,re] of countryCodes)if(re.test(q))jobs.push(worldBank(code,indicator,year,now));
    return jobs.slice(0,3);
}

// Warm-worker cache. Only successfully decoded public registry records.
// Avoid retaining prompts, headers, errors, partial responses or account data.
const caches=new WeakMap();
const ttl=host=>host==="bank.gov.ua"?30_000:host==="api.steampowered.com"?90_000:
    ["api.crossref.org","openlibrary.org","eutils.ncbi.nlm.nih.gov"].includes(host)?3600_000:120_000;
export async function readFeeds(query,{now=new Date(),signal,fetchImpl=fetch,refresh=false}={}){
    let cache=caches.get(fetchImpl);
    if(!cache){cache=new Map();caches.set(fetchImpl,cache);}
    const bypass=refresh||/перепровер|проверь заново|без к[эе]ша|в эту минуту|прямо сейчас|перевір ще|right now|recheck|bypass cache/iu.test(query);
    const results=await Promise.allSettled(planFeeds(query,now).map(async job=>{
        const url=new URL(job.url);
        if(signal?.aborted||url.protocol!=="https:"||!providers.has(url.hostname))return;
        const key=isoDay(now)+"|"+url.href+"|"+(job.variant||"");
        const hit=cache.get(key);
        const at=now.getTime();
        if(!bypass&&hit&&at>=hit.at&&at-hit.at<ttl(url.hostname))return structuredClone(hit.data);
        const deadline=AbortSignal.timeout(4500);
        const res=await fetchImpl(url.href,{redirect:"error",headers:{Accept:"application/json"},
            signal:signal?AbortSignal.any([deadline,signal]):deadline,cache:"no-store"});
        if(!res.ok||signal?.aborted)return;
        const body=await readResponseBufferLimited(res,2000000);
        const data=job.decode(JSON.parse(body.toString("utf8")));
        if(signal?.aborted)return;
        if(data&&(!Array.isArray(data)||data.length)&&JSON.stringify(data).length<16000&&!(cache.get(key)?.at>at)){
            cache.delete(key);
            if(cache.size>=96)cache.delete(cache.keys().next().value);
            cache.set(key,{at,data:structuredClone(data)});
        }
        return data;
    }));
    return results.flatMap(x=>x.status==="fulfilled"&&x.value?x.value:[]);
}

// Only for a standalone lookup that is fully answered by one public record.
// Anything involving analysis, comparisons, or historical context goes to the writer.
export function exactLookup(query,records,lang="ru",now=new Date()){
    if(records.length!==1||!records[0].record||query.length>105)return null;
    const src=records[0];
    const {code,label,value,date}=src.record;
    let reply;
    if(code){
        const extra=query.toLowerCase().replace(/\b\d{4}-\d{2}-\d{2}\b/g,"")
            .replace(/(?<!\p{L})(?:какой|покажи|укажи|каков|який|сегодня|на|сейчас|курс|за|по|гривн[ыуі]|к|до|в|доллар[ау]?|долар[ау]?|евро|євро|злот(?:ый|ого|их)|фунт[а]?|нбу|офіційний|официальный|сьогодні|зараз|nbu|official|exchange|rate|today|usd|eur|gbp|pln|uah|to|for|the|of|what|is)(?!\p{L})/giu,"")
            .replace(/[?.,/!\s-]/g,"");
        if(extra||!Number.isFinite(value)||!/(?:нбу|\bnbu\b)/iu.test(query))return null;
        const intro=lang==="uk"?"Офіційний курс НБУ на":lang==="en"?"Official NBU rate for":"Официальный курс НБУ на";
        const amount=value.toLocaleString(lang==="en"?"en-US":lang==="uk"?"uk-UA":"ru-RU",{maximumFractionDigits:10});
        reply=intro+" "+date+" — 1 "+code+" = "+amount+" UAH.";
    }else{
        if(!label||typeof value!=="string"||!/^v?[0-9][a-z0-9._+-]{0,45}$/i.test(value))return null;
        const stripped=query.replace(/\b(?:PyPI|npm)(?:\s+package)?[:\s]+[a-z0-9._-]+/i,"")
            .replace(/\bgithub[:\s]+[a-z0-9.-]+\/[a-z0-9._-]+/i,"").replace(/\bnode\.?js\b/gi,"");
        const extra=stripped.replace(/(?<!\p{L})(?:какая|какой|каков|яка|який|сейчас|последняя|последний|стабильная|свежая|версия|версія|новая|актуальная|актуальна|последняя|сегодня|на|остання|останній|зараз|релиз|реліз|пакета|у|the|show|what|is|current|latest|release|version|of|for|lts|today)(?!\p{L})/giu,"").replace(/[?.,!\s]/g,"");
        if(extra||!/latest|current|последн|остання|останній|актуальн|сейчас|зараз|сегодня|today/iu.test(query))return null;
        if(/стабильн/iu.test(query)&&!/Node\.js/.test(label))return null;
        const checked=lang==="uk"?"Перевірено":lang==="en"?"Checked":"Проверено";
        const published=lang==="uk"?"Опубліковано":lang==="en"?"Published":"Опубликовано";
        reply=label+" — "+value+". "+(date?published+" "+date+". ":"")+checked+" "+isoDay(now)+" (UTC).";
    }
    return {reply:reply+" [1]",sources:[{url:src.url,domain:new URL(src.url).hostname,title:src.title,
        snippet:src.fact,opened:true,...src.publishedAt?{publishedAt:src.publishedAt}:{}}]};
}
