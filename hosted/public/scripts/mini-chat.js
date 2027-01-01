function draftStore(storage,owner){
    const key=id=>owner()&&id!=="incognito"?"forma:draft:"+encodeURIComponent(owner())+":"+(id||"new"):null;
    return {
        get(id){try{const k=key(id);return k&&storage.getItem(k)||""}catch{return ""}},
        set(id,text){
            const k=key(id);
            if(!k)return;
            try{if(text)storage.setItem(k,text);else storage.removeItem(k)}catch{return false}
        }
    };
}
function miniChat({input,messages,send}){
    const trigger=document.querySelector("#miniChat");
    let win,automatic=false;
    const pip=window.documentPictureInPicture;
    const close=()=>{if(win&&!win.closed)win.close()};
    const tr=s=>window.formaT?.(s)||s;
    const ARROW_SVG='<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 19V5"/><path d="m5 12 7-7 7 7"/></svg>';
    const STOP_SVG='<svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><rect x="2" y="2" width="12" height="12" rx="2.5"/></svg>';
    async function open(auto=false){
        if(!window.formaUser||win&&!win.closed)return;
        if(auto&&(!pip||window.formaIncognito?.isActive()||!document.hidden))return;
        try{
            const w=pip?await pip.requestWindow({width:390,height:515}):window.open("","_blank","popup,width=390,height:515");
            if(!w)throw Error();
            if(!window.formaUser||auto&&!document.hidden){w.close();return}
            win=w;
            automatic=auto;
            const doc=w.document;
            doc.title="Forma";
            doc.documentElement.lang=document.documentElement.lang;
            doc.body.innerHTML='<header class="mini-head"><span class="ag-heading-pill"></span></header><main aria-live="polite"></main><form><textarea rows="1" maxlength="12000"></textarea><button type="submit"></button></form>';
            for(const href of ["/vendor/fontawesome/css/all.min.css","/static/styles/studio.css?v=250","/static/styles/mini.css?v=250"]){
                const link=doc.createElement("link");
                link.rel="stylesheet";link.href=new URL(href,location.href).href;
                doc.head.append(link);
                if(href.includes("mini.css"))link.addEventListener("load",()=>{resizeBox();sync()});
            }
            const headTitle=doc.querySelector(".mini-head .ag-heading-pill"),area=doc.querySelector("main"),box=doc.querySelector("textarea"),btn=doc.querySelector("button");
            box.placeholder=tr("Сообщение");
            box.setAttribute("aria-label",box.placeholder);
            function syncTitle(){
                const rawHeading=document.getElementById("chatHeading")?.textContent?.trim();
                const titleText=window.formaIncognito?.isActive?.()
                    ? tr("Инкогнито (временный чат)")
                    : (rawHeading || tr("Новый диалог"));
                if(headTitle&&headTitle.textContent!==titleText)headTitle.textContent=titleText;
                if(headTitle)headTitle.title=titleText;
            }
            function resizeBox(){
                if(!box.value){
                    box.style.height="";
                    box.style.overflowY="hidden";
                    return;
                }
                box.style.height="auto";
                const scrollH=box.scrollHeight;
                const nextH=Math.max(34,Math.min(106,scrollH));
                box.style.height=nextH+"px";
                box.style.overflowY=scrollH>106?"auto":"hidden";
            }
            function sync(){
                doc.documentElement.dataset.theme=document.documentElement.dataset.theme||"dark";
                syncTitle();
                if(box.value!==input.value)box.value=input.value;
                resizeBox();
                btn.disabled=send.disabled;
                const isStop=send.classList.contains("is-stop");
                if(btn.dataset.stop!==String(isStop)){
                    btn.dataset.stop=String(isStop);
                    btn.innerHTML=isStop?STOP_SVG:ARROW_SVG;
                }
                btn.setAttribute("aria-label",send.title||tr("Отправить"));
            }
            function buildStartView(){
                const frag=doc.createDocumentFragment();
                const hero=document.querySelector(".s71-start")?.cloneNode(true);
                if(hero){
                    frag.append(hero);
                }else{
                    const fallbackHero=doc.createElement("div");
                    fallbackHero.className="s71-start";
                    const star=document.querySelector(".brand-icon svg")?.cloneNode(true);
                    const h1=doc.createElement("h1");
                    const hour=new Date().getHours();
                    const greeting=hour<5?"Доброй ночи":hour<12?"Доброе утро":hour<18?"Добрый день":"Добрый вечер";
                    const user=window.formaUser;
                    h1.textContent=window.formaIncognito?.isActive?.()?tr("Временный чат"):tr(greeting)+(user&&!user.isGuest?", "+user.username.split(" ")[0]:"");
                    if(star)fallbackHero.append(star);
                    fallbackHero.append(h1);
                    frag.append(fallbackHero);
                }
                const actions=doc.createElement("div");
                actions.className="s71-actions";
                for(const [label,icon,prompt] of [["Написать","pen","Помоги написать "],["Разобрать","layer-group","Объясни простыми словами "],["Сравнить","scale-balanced","Сравни "],["Код","code","Помоги с кодом. "]]){
                    const b=doc.createElement("button");
                    b.type="button";b.className="s71-btn";
                    b.title=tr(label);b.setAttribute("aria-label",b.title);
                    const i=doc.createElement("i");i.className="fa-solid fa-"+icon;
                    const s=doc.createElement("span");s.textContent=tr(label);
                    b.append(i,s);
                    b.onclick=()=>{
                        const p=tr(prompt);
                        if(!box.value.startsWith(p)){
                            box.value=p+box.value;
                            input.value=box.value;
                            input.dispatchEvent(new Event("input",{bubbles:true}));
                            sync();
                        }
                        box.focus();
                    };
                    actions.append(b);
                }
                frag.append(actions);
                const chatItems=!window.formaIncognito?.isActive?.()
                    ? [...document.querySelectorAll("#history .chat-item[data-id]")].slice(0,2)
                    : [];
                if(chatItems.length){
                    const recents=doc.createElement("div");
                    recents.className="s71-recent";
                    for(const item of chatItems){
                        const title=item.querySelector(".chat-title")?.textContent||item.title||"";
                        if(!title)continue;
                        const rb=doc.createElement("button");
                        rb.type="button";rb.className="s71-btn";rb.title=title;
                        const i=doc.createElement("i");i.className="fa-solid fa-clock-rotate-left";
                        const s=doc.createElement("span");s.textContent=title;
                        rb.append(i,s);
                        rb.onclick=()=>{item.click();render(true)};
                        recents.append(rb);
                    }
                    if(recents.childElementCount)frag.append(recents);
                }
                return frag;
            }
            function renderTypingRow(row,node){
                node.className="mini-msg assistant is-typing";
                const statusSrc=row.querySelector(".task-status");
                if(row.classList.contains("quiet-turn")){
                    node.querySelector(".task-status")?.remove();
                    delete node.dataset.statusSig;
                }else if(statusSrc){
                    const sig=statusSrc.innerHTML;
                    if(node.dataset.statusSig!==sig){
                        node.dataset.statusSig=sig;
                        const clonedStatus=statusSrc.cloneNode(true);
                        const existingPreview=node.querySelector(".live-response-preview");
                        node.replaceChildren(clonedStatus);
                        if(existingPreview)node.append(existingPreview);
                    }
                }
                const liveEl=row.querySelector(".live-response-preview");
                const liveText=liveEl&&!liveEl.hidden?liveEl.innerText.trim():"";
                let preview=node.querySelector(".live-response-preview");
                if(liveText){
                    if(!preview){
                        preview=doc.createElement("div");
                        preview.className="live-response-preview";
                        node.append(preview);
                    }
                    if(preview.textContent!==liveText)preview.textContent=liveText;
                }else{
                    preview?.remove();
                }
            }
            function render(forceWelcome=false){
                const end=area.scrollHeight-area.scrollTop-area.clientHeight<55;
                const rows=messages.querySelectorAll(".message");
                if(!rows.length){
                    if(forceWelcome||!area.querySelector(".s71-start"))area.replaceChildren(buildStartView());
                    sync();
                    return;
                }
                if(area.querySelector(".s71-start"))area.replaceChildren();
                const changed=area.firstElementChild?.source!==rows[0];
                if(changed)area.replaceChildren();
                rows.forEach((row,i)=>{
                    let node=area.children[i];
                    if(!node){node=doc.createElement("article");area.append(node)}
                    node.source=row;
                    if(row.id==="typing"||row.querySelector(".task-status")){
                        renderTypingRow(row,node);
                        return;
                    }
                    node.className="mini-msg "+(row.classList.contains("user")?"user":"assistant");
                    const content=[...row.querySelectorAll(".message-text")].map(el=>el.innerText).join("\n").trim()||"…";
                    if(node.textContent!==content)node.textContent=content;
                });
                while(area.children.length>rows.length)area.lastChild.remove();
                if(end||changed)area.scrollTop=area.scrollHeight;
                sync();
            }
            box.oninput=()=>{input.value=box.value;input.dispatchEvent(new Event("input",{bubbles:true}));sync()};
            doc.querySelector("form").onsubmit=e=>{e.preventDefault();send.click();sync();box.focus()};
            box.onkeydown=e=>{if(e.key==="Enter"&&!e.shiftKey&&!e.isComposing){e.preventDefault();if(!send.disabled&&!send.classList.contains("is-stop"))btn.click()}};
            const observer=new MutationObserver(()=>render(false));
            observer.observe(messages,{childList:true,subtree:true,characterData:true,attributes:true,attributeFilter:["hidden","class"]});
            observer.observe(send,{attributes:true});
            observer.observe(document.documentElement,{attributeFilter:["data-theme"]});
            const headingEl=document.getElementById("chatHeading");
            const titleObserver=headingEl?new MutationObserver(syncTitle):null;
            titleObserver?.observe(headingEl,{childList:true,characterData:true,subtree:true});
            const refreshIfEmpty=()=>{syncTitle();if(!messages.querySelector(".message"))render(true)};
            for(const ev of ["forma:chats-updated","forma:account-ready","forma:incognito-changed","forma:language-changed"]){
                window.addEventListener(ev,refreshIfEmpty);
            }
            input.addEventListener("input",sync);
            trigger.setAttribute("aria-pressed","true");
            w.addEventListener("pagehide",()=>{
                observer.disconnect();titleObserver?.disconnect();input.removeEventListener("input",sync);
                for(const ev of ["forma:chats-updated","forma:account-ready","forma:incognito-changed","forma:language-changed"]){
                    window.removeEventListener(ev,refreshIfEmpty);
                }
                if(win===w){win=null;trigger.setAttribute("aria-pressed","false")}
            },{once:true});
            render(true);box.focus();
        }catch{if(!auto)showToast("Браузер заблокировал мини-окно. Разрешите всплывающие окна для Forma.")}
    }
    trigger.onclick=()=>win&&!win.closed?close():open();
    if(pip){
        try{navigator.mediaSession?.setActionHandler("enterpictureinpicture",()=>open(document.hidden))}catch{}
        document.addEventListener("visibilitychange",()=>{
            if(!document.hidden&&automatic)close();
            else if(document.hidden&&navigator.userActivation?.isActive)open(true);
        });
    }
    for(const name of ["pagehide","forma:account-logout","forma:account-ready","forma:incognito-changed"])window.addEventListener(name,close);
}
