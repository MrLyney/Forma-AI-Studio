/**
 * Forma AI Studio v2.2.0 — Canvas AI Assistant, Diff View, & Left-Edge Resizer
 */
(() => {
    const drawer = document.getElementById("agCanvasDrawer");
    const resizer = document.getElementById("agCanvasResizer");
    const tabPreview = document.getElementById("agCanvasTabPreview");
    const tabCode = document.getElementById("agCanvasTabCode");
    const tabDiff = document.getElementById("agCanvasTabDiff");
    const diffPane = document.getElementById("agCanvasDiffPane");
    const diffView = document.getElementById("agCanvasDiffView");
    const diffSummary = document.getElementById("agCanvasDiffSummary");
    const diffAcceptBtn = document.getElementById("agCanvasDiffAcceptBtn");
    const diffRevertBtn = document.getElementById("agCanvasDiffRevertBtn");
    const previewPane = document.getElementById("agCanvasPreviewPane");
    const codePane = document.getElementById("agCanvasCodePane");
    const aiBtn = document.getElementById("agCanvasAiBtn");
    const aiCloseBtn = document.getElementById("agCanvasAiClose");
    const aiPane = document.getElementById("agCanvasAiPane");
    const aiMessages = document.getElementById("agCanvasAiMessages");
    const aiForm = document.getElementById("agCanvasAiForm");
    const aiInput = document.getElementById("agCanvasAiInput");
    const aiSend = document.getElementById("agCanvasAiSend");
    if (!drawer) return;

    const tr = (s) => (typeof window.formaT === "function" ? window.formaT(s) : s);
    const CANVAS_WIDTH_KEY = "forma_canvas_width";
    const MIN_CANVAS_W = 420;
    const DEFAULT_CANVAS_W = 640;

    let pendingBeforeCode = "";
    let pendingAfterCode = "";
    let canvasHistory = [];
    let aiBusy = false;

    function clampWidth(raw) {
        const sidebarCollapsed = document.body.classList.contains("sidebar-collapsed");
        const sidebarW = sidebarCollapsed ? 0 : (parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--ag-sidebar-w")) || 272);
        const maxAvail = Math.max(MIN_CANVAS_W + 60, window.innerWidth - sidebarW - 280);
        const maxW = Math.min(Math.floor(window.innerWidth * 0.85), maxAvail);
        return Math.max(MIN_CANVAS_W, Math.min(maxW, Math.round(Number(raw) || DEFAULT_CANVAS_W)));
    }

    function applyCanvasWidth(w, save = true) {
        const clamped = clampWidth(w);
        document.documentElement.style.setProperty("--ag-canvas-w", `${clamped}px`);
        if (save) {
            try { localStorage.setItem(CANVAS_WIDTH_KEY, String(clamped)); } catch {}
        }
    }

    try {
        const saved = localStorage.getItem(CANVAS_WIDTH_KEY);
        if (saved) applyCanvasWidth(saved, false);
    } catch {}

    window.addEventListener("resize", () => {
        if (document.body.classList.contains("canvas-drawer-open")) {
            const cur = parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--ag-canvas-w")) || DEFAULT_CANVAS_W;
            applyCanvasWidth(cur, false);
        }
    });

    // Left-edge drag resize for Canvas drawer (mirrors main sidebar resizer)
    if (resizer) {
        let startX = 0;
        let startW = DEFAULT_CANVAS_W;
        const onMove = (e) => {
            const delta = startX - e.clientX;
            applyCanvasWidth(startW + delta, false);
        };
        const onUp = (e) => {
            document.body.classList.remove("is-resizing-canvas");
            window.removeEventListener("pointermove", onMove);
            window.removeEventListener("pointerup", onUp);
            window.removeEventListener("pointercancel", onUp);
            applyCanvasWidth(startW + (startX - e.clientX), true);
        };
        resizer.addEventListener("pointerdown", (e) => {
            if (e.button !== 0) return;
            e.preventDefault();
            startX = e.clientX;
            startW = drawer.getBoundingClientRect().width || DEFAULT_CANVAS_W;
            document.body.classList.add("is-resizing-canvas");
            window.addEventListener("pointermove", onMove);
            window.addEventListener("pointerup", onUp);
            window.addEventListener("pointercancel", onUp);
        });
        resizer.addEventListener("dblclick", () => applyCanvasWidth(DEFAULT_CANVAS_W, true));
    }

    function setAiPaneOpen(open) {
        if (!aiPane) return;
        aiPane.hidden = !open;
        aiBtn?.classList.toggle("is-active", open);
        aiBtn?.setAttribute("aria-pressed", String(open));
        if (open) {
            const curW = drawer.getBoundingClientRect().width || DEFAULT_CANVAS_W;
            if (curW < 760) applyCanvasWidth(Math.min(940, window.innerWidth - 300), false);
            aiInput?.focus();
        }
    }

    aiBtn?.addEventListener("click", () => {
        if (window.formaUser?.isGuest) {
            window.formaShowToast?.("Ассистент Canvas доступен после входа в аккаунт.");
            window.dispatchEvent(new CustomEvent("forma:require-account"));
            return;
        }
        setAiPaneOpen(Boolean(aiPane?.hidden));
    });

    aiCloseBtn?.addEventListener("click", () => setAiPaneOpen(false));

    function formatSingleLineCode(str) {
        const clean = String(str || "").replace(/\r\n/g, "\n");
        const lines = clean.split("\n");
        if (lines.length <= 3 && clean.length > 180) {
            return clean
                .replace(/>\s*</g, ">\n<")
                .replace(/;\s*(?=[a-zA-Z-]+\s*:)/g, ";\n  ")
                .replace(/\{\s*/g, " {\n  ")
                .replace(/\s*\}\s*/g, "\n}\n");
        }
        return clean;
    }

    function computeLineDiff(beforeStr, afterStr) {
        const a = formatSingleLineCode(beforeStr).split("\n");
        const b = formatSingleLineCode(afterStr).split("\n");
        let start = 0;
        while (start < a.length && start < b.length && a[start].trimEnd() === b[start].trimEnd()) {
            start++;
        }
        let aEnd = a.length - 1;
        let bEnd = b.length - 1;
        while (aEnd >= start && bEnd >= start && a[aEnd].trimEnd() === b[bEnd].trimEnd()) {
            aEnd--;
            bEnd--;
        }
        const midA = a.slice(start, aEnd + 1);
        const midB = b.slice(start, bEnd + 1);
        const maxMid = 650;
        const n = Math.min(midA.length, maxMid);
        const m = Math.min(midB.length, maxMid);
        const dp = Array.from({ length: n + 1 }, () => new Uint32Array(m + 1));
        for (let i = n - 1; i >= 0; i--) {
            for (let j = m - 1; j >= 0; j--) {
                dp[i][j] = midA[i].trimEnd() === midB[j].trimEnd()
                    ? 1 + dp[i + 1][j + 1]
                    : Math.max(dp[i + 1][j], dp[i][j + 1]);
            }
        }
        const ops = [];
        for (let k = 0; k < start; k++) ops.push({ type: "same", text: a[k] });
        let i = 0;
        let j = 0;
        while (i < n && j < m) {
            if (midA[i].trimEnd() === midB[j].trimEnd()) {
                ops.push({ type: "same", text: midB[j] });
                i++;
                j++;
            } else if (dp[i + 1][j] >= dp[i][j + 1]) {
                ops.push({ type: "del", text: midA[i++] });
            } else {
                ops.push({ type: "add", text: midB[j++] });
            }
        }
        while (i < midA.length) ops.push({ type: "del", text: midA[i++] });
        while (j < midB.length) ops.push({ type: "add", text: midB[j++] });
        for (let k = aEnd + 1; k < a.length; k++) ops.push({ type: "same", text: a[k] });
        return ops;
    }

    function appendDiffRow(container, op) {
        const row = document.createElement("div");
        row.className = "diff-line" + (op.type === "add" ? " is-add" : op.type === "del" ? " is-del" : "");
        const sign = document.createElement("span");
        sign.className = "diff-sign";
        sign.textContent = op.type === "add" ? "+" : op.type === "del" ? "-" : " ";
        const txt = document.createElement("span");
        txt.textContent = op.text || " ";
        row.append(sign, txt);
        container.appendChild(row);
    }

    function showDiffView(beforeCode, afterCode) {
        pendingBeforeCode = String(beforeCode || "");
        pendingAfterCode = String(afterCode || "");
        const ops = computeLineDiff(pendingBeforeCode, pendingAfterCode);
        const added = ops.filter((o) => o.type === "add").length;
        const removed = ops.filter((o) => o.type === "del").length;
        if (diffSummary) diffSummary.textContent = `+${added} / -${removed}`;
        if (diffView) {
            diffView.replaceChildren();
            // Render interleaved hunks cleanly: keep <= 3 context lines around changes and collapse long unchanged blocks
            const CONTEXT = 3;
            const changedIndices = [];
            ops.forEach((op, idx) => { if (op.type !== "same") changedIndices.push(idx); });
            if (!changedIndices.length) {
                ops.slice(0, 20).forEach((op) => appendDiffRow(diffView, op));
            } else {
                const visible = new Uint8Array(ops.length);
                for (const ci of changedIndices) {
                    const from = Math.max(0, ci - CONTEXT);
                    const to = Math.min(ops.length - 1, ci + CONTEXT);
                    for (let idx = from; idx <= to; idx++) visible[idx] = 1;
                }
                let idx = 0;
                while (idx < ops.length) {
                    if (visible[idx]) {
                        appendDiffRow(diffView, ops[idx]);
                        idx++;
                    } else {
                        let skipCount = 0;
                        while (idx < ops.length && !visible[idx]) {
                            skipCount++;
                            idx++;
                        }
                        if (skipCount === 1) {
                            appendDiffRow(diffView, ops[idx - 1]);
                        } else {
                            const sep = document.createElement("div");
                            sep.className = "diff-hunk-sep";
                            sep.textContent = `··· ${skipCount} ${tr("строк без изменений")} ···`;
                            diffView.appendChild(sep);
                        }
                    }
                }
            }
        }
        if (tabDiff) tabDiff.hidden = false;
        if (previewPane) previewPane.hidden = true;
        if (codePane) codePane.hidden = true;
        if (diffPane) diffPane.hidden = false;
        tabPreview?.classList.remove("is-active");
        tabCode?.classList.remove("is-active");
        tabDiff?.classList.add("is-active");
    }

    function hideDiffTabAndShow(target = "preview") {
        if (diffPane) diffPane.hidden = true;
        if (tabDiff) tabDiff.classList.remove("is-active");
        if (target === "code") tabCode?.click();
        else tabPreview?.click();
    }

    tabDiff?.addEventListener("click", () => {
        if (!diffPane) return;
        if (previewPane) previewPane.hidden = true;
        if (codePane) codePane.hidden = true;
        diffPane.hidden = false;
        tabPreview?.classList.remove("is-active");
        tabCode?.classList.remove("is-active");
        tabDiff.classList.add("is-active");
    });

    tabPreview?.addEventListener("click", () => { if (diffPane) diffPane.hidden = true; tabDiff?.classList.remove("is-active"); });
    tabCode?.addEventListener("click", () => { if (diffPane) diffPane.hidden = true; tabDiff?.classList.remove("is-active"); });

    const saveLabel = document.getElementById("canvasSaveLabel");
    const bridge = window.formaCanvasBridge;
    let saving = false;
    window.addEventListener("forma:canvas-open", () => {
        pendingBeforeCode = pendingAfterCode = "";
        canvasHistory = [];
        aiMessages?.replaceChildren();
        if (tabDiff) tabDiff.hidden = true;
        if (diffPane) diffPane.hidden = true;
        tabDiff?.classList.remove("is-active");
    });
    async function savePatch(target,code) {
        saving = true;
        if (diffRevertBtn) diffRevertBtn.disabled = true;
        if (diffAcceptBtn) diffAcceptBtn.disabled = true;
        if (bridge.getState().target===target) saveLabel.textContent="Сохраняю…";
        try {
            await bridge.persist(target,code);
            return true;
        } catch (err) {
            if (bridge.getState().target===target) saveLabel.textContent="Не сохранено";
            window.formaShowToast?.(err.message || "Ошибка сохранения Canvas");
            return false;
        } finally {
            saving=false;
            sync();
            if (diffRevertBtn) diffRevertBtn.disabled=false;
            if (diffAcceptBtn) diffAcceptBtn.disabled=false;
        }
    }
    diffAcceptBtn?.addEventListener("click", async () => {
        if (!pendingAfterCode || saving || aiBusy) return;
        const {target}=bridge.getState();
        if (target?.code!==pendingAfterCode && !await savePatch(target,pendingAfterCode)) return;
        if (target!==bridge.getState().target) return;
        window.formaCanvasBridge?.setCode(pendingAfterCode, { runPreview: true });
        if (tabDiff) tabDiff.hidden = true;
        hideDiffTabAndShow("preview");
    });

    diffRevertBtn?.addEventListener("click", async () => {
        if (saving || aiBusy || !pendingBeforeCode) return;
        const {target}=bridge.getState();
        if (!await savePatch(target,pendingBeforeCode) || target!==bridge.getState().target) return;
        window.formaCanvasBridge?.setCode(pendingBeforeCode, { runPreview: true });
        if (tabDiff) tabDiff.hidden = true;
        hideDiffTabAndShow("preview");
    });

    function renderCanvasReport(div, text) {
        div.classList.add("canvas-report");
        let list;
        for (const line of String(text).split(/\r?\n/)) {
            if (!line.trim()) { list=null; continue; }
            const item=line.match(/^\s*([-*•]|\d+[.)])\s+(.+)/);
            const node=document.createElement(item?"li":"p");
            if (item) {
                const tag=/^\d/.test(item[1])?"ol":"ul";
                if (!list || list.localName!==tag) {
                    list=document.createElement(tag);
                    div.append(list);
                }
                list.append(node);
            } else {
                list=null;
                div.append(node);
            }
            for (const piece of (item?item[2]:line).split(/(\x60[^\x60]+\x60|\*\*[^*]+\*\*)/g)) {
                if (!piece) continue;
                const n=piece.startsWith("**")&&piece.endsWith("**")?2:
                    piece.startsWith("\x60")&&piece.endsWith("\x60")&&piece.length>1?1:0;
                if (!n) { node.append(piece); continue; }
                const inline=document.createElement(n===2?"strong":"code");
                inline.textContent=piece.slice(n,-n);
                node.append(inline);
            }
        }
    }

    function appendCanvasMsg(role, text, extraClass = "") {
        if (!aiMessages) return null;
        aiMessages.querySelector(".ag-canvas-ai-empty")?.remove();
        const div = document.createElement("div");
        div.className = `ag-canvas-ai-msg ${role}${extraClass ? ` ${extraClass}` : ""}`;
        if (role==="assistant" && !extraClass) renderCanvasReport(div,text);
        else div.textContent=text;
        aiMessages.appendChild(div);
        aiMessages.scrollTop = aiMessages.scrollHeight;
        return div;
    }

    const picker = document.getElementById("canvasPicker");
    const attach = document.getElementById("canvasAttach");
    const strip = document.getElementById("canvasFiles");
    const empty = aiMessages.querySelector(".ag-canvas-ai-empty").cloneNode(true);
    const urls = new Map();
    const MAX = 8 * 1024 * 1024;
    let files = [], serial = 0, active = null;
    picker.accept = bridge.accept;
    const warn = message => window.formaShowToast?.(tr(message));
    function sync() {
        const ready = Boolean(files.length || aiInput.value.trim());
        const stop = Boolean(active);
        aiForm.classList.toggle("has-content",ready);
        aiSend.disabled = !stop && (!ready || saving || aiBusy);
        aiSend.classList.toggle("is-stopping", stop);
        aiSend.title = tr(stop ? "Остановить" : "Отправить");
        aiSend.setAttribute("aria-label", aiSend.title);
        aiSend.firstElementChild.className = stop ? "fa-solid fa-stop" : "fa-solid fa-arrow-up";
        aiInput.style.height = "auto";
        aiInput.style.height = Math.min(aiInput.scrollHeight,165) + "px";
    }
    function fileView(file, sent) {
        const card = document.createElement("div");
        card.className = sent ? "canvas-sent-file" : "canvas-file";
        if (/^image\/(png|jpeg|gif|webp)$/.test(file.type)) {
            const img = document.createElement("img");
            img.alt = "";
            if (!urls.has(file)) urls.set(file,URL.createObjectURL(file));
            img.src = urls.get(file);
            card.append(img);
        } else {
            const icon = document.createElement("i");
            icon.className = "fa-regular fa-file-lines";
            card.append(icon);
        }
        const name = document.createElement("span");
        name.textContent = name.title = file.name;
        card.append(name);
        if (!sent) {
            const size = document.createElement("small");
            size.textContent = Math.ceil(file.size/1024)+" KB";
            name.append(size);
            const remove = document.createElement("button");
            remove.type = "button";
            remove.setAttribute("aria-label",tr("Убрать файл")+" "+file.name);
            remove.innerHTML = '<i class="fa-solid fa-xmark"></i>';
            remove.onclick = () => {
                files = files.filter(f=>f!==file);
                if (urls.has(file)) URL.revokeObjectURL(urls.get(file));
                urls.delete(file);
                renderFiles();
                aiInput.focus();
            };
            card.append(remove);
        }
        return card;
    }
    function renderFiles() {
        strip.replaceChildren(...files.map(f=>fileView(f,false)));
        strip.hidden = !files.length;
        sync();
    }
    function addFiles(list) {
        if(aiBusy) return warn("Дождись ответа или останови генерацию.");
        let bytes = files.reduce((sum,f)=>sum+f.size,0);
        for (let f of list) {
            if(!f || !f.size) {warn("Пустой файл");continue;}
            if(files.length>=10 || bytes+f.size>MAX) {warn("До 10 файлов, суммарно до 8 МБ.");break;}
            const ext = f.name.toLowerCase().split(".").pop();
            const mime = {png:"image/png",jpg:"image/jpeg",jpeg:"image/jpeg",gif:"image/gif",webp:"image/webp"}[ext];
            if(typeof mime==="string" && !f.type.startsWith("image/")) f=new File([f],f.name,{type:mime});
            const image = /^image\/(png|jpeg|gif|webp)$/.test(f.type);
            if(!image && !picker.accept.split(",").includes("."+ext)) {warn("Неподдерживаемый формат файла");continue;}
            if(image && f.size>MAX/2) {warn("Изображение должно быть меньше 4 МБ.");continue;}
            bytes+=f.size;
            files.push(f);
        }
        renderFiles();
        strip.scrollLeft=strip.scrollWidth;
        aiInput.focus();
    }
    attach.onclick=()=>picker.click();
    picker.onchange=()=>{addFiles([...picker.files]);picker.value="";};
    aiForm.onclick=e=>{if(!e.target.closest("button"))aiInput.focus();};
    aiPane.addEventListener("paste", e=>{
        const data=e.clipboardData;
        if(!data)return;
        let list=Array.from(data.files || []);
        if(!list.length) list=Array.from(data.items || []).filter(i=>i.kind==="file").map(i=>i.getAsFile()).filter(Boolean);
        if(list.length) {e.preventDefault();addFiles(list);return;}
        const text=data.getData("text/plain");
        if(bridge.pasteAsTextFile(text)) {
            e.preventDefault();
            addFiles([new File([text],"canvas-"+(++serial)+".txt",{type:"text/plain"})]);
        } else if(text.length+aiInput.value.length-(aiInput.selectionEnd-aiInput.selectionStart)>aiInput.maxLength) {
            e.preventDefault();
            warn("В поле помещается до 12 000 символов. Раздели текст на части.");
        }
    });
    for (const type of ["dragenter","dragover","dragleave","drop"]) aiPane.addEventListener(type,e=>{
        if(!Array.from(e.dataTransfer?.types || []).includes("Files"))return;
        e.stopPropagation();e.preventDefault();
        bridge.clearDrop();
        if(type==="dragover") e.dataTransfer.dropEffect="copy";
        if(type!=="dragleave" || !aiPane.contains(e.relatedTarget))aiPane.classList.toggle("is-file-over",type==="dragenter"||type==="dragover");
        if(type==="drop")addFiles([...e.dataTransfer.files]);
    });

    function stop(restore=true) {
        if(!active) return;
        const job=active;
        active=null;
        job.controller.abort();
        job.pending.remove();
        if(restore) {
            job.row.remove();
            aiInput.value=job.text;
            files=job.files;
            aiInput.focus();
        }
        aiBusy=false;
        aiInput.readOnly=false;
        attach.disabled=false;
        renderFiles();
    }
    window.addEventListener("forma:canvas-open",()=>{
        stop(false);
        for(const url of urls.values())URL.revokeObjectURL(url);
        urls.clear();
        files=[];
        aiInput.value="";
        aiMessages.replaceChildren(empty.cloneNode(true));
        renderFiles();
    });
    window.addEventListener("forma:canvas-close",()=>{
        stop(false);
        for (const url of urls.values()) URL.revokeObjectURL(url);
        urls.clear();
        files=[];
        strip.replaceChildren();
        aiMessages.replaceChildren();
        canvasHistory=[];
    });
    async function runCanvasInstruction() {
        if(active) {stop();return;}
        if(aiBusy || saving)return;
        const state=bridge.getState();
        const code=state.editorValue;
        if(!code.trim())return warn("Открой код для редактирования.");
        if(window.formaUser?.isGuest)return window.dispatchEvent(new CustomEvent("forma:require-account"));
        if(!state.target)return warn("Дождитесь окончания ответа и откройте Canvas ещё раз.");
        const text=aiInput.value.trim();
        if(!text && !files.length)return;
        const instruction=text || "Изучи вложения и примени их к текущему коду. Если задача неоднозначна, уточни её перед изменениями.";
        const row=appendCanvasMsg("user",text);
        if(files.length && text)row.append(document.createElement("br"));
        for(const file of files)row.append(fileView(file,true));
        const pending=appendCanvasMsg("assistant",tr(files.length?"Изучаю вложения…":"Обновляю код…"),"is-loading");
        const job=active={controller:new AbortController(),row,pending,text,files};
        aiBusy=true;
        files=[];
        aiInput.value="";
        aiInput.readOnly=true;
        attach.disabled=true;
        renderFiles();
        try {
            const attachments=await Promise.all(job.files.map(bridge.encode));
            if(active!==job)return;
            const resp=await fetch("/api/canvas/chat",{
                method:"POST",headers:{"Content-Type":"application/json"},signal:job.controller.signal,
                body:JSON.stringify({instruction,code,attachments,language:state.language,history:canvasHistory.slice(-10),
                    model:window.formaComposerState?.model || window.formaUser?.preferences?.model || "auto",
                    languageUi:window.formaGetLang?.() || "ru"})
            });
            const data=await resp.json().catch(()=>({}));
            window.dispatchEvent(new CustomEvent("forma:limits-updated", { detail: { userLimits: data?.userLimits || null } }));
            if(active!==job)return;
            if(!resp.ok || !data.explanation || data.failed)throw Error(data.error || data.explanation || tr("Ошибка выполнения запроса."));
            if(bridge.getState().target!==state.target || bridge.getState().editorValue!==code)
                throw Error("Код изменился во время генерации. Повтори запрос для новой версии.");
            active=null;
            pending.remove();
            sync();
            appendCanvasMsg("assistant",data.explanation);
            canvasHistory.push({role:"user",text:instruction+" "+job.files.map(f=>f.name).join(", ")},{role:"assistant",text:data.explanation});
            if(data.updatedCode?.trim() && data.updatedCode!==code) {
                showDiffView(code,data.updatedCode);
                bridge.setCode(data.updatedCode,{runPreview:true});
                if(drawer.getBoundingClientRect().width<=620)setAiPaneOpen(false);
                await savePatch(state.target,data.updatedCode);
            }
        } catch(err) {
            if(active!==job)return;
            stop();
            appendCanvasMsg("assistant",err.message || tr("Ошибка"));
        } finally {
            if(!active){
                aiBusy=false;
                aiInput.readOnly=false;
                attach.disabled=false;
                sync();
            }
        }
    }
    aiForm.onsubmit=e=>{e.preventDefault();runCanvasInstruction();};
    aiInput.oninput=sync;
    aiInput.onkeydown=e=>{
        if(e.key==="Enter"&&!e.shiftKey&&!e.isComposing){
            e.preventDefault();
            if(!active)aiForm.requestSubmit();
        }
    };
    sync();
})();
