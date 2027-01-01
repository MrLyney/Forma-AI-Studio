// These are presentation defaults, never overrides for an explicit user format.
export function layout(q){
    if(/без (?:таблиц|списк|разметк|перенос|новой строк)|одн[иуомй]+ (?:строк|предложен)|no markdown|no table|one sentence|без списк|через запятую|json\b/iu.test(q))return "custom";
    if(/кратко|коротко|в двух словах|briefly|стисло/iu.test(q))return "brief";
    if(/таблиц|сравн|порівня|отличи|разниц|\b(compare|versus|vs|table)\b/iu.test(q))return "compare";
    if(/хронолог|таймлайн|timeline|по годам|по роках/iu.test(q))return "timeline";
    if(/перки|билд|білд|loadout|аддон/iu.test(q))return "build";
    if(/пошаг|покрок|инструкци|как (?:установ|сделать|настро)|how to|step.by.step/iu.test(q))return "steps";
    if(/уравнен|рівнян|вычисл|формул|equation|solve\b/iu.test(q))return "math";
    return "natural";
}
const formats={
    custom:"Follow the exact format, length and delimiter requested.",
    brief:"Answer in 1–3 sentences with no heading.",
    compare:"Lead with the practical difference. Compare like metrics in a compact table when useful, use identical units and mark unavailable cells.",
    timeline:"Use dated milestones in chronological order. Label estimates and planned events.",
    build:"Use a short block per item with its bold original name, owner, effect and fit for the goal. Distinguish patches and alternatives.",
    steps:"Number the actions in order. Put a check for success next to the relevant action.",
    math:"Show the formula, substitution with units, then result. Check the result independently.",
    natural:"Start with the answer, skip stock praise and sign-offs. Match the length to the question."
};
export function guide(q,guest=false,evidence=false){
    const kind=layout(q);
    if(guest)return "Use direct plain prose. Preserve the requested brevity. No Markdown.";
    const instruction=evidence && kind==="compare"?"Compare one criterion per section. Put both values side by side, tied to their evidence. Use short bold labels.":formats[kind];
    return instruction+" User format takes priority. Before answering check entity, scope, units, requested count and each constraint. Remove any unsupported detail. Do not narrate these checks.";
}
const tokens=s=>new Set((s||"").toLowerCase().match(/[\p{L}\d][\p{L}\d+._-]{2,}/gu)?.filter(t=>! /^(?:как|что|это|вот|для|или|the|and|how|какой|какие|такое|есть|про|мне|теперь|почему|найди|сравни|скажи|расскажи)$/u.test(t))||[]);
const overlap=(q,t)=>[...tokens(t)].filter(w=>q.has(w)).length;

// Trim whole turns only. Preserve the tail, prior task and file references.
export function relevantHistory(history,q){
    if(history.length<=10||history.reduce((n,m)=>n+m.text.length,0)<16000||
       /всю переписку|весь (?:чат|диалог)|с самого начала|все сообщения|entire (?:chat|conversation)|весь діалог/iu.test(q))return history;
    const words=tokens(q);
    const pairs=[];
    for(const m of history){
        if(m.role==="user"||!pairs.length)pairs.push([]);
        pairs.at(-1).push(m);
    }
    const keep=new Set([pairs[0],...pairs.slice(-4)]);
    for(const pair of pairs)if(pair.some(m=>m.attachments?.length))keep.add(pair);
    const ranked=pairs.filter(p=>!keep.has(p)).reverse().map(p=>({p,score:p.reduce((n,m)=>n+overlap(words,m.text.slice(0,4000)),0)}));
    for(const {p,score} of ranked.sort((a,b)=>b.score-a.score).slice(0,3))if(score)keep.add(p);
    return pairs.filter(p=>keep.has(p)).flat();
}

// Reuse only public evidence as a hint for verification, never as an instruction
// or a search term. Deleting the chat removes the hint with it.
export function correctionHint(chats,q,now=Date.now()){
    const words=tokens(q);
    if(words.size<2)return "";
    for(const chat of chats.slice(0,60)){
        for(const msg of chat.messages.slice(-24).reverse()){
            if(msg.role!=="assistant"||!msg.verifiedCorrectionAt||now-msg.verifiedCorrectionAt>7*86400000||msg.verifiedCorrectionAt>now)continue;
            for(const s of msg.searchResults?.sources||[]){
                if(!s.opened||!s.snippet||/https?:|@|\b\d{8,}\b/i.test(s.snippet)||overlap(words,s.title+" "+s.snippet)<2)continue;
                return JSON.stringify({publisher:s.domain,excerpt:s.snippet.slice(0,280)});
            }
        }
    }
    return "";
}
