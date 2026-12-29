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
    const ARROW_SVG='<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 19V5"/><path d="m5 12 7-7 7 7"/></svg>';
    const STOP_SVG='<svg width="12" height="12" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><rect x="3" y="3" width="10" height="10" rx="2"/></svg>';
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
            doc.body.innerHTML='<main aria-live="polite"></main><form><textarea rows="1" maxlength="12000"></textarea><button type="submit"></button></form>';
            const css=doc.createElement("link");
            css.rel="stylesheet";css.href=new URL("/static/styles/mini.css?v=2",location.href).href;
            doc.head.append(css);
            const area=doc.querySelector("main"),box=doc.querySelector("textarea"),btn=doc.querySelector("button");
            box.placeholder=tr("Сообщение");
            box.setAttribute("aria-label",box.placeholder);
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
                        rb.onclick=()=>{item.click();render()};
                        recent.append(rb);
                    }
                    if(recent.childElementCount)boxEl.append(recent);
                }
                return boxEl;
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
                    node.className=row.classList.contains("user")?"user":"assistant";
                    const content=[...row.querySelectorAll(".message-text")].map(el=>el.innerText).join("\n").trim()||row.querySelector(".task-label")?.textContent||"…";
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
            observer.observe(messages,{childList:true,subtree:true,characterData:true});
            observer.observe(send,{attributes:true});
            observer.observe(document.documentElement,{attributeFilter:["data-theme"]});
            const refreshIfEmpty=()=>{if(!messages.querySelector(".message"))render(true)};
            for(const ev of ["forma:chats-updated","forma:account-ready","forma:incognito-changed","forma:language-changed"]){
                window.addEventListener(ev,refreshIfEmpty);
            }
            input.addEventListener("input",sync);
            trigger.setAttribute("aria-pressed","true");
            w.addEventListener("pagehide",()=>{
                observer.disconnect();input.removeEventListener("input",sync);
                for(const ev of ["forma:chats-updated","forma:account-ready","forma:incognito-changed","forma:language-changed"]){
                    window.removeEventListener(ev,refreshIfEmpty);
                }
                if(win===w){win=null;trigger.setAttribute("aria-pressed","false")}
            },{once:true});
            render();box.focus();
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
