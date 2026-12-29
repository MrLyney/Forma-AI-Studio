(()=>{
const get=id=>document.getElementById("agCanvas"+id);
const bridge=window.formaCanvasBridge,frame=get("Frame"),pane=get("PreviewPane"),drawer=get("Drawer");
if(!bridge||!frame)return;
const bar=document.createElement("div");bar.className="s71-canvas";
get("Body").prepend(bar);
function control(title,icon,fn){
    const b=document.createElement("button");b.type="button";b.title=title;b.setAttribute("aria-label",title);
    const i=document.createElement("i");i.className="fa-solid fa-"+icon;b.append(i);b.onclick=fn;bar.append(b);return b;
}
const key=target=>"forma:versions:"+[window.formaUser?.id,target.chatId,target.index,target.key].join(":");
function load(target){
    if(!target||target.chatId==="incognito")return [];
    try{
        const data=JSON.parse(localStorage.getItem(key(target))||"[]");
        return data.filter(v=>typeof v.code==="string"&&v.revision<target.revision);
    }catch{return []}
}
function remember(target,code,revision){
    if(target.chatId==="incognito"||typeof code!=="string")return;
    const versions=[{revision,code,date:Date.now()},...load(target)].slice(0,8);
    while(versions.length){
        try{localStorage.setItem(key(target),JSON.stringify(versions));break}catch{versions.pop()}
    }
    if(!versions.length)showToast("Нет места для локальной истории Canvas");
    if(bridge.getState().target===target){endCompare();queueMicrotask(refresh)}
}
function clear(id){
    const prefix="forma:versions:"+window.formaUser?.id+":"+id+":";
    for(const k of Object.keys(localStorage))if(k.startsWith(prefix))localStorage.removeItem(k);
}
window.studioRevisions={remember,clear};
let width=0,compareFrame,slider,selecting=false,change=0;
const stage=document.createElement("div");stage.className="s71-stage";frame.before(stage);stage.append(frame);
function scale(){
    const factor=width?Math.min(1,stage.clientWidth/width):1;
    for(const f of [frame,compareFrame].filter(Boolean)){
        f.style.width=width?width+"px":"100%";f.style.height=(100/factor)+"%";
        f.style.transform="scale("+factor+")";f.style.left=Math.max(0,(stage.clientWidth-width)/2)*(width?1:0)+"px";
    }
}
new ResizeObserver(scale).observe(stage);
const sizes=[["По ширине окна","desktop",0],["Планшет · 768 px","tablet-screen-button",768],["Телефон · 390 px","mobile-screen-button",390]];
const devices=sizes.map(([label,icon,w])=>control(label,icon,()=>{
    width=w;for(const [i,b] of devices.entries())b.setAttribute("aria-pressed",String(sizes[i][2]===width));scale();
}));
function pick(active){
    selecting=active;picker.setAttribute("aria-pressed",String(active));
    frame.contentWindow?.postMessage({type:"forma-pick",enabled:active},"*");
}
const picker=control("Выбрать элемент для ассистента","arrow-pointer",()=>{
    if(window.formaUser?.isGuest)return window.dispatchEvent(new Event("forma:require-account"));
    endCompare();pick(!selecting);
});
frame.addEventListener("load",()=>{if(selecting)pick(true)});
window.addEventListener("message",e=>{
    if(!selecting||e.source!==frame.contentWindow||e.data?.type!=="forma-picked"||typeof e.data.path!=="string"||drawer.hidden)return;
    pick(false);
    if(get("AiPane").hidden)get("AiBtn").click();
    const input=get("AiInput");
    const text=String(e.data.label||"").slice(0,65).replace(/[\r\n]/g," ");
    input.value+="Элемент "+JSON.stringify(text)+" ("+e.data.path.slice(0,350)+"). ";
    input.dispatchEvent(new Event("input",{bubbles:true}));input.focus();
});
const versions=document.createElement("select");versions.title="Последние версии на этом устройстве";versions.setAttribute("aria-label",versions.title);bar.append(versions);
function selected(){return load(bridge.getState().target).find(v=>String(v.revision)===versions.value)}
function endCompare(){
    change++;compareFrame?.remove();compareFrame=null;slider?.remove();slider=null;
    stage.classList.remove("comparing");compare.setAttribute("aria-pressed","false");
}
const compare=control("Сравнить с текущим превью","left-right",async()=>{
    if(compareFrame)return endCompare();
    const prev=selected(),state=bridge.getState();
    if(!prev)return;
    pick(false);
    const seq=++change;
    try{
        const html=buildRunnerDocument(state.language,prev.code);
        const {url}=await api("/api/code/preview",{method:"POST",body:JSON.stringify({html})});
        if(seq!==change||bridge.getState().target!==state.target)return;
        compareFrame=document.createElement("iframe");compareFrame.setAttribute("sandbox","allow-scripts");compareFrame.title="До";compareFrame.src=url;
        slider=document.createElement("input");slider.type="range";slider.value="50";slider.setAttribute("aria-label","Слева до, справа после");
        slider.oninput=()=>stage.style.setProperty("--split",slider.value+"%");
        stage.append(compareFrame,slider);stage.classList.add("comparing");slider.oninput();scale();
        compare.setAttribute("aria-pressed","true");
    }catch(e){showToast(e.message)}
});
const restore=control("Восстановить версию","clock-rotate-left",async()=>{
    const prev=selected(),state=bridge.getState();
    if(!prev||!state.target||get("AiInput").readOnly)return;
    if(!confirm("Восстановить версию "+prev.revision+"? Несохранённые изменения в редакторе будут заменены."))return;
    restore.disabled=true;
    try{
        await bridge.persist(state.target,prev.code);
        if(bridge.getState().target!==state.target)return;
        bridge.setCode(prev.code,{runPreview:true});
        get("TabDiff").hidden=true;
        get("TabCode").click();
    }catch(e){showToast(e.message)}finally{restore.disabled=false}
});
versions.onchange=endCompare;
function refresh(){
    const state=bridge.getState(),rows=load(state.target);
    versions.replaceChildren(...rows.map(r=>new Option("v"+r.revision+" · "+new Date(r.date).toLocaleTimeString([],{hour:"2-digit",minute:"2-digit"}),r.revision)));
    versions.hidden=restore.hidden=!rows.length;
    const web=CANVAS_WEB_LANGS.has(state.language)&&!pane.hidden;
    compare.hidden=!web||!rows.length;
    for(const n of [...devices,picker])n.hidden=!web;
    bar.hidden=!web&&!rows.length;
    if(!web){pick(false);endCompare()}
}
new MutationObserver(refresh).observe(pane,{attributeFilter:["hidden"]});
window.addEventListener("forma:canvas-open",()=>{endCompare();pick(false);devices[0].click();queueMicrotask(refresh)});
window.addEventListener("forma:canvas-close",()=>{endCompare();pick(false)});
})();
