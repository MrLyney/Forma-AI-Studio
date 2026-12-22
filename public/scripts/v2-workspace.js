/**
 * Forma AI Studio v2.0.0 — Incognito Mode, # File Mentions, Hands-Free Voice,
 * Interactive Tables, Structured Memory Cards, Settings Importer,
 * Image Annotator, Folder Drop, Side Panel Extras & PWA registration.
 */
(() => {
    const tr = (s) => (typeof window.formaT === "function" ? window.formaT(s) : s);

    // 1. PWA Service Worker
    if ("serviceWorker" in navigator) {
        navigator.serviceWorker.register("/sw.js").catch(() => {});
    }

    // 2. Incognito Mode Toggle
    const incognitoBtn = document.getElementById("incognitoToggleBtn");
    incognitoBtn?.addEventListener("click", () => {
        const active = !window.formaIncognito?.isActive?.();
        window.formaIncognito?.set?.(active);
        incognitoBtn.classList.toggle("is-active", active);
        incognitoBtn.setAttribute("aria-pressed", String(active));
        if (active) {
            window.formaShowToast?.("Режим инкогнито включён: диалог не сохраняется в историю и память.");
        }
    });
    document.getElementById("newChat")?.addEventListener("click", () => {
        if (window.formaIncognito?.isActive?.()) {
            window.formaIncognito.set(false);
            incognitoBtn?.classList.remove("is-active");
            incognitoBtn?.setAttribute("aria-pressed", "false");
        }
    });
    document.getElementById("history")?.addEventListener("click", (e) => {
        if (e.target.closest(".chat-item") && window.formaIncognito?.isActive?.()) {
            window.formaIncognito.set(false);
            incognitoBtn?.classList.remove("is-active");
            incognitoBtn?.setAttribute("aria-pressed", "false");
        }
    });

    // 3. Hands-Free Voice Dialogue Toggle
    const voiceBtn = document.getElementById("voiceInputBtn");
    let handsFreeEnabled = false;
    let handsFreeBtn = null;
    if (voiceBtn?.parentElement) {
        handsFreeBtn = document.createElement("button");
        handsFreeBtn.type = "button";
        handsFreeBtn.id = "voiceHandsFreeBtn";
        handsFreeBtn.className = "voice-handsfree-pill";
        handsFreeBtn.setAttribute("aria-pressed", "false");
        handsFreeBtn.title = tr("Живой голосовой диалог (авто-отправка и озвучивание)");
        handsFreeBtn.innerHTML = '<i class="fa-solid fa-headset" aria-hidden="true"></i><span>Живой диалог</span>';
        voiceBtn.insertAdjacentElement("afterend", handsFreeBtn);

        handsFreeBtn.addEventListener("click", () => {
            const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
            if (!SpeechRec) {
                window.formaShowToast?.("Голосовой ввод поддерживается в Chrome, Edge и Safari.");
                return;
            }
            handsFreeEnabled = !handsFreeEnabled;
            handsFreeBtn.classList.toggle("is-active", handsFreeEnabled);
            handsFreeBtn.setAttribute("aria-pressed", String(handsFreeEnabled));
            if (handsFreeEnabled) {
                window.formaShowToast?.("Живой диалог включён: говорите — я отвечу голосом.");
                startHandsFreeListen();
            } else {
                try { window.speechSynthesis?.cancel(); } catch {}
            }
        });
    }

    function startHandsFreeListen() {
        if (!handsFreeEnabled) return;
        const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
        const msgInput = document.getElementById("messageInput");
        const composer = document.getElementById("composer");
        if (!SpeechRec || !msgInput || !composer) return;
        const rec = new SpeechRec();
        const lang = typeof window.formaGetLang === "function" ? window.formaGetLang() : "ru";
        rec.lang = lang === "en" ? "en-US" : lang === "uk" ? "uk-UA" : "ru-RU";
        rec.interimResults = true;
        rec.continuous = false;
        let finalText = "";
        rec.onresult = (ev) => {
            let cur = "";
            for (let i = 0; i < ev.results.length; i++) cur += ev.results[i][0].transcript;
            finalText = cur.trim();
            msgInput.value = finalText;
            msgInput.dispatchEvent(new Event("input"));
        };
        rec.onend = () => {
            if (handsFreeEnabled && finalText.length >= 2) {
                composer.requestSubmit();
            }
        };
        try { rec.start(); } catch {}
    }

    window.addEventListener("forma:reply-complete", (ev) => {
        if (!handsFreeEnabled || !("speechSynthesis" in window)) return;
        const clean = String(ev.detail?.text || "")
            .replace(/```[\s\S]*?```/g, " ")
            .replace(/!\[[^\]]*\]\([^)]+\)/g, "")
            .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
            .replace(/[#*_`>~]/g, " ")
            .replace(/\s+/g, " ")
            .trim()
            .slice(0, 1400);
        if (!clean) return;
        try {
            window.speechSynthesis.cancel();
            const utter = new SpeechSynthesisUtterance(clean);
            const uiLang = typeof window.formaGetLang === "function" ? window.formaGetLang() : "ru";
            utter.lang = /[іїєґ]/i.test(clean) ? "uk-UA" : /[а-яё]/i.test(clean) ? "ru-RU" : (uiLang === "en" ? "en-US" : "ru-RU");
            utter.onend = () => { if (handsFreeEnabled) setTimeout(startHandsFreeListen, 300); };
            window.speechSynthesis.speak(utter);
        } catch {}
    });

    // 4. `#` File Mention Autocomplete (User chat files + safe workspace files)
    const msgInputEl = document.getElementById("messageInput");
    const hashMenu = document.getElementById("hashFileMenu");
    let cachedIndex = { chatFiles: [], workspaceFiles: [] };
    let hashFiltered = [];
    let hashActiveIdx = 0;
    let hashRange = null;
    let lastIndexFetch = 0;

    async function refreshFileIndex() {
        if (window.formaUser?.isGuest) return;
        const now = Date.now();
        if (now - lastIndexFetch < 12000 && (cachedIndex.chatFiles.length || cachedIndex.workspaceFiles.length)) return;
        lastIndexFetch = now;
        try {
            const resp = await fetch("/api/files/index");
            if (!resp.ok) return;
            const data = await resp.json();
            cachedIndex = {
                chatFiles: Array.isArray(data.chatFiles) ? data.chatFiles : [],
                workspaceFiles: Array.isArray(data.workspaceFiles) ? data.workspaceFiles : []
            };
        } catch {}
    }

    function closeHashMenu() {
        if (hashMenu) hashMenu.hidden = true;
        hashFiltered = [];
        hashRange = null;
    }

    async function pickHashFile(entry) {
        if (!entry || !msgInputEl) return;
        const v = msgInputEl.value;
        if (hashRange) {
            msgInputEl.value = (v.slice(0, hashRange.start) + v.slice(hashRange.end)).trimStart();
            msgInputEl.dispatchEvent(new Event("input"));
        }
        closeHashMenu();
        try {
            if (entry.source === "workspace") {
                const resp = await fetch(`/api/files/read?path=${encodeURIComponent(entry.path)}`);
                if (!resp.ok) throw new Error(tr("Не удалось прочитать файл."));
                const fileData = await resp.json();
                const fileObj = new File([fileData.text || ""], fileData.name || entry.name, { type: "text/plain" });
                window.formaAttachFiles?.([fileObj]);
            } else if (typeof entry.text === "string" && entry.text) {
                const fileObj = new File([entry.text], entry.name, { type: "text/plain" });
                window.formaAttachFiles?.([fileObj]);
            } else if (entry.url) {
                const resp = await fetch(entry.url);
                const blob = await resp.blob();
                const fileObj = new File([blob], entry.name, { type: blob.type || "application/octet-stream" });
                window.formaAttachFiles?.([fileObj]);
            }
        } catch (err) {
            window.formaShowToast?.(err?.message || "Не удалось прикрепить файл.");
        }
    }

    function renderHashMenu(query) {
        if (!hashMenu) return;
        const q = String(query || "").toLowerCase();
        const combined = [
            ...cachedIndex.chatFiles.map((f) => ({ ...f, source: "chat", display: f.name, sub: f.chatTitle })),
            ...cachedIndex.workspaceFiles.map((f) => ({ ...f, source: "workspace", display: f.path, sub: `${Math.max(1, Math.round(f.size / 1024))} KB` }))
        ];
        hashFiltered = combined
            .filter((item) => item.display.toLowerCase().includes(q) || item.name.toLowerCase().includes(q))
            .slice(0, 10);
        if (!hashFiltered.length) {
            closeHashMenu();
            return;
        }
        hashActiveIdx = Math.min(hashActiveIdx, hashFiltered.length - 1);
        hashMenu.replaceChildren();
        hashFiltered.forEach((item, idx) => {
            const btn = document.createElement("button");
            btn.type = "button";
            btn.className = "slash-item" + (idx === hashActiveIdx ? " is-active" : "");
            btn.setAttribute("role", "option");
            const codeEl = document.createElement("code");
            codeEl.textContent = item.source === "workspace" ? item.path : item.name;
            const metaEl = document.createElement("span");
            metaEl.className = "hash-file-item-meta";
            metaEl.textContent = item.sub || "";
            btn.append(codeEl, metaEl);
            btn.addEventListener("mousedown", (e) => {
                e.preventDefault();
                pickHashFile(item);
            });
            hashMenu.appendChild(btn);
        });
        hashMenu.hidden = false;
    }

    msgInputEl?.addEventListener("input", async () => {
        if (window.formaUser?.isGuest) {
            closeHashMenu();
            return;
        }
        const pos = msgInputEl.selectionStart || 0;
        const before = msgInputEl.value.slice(0, pos);
        const match = before.match(/(?:^|\s)#([^\s#]{0,40})$/);
        if (!match) {
            closeHashMenu();
            return;
        }
        hashRange = { start: before.length - match[1].length - 1, end: pos };
        await refreshFileIndex();
        renderHashMenu(match[1]);
    });

    msgInputEl?.addEventListener("keydown", (e) => {
        if (!hashMenu || hashMenu.hidden || !hashFiltered.length) return;
        if (e.key === "ArrowDown") {
            e.preventDefault();
            hashActiveIdx = (hashActiveIdx + 1) % hashFiltered.length;
            renderHashMenu("");
        } else if (e.key === "ArrowUp") {
            e.preventDefault();
            hashActiveIdx = (hashActiveIdx - 1 + hashFiltered.length) % hashFiltered.length;
            renderHashMenu("");
        } else if (e.key === "Tab" || (e.key === "Enter" && !e.shiftKey)) {
            e.preventDefault();
            e.stopPropagation();
            pickHashFile(hashFiltered[hashActiveIdx]);
        } else if (e.key === "Escape") {
            closeHashMenu();
        }
    }, true);

    document.addEventListener("click", (e) => {
        if (hashMenu && !hashMenu.hidden && !e.target.closest("#composer")) closeHashMenu();
    });

    // 5. Folder Drag & Drop Traversal
    async function collectEntryFiles(entry, bag, max = 10) {
        if (bag.length >= max || !entry) return;
        if (entry.isFile) {
            await new Promise((res) => entry.file((f) => { if (bag.length < max) bag.push(f); res(); }, res));
        } else if (entry.isDirectory) {
            if (/^(node_modules|\.git|dist|build)$/i.test(entry.name)) return;
            const reader = entry.createReader();
            const entries = await new Promise((res) => reader.readEntries(res, () => res([])));
            for (const child of entries) await collectEntryFiles(child, bag, max);
        }
    }

    window.formaCollectDroppedFolderFiles = async (items) => {
        const collected = [];
        for (const it of items) {
            const entry = it.webkitGetAsEntry?.();
            if (entry) await collectEntryFiles(entry, collected, 10);
            if (collected.length >= 10) break;
        }
        return collected;
    };

    // 6. Interactive Tables (Sort by Column + Search Filter for >=4 rows + Click Cell Copy)
    function enhanceTableWrap(wrap) {
        if (!wrap || wrap.dataset.v2Enhanced) return;
        const table = wrap.querySelector("table");
        if (!table) return;
        wrap.dataset.v2Enhanced = "1";

        const headers = [...table.querySelectorAll("thead th, tr:first-child th")];
        const bodyRows = () => [...table.querySelectorAll("tbody tr")].length
            ? [...table.querySelectorAll("tbody tr")]
            : [...table.querySelectorAll("tr")].slice(1);

        headers.forEach((th, colIdx) => {
            th.dataset.sortable = "1";
            const arrow = document.createElement("span");
            arrow.className = "table-sort-arrow";
            th.appendChild(arrow);
            let dir = 0;
            th.addEventListener("click", () => {
                dir = dir === 1 ? -1 : 1;
                headers.forEach((h) => { const a = h.querySelector(".table-sort-arrow"); if (a) a.textContent = ""; });
                arrow.textContent = dir === 1 ? "▲" : "▼";
                const rows = bodyRows();
                const parent = rows[0]?.parentNode;
                if (!parent) return;
                rows.sort((ra, rb) => {
                    const va = (ra.children[colIdx]?.textContent || "").trim();
                    const vb = (rb.children[colIdx]?.textContent || "").trim();
                    const na = Number(va.replace(/[^\d.-]/g, ""));
                    const nb = Number(vb.replace(/[^\d.-]/g, ""));
                    if (va && vb && !Number.isNaN(na) && !Number.isNaN(nb) && /^[\d\s.,+-]+/.test(va) && /^[\d\s.,+-]+/.test(vb)) {
                        return (na - nb) * dir;
                    }
                    return va.localeCompare(vb, undefined, { numeric: true }) * dir;
                });
                rows.forEach((r) => parent.appendChild(r));
            });
        });

        table.addEventListener("click", (e) => {
            const td = e.target.closest("td");
            if (!td) return;
            const txt = (td.textContent || "").trim();
            if (!txt) return;
            navigator.clipboard?.writeText(txt).then(() => {
                window.formaShowToast?.("Скопировано");
            }).catch(() => {});
        });

        const rowsNow = bodyRows();
        if (rowsNow.length >= 4) {
            const bar = document.createElement("div");
            bar.className = "rich-table-toolbar";
            const fInput = document.createElement("input");
            fInput.type = "search";
            fInput.className = "rich-table-filter";
            fInput.placeholder = tr("Фильтр по таблице…");
            fInput.addEventListener("input", () => {
                const q = fInput.value.toLowerCase().trim();
                bodyRows().forEach((trEl) => {
                    trEl.hidden = q ? !(trEl.textContent || "").toLowerCase().includes(q) : false;
                });
            });
            bar.appendChild(fInput);
            wrap.prepend(bar);
        }
    }

    const tableObserver = new MutationObserver(() => {
        document.querySelectorAll(".rich-table-wrap:not([data-v2-enhanced])").forEach(enhanceTableWrap);
    });
    tableObserver.observe(document.body, { childList: true, subtree: true });

    // 7. Side Panel Comparison, Timeline & Fact-Check Renderer
    window.formaRenderSidePanelExtras = (articleEl, extras, sources = []) => {
        if (!articleEl || !extras) return;
        const makeEl = (tag, cls, text = "") => {
            const el = document.createElement(tag);
            if (cls) el.className = cls;
            if (text) el.textContent = text;
            return el;
        };

        if (extras.comparison?.leftName && extras.comparison?.rightName && Array.isArray(extras.comparison.criteria)) {
            const sec = makeEl("section", "drawer-extra-section");
            sec.appendChild(makeEl("h4", "drawer-extra-title", tr("Сравнение")));
            const heads = makeEl("div", "drawer-compare-heads");
            heads.append(
                makeEl("div", "drawer-compare-pill", extras.comparison.leftName),
                makeEl("div", "drawer-compare-pill", extras.comparison.rightName)
            );
            sec.appendChild(heads);
            const rows = makeEl("div", "drawer-compare-rows");
            extras.comparison.criteria.forEach((c) => {
                const r = makeEl("div", "drawer-compare-row");
                r.append(
                    makeEl("span", "drawer-compare-label", c.label),
                    makeEl("span", "", c.leftValue),
                    makeEl("span", "", c.rightValue)
                );
                rows.appendChild(r);
            });
            sec.appendChild(rows);
            if (extras.comparison.verdict) {
                sec.appendChild(makeEl("p", "drawer-compare-verdict", extras.comparison.verdict));
            }
            articleEl.prepend(sec);
        }

        if (Array.isArray(extras.timeline) && extras.timeline.length) {
            const sec = makeEl("section", "drawer-extra-section");
            sec.appendChild(makeEl("h4", "drawer-extra-title", tr("Хронология")));
            const list = makeEl("ul", "drawer-timeline-list");
            extras.timeline.forEach((item) => {
                const li = makeEl("li", "drawer-timeline-item");
                li.appendChild(makeEl("span", "drawer-timeline-date", item.date));
                li.appendChild(makeEl("div", "", `${item.title}${item.note ? ` — ${item.note}` : ""}`));
                list.appendChild(li);
            });
            sec.appendChild(list);
            articleEl.prepend(sec);
        }

        if (Array.isArray(extras.factCheck) && extras.factCheck.length) {
            const sec = makeEl("section", "drawer-extra-section");
            sec.appendChild(makeEl("h4", "drawer-extra-title", tr("Проверка фактов")));
            const list = makeEl("div", "drawer-fact-list");
            extras.factCheck.forEach((fc) => {
                const card = makeEl("div", "drawer-fact-item");
                const st = String(fc.status || "unverified").toLowerCase();
                const labelMap = {
                    confirmed: tr("Подтверждено"),
                    disputed: tr("Спорно / Устарело"),
                    unverified: tr("Не найдено в источниках")
                };
                card.appendChild(makeEl("span", `drawer-fact-badge is-${st}`, labelMap[st] || labelMap.unverified));
                card.appendChild(makeEl("div", "", `${fc.claim}${fc.note ? ` — ${fc.note}` : ""}`));
                list.appendChild(card);
            });
            sec.appendChild(list);
            articleEl.prepend(sec);
        }
    };

    // 8. Structured Memory Cards inside #memoryDialog
    const memoryDialog = document.getElementById("memoryDialog");
    const memoryInput = document.getElementById("memoryInput");
    const memoryCardsWrap = document.getElementById("memoryCardsWrap");

    function renderMemoryCards() {
        if (!memoryCardsWrap || !memoryInput) return;
        const lines = memoryInput.value.split(/\r?\n/).map((l) => l.replace(/^[-•*]\s*/, "").trim()).filter(Boolean);
        if (!lines.length) {
            memoryCardsWrap.hidden = true;
            memoryCardsWrap.replaceChildren();
            return;
        }
        const groups = {
            stack: { title: tr("Стек и проекты"), items: [] },
            prefs: { title: tr("Предпочтения"), items: [] },
            context: { title: tr("Контекст"), items: [] }
        };
        lines.forEach((line, idx) => {
            if (/\b(?:js|ts|python|node|react|vue|sql|api|github|проект|разраб|код|приложен|сайт)/iu.test(line)) {
                groups.stack.items.push({ line, idx });
            } else if (/(?:любл|предпочита|нравит|формат|коротк|подроб|язык|стиль|без\s+вод)/iu.test(line)) {
                groups.prefs.items.push({ line, idx });
            } else {
                groups.context.items.push({ line, idx });
            }
        });

        memoryCardsWrap.replaceChildren();
        Object.values(groups).forEach((grp) => {
            if (!grp.items.length) return;
            const box = document.createElement("div");
            box.className = "memory-card-group";
            const head = document.createElement("div");
            head.className = "memory-card-group-title";
            head.textContent = grp.title;
            const list = document.createElement("div");
            list.className = "memory-pill-list";
            grp.items.forEach(({ line, idx }) => {
                const pill = document.createElement("span");
                pill.className = "memory-fact-pill";
                const txt = document.createElement("span");
                txt.textContent = line;
                const del = document.createElement("button");
                del.type = "button";
                del.innerHTML = '<i class="fa-solid fa-xmark"></i>';
                del.title = tr("Удалить");
                del.addEventListener("click", () => {
                    const nextLines = memoryInput.value.split(/\r?\n/).filter((_, i) => i !== idx);
                    memoryInput.value = nextLines.join("\n").trim();
                    renderMemoryCards();
                });
                pill.append(txt, del);
                list.appendChild(pill);
            });
            box.append(head, list);
            memoryCardsWrap.appendChild(box);
        });
        memoryCardsWrap.hidden = memoryCardsWrap.childElementCount === 0;
    }

    if (memoryDialog && memoryInput) {
        const obs = new MutationObserver(() => { if (memoryDialog.open) renderMemoryCards(); });
        obs.observe(memoryDialog, { attributes: true, attributeFilter: ["open"] });
        memoryInput.addEventListener("input", renderMemoryCards);
        window.addEventListener("forma:language-changed", () => { if (memoryDialog.open) renderMemoryCards(); });
    }

    // 9. Settings Tab: Import Conversations (ChatGPT / Claude / Forma)
    const importDropzone = document.getElementById("importDropzone");
    const importInput = document.getElementById("importFileInput");
    const importStatus = document.getElementById("importStatusText");

    async function handleImportFile(file) {
        if (!file || !importStatus) return;
        importStatus.hidden = false;
        importStatus.textContent = tr("Читаю и импортирую диалоги…");
        try {
            const text = await file.text();
            const parsed = JSON.parse(text);
            const resp = await fetch("/api/chats/import", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(Array.isArray(parsed) ? { conversations: parsed } : parsed)
            });
            const data = await resp.json().catch(() => ({}));
            if (!resp.ok) throw new Error(data.error || tr("Ошибка импорта."));
            importStatus.textContent = tr(`Импортировано диалогов: ${data.imported ?? 0}`);
            window.formaRefreshChatsFromServer?.();
        } catch (err) {
            importStatus.textContent = err?.message || tr("Не удалось разобрать JSON-файл.");
        }
    }

    importDropzone?.addEventListener("click", () => importInput?.click());
    importDropzone?.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") { e.preventDefault(); importInput?.click(); }
    });
    importInput?.addEventListener("change", () => {
        if (importInput.files?.[0]) handleImportFile(importInput.files[0]);
        importInput.value = "";
    });
    importDropzone?.addEventListener("dragover", (e) => { e.preventDefault(); importDropzone.classList.add("is-dragover"); });
    importDropzone?.addEventListener("dragleave", () => importDropzone.classList.remove("is-dragover"));
    importDropzone?.addEventListener("drop", (e) => {
        e.preventDefault();
        importDropzone.classList.remove("is-dragover");
        if (e.dataTransfer?.files?.[0]) handleImportFile(e.dataTransfer.files[0]);
    });

    // 10. Lightweight Image Annotator Modal (Pencil / Undo / Save before send)
    const annotDialog = document.createElement("dialog");
    annotDialog.className = "annotator-dialog";
    annotDialog.id = "formaAnnotatorDialog";
    annotDialog.innerHTML = `
        <header class="annotator-head">
            <strong id="annotTitle">Разметить изображение</strong>
            <div class="annotator-tools">
                <button type="button" class="settings-action-btn" id="annotUndoBtn"><i class="fa-solid fa-rotate-left"></i><span>Отмена</span></button>
                <button type="button" class="settings-close" id="annotCloseBtn" aria-label="Закрыть"><i class="fa-solid fa-xmark"></i></button>
            </div>
        </header>
        <div class="annotator-stage"><canvas id="annotCanvas"></canvas></div>
        <footer class="annotator-foot">
            <button type="button" class="settings-action-btn account-action-primary" id="annotSaveBtn"><i class="fa-solid fa-check"></i><span>Сохранить</span></button>
        </footer>
    `;
    document.body.appendChild(annotDialog);

    const annotCanvas = document.getElementById("annotCanvas");
    const annotUndo = document.getElementById("annotUndoBtn");
    const annotSave = document.getElementById("annotSaveBtn");
    const annotClose = document.getElementById("annotCloseBtn");
    let annotIdx = -1;
    let annotFile = null;
    let annotSnapshots = [];
    let drawing = false;

    window.formaAnnotatePendingImage = (idx, file) => {
        if (!annotCanvas || !file) return;
        annotIdx = idx;
        annotFile = file;
        annotSnapshots = [];
        const ctx = annotCanvas.getContext("2d");
        const img = new Image();
        const url = URL.createObjectURL(file);
        img.onload = () => {
            annotCanvas.width = Math.min(1280, img.naturalWidth || 800);
            annotCanvas.height = Math.round(annotCanvas.width * ((img.naturalHeight || 600) / Math.max(1, img.naturalWidth || 800)));
            ctx.drawImage(img, 0, 0, annotCanvas.width, annotCanvas.height);
            annotSnapshots.push(ctx.getImageData(0, 0, annotCanvas.width, annotCanvas.height));
            URL.revokeObjectURL(url);
            annotDialog.showModal();
        };
        img.src = url;
    };

    const getCanvasPos = (e) => {
        const r = annotCanvas.getBoundingClientRect();
        return {
            x: (e.clientX - r.left) * (annotCanvas.width / Math.max(1, r.width)),
            y: (e.clientY - r.top) * (annotCanvas.height / Math.max(1, r.height))
        };
    };

    annotCanvas?.addEventListener("pointerdown", (e) => {
        drawing = true;
        const ctx = annotCanvas.getContext("2d");
        const p = getCanvasPos(e);
        ctx.strokeStyle = "#ef4444";
        ctx.lineWidth = Math.max(3, Math.round(annotCanvas.width / 180));
        ctx.lineCap = "round";
        ctx.lineJoin = "round";
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        annotCanvas.setPointerCapture?.(e.pointerId);
    });
    annotCanvas?.addEventListener("pointermove", (e) => {
        if (!drawing) return;
        const ctx = annotCanvas.getContext("2d");
        const p = getCanvasPos(e);
        ctx.lineTo(p.x, p.y);
        ctx.stroke();
    });
    const endStroke = () => {
        if (!drawing) return;
        drawing = false;
        const ctx = annotCanvas.getContext("2d");
        annotSnapshots.push(ctx.getImageData(0, 0, annotCanvas.width, annotCanvas.height));
    };
    annotCanvas?.addEventListener("pointerup", endStroke);
    annotCanvas?.addEventListener("pointercancel", endStroke);
    annotUndo?.addEventListener("click", () => {
        if (annotSnapshots.length <= 1) return;
        annotSnapshots.pop();
        annotCanvas.getContext("2d").putImageData(annotSnapshots.at(-1), 0, 0);
    });
    annotClose?.addEventListener("click", () => annotDialog.close());
    annotSave?.addEventListener("click", () => {
        annotCanvas.toBlob((blob) => {
            if (blob && annotFile && annotIdx >= 0) {
                const editedName = annotFile.name.replace(/(\.[^.]+)?$/, ".png");
                const editedFile = new File([blob], editedName, { type: "image/png" });
                window.formaReplacePendingAttachment?.(annotIdx, editedFile);
            }
            annotDialog.close();
        }, "image/png");
    });
})();
