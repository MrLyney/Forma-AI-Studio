(() => {
    const main=document.querySelector(".main");
    const reduced=matchMedia("(prefers-reduced-motion: reduce)");
    if(main && matchMedia("(any-pointer:fine)").matches){
        const glow=document.createElement("div");
        glow.className="cursor-dots";
        glow.setAttribute("aria-hidden","true");
        main.prepend(glow);
        let x=0,y=0,tx=0,ty=0,frame=0,visible=false;
        function paint(){
            const ease=reduced.matches?1:.22;
            x+=(tx-x)*ease;y+=(ty-y)*ease;
            const left=Math.round(x)-168,top=Math.round(y)-168;
            glow.style.transform="translate3d("+left+"px,"+top+"px,0)";
            glow.style.backgroundPosition=(-left%24)+"px "+(-top%24)+"px";
            frame=visible && Math.hypot(tx-x,ty-y)>.45?requestAnimationFrame(paint):0;
        }
        main.addEventListener("pointermove",e=>{
            if(e.pointerType==="touch")return;
            const rect=main.getBoundingClientRect();
            tx=e.clientX-rect.left;ty=e.clientY-rect.top;
            if(!visible){visible=true;x=tx;y=ty;glow.classList.add("lit");}
            if(!frame)frame=requestAnimationFrame(paint);
        },{passive:true});
        const hide=()=>{visible=false;glow.classList.remove("lit");};
        main.addEventListener("pointerleave",hide);
        window.addEventListener("blur",hide);
    }
    const hint=document.createElement("div");
    hint.className="screen-hint";
    hint.setAttribute("role","status");
    document.body.append(hint);
    let timer;
    function notify(on){
        hint.textContent=window.formaT?.(on?"Полный экран":"Оконный режим")||(on?"Полный экран":"Оконный режим");
        const key=document.createElement("kbd");
        key.textContent="F11";hint.append(key);
        hint.classList.add("show");
        clearTimeout(timer);timer=setTimeout(()=>hint.classList.remove("show"),1350);
    }
    let pageFull=false;
    document.addEventListener("fullscreenchange",()=>{
        const on=document.fullscreenElement===document.documentElement;
        if(on!==pageFull){pageFull=on;notify(on);}
    });
    const nativeFull=()=>Math.abs(innerHeight-screen.height)<3 && Math.abs(innerWidth-screen.width)<3;
    let wasFull=nativeFull();
    window.addEventListener("resize",()=>{
        const now=nativeFull();
        if(!document.fullscreenElement&&!pageFull&&now!==wasFull)notify(now);
        wasFull=now;
    });
    document.addEventListener("keydown",e=>{
        if(e.key!=="F11"||e.repeat||e.altKey||e.ctrlKey||e.metaKey||!document.fullscreenEnabled)return;
        if(!document.fullscreenElement&&nativeFull())return;
        e.preventDefault();
        (document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen()).catch(()=>{});
    });
})();
