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
    async function change(f){
        pick.disabled=remove.disabled=true;
        try{
            let avatar="";
            if(f){
                if(f.size>12*1024*1024||!/^image\/(?:jpeg|png|webp|avif)$/.test(f.type))throw Error("Выберите JPG, PNG, WebP или AVIF до 12 МБ.");
                const source=await createImageBitmap(f);
                const canvas=document.createElement("canvas");
                canvas.width=canvas.height=192;
                const side=Math.min(source.width,source.height);
                canvas.getContext("2d").drawImage(source,(source.width-side)/2,(source.height-side)/2,side,side,0,0,192,192);
                source.close();
                avatar=canvas.toDataURL("image/jpeg",.84);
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
        if(!result.needsName)return;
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
    };
})();
