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
            if (curW < 760) applyCanvasWidth(Math.min(820, window.innerWidth - 340), false);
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

    function computeLineDiff(beforeStr, afterStr) {
        const a = String(beforeStr || "").split(/\r?\n/);
        const b = String(afterStr || "").split(/\r?\n/);
        const maxLines = 450;
        const n = Math.min(a.length, maxLines);
        const m = Math.min(b.length, maxLines);
        const dp = Array.from({ length: n + 1 }, () => new Uint16Array(m + 1));
        for (let i = n - 1; i >= 0; i--) {
            for (let j = m - 1; j >= 0; j--) {
                dp[i][j] = a[i] === b[j] ? 1 + dp[i + 1][j + 1] : Math.max(dp[i + 1][j], dp[i][j + 1]);
            }
        }
        const ops = [];
        let i = 0;
        let j = 0;
        while (i < n && j < m) {
            if (a[i] === b[j]) {
                ops.push({ type: "same", text: a[i] });
                i++;
                j++;
            } else if (dp[i + 1][j] >= dp[i][j + 1]) {
                ops.push({ type: "del", text: a[i++] });
            } else {
                ops.push({ type: "add", text: b[j++] });
            }
        }
        while (i < n) ops.push({ type: "del", text: a[i++] });
        while (j < m) ops.push({ type: "add", text: b[j++] });
        return ops;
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
            ops.forEach((op) => {
                const row = document.createElement("div");
                row.className = "diff-line" + (op.type === "add" ? " is-add" : op.type === "del" ? " is-del" : "");
                const sign = document.createElement("span");
                sign.className = "diff-sign";
                sign.textContent = op.type === "add" ? "+" : op.type === "del" ? "-" : " ";
                const txt = document.createElement("span");
                txt.textContent = op.text || " ";
                row.append(sign, txt);
                diffView.appendChild(row);
            });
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

    diffAcceptBtn?.addEventListener("click", () => {
        if (!pendingAfterCode) return;
        window.formaCanvasBridge?.setCode(pendingAfterCode, { runPreview: true });
        if (tabDiff) tabDiff.hidden = true;
        hideDiffTabAndShow("preview");
    });

    diffRevertBtn?.addEventListener("click", () => {
        window.formaCanvasBridge?.setCode(pendingBeforeCode, { runPreview: true });
        if (tabDiff) tabDiff.hidden = true;
        hideDiffTabAndShow("preview");
    });

    function appendCanvasMsg(role, text, extraClass = "") {
        if (!aiMessages) return null;
        aiMessages.querySelector(".ag-canvas-ai-empty")?.remove();
        const div = document.createElement("div");
        div.className = `ag-canvas-ai-msg ${role}${extraClass ? ` ${extraClass}` : ""}`;
        div.textContent = text;
        aiMessages.appendChild(div);
        aiMessages.scrollTop = aiMessages.scrollHeight;
        return div;
    }

    async function runCanvasInstruction(instruction) {
        if (aiBusy) return;
        const cleanInstr = String(instruction || "").trim();
        const bridge = window.formaCanvasBridge;
        const state = bridge?.getState?.();
        const currentCode = state?.editorValue ?? "";
        if (!cleanInstr || !currentCode.trim()) return;
        if (window.formaUser?.isGuest) {
            window.formaShowToast?.("Ассистент Canvas доступен после входа в аккаунт.");
            window.dispatchEvent(new CustomEvent("forma:require-account"));
            return;
        }
        aiBusy = true;
        if (aiSend) aiSend.disabled = true;
        if (aiPane?.hidden) setAiPaneOpen(true);
        appendCanvasMsg("user", cleanInstr);
        canvasHistory.push({ role: "user", text: cleanInstr });
        const pendingEl = appendCanvasMsg("assistant", tr("Обновляю код…"), "is-loading");
        try {
            const activeModel = window.formaComposerState?.model || window.formaUser?.preferences?.model || "auto";
            const resp = await fetch("/api/canvas/chat", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    instruction: cleanInstr,
                    code: currentCode,
                    language: state?.language || "html",
                    history: canvasHistory.slice(-8),
                    model: activeModel,
                    languageUi: typeof window.formaGetLang === "function" ? window.formaGetLang() : "ru"
                })
            });
            const data = await resp.json().catch(() => ({}));
            if (!resp.ok) throw new Error(data.error || tr("Ошибка выполнения запроса."));
            const replyText = data.explanation || tr("Готово.");
            pendingEl?.remove();
            appendCanvasMsg("assistant", replyText);
            canvasHistory.push({ role: "assistant", text: replyText });
            if (data.updatedCode && data.updatedCode.trim() && data.updatedCode.trim() !== currentCode.trim()) {
                showDiffView(currentCode, data.updatedCode);
                bridge?.setCode(data.updatedCode, { runPreview: true });
            }
        } catch (err) {
            pendingEl?.remove();
            appendCanvasMsg("assistant", err?.message || tr("Ошибка"));
        } finally {
            aiBusy = false;
            if (aiSend) aiSend.disabled = false;
        }
    }

    aiForm?.addEventListener("submit", (e) => {
        e.preventDefault();
        const text = aiInput?.value || "";
        if (!text.trim()) return;
        aiInput.value = "";
        aiInput.style.height = "auto";
        runCanvasInstruction(text);
    });

    aiInput?.addEventListener("input", () => {
        aiInput.style.height = "auto";
        aiInput.style.height = Math.min(aiInput.scrollHeight, 110) + "px";
    });

    aiInput?.addEventListener("keydown", (e) => {
        if (e.key === "Enter" && !e.shiftKey) {
            e.preventDefault();
            aiForm?.requestSubmit();
        }
    });
})();
