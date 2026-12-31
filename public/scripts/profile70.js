(()=>{
    const file=document.querySelector("#avatarFile"),pick=document.querySelector("#photoPick"),remove=document.querySelector("#photoDelete");
    function paint(node,user){
        const src=user?.preferences?.avatar;
        node.classList.toggle("has-photo",!!src);
        if(!src){
            node.innerHTML='<i class="fa-solid fa-user"></i>';
            return;
        }
        const img=new Image();
        img.className="forma-photo";img.alt="";img.referrerPolicy="no-referrer";
        img.onerror=()=>paint(node,null);
        img.src=src;node.replaceChildren(img);
    }
    window.formaPhoto={paint,refresh(user){
        document.querySelectorAll(".account-avatar,.message.user .avatar").forEach(el=>paint(el,user));
        remove.hidden=!user?.preferences?.avatar;
    }};
    pick.onclick=()=>file.click();
    function openAvatarCropModal(source){
        const tr=s=>window.formaT?.(s)||s;
        const VIEW=260,OUT=256,DPR=Math.min(2,window.devicePixelRatio||1);
        const dlg=document.createElement("dialog");
        dlg.className="account-dialog forma-crop-dialog";
        dlg.setAttribute("aria-label",tr("Кадрирование иконки"));
        dlg.innerHTML=`
            <section class="account-panel forma-crop-panel">
                <header class="forma-crop-head">
                    <h3>${tr("Настройка иконки")}</h3>
                    <button type="button" class="settings-close forma-crop-x" aria-label="${tr("Отмена")}"><i class="fa-solid fa-xmark"></i></button>
                </header>
                <div class="forma-crop-stage-wrap">
                    <canvas class="forma-crop-canvas" width="${Math.round(VIEW*DPR)}" height="${Math.round(VIEW*DPR)}"></canvas>
                    <div class="forma-crop-mask" aria-hidden="true"></div>
                </div>
                <p class="forma-crop-hint">${tr("Перетащите фото и выберите масштаб")}</p>
                <div class="forma-crop-controls">
                    <i class="fa-solid fa-magnifying-glass-minus" aria-hidden="true"></i>
                    <input type="range" class="forma-crop-zoom" min="1" max="4" step="0.01" value="1" aria-label="${tr("Масштаб")}">
                    <i class="fa-solid fa-magnifying-glass-plus" aria-hidden="true"></i>
                    <button type="button" class="forma-crop-tool-btn forma-crop-rotate" title="${tr("Повернуть на 90°")}" aria-label="${tr("Повернуть на 90°")}"><i class="fa-solid fa-rotate-right"></i></button>
                    <button type="button" class="forma-crop-tool-btn forma-crop-reset" title="${tr("Сбросить положение")}" aria-label="${tr("Сбросить положение")}"><i class="fa-solid fa-arrows-to-dot"></i></button>
                </div>
                <div class="forma-crop-actions">
                    <button type="button" class="settings-action-btn forma-crop-cancel">${tr("Отмена")}</button>
                    <button type="button" class="settings-action-btn account-action-primary forma-crop-save"><i class="fa-solid fa-check"></i><span>${tr("Применить")}</span></button>
                </div>
            </section>`;
        document.body.append(dlg);

        const cv=dlg.querySelector(".forma-crop-canvas");
        const ctx=cv.getContext("2d");
        const zoomInput=dlg.querySelector(".forma-crop-zoom");
        let zoom=1,rotDeg=0,offX=0,offY=0;

        const metricsFor=(size)=>{
            const effW=rotDeg%180===0?source.width:source.height;
            const effH=rotDeg%180===0?source.height:source.width;
            const scale=(size/Math.min(effW,effH))*zoom;
            const maxX=Math.max(0,(effW*scale-size)/2);
            const maxY=Math.max(0,(effH*scale-size)/2);
            return {scale,maxX,maxY};
        };
        const clampOffset=()=>{
            const {maxX,maxY}=metricsFor(VIEW);
            offX=Math.max(-maxX,Math.min(maxX,offX));
            offY=Math.max(-maxY,Math.min(maxY,offY));
        };
        const drawTarget=(targetCtx,size)=>{
            const {scale}=metricsFor(size);
            const ratio=size/VIEW;
            targetCtx.clearRect(0,0,size,size);
            targetCtx.save();
            targetCtx.imageSmoothingEnabled=true;
            targetCtx.imageSmoothingQuality="high";
            targetCtx.translate(size/2+offX*ratio,size/2+offY*ratio);
            targetCtx.rotate((rotDeg*Math.PI)/180);
            targetCtx.scale(scale,scale);
            targetCtx.drawImage(source,-source.width/2,-source.height/2);
            targetCtx.restore();
        };
        const render=()=>{clampOffset();drawTarget(ctx,VIEW*DPR)};

        let dragging=false,lastX=0,lastY=0;
        cv.addEventListener("pointerdown",e=>{
            if(e.button!==0)return;
            dragging=true;lastX=e.clientX;lastY=e.clientY;
            cv.setPointerCapture?.(e.pointerId);
        });
        cv.addEventListener("pointermove",e=>{
            if(!dragging)return;
            offX+=e.clientX-lastX;offY+=e.clientY-lastY;
            lastX=e.clientX;lastY=e.clientY;
            render();
        });
        const stopDrag=()=>{dragging=false};
        cv.addEventListener("pointerup",stopDrag);
        cv.addEventListener("pointercancel",stopDrag);
        cv.addEventListener("wheel",e=>{
            e.preventDefault();
            zoom=Math.max(1,Math.min(4,zoom*(e.deltaY<0?1.09:0.92)));
            zoomInput.value=String(Number(zoom.toFixed(2)));
            render();
        },{passive:false});
        zoomInput.oninput=()=>{zoom=Math.max(1,Math.min(4,Number(zoomInput.value)||1));render()};
        dlg.querySelector(".forma-crop-rotate").onclick=()=>{rotDeg=(rotDeg+90)%360;render()};
        dlg.querySelector(".forma-crop-reset").onclick=()=>{zoom=1;rotDeg=0;offX=0;offY=0;zoomInput.value="1";render()};

        render();
        return new Promise(resolve=>{
            const finish=val=>{dlg.remove();resolve(val)};
            dlg.oncancel=e=>{e.preventDefault();dlg.close();finish(null)};
            dlg.querySelector(".forma-crop-x").onclick=dlg.querySelector(".forma-crop-cancel").onclick=()=>{dlg.close();finish(null)};
            dlg.querySelector(".forma-crop-save").onclick=()=>{
                const out=document.createElement("canvas");
                out.width=out.height=OUT;
                drawTarget(out.getContext("2d"),OUT);
                const dataUrl=out.toDataURL("image/jpeg",.9);
                dlg.close();
                finish(dataUrl);
            };
            dlg.showModal();
        });
    }
    async function change(f){
        pick.disabled=remove.disabled=true;
        try{
            let avatar="";
            if(f){
                if(f.size>12*1024*1024||!/^image\/(?:jpeg|png|webp|avif)$/.test(f.type))throw Error("Выберите JPG, PNG, WebP или AVIF до 12 МБ.");
                const source=await createImageBitmap(f);
                try{
                    avatar=await openAvatarCropModal(source);
                }finally{
                    source.close();
                }
                if(!avatar)return;
            }
            await window.formaUpdatePreferences({avatar});
        }catch(e){showToast(e.message||"Не удалось сохранить фото.")}
        finally{pick.disabled=remove.disabled=false;file.value=""}
    }
    file.onchange=()=>{if(file.files[0])change(file.files[0])};
    remove.onclick=()=>change(null);
})();

