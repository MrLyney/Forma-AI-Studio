import {names,indexUrl} from "./language-index.js";
import {wantsCurrent} from "./research-policy.js";

const topic=/язык\p{L}*\s+програм+ир|мов\p{L}*\s+програмув|programming languages/iu;
const enumerate=/перечисл|назови|перелічи|перерахуй|списк|список|\blist\b|через запятую|через кому|comma.separated/iu;
const reference=/\b(?:them|those|more|most)\b|(?<!\p{L})(?:их|них|їх|них|все|всех|остальные|ще|ещ[её]|большую часть|більшу частину)(?!\p{L})/iu;
const narrow=/преимуществ|плюс[ыа]|минус[ыа]|недостат|особенност|классификац|парадигм|автор|популяр|лучш|топ\s*\d*|рейтинг|изуч|по годам|для |кроме |описа|объясни|созда[лн]|пример[ыа]? кода|только |поясн|сравни|по категориям|на букву|\b(?:popular|best|top|only|for|except|rank|explain|compare)\b/iu;

export function listContext(text,history=[]){
    if(!enumerate.test(text)||!reference.test(text)||text.length>160||topic.test(text))return "";
    const users=history.filter(m=>m.role==="user"&&!m.styleControl);
    for(const m of users.slice(-3).reverse()){
        if(m.attachments?.length||!m.text||m.text.length>900)return "";
        if(enumerate.test(m.text)&&reference.test(m.text)&&!topic.test(m.text)&&m.text.length<70)continue;
        return m.text;
    }
    return "";
}
// Keep simple calculations exact. Ambiguous notation and non-terminating
// fractions go through the usual answer path instead of silently rounding.
function arithmeticReply(q,lang){
    if(q.length>80)return null;
    const raw=q.replace(/^(?:сколько(?: будет)?|посчитай|вычисли|скільки(?: буде)?|обчисли|what is|calculate)\s+/iu,"").replace(/\s*[=?]$/,"");
    const m=raw.match(/^(-?\d{1,12}(?:[.,]\d{1,2})?)\s*([+−*×/÷-]|%\s*(?:от|від|of)\s+)\s*(-?\d{1,12}(?:[.,]\d{1,2})?)$/iu);
    if(!m||/^\d{4}\s*-\s*\d{4}$/.test(raw))return null;
    const cents=n=>{
        const [whole,dec=""]=n.split(/[.,]/);
        return BigInt(whole+dec.padEnd(2,"0"));
    };
    const a=cents(m[1]),b=cents(m[3]),op=m[2][0];
    const scale=1000000n;
    if((op==="/"||op==="÷")&&(!b||a*scale%b))return null;
    const result=op==="+"?(a+b)*10000n:op==="-"||op==="−"?(a-b)*10000n:
        op==="%"?a*b:op==="*"||op==="×"?a*b*100n:a*scale/b;
    const digits=String(result<0n?-result:result).padStart(7,"0");
    const fraction=digits.slice(-6).replace(/0+$/,"");
    return (result<0n?"-":"")+digits.slice(0,-6)+(fraction?(lang==="en"?".":",")+fraction:"");
}
export function instantAnswer(text,history,lang,{regenerate=false,personal=false}={}){
    const q=text.trim();
    if(!regenerate&&!personal&&/^(?:привет|приветик|здравствуй(?:те)?|добрый день|доброе утро|добрый вечер|привіт|вітаю|hello|hi|hey)[.!\s👋🙂]*$/iu.test(q)){
        return {reply:lang==="uk"?"Привіт!":lang==="en"?"Hi!":"Привет!",sources:[]};
    }
    const number=!personal&&!regenerate&&arithmeticReply(q,lang);
    if(number)return {reply:number,sources:[]};
    const previous=listContext(q,history);
    const subject=topic.test(q)?q:previous;
    if(!topic.test(subject)||!enumerate.test(q)||narrow.test(q+" "+subject)||/\d|https?:|[{}]/i.test(q))return null;
    if(previous&&!/^(?:перечисли|назови|перелічи|перерахуй|list|дай список)\s+(?:(?:почти|все|их|них|из|большую|часть|абсолютно|більшу|частину|їх|всі|most|all|of|them)\s*)+[.!?]*$/iu.test(q))return null;
    if(!previous&&!/абсолютно|большую часть|длинн|все |всех |більшу|усі |всі |\ball\b|\bmost\b/iu.test(q))return null;
    const intro=lang==="uk"?"Точна загальна кількість невідома. У цьому зрізі GitHub Linguist мов програмування — ":
        lang==="en"?"There is no verified global total. This snapshot of GitHub Linguist lists this many programming languages: ":
        "Точное число во всём мире неизвестно. В этой версии каталога GitHub Linguist к языкам программирования отнесено ";
    const inline=!/кажд\p{L}* (?:с новой строки|на отдельной строке)|one per line/iu.test(previous+" "+q);
    return {reply:intro+names.length+". [1] "+names.join(inline?", ":"\n"),
        sources:[{url:indexUrl,domain:"github.com",title:"GitHub Linguist · languages.yml",snippet:"type: programming",opened:false}]};
}
export async function boundedResearch(opts,run,ms){
    const controller=new AbortController();
    const signal=AbortSignal.any([opts.signal,controller.signal]);
    let timer;
    const done=new Promise(resolve=>{
        timer=setTimeout(()=>{
            if(opts.status)opts.status.timeout=true;
            controller.abort();
        },ms);
        signal.addEventListener("abort",()=>resolve(null),{once:true});
    });
    const input={...opts,signal,report:message=>{if(!signal.aborted)opts.report(message)}};
    try{
        if(signal.aborted)return null;
        return await Promise.race([run(input),done])||input.partial||null;
    }finally{clearTimeout(timer);controller.abort();}
}
export function noEvidence(query,lang,status={}){
    const failure=status.timeout?"timeout":status.read?"insufficient":status.provider?"upstream":"";
    if(failure){
        const messages={
            timeout:["Поиск не успел завершиться. Попробуйте повторить запрос чуть позже.","Пошук не встиг завершитися. Спробуйте ще раз трохи пізніше.","The search timed out. Please try again shortly."],
            upstream:["Поисковый сервис временно недоступен. Через другие источники проверить ответ не удалось.","Пошуковий сервіс тимчасово недоступний. Через інші джерела перевірити відповідь не вдалося.","The search service is unavailable. I couldn't verify the answer through other sources."],
            insufficient:["Я прочитал найденные страницы, но не смог проверить ответ по их тексту.","Я прочитав знайдені сторінки, але не зміг перевірити відповідь за їхнім текстом.","I read the pages I found but couldn't verify the answer from their content."]
        };
        return {reply:messages[failure][lang==="uk"?1:lang==="en"?2:0],sources:[]};
    }
    const live=wantsCurrent(query);
    const reply=lang==="en"?(live?"I couldn't verify the latest data.":"I couldn't verify this from the available sources."):
      lang==="uk"?(live?"Не вдалося перевірити свіжі дані.":"Доступні джерела не підтверджують відповідь."):
      live?"Не удалось проверить свежие данные.":"В доступных источниках не нашёл подтверждения.";
    return {reply,sources:[]};
}

