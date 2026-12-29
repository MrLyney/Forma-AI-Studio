(()=>{
"use strict";
const $=s=>document.querySelector(s);
function el(tag,cls,text){
    const n=document.createElement(tag);
    if(cls)n.className=cls;
    if(text!=null)n.textContent=text;
    return n;
}
const t=s=>window.formaT?.(s)||s;
function button(label,icon,fn){
    const n=el("button","s71-btn");n.type="button";
    n.title=t(label);n.setAttribute("aria-label",n.title);
    if(icon)n.append(el("i","fa-solid fa-"+icon));else n.textContent=t(label);
    n.onclick=fn;return n;
}
const wrap=$(".composer-wrap"),composer=$("#composer"),rail=el("nav","s71-rail"),panel=$(".sidebar");
const unread=new Set();
let timer;
function peek(on){
    clearTimeout(timer);
    if(on&&document.body.classList.contains("sidebar-collapsed"))document.body.classList.add("s71-peek");
    else timer=setTimeout(()=>{if(!panel.matches(":hover")&&!panel.contains(document.activeElement))document.body.classList.remove("s71-peek")},210);
}
function reveal(section){
    peek(true);
    $('[data-sidebar-tab="'+section+'"]')?.click();
}
const expand=button("Развернуть панель чатов",null,()=>applySidebarCollapsed(false));
expand.replaceChildren($(".brand-icon svg").cloneNode(true));
const historyBtn=button("Чаты","comments",()=>reveal("chats"));
historyBtn.onpointerenter=()=>reveal("chats");
const account=button("Аккаунт","user",()=>{peek(true);$("#accountMenuButton").click()});
rail.append(expand,button("Новый диалог","plus",()=>$("#newChat").click()),button("Поиск","magnifying-glass",()=>{reveal("chats");$("#sidebarSearchInput").focus()}),historyBtn,button("Файлы","folder-open",()=>reveal("files")),button("Закреплённые","thumbtack",()=>{reveal("chats");historyList.scrollTop=0}),account);
document.body.append(rail);
rail.onpointerleave=panel.onpointerleave=()=>peek(false);
panel.onpointerenter=()=>clearTimeout(timer);
panel.addEventListener("focusout",()=>peek(false));
panel.addEventListener("click",e=>{if(e.target.closest(".chat-item,.new-chat,.sidebar-collapse-btn"))document.body.classList.remove("s71-peek")});
document.addEventListener("pointerdown",e=>{if(!rail.contains(e.target)&&!panel.contains(e.target))document.body.classList.remove("s71-peek")});
document.addEventListener("keydown",e=>{
    if(e.key==="Escape")document.body.classList.remove("s71-peek");
    if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==="k"&&document.body.classList.contains("sidebar-collapsed"))peek(true);
});
const hero=el("div","s71-start"),star=$(".brand-icon svg").cloneNode(true),title=el("h1"),below=el("div","s71-below"),tools=el("div","s71-actions"),recents=el("div","s71-recent");
hero.append(star,title);wrap.prepend(hero);wrap.append(below);below.append(tools,recents);
function landing(){
    const hour=new Date().getHours(),user=window.formaUser;
    const greeting=hour<5?"Доброй ночи":hour<12?"Доброе утро":hour<18?"Добрый день":"Добрый вечер";
    title.textContent=incognitoMode?t("Временный чат"):t(greeting)+(user&&!user.isGuest?", "+user.username.split(" ")[0]:"");
    recents.replaceChildren();
    window.formaPhoto.paint(account,user);
    if(!incognitoMode)for(const chat of [...chats].sort((a,b)=>b.updatedAt-a.updatedAt).slice(0,3)){
        const b=button(chat.title,"clock-rotate-left",()=>openChat(chat.id));
        b.append(el("span","",chat.title));recents.append(b);
    }
}
for(const name of ["forma:chats-updated","forma:profile-updated","forma:incognito-changed","forma:language-changed","forma:account-ready"])window.addEventListener(name,landing);
landing();
for(const [label,icon,prompt] of [["Написать","pen","Помоги написать "],["Разобрать","layer-group","Объясни простыми словами "],["Сравнить","scale-balanced","Сравни "],["Код","code","Помоги с кодом. "]]){
    const b=button(label,icon,()=>{if(!input.value.startsWith(prompt)) {input.setSelectionRange(0,0);insert(prompt)}else input.focus()});
    b.append(el("span","",t(label)));tools.append(b);
}
function insert(text){
    input.setRangeText(text,input.selectionStart,input.selectionEnd,"end");
    input.dispatchEvent(new Event("input",{bubbles:true}));input.focus();
}
const zoom=button("Развернуть редактор","expand",()=>{
    const dlg=el("dialog","s71-editor"),field=el("textarea"),footer=el("div");
    field.maxLength=input.maxLength;field.value=input.value;field.placeholder=input.placeholder;
    const id=activeId,owner=window.formaUser?.id;
    footer.append(button("Отмена",null,()=>dlg.close()),button("Готово",null,()=>{
        if(id===activeId&&owner===window.formaUser?.id){input.value=field.value;input.dispatchEvent(new Event("input"))}
        dlg.close();
    }));
    dlg.append(field,footer);document.body.append(dlg);dlg.onclose=()=>{dlg.remove();input.focus()};dlg.showModal();field.focus();
});
zoom.classList.add("s71-expand");composer.append(zoom);
const links=el("div","s71-links"),pending=el("div","s71-queue");
composer.before(pending,links);
const queue=new Map();
const qkey=()=>activeId||pendingNewChatJob;
function sync(){
    zoom.hidden=input.value.length<220&&!input.value.includes("\n");
    links.replaceChildren();
    const found=[...new Set(input.value.match(/https?:\/\/[^\s<>"']+/gi)||[])].slice(0,2);
    for(let raw of found){
        try{
            raw=raw.replace(/[),.;!?]+$/,"");
            const u=new URL(raw);
            if(u.username||u.password)continue;
            const chip=button("Удалить ссылку","link",()=>{input.value=input.value.replace(raw,"");input.dispatchEvent(new Event("input"));input.focus()});
            chip.append(el("span","",u.hostname.replace(/^www\./,"")),el("i","fa-solid fa-xmark"));links.append(chip);
        }catch{}
    }
    pending.replaceChildren();
    const id=qkey(),value=queue.get(id);
    if(value){
        const restore = () => {
            if(input.value.length+value.length+1>input.maxLength)return showToast("Недостаточно места в поле ввода");
            queue.delete(id);input.value=value+(input.value?"\n"+input.value:"");input.dispatchEvent(new Event("input"));input.focus();
        };
        const label = el("button","s71-queue-edit",t("В очереди")+" · "+value);
        label.type="button";label.title=t("Нажмите, чтобы редактировать");label.onclick=restore;
        pending.append(label,button("Вернуть в поле ввода","rotate-left",restore));
    }else if(isChatGenerating()&&input.value.trim()&&!pendingAttachments.length){
        pending.append(button("В очередь",null,enqueue));
    }
}
function enqueue(){
    const id=qkey(),text=input.value.trim();
    if(!id||!text||!isChatGenerating()||queue.has(id)||pendingAttachments.length)return;
    queue.set(id,text);input.value="";input.dispatchEvent(new Event("input"));
}
function deliver(id){
    if(!queue.has(id)||id!==qkey()||pendingAttachments.length||isChatGenerating())return;
    const text=queue.get(id);queue.delete(id);sync();sendMessage(text);
}
function reset(){queue.clear();unread.clear();sync()}
let previousWelcome=welcome.hidden;
new MutationObserver(()=>{
    if(welcome.hidden&&!previousWelcome&&!matchMedia("(prefers-reduced-motion: reduce)").matches){
        wrap.animate([{transform:"translateY(-"+Math.max(0,(conversation.clientHeight-wrap.offsetHeight)/2)+"px)"},{transform:"translateY(0)"}],{duration:250,easing:"cubic-bezier(.21,.82,.24,1)"});
    }
    previousWelcome=welcome.hidden;
}).observe(welcome,{attributeFilter:["hidden"]});
for(const name of ["forma:account-ready","forma:account-logout"])window.addEventListener(name,reset);
window.addEventListener("forma:incognito-changed",()=>{queue.delete("incognito");sync()});
window.addEventListener("forma:reply-complete",e=>{
    const id=e.detail.chatId;
    if(id!==activeId&&!e.detail.incognito){unread.add(id);historyList.querySelector('[data-id="'+CSS.escape(id)+'"]')?.classList.add("unread71")}
    if(id!==activeId&&queue.has(id)){
        const value=queue.get(id);
        queue.delete(id);drafts.set(id,[drafts.get(id),value].filter(Boolean).join("\n"));
        historyList.querySelector('[data-id="'+CSS.escape(id)+'"]')?.classList.add("has-draft");
    }else setTimeout(()=>deliver(id),0);
});
new MutationObserver(sync).observe(sendButton,{attributeFilter:["class","disabled"]});
input.addEventListener("input",sync);
input.addEventListener("keydown",e=>{
    if(e.key==="ArrowUp"&&!input.value&&!e.isComposing&&!e.ctrlKey&&!e.metaKey&&!e.shiftKey){
        const last=currentChat()?.messages.findLast(m=>m.role==="user");
        if(last?.text){e.preventDefault();insert(last.text.slice(0,input.maxLength))}
    }
});
sync();
const quote=button("Цитировать","quote-right",()=>{
    if(selected.length+input.value.length+6<input.maxLength)insert(selected.split("\n").map(l=>"> "+l).join("\n")+"\n\n");
    else showToast("Слишком длинная цитата");
    quote.hidden=true;
});
let selected="";
quote.onmousedown=e=>e.preventDefault();quote.hidden=true;quote.classList.add("s71-quote");document.body.append(quote);
document.addEventListener("selectionchange",()=>{
    const sel=getSelection();quote.hidden=true;
    if(!sel?.rangeCount||sel.isCollapsed||!messages.contains(sel.anchorNode)||!messages.contains(sel.focusNode))return;
    selected=sel.toString().trim();if(!selected)return;
    const r=sel.getRangeAt(0).getBoundingClientRect();
    quote.style.left=Math.max(6,Math.min(innerWidth-46,r.x+r.width/2-18))+"px";
    quote.style.top=Math.max(5,r.y-39)+"px";quote.hidden=false;
});
conversation.addEventListener("scroll",()=>quote.hidden=true,{passive:true});
function weather(data){
    const group=el("section","s71-weather"),header=el("div"),label=el("strong"),time=el("small"),bars=el("div","s71-bars");
    header.append(el("span","",data.city),label);group.append(header,bars,time);
    const hours=data.hours.filter(h=>Number.isFinite(h.temp)&&typeof h.time==="string").slice(0,24);
    const min=Math.min(...hours.map(h=>h.temp)),max=Math.max(...hours.map(h=>h.temp));
    hours.forEach((hour,i)=>{
        const txt=hour.time.slice(11,16)+" · "+hour.temp+" °C"+(Number.isFinite(hour.rain)?" · "+hour.rain+"% "+t("осадков"):"");
        const b=button(txt,null,()=>select());b.textContent="";
        const bar=el("span");bar.style.height=(18+46*(hour.temp-min)/(max-min||1))+"px";
        b.append(bar,el("small","",i%4===0?hour.time.slice(11,13):""));
        function select(){
            for(const sibling of bars.children)sibling.classList.toggle("chosen",sibling===b);
            label.textContent=txt;time.textContent=hour.time.slice(0,10)+" · "+data.zone+" · Open-Meteo";
        }
        b.onpointerenter=b.onfocus=select;bars.append(b);if(!i)select();
    });
    return group;
}
function media(body){
    for(const link of body.querySelectorAll("a[href]")){
        if(link.closest("table,pre,figure")||link.querySelector("img"))continue;
        let url;
        try{url=new URL(link.href)}catch{continue}
        if(url.protocol!=="https:")continue;
        const music=/^(open\.spotify\.com|music\.apple\.com|music\.youtube\.com|soundcloud\.com)$/.test(url.hostname);
        const map=/^(?:www\.)?openstreetmap\.org$/.test(url.hostname)||url.hostname==="maps.google.com"||url.hostname==="www.google.com"&&url.pathname.startsWith("/maps");
        if(!music&&!map)continue;
        link.classList.add("s71-media");link.prepend(el("i","fa-solid fa-"+(music?"music":"map-location-dot")));
        link.title=(music?t("Открыть трек"):t("Открыть карту"))+" · "+url.hostname;
    }
}
function enhance(body,results){
    media(body);
    if(Array.isArray(results?.weather?.hours)&&results.weather.hours.length)body.prepend(weather(results.weather));
    for(const table of body.querySelectorAll("table")){
        const head=table.tHead?.rows[0],rows=Array.from(table.tBodies[0]?.rows||[]);
        if(!head||rows.length<2||rows.length>30||head.cells.length<2||head.cells.length>9)continue;
        const holder=table.closest(".rich-table-wrap")||table;
        const strip=el("div","s71-switches");
        const cards=el("div","s71-cards");cards.hidden=true;
        const labels=Array.from(head.cells,c=>c.textContent.trim().replace(/CSV$/,"").trim());
        const toggle=button("Карточки","grip",()=>{
            cards.hidden=!cards.hidden;holder.hidden=!cards.hidden;toggle.lastChild.textContent=t(cards.hidden?"Карточки":"Таблица");
            cards.replaceChildren();
            if(cards.hidden)return;
            for(const row of table.tBodies[0].rows){
                const card=el("section"),cells=Array.from(row.cells);
                const heading=el("strong","",cells[0]?.textContent);
                const img=cells[0]?.querySelector("img");
                if(img)heading.prepend(img.cloneNode(true));
                card.append(heading);
                cells.slice(1).forEach((cell,i)=>{
                    const field=el("div");field.append(el("small","",labels[i+1]),el("span","",cell.textContent));card.append(field);
                });cards.append(card);
            }
        });
        toggle.append(el("span","",t("Карточки")));strip.append(toggle);
        if(head.cells.length>=3){
            const diff=button("Только отличия",null,()=>{
                const on=diff.getAttribute("aria-pressed")!=="true";diff.setAttribute("aria-pressed",String(on));
                for(const r of rows)r.hidden=on&&new Set(Array.from(r.cells).slice(1).map(c=>c.textContent.trim())).size===1;
            });
            if(rows.some(r=>new Set(Array.from(r.cells).slice(1).map(c=>c.textContent.trim())).size===1)){
                strip.append(diff);toggle.addEventListener("click",()=>diff.hidden=!cards.hidden);
            }
        }
        holder.before(strip,cards);
    }
}
window.studio71={enhance,enqueue,unread,read(id){
    unread.delete(id);historyList.querySelector('[data-id="'+CSS.escape(id)+'"]')?.classList.remove("unread71");
},adopt(job,id){
    if(queue.has(job)){queue.set(id,queue.get(job));queue.delete(job)}
},settled(job){
    if(queue.has(job)){const text=queue.get(job);queue.delete(job);if(!activeId)insert("\n"+text)}
    sync();
}};
})();

(()=>{
const ui=window.studio71;
const key=()=>scopedStorageKey("forma-order");
ui.order=()=>{try{const ids=JSON.parse(localStorage.getItem(key()));return Array.isArray(ids)?ids:[]}catch{return []}};
const pop=document.createElement("div");
pop.className="s72-pop";pop.hidden=true;document.body.append(pop);
let delayed,dragging;
function hide(){clearTimeout(delayed);pop.hidden=true;pop.replaceChildren()}
function place(x,y){
    pop.hidden=false;
    pop.style.left=Math.max(6,Math.min(x,innerWidth-pop.offsetWidth-8))+"px";
    pop.style.top=Math.max(6,Math.min(y,innerHeight-pop.offsetHeight-8))+"px";
}
document.addEventListener("pointerdown",e=>{if(!pop.contains(e.target))hide()},true);
document.addEventListener("keydown",e=>{if(e.key==="Escape")hide()});
historyList.addEventListener("scroll",hide);
ui.bindRow=(row,chat)=>{
    const item=row.querySelector(".chat-item");
    item.draggable=true;
    item.ondragstart=e=>{hide();dragging=chat;e.dataTransfer.setData("application/x-forma-chat",chat.id);e.dataTransfer.effectAllowed="move"};
    item.ondragend=()=>{dragging=null;document.querySelectorAll(".s72-over").forEach(r=>r.classList.remove("s72-over"))};
    row.ondragover=e=>{
        if(!dragging||dragging===chat||!!dragging.pinned!==!!chat.pinned)return;
        e.preventDefault();row.classList.add("s72-over");
    };
    row.ondragleave=()=>row.classList.remove("s72-over");
    row.ondrop=e=>{
        if(!dragging||dragging===chat||!!dragging.pinned!==!!chat.pinned)return;
        e.preventDefault();
        const ids=[...historyList.querySelectorAll(".chat-item")].map(b=>b.dataset.id);
        const to=ids.indexOf(chat.id),from=ids.indexOf(dragging.id);
        if(to<0||from<0)return;
        ids.splice(from,1);ids.splice(to,0,dragging.id);dragging=null;
        localStorage.setItem(key(),JSON.stringify(ids));renderHistory();
    };
    item.onpointerenter=e=>{
        if(e.pointerType!=="mouse"||dragging||!pop.hidden)return;
        delayed=setTimeout(()=>{
            if(!row.isConnected||!item.matches(":hover"))return;
            const preview=chat.messages?.findLast(m=>m.role==="assistant")?.text;
            if(!preview||innerWidth<800)return;
            pop.dataset.kind="preview";pop.textContent=preview.slice(0,170)+(preview.length>170?"…":"");
            const rect=row.getBoundingClientRect();place(rect.right+22,rect.top);
        },750);
    };
    item.onpointerleave=()=>{clearTimeout(delayed);if(pop.dataset.kind==="preview")hide()};
    row.oncontextmenu=e=>{
        if(window.formaUser?.isGuest)return;
        e.preventDefault();hide();pop.dataset.kind="menu";
        for(const action of row.querySelectorAll(".chat-action")){
            const b=document.createElement("button");b.type="button";b.textContent=action.title;
            b.onclick=()=>{hide();action.click()};pop.append(b);
        }
        place(e.clientX,e.clientY);
    };
};
const removing=new Map();
ui.confirmRemoval=id=>new Promise(resolve=>{
    if(removing.has(id))return resolve(false);
    const toast=document.createElement("div"),undo=document.createElement("button");
    toast.className="s72-remove";toast.textContent="Диалог будет удалён";
    undo.textContent="Отменить";undo.type="button";toast.append(undo);document.body.append(toast);
    const done=ok=>{clearTimeout(timer);toast.remove();removing.delete(id);resolve(ok)};
    const timer=setTimeout(()=>done(true),6000);
    undo.onclick=()=>done(false);removing.set(id,undo);
});
const size=document.getElementById("readingSize"),dense=document.getElementById("readingDense");
function reading(){
    const root=document.documentElement;
    root.classList.toggle("compact72",dense.checked);
    root.classList.toggle("sized72",!!size.value);
    root.style.setProperty("--read-size",size.value+"px");
}
function init(){
    hide();for(const b of removing.values())b.click();
    size.value=localStorage.getItem(scopedStorageKey("readingSize"))||"";
    dense.checked=localStorage.getItem(scopedStorageKey("readingDense"))==="1";reading();
}
size.onchange=dense.onchange=()=>{
    localStorage.setItem(scopedStorageKey("readingSize"),size.value);
    localStorage.setItem(scopedStorageKey("readingDense"),dense.checked?"1":"0");reading();
};
for(const event of ["forma:account-ready","forma:account-logout"])window.addEventListener(event,init);
init();
const icon=document.querySelector('link[rel="icon"]'),normal=icon.href;
const busy="data:image/svg+xml,"+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><circle cx="12" cy="12" r="10" fill="#131313"/><path d="M6 12a6 6 0 0 1 12 0" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round"><animateTransform attributeName="transform" type="rotate" from="0 12 12" to="360 12 12" dur="1s" repeatCount="indefinite"/></path></svg>');
new MutationObserver(()=>{const next=activeGenerations.size||pendingNewChatJob?busy:normal;if(icon.href!==next)icon.href=next}).observe(sendButton,{attributes:true,attributeFilter:["class","disabled"]});
})();