(()=>{
    const providers={google:"Google",github:"GitHub",discord:"Discord"};
    const group=document.getElementById("socialButtons");
    async function call(action,data){
        const res=await fetch("/api/auth/social/"+action,data?{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(data)}:{});
        const reply=await res.json();
        if(!res.ok)throw Error(reply.error||"Не удалось войти");
        return reply;
    }
    async function load(){
        const data=await call("providers");
        for(const provider of data.providers){
            if(!Object.hasOwn(providers,provider))continue;
            const button=document.createElement("button");
            button.type="button";
            button.innerHTML='<i class="fa-brands fa-'+provider+'"></i>'+providers[provider];
            button.onclick=async()=>{
                button.disabled=true;
                try{
                    const {url}=await call("start",{provider});
                    sessionStorage.setItem("forma:oauth","1");
                    location.assign(url);
                }catch(e){button.disabled=false;showError(e)}
            };
            group.append(button);
        }
        group.hidden=!group.childElementCount;
    }
    function showError(e){
        const error=document.querySelector("#registerForm[hidden]")?document.querySelector("#loginError"):document.querySelector("#registerError");
        error.textContent=e.message;error.hidden=false;
    }
    window.formaSocial=async()=>{
        load().catch(()=>{});
        const url=new URL(location.href);
        if(sessionStorage.getItem("forma:oauth")!=="1"||!url.searchParams.has("code")&&!url.searchParams.has("error")&&!location.hash.includes("error="))return;
        sessionStorage.removeItem("forma:oauth");
        const code=url.searchParams.get("code");
        history.replaceState(null,"","/");
        if(!code)throw Error("Вход отменён. Выберите способ входа.");
        const result=await call("exchange",{code});
        if(!result.needsName)return result;
        const modal=document.createElement("dialog");
        modal.className="account-dialog";
        modal.innerHTML='<section class="account-panel"><h2>Как вас называть?</h2><form class="account-form"><label>Имя<input required minlength="2" maxlength="40" autocomplete="nickname" autofocus></label><p class="account-error" role="alert"></p><button class="account-submit" type="submit">Продолжить</button><button type="button" class="account-switch-copy">Отмена</button></form></section>';
        document.body.append(modal);
        await new Promise((resolve,reject)=>{
            modal.oncancel=()=>reject(Error("Вход отменён."));
            modal.querySelector('[type="button"]').onclick=()=>{modal.close();reject(Error("Вход отменён."))};
            modal.querySelector("form").onsubmit=async e=>{
                e.preventDefault();
                const btn=modal.querySelector('[type="submit"]');
                btn.disabled=true;
                try{await call("create",{username:modal.querySelector("input").value.trim()});resolve()}
                catch(err){modal.querySelector("p").textContent=err.message;btn.disabled=false}
            };
            modal.showModal();
        }).finally(()=>modal.remove());
        return {created:true};
    };
})();
