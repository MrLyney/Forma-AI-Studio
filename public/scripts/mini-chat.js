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
    const ICON_SEARCH='<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/></svg>';
    const ICON_CODE='<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/></svg>';
    const ICON_SPARK='<svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2.5C12.35 7.45 16.55 11.65 21.5 12C16.55 12.35 12.35 16.55 12 21.5C11.65 16.55 7.45 12.35 2.5 12C7.45 11.65 11.65 7.45 12 2.5Z"/></svg>';
    async function open(auto=false){
        if(!window.formaUser||win&&!win.closed)return;
        if(auto&&(!pip||window.formaIncognito?.isActive()||!document.hidden))return;
        try{
            const w=pip?await pip.requestWindow({width:390,height:515}):window.open("","_blank","popup,width=390,height=515");
            if(!w)throw Error();
            if(!window.formaUser||auto&&!document.hidden){w.close();return}
            win=w;
            automatic=auto;
            const doc=w.document;
            doc.title="Forma";
            doc.documentElement.lang=document.documentElement.lang;
            doc.body.innerHTML='<header class="mini-head"><span class="mini-head-dot" aria-hidden="true"></span><span class="mini-head-title"></span></header><main aria-live="polite"></main><form><textarea rows="1" maxlength="12000"></textarea><button type="submit"></button></form>';
            const css=doc.createElement("link");
            css.rel="stylesheet";css.href=new URL("/static/styles/mini.css?v=3",location.href).href;
            doc.head.append(css);
            const headEl=doc.querySelector(".mini-head"),headTitle=doc.querySelector(".mini-head-title"),area=doc.querySelector("main"),box=doc.querySelector("textarea"),btn=doc.querySelector("button");
            box.placeholder=tr("Сообщение");
            box.setAttribute("aria-label",box.placeholder);
            function syncTitle(){
                const rawHeading=document.getElementById("chatHeading")?.textContent?.trim();
                const titleText=window.formaIncognito?.isActive?.()
                    ? tr("Инкогнито (временный чат)")
                    : (rawHeading || tr("Новый диалог"));
                if(headTitle && headTitle.textContent!==titleText) headTitle.textContent=titleText;
                if(headTitle) headTitle.title=titleText;
                if(headEl) headEl.classList.toggle("is-busy",send.classList.contains("is-stop"));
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
            function buildWelcomePreview(){
                const boxEl=doc.createElement("section");
                boxEl.className="mini-welcome";
                const star=document.querySelector(".brand-icon svg")?.cloneNode(true);
                if(star){
                    star.classList.add("mini-star");
                    boxEl.append(star);
                }
                const hour=new Date().getHours();
                const greeting=hour<5?"Доброй ночи":hour<12?"Доброе утро":hour<18?"Добрый день":"Добрый вечер";
                const user=window.formaUser;
                const heading=doc.createElement("h2");
                heading.textContent=window.formaIncognito?.isActive?.()
                    ? tr("Временный чат")
                    : tr(greeting)+(user&&!user.isGuest?", "+user.username.split(" ")[0]:"");
                const sub=doc.createElement("p");
                sub.className="mini-sub";
                sub.textContent=tr("Чем могу помочь?");
                const actions=doc.createElement("div");
                actions.className="mini-actions";
                for(const [label,prompt] of [["Написать","Помоги написать "],["Разобрать","Объясни простыми словами "],["Сравнить","Сравни "],["Код","Помоги с кодом. "]]){
                    const b=doc.createElement("button");
                    b.type="button";
                    b.className="mini-action-btn";
                    b.textContent=tr(label);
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
                boxEl.append(heading,sub,actions);
                const chatItems=!window.formaIncognito?.isActive?.()
                    ? [...document.querySelectorAll("#history .chat-item[data-id]")].slice(0,2)
                    : [];
                if(chatItems.length){
                    const recent=doc.createElement("div");
                    recent.className="mini-recent";
                    for(const item of chatItems){
                        const id=item.dataset.id;
                        const labelText=item.querySelector(".chat-title")?.textContent||item.title||"";
                        if(!id||!labelText)continue;
                        const rb=doc.createElement("button");
                        rb.type="button";
                        rb.className="mini-recent-btn";
                        const sp=doc.createElement("span");
                        sp.textContent=labelText;
                        rb.append(sp);
                        rb.title=labelText;
                        rb.onclick=()=>{item.click();render(true)};
                        recent.append(rb);
                    }
                    if(recent.childElementCount)boxEl.append(recent);
                }
                return boxEl;
            }
            function renderTypingRow(row,node){
                node.className="assistant mini-status-wrap";
                const isSearch=row.classList.contains("thinking-search");
                const isCode=row.classList.contains("thinking-code");
                const kind=isSearch?"search":isCode?"code":"thinking";
                const labelText=row.querySelector(".task-label")?.textContent?.trim()||tr("Думаю…");
                const favSrcs=[...row.querySelectorAll(".ag-search-favicons img")].map(img=>img.getAttribute("src")).filter(Boolean).slice(0,4);
                const favSig=kind+"|"+labelText+"|"+favSrcs.join(",");
                let pill=node.querySelector(".mini-status-pill");
                if(!pill||pill.dataset.sig!==favSig){
                    pill=doc.createElement("div");
                    pill.className="mini-status-pill is-"+kind;
                    pill.dataset.sig=favSig;
                    const iconBox=doc.createElement("span");
                    iconBox.className="mini-status-icon";
                    iconBox.innerHTML=isSearch?ICON_SEARCH:isCode?ICON_CODE:ICON_SPARK;
                    const labelEl=doc.createElement("span");
                    labelEl.className="mini-status-label";
                    labelEl.textContent=labelText;
                    pill.append(iconBox,labelEl);
                    if(isSearch&&favSrcs.length){
                        const strip=doc.createElement("span");
                        strip.className="mini-favicons";
                        favSrcs.forEach((src,idx)=>{
                            const img=doc.createElement("img");
                            img.className="mini-favicon";
                            img.style.setProperty("--i",String(idx));
                            img.alt="";
                            img.referrerPolicy="no-referrer";
                            img.src=src;
                            img.onerror=()=>{img.style.display="none"};
                            strip.append(img);
                        });
                        pill.append(strip);
                    }
                    const trail=doc.createElement("span");
                    trail.className="mini-trail";
                    trail.innerHTML="<i></i><i></i><i></i>";
                    pill.append(trail);
                    const prevPreview=node.querySelector(".mini-live-preview");
                    node.replaceChildren(pill);
                    if(prevPreview)node.append(prevPreview);
                }
                const liveEl=row.querySelector(".live-response-preview");
                const liveText=liveEl&&!liveEl.hidden?liveEl.innerText.trim():"";
                let preview=node.querySelector(".mini-live-preview");
                if(liveText){
                    if(!preview){
                        preview=doc.createElement("div");
                        preview.className="mini-live-preview";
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
                    if(forceWelcome||!area.querySelector(".mini-welcome"))area.replaceChildren(buildWelcomePreview());
                    sync();
                    return;
                }
                area.querySelector(".mini-welcome")?.remove();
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
                    node.className=row.classList.contains("user")?"user":"assistant";
                    const content=[...row.querySelectorAll(".message-text")].map(el=>el.innerText).join("\n").trim()||"…";
                    if(node.textContent!==content)node.textContent=content;
                });
                while(area.children.length>rows.length)area.lastChild.remove();
                if(end||changed)area.scrollTop=area.scrollHeight;
                sync();
            }
            css.addEventListener("load",()=>{resizeBox();sync()});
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
