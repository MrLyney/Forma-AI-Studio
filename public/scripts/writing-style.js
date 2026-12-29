(() => {
    const norm = s => s.toLowerCase().replace(/ё/g,"е").replace(/\s+/g," ").trim();
    function intent(raw, hasTxt) {
        const s = norm(raw);
        if(!hasTxt && /^(?:как |почему |напиши код|переведи )/u.test(s)) return "";
        if(!hasTxt && /^(?:не (?:пиши|общайся|отвечай) (?:больше )?(?:как я|в моем стиле)|перестань (?:писать|отвечать|общаться) как я)/u.test(s)) return "reset";
        if (hasTxt) {
            if (/^(?:мой стиль|как я|моя манера общения|мій стиль|my style)[.!]?$/u.test(s)) return "learn";
            if (/не (?:копируй|имитируй|запоминай|перенимай|адаптируй|общайся|пиши)|don't (?:copy|learn)/u.test(s)) return "";
            if (/\/style\b|(?:мо[иеяйюм]+|сво[ийею]+|мій|моєму|мойму).{0,24}(?:стил|манер)|(?:(?:стил|манер).{0,16}(?:общени|переписк|спілкуван|письма))|как (?:и )?я(?:\s|$|[.,!?])|как (?:и )?мне свойственно|як я|под меня|like me|my (?:writing |chat )?style/iu.test(s)
                && /\/style|пиш|писа|отвеч|ответ|обща|разговар|говори|науч|обуч|запом|перей|перен|перейм|адапт|копиру|имитир|использ|подстро|примен|стань|спілку|відповід|запам|write|speak|talk|reply|learn|adopt|use|match|mimic/iu.test(s)) return "learn";
            return "";
        }
        if (/^(?:\/style (?:off|reset)|(?:верни(?:сь)?|перейди|сбрось|удали|отключи|забудь|убери|выключи|отмени|перестань|хватит|повернись|скинь|вимкни|забудь|видали).{0,42}(?:стил[ьяюем]* (?:общения|переписки)|мой стиль|стиль$|стиль[.!?]|стилю$|манер|как я|под меня|по умолчанию|дефолт|як я)|(?:общайся|общаться|общал[ась]+|отвечай|отвечал[аи]?|пиши|говори|давай|будь|спілкуйся|відповідай).{0,35}(?:по дефолту|по умолчанию|как (?:обычн[а-я]* )?(?:ии|нейросет)|в (?:стандартном|обычном|дефолтном) стиле|как раньше|за замовчуванням)|(?:reset|forget|disable|remove|stop using).{0,20}(?:style|writing like me)|(?:go back to|use) (?:your )?default style)/iu.test(s.replace(/^(?:(?:теперь|пожалуйста|снова|можешь|хочу чтобы ты|давай теперь)[, ]+)+/u,""))) return "reset";
        if (/^\/style (?:edit|tune) .+|^(?:поправь|уточни|измени|скорректируй|обнови|подправь|измени настройки|adjust|update).{0,25}(?:стил|манер|style).{3,}/iu.test(s)) return "edit";
        if (/^\/style$|^покажи (?:мой |мои |текущий )?(?:стиль общения|профиль стиля|инструкции стиля)[.?!]?$/u.test(s)) return "show";
        return "";
    }

    function parse(text) {
        const groups = new Map();
        const date = /\d{1,4}[./-]\d{1,2}[./-]\d{1,4}(?:,?\s+\d\d?:\d\d(?::\d\d)?(?:\s?[AP]M)?)?/i.source;
        const telegram = new RegExp("^(.{1,64}?),?\\s+\\[("+date+")\\]\\s*(.*)$","i");
        const prefix = new RegExp("^\\[?"+date+"\\]?\\s*(?:[-–—|]\\s*)?","i");
        const lines = text.replace(/^\uFEFF/,"").split(/\r\n?|\n/);
        let author="", pending=false;
        const simpleNames=new Map();
        for(const line of lines) {
            const m=line.match(/^([\p{L}\p{N}_ .-]{1,32}):\s+/u);
            if(m) simpleNames.set(m[1],(simpleNames.get(m[1])||0)+1);
        }
        let tagged=0;
        for(let line of lines){
            let s=line.trim();
            if(!s) continue;
            const tg=s.match(telegram);
            if(tg){author=tg[1].replace(/,$/,"");s=tg[3];pending=!s;}
            else {
                const body=s.replace(prefix,"");
                const pair=body.match(/^([^:|]{1,55})\s*[:|]\s+(.+)$/);
                if(pair && (body!==s || (simpleNames.get(pair[1])||0)>=3)){
                    author=pair[1].trim();s=pair[2];pending=false;
                } else if(!pending){author="";s=body;}
                else pending=false;
            }
            s=s.trim();
            if(!s || /^(?:[-=─_]{3,}|(?:чат|диалог|дата|канал|группа|автор|всего сообщений|отправитель|chat|exported by)\s*[:|].*|[[(<]?(?:стикер|фото(?:графия)?|видео|голосовое сообщение|сообщение удалено|файл|анимация|sticker|photo|video|media omitted|image omitted|voice message|gif|attachment|аудио)(?:\s.*|[\])>])?|https?:\/\/\S+)$/iu.test(s))continue;
            if(author)tagged++;
            if(groups.size>=2000 && !groups.has(author))throw Error("Слишком много авторов. Оставь в TXT только свои сообщения.");
            if(!groups.has(author))groups.set(author,[]);
            groups.get(author).push(s);
        }
        if(!tagged && groups.size===0)throw Error("В файле нет текстовых сообщений.");
        return groups;
    }
    function summarize(lines) {
        const n=lines.length;
        const sizes=lines.map(x=>Array.from(x).length).sort((a,b)=>a-b);
        const counts=lines.map(x=>x.split(/\s+/).length);
        const pct=(list,fn)=>Math.round(list.filter(fn).length*1000/n)/10;
        const freq=new Map(),icons=new Map(),pairs=new Map();
        function count(map,key){map.set(key,(map.get(key)||0)+1);}
        const bins=[[],[],[],[],[]];
        for(const s of lines){
            if(/https?:|www\.|@|(?:\d[\s()\-]*){5}|(?:token|password|пароль|секрет|адрес|ключ api)|[a-z\d_-]{24,}/iu.test(s))continue;
            const words=s.toLowerCase().match(/\p{L}{1,20}/gu)||[];
            for(const w of words)count(freq,w);
            for(let i=1;i<words.length;i++)count(pairs,words[i-1]+" "+words[i]);
            for(const icon of s.match(/:3|<3|:\(|:\)|\){2,}|\p{Extended_Pictographic}/gu)||[])count(icons,icon);
            if(s.length>180)continue;
            const bin=/\?$/.test(s)?0:/(?:<3|:3|:\(|\p{Extended_Pictographic})/u.test(s)?1:words.length<=1?2:words.length<=5?3:4;
            bins[bin].push(s);
        }
        const top=(m,k,min=2)=>[...m].filter(([,v])=>v>=min).sort((a,b)=>b[1]-a[1]).slice(0,k);
        const samples=bins.map(bin=>{
            const unique=[...new Set(bin)],count=Math.min(18,unique.length);
            return Array.from({length:count},(_,i)=>unique[Math.floor(i*unique.length/count)]);
        });
        const stats={messages:n,meanChars:Math.round(sizes.reduce((a,b)=>a+b,0)*10/n)/10,
            medianChars:(sizes[Math.floor((n-1)/2)]+sizes[Math.floor(n/2)])/2,
            percent:{under15:pct(sizes,x=>x<15),oneWord:pct(counts,x=>x===1),upTo3:pct(counts,x=>x<=3),upTo5:pct(counts,x=>x<=5),
                lowercase:pct(lines,x=>/^\p{Ll}/u.test(x)),period:pct(lines,x=>x.endsWith(".")),question:pct(lines,x=>x.endsWith("?")),exclamation:pct(lines,x=>x.endsWith("!")),comma:pct(lines,x=>x.includes(",")),longDash:pct(lines,x=>x.includes("—"))},
            words:top(freq,50),phrases:top(pairs,24,3),emoticons:top(icons,16,1)};
        return {stats,samples:samples.flat()};
    }
    function review(groups) {
        return new Promise(resolve=>{
            const d=document.createElement("dialog");
            d.className="style-review";
            d.innerHTML='<form method="dialog"><h2>Мой стиль общения</h2><label>Чьи сообщения анализировать?<select></select></label><p></p><small>В Gemini уйдут статистика, частые выражения и примеры ниже. Удали личное перед отправкой. В аккаунте сохранятся инструкции, исходный TXT останется на устройстве.</small><details><summary>Статистика и словарь</summary><pre></pre></details><label>Примеры для анализа<textarea rows="7" spellcheck="false"></textarea></label><small>Стиль применяется во всех обычных чатах. Для удаления напиши «сбрось мой стиль».</small><footer><button value="cancel">Отмена</button><button value="ok">Применить во всех чатах</button></footer></form>';
            const q=s=>d.querySelector(s),select=q("select");
            const sorted=[...groups].sort((a,b)=>b[1].length-a[1].length);
            if(sorted.length>1)select.add(new Option("Выбери автора",""));
            sorted.forEach(([name,rows],i)=>select.add(new Option((name||"Строки без подписи")+" · "+rows.length,String(i))));
            let data;
            function change(){
                const rows=select.value===""?[]:sorted[Number(select.value)][1];
                data=rows.length?summarize(rows):null;
                q("button[value=ok]").disabled=rows.length<5;
                q("textarea").value=data?.samples.join("\n")||"";
                q("pre").textContent=data?JSON.stringify(data.stats,null,1):"";
                q("p").textContent=!rows.length?"Выбери только свои сообщения.":rows.length<5?"Нужно хотя бы 5 текстовых сообщений.":rows.length+" сообщений · "+data.stats.percent.upTo3+"% до трёх слов · медиана "+data.stats.medianChars+" симв.";
            }
            select.onchange=change;change();
            d.onclose=()=>{
                const result=d.returnValue==="ok"&&data?{stats:data.stats,samples:q("textarea").value.split("\n").filter(Boolean).slice(0,90).map(s=>s.slice(0,180))}:null;
                d.remove();resolve(result);
            };
            document.body.append(d);d.showModal();
        });
    }
    async function prepare(file) {
        const buf=await file.arrayBuffer();
        const bytes=new Uint8Array(buf);
        let text;
        try {text=new TextDecoder(bytes[0]===255&&bytes[1]===254?"utf-16le":"utf-8",{fatal:true}).decode(buf);}
        catch {text=new TextDecoder("windows-1251").decode(buf);}
        return review(parse(text));
    }
    window.formaStyle={intent,prepare,parse,summarize};
})();
