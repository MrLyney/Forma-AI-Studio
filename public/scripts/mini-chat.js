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
            doc.body.innerHTML='<main aria-live="polite"></main><form><textarea rows="1" maxlength="12000"></textarea><button></button></form>';
            const css=doc.createElement("link");
            css.rel="stylesheet";css.href=new URL("/static/styles/mini.css?v=1",location.href).href;
            doc.head.append(css);
            const area=doc.querySelector("main"),box=doc.querySelector("textarea"),btn=doc.querySelector("button");
            box.placeholder=window.formaT?.("Сообщение")||"Сообщение";
            box.setAttribute("aria-label",box.placeholder);
            function sync(){
                doc.documentElement.dataset.theme=document.documentElement.dataset.theme||"dark";
                if(box.value!==input.value)box.value=input.value;
                box.style.height="auto";box.style.height=Math.min(106,box.scrollHeight)+"px";
                btn.disabled=send.disabled;
                btn.textContent=send.classList.contains("is-stop")?"■":"↑";
                btn.setAttribute("aria-label",send.title);
            }
            function render(){
                const end=area.scrollHeight-area.scrollTop-area.clientHeight<55;
                const rows=messages.querySelectorAll(".message");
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
            box.oninput=()=>{input.value=box.value;input.dispatchEvent(new Event("input",{bubbles:true}));sync()};
            doc.querySelector("form").onsubmit=e=>{e.preventDefault();send.click();sync();box.focus()};
            box.onkeydown=e=>{if(e.key==="Enter"&&!e.shiftKey&&!e.isComposing){e.preventDefault();if(!send.disabled&&!send.classList.contains("is-stop"))btn.click()}};
            const observer=new MutationObserver(render);
            observer.observe(messages,{childList:true,subtree:true,characterData:true});
            observer.observe(send,{attributes:true});
            observer.observe(document.documentElement,{attributeFilter:["data-theme"]});
            input.addEventListener("input",sync);
            trigger.setAttribute("aria-pressed","true");
            w.addEventListener("pagehide",()=>{
                observer.disconnect();input.removeEventListener("input",sync);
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