// Stable, open-ended examples are useful even where no complete inventory exists.
// Never apply this to a live lookup, high-stakes topic, ownership or exact facts.
export function exampleRequest(text,previous=""){
    const q=previous+" "+text;
    if(wantsCurrent(text)||/https?:|источни|джерел|ссылк|найди|проверь|фактчек|подтверд|обновлен|последн|свеж|статистик|\d{4}|медицин|лекарств|здоров|дозир|препарат|смерт|опасн|болезн|заболев|лечени|закон|визн|виз[аы]|налог|экономик|инвест|валют|стоимост|цен[аы]|\b(?:law|medicine|drugs|official|verify|sources|price|stock|health|medical|recent)\b/iu.test(q))return false;
    return /(?:перечисл|назови|приведи примеры|примеры |перелічи|наведи приклади|\blist\b|give examples)/iu.test(text)
      && /(?:жанр|виды |стил[ия]|литератур|музык|спорт|музик|алгоритм|инструмент|язык|мови|хобби|фрукт|овощ|пород|професси|направлени|программирован|programming|languages|genres|hobbies|instruments)/iu.test(q);
}

// Short reference questions can be answered in one grounded pass. Exclude
// anything that requires current records, corrections, or specialist guidance.
export function referenceQuestion(q){
    if(q.length>280||wantsCurrent(q)||/сегодня|нов(ый|ого|ая|ые)|источник|ссылк|проверь|поищи|поиск|актуал|верси|выпуск|релиз|патч|курс |сто[ия]т|погод|онлайн|состав|рейтинг|который час|президент|новост|срок|препарат|симптом|здоров|болезн|лечени|закон|налог|политик|безопасн|инвест|финанс|source|search|price|release|current|stock|medicine|health|law|news|http|\b20[2-9]\d\b/iu.test(q))return false;
    return /^(?:что такое |как работает |почему |из чего |кто (?:открыл|создал|изобр[её]л|написал|основал) |в ч[её]м разница |чем отличается |сколько |назови |что значит |объясни |що таке |як працює |скільки |чому |who (?:wrote|invented|discovered) |what is |how many |how does |why )/iu.test(q);
}
