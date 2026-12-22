const settingsDialog = document.getElementById("settingsDialog");
const settingsClose = document.getElementById("settingsClose");
const settingsSubtitle = document.getElementById("settingsSubtitle");
const verifiedGrid = document.getElementById("settingsVerifiedGrid");
const lightBtn = document.getElementById("settingsLightBtn");
const darkBtn = document.getElementById("settingsDarkBtn");

function openSettings(tab = "account") {
    settingsDialog.showModal();
    selectSettingsTab(tab);
    syncThemeCards();
    renderAccentGrid();
}

function selectSettingsTab(tabName) {
    document.querySelectorAll(".settings-tab").forEach((tab) => {
        tab.classList.toggle("active", tab.dataset.tab === tabName);
    });
    document.querySelectorAll(".settings-view").forEach((view) => {
        view.classList.toggle("active", view.dataset.view === tabName);
    });
    const titles = {
        account: ["Аккаунт", "Имя профиля, почта и смена пароля с подтверждением по коду"],
        ai: ["Модели и API", "Живая проверка рабочих моделей на вашем API-ключе"],
        appearance: ["Внешний вид", "Тема оформления и цветовой акцент студии"],
        voice: ["Голос ИИ", "Виртуальные профили, тембр и озвучивание ответов"],
        memory: ["Память", "Контекст диалогов и постоянные предпочтения"],
        neural: ["Нейросвязь", "Интерактивная 3D-топология активной модели и памяти"],
        import: ["Импорт", "Перенос диалогов из ChatGPT, Claude и резервных копий Forma"]
    };
    const tr = (s) => (typeof window.formaT === "function" ? window.formaT(s) : s);
    const [title, subtitle] = titles[tabName] || titles.account;
    document.getElementById("settingsTitle").textContent = tr(title);
    if (settingsSubtitle) settingsSubtitle.textContent = tr(subtitle);

    if (tabName === "neural") {
        window.dispatchEvent(new CustomEvent("forma:neural-start"));
    } else {
        window.dispatchEvent(new CustomEvent("forma:neural-stop"));
    }
    if (tabName === "ai") loadModelCatalog(false);
    if (tabName === "appearance") renderVoiceProfilesGrid();
    if (tabName === "voice") renderVoiceProfilesGrid();
    if (tabName === "account") syncAccountSettingsFields();
}

let voicePreviewPlayingId = "";

function stopVoiceProfilePreview() {
    voicePreviewPlayingId = "";
    try { window.speechSynthesis?.cancel(); } catch {}
    document.querySelectorAll(".voice-profile-preview-btn.is-playing").forEach((btn) => {
        const tr = (s) => (typeof window.formaT === "function" ? window.formaT(s) : s);
        btn.classList.remove("is-playing");
        btn.innerHTML = `<i class="fa-solid fa-play" aria-hidden="true"></i><span>${tr("Прослушать")}</span>`;
    });
}

function renderVoiceProfilesGrid() {
    const grid = document.getElementById("settingsVoiceGrid");
    const profiles = window.formaVoiceProfiles;
    if (!grid || !Array.isArray(profiles)) return;
    const tr = (s) => (typeof window.formaT === "function" ? window.formaT(s) : s);
    const uiLang = typeof window.formaGetLang === "function" ? window.formaGetLang() : "ru";
    const active = window.formaGetActiveVoiceProfile?.() || profiles[0];

    grid.replaceChildren();
    profiles.forEach((profile) => {
        const isActive = profile.id === active.id;
        const isPlaying = profile.id === voicePreviewPlayingId;
        const card = document.createElement("div");
        card.className = "voice-profile-card" + (isActive ? " active" : "");
        card.setAttribute("role", "radio");
        card.setAttribute("tabindex", "0");
        card.setAttribute("aria-checked", String(isActive));
        card.dataset.voiceProfileId = profile.id;

        const name = profile.name[uiLang] || profile.name.ru;
        const role = profile.role[uiLang] || profile.role.ru;
        const desc = profile.desc[uiLang] || profile.desc.ru;

        card.innerHTML = `
            <div class="voice-profile-head">
                <div class="voice-profile-avatar">${profile.avatarSvg}</div>
                <div class="voice-profile-meta">
                    <div class="voice-profile-name-row">
                        <strong></strong>
                        ${isActive ? '<i class="fa-solid fa-check accent-option-check" aria-hidden="true"></i>' : ""}
                    </div>
                    <span class="voice-profile-role"></span>
                </div>
            </div>
            <p class="voice-profile-desc"></p>
            <div class="voice-profile-foot">
                <span class="voice-profile-specs">pitch ${profile.pitch.toFixed(2)} · rate ${profile.rate.toFixed(2)}</span>
                <button type="button" class="voice-profile-preview-btn${isPlaying ? " is-playing" : ""}">
                    <i class="fa-solid ${isPlaying ? "fa-stop" : "fa-play"}" aria-hidden="true"></i>
                    <span>${isPlaying ? tr("Остановить") : tr("Прослушать")}</span>
                </button>
            </div>
        `;
        card.querySelector(".voice-profile-name-row strong").textContent = name;
        card.querySelector(".voice-profile-role").textContent = role;
        card.querySelector(".voice-profile-desc").textContent = desc;

        const selectProfile = async () => {
            window.formaSetVoiceProfile?.(profile.id);
            renderVoiceProfilesGrid();
            if (!window.formaUser?.isGuest && typeof window.formaUpdatePreferences === "function") {
                try {
                    await window.formaUpdatePreferences({ voiceProfile: profile.id });
                } catch {}
            }
        };

        card.addEventListener("click", (ev) => {
            if (ev.target.closest(".voice-profile-preview-btn")) return;
            selectProfile();
        });
        card.addEventListener("keydown", (ev) => {
            if (ev.key === "Enter" || ev.key === " ") {
                ev.preventDefault();
                selectProfile();
            }
        });

        const previewBtn = card.querySelector(".voice-profile-preview-btn");
        previewBtn.addEventListener("click", (ev) => {
            ev.stopPropagation();
            if (!("speechSynthesis" in window)) return;
            if (voicePreviewPlayingId === profile.id) {
                stopVoiceProfilePreview();
                return;
            }
            stopVoiceProfilePreview();
            selectProfile();
            const sampleText = profile.sample[uiLang] || profile.sample.ru;
            const utter = new SpeechSynthesisUtterance(sampleText);
            window.formaApplyVoiceProfile?.(utter, sampleText, uiLang);
            voicePreviewPlayingId = profile.id;
            renderVoiceProfilesGrid();
            utter.onend = () => {
                if (voicePreviewPlayingId === profile.id) {
                    voicePreviewPlayingId = "";
                    renderVoiceProfilesGrid();
                }
            };
            utter.onerror = () => {
                if (voicePreviewPlayingId === profile.id) {
                    voicePreviewPlayingId = "";
                    renderVoiceProfilesGrid();
                }
            };
            try {
                window.speechSynthesis.speak(utter);
            } catch {
                stopVoiceProfilePreview();
            }
        });

        grid.appendChild(card);
    });
}

window.addEventListener("forma:voice-profile-sync", renderVoiceProfilesGrid);

window.addEventListener("forma:open-settings", () => {
    if (window.formaUser?.isGuest) {
        window.dispatchEvent(new CustomEvent("forma:require-account"));
        return;
    }
    openSettings("account");
});
settingsClose?.addEventListener("click", () => settingsDialog.close());
settingsDialog?.addEventListener("click", (event) => {
    if (event.target === settingsDialog) settingsDialog.close();
});
settingsDialog?.addEventListener("close", () => {
    window.dispatchEvent(new CustomEvent("forma:neural-stop"));
    stopVoiceProfilePreview();
});
document.querySelectorAll(".settings-tab").forEach((tab) => {
    tab.addEventListener("click", () => selectSettingsTab(tab.dataset.tab));
});

const crossMemorySetting = document.getElementById("settingsCrossMemory");
const modelSetting = document.getElementById("settingsModelSelect");
const modelDropdown = document.getElementById("settingsModelDropdown");
const modelDropdownBtn = document.getElementById("settingsModelDropdownBtn");
const modelDropdownLabel = document.getElementById("settingsModelDropdownLabel");
const modelDropdownMenu = document.getElementById("settingsModelDropdownMenu");
const modelStatus = document.getElementById("settingsModelStatus");
const modelRetry = document.getElementById("settingsModelsRetry");
const webSearchSetting = document.getElementById("settingsWebSearch");
let modelCatalogLoaded = false;
let modelCatalogLoading = false;
let verifiedModelsList = [];

function closeSettingsModelDropdown() {
    if (!modelDropdown || !modelDropdownBtn || !modelDropdownMenu) return;
    modelDropdown.classList.remove("open");
    modelDropdownMenu.classList.remove("open");
    modelDropdownBtn.setAttribute("aria-expanded", "false");
}

function syncSettingsModelDropdown() {
    if (!modelSetting || !modelDropdownBtn || !modelDropdownLabel || !modelDropdownMenu) return;
    const tr = (s) => (typeof window.formaT === "function" ? window.formaT(s) : s);
    const options = [...modelSetting.options];
    const selected = options.find((o) => o.value === modelSetting.value) || options[0];
    modelDropdownBtn.disabled = Boolean(modelSetting.disabled);
    modelDropdownLabel.textContent = selected ? tr(selected.textContent) : tr("Проверка моделей…");
    modelDropdownMenu.replaceChildren();
    options.forEach((opt, index) => {
        if (!opt.value) return;
        const item = document.createElement("button");
        item.type = "button";
        item.className = "ag-menu-item" + (opt.value === modelSetting.value ? " active" : "");
        item.dataset.value = opt.value;
        item.style.setProperty("--ag-floor", String(index + 1));
        const modelObj = verifiedModelsList.find((m) => m.id === opt.value);
        item.innerHTML = `
            <span class="ag-menu-text"><strong></strong><small></small></span>
            <i class="fa-solid fa-check ag-menu-check" aria-hidden="true"></i>
        `;
        item.querySelector("strong").textContent = opt.value === "auto" ? tr("Авто") : (modelObj ? modelObj.name : tr(opt.textContent));
        item.querySelector("small").textContent = opt.value === "auto" ? tr("Умный выбор модели под задачу") : opt.value;
        item.addEventListener("click", () => {
            closeSettingsModelDropdown();
            if (opt.value !== modelSetting.value) {
                modelSetting.value = opt.value;
                selectVerifiedModel(opt.value);
            }
        });
        modelDropdownMenu.appendChild(item);
    });
}

modelDropdownBtn?.addEventListener("click", (event) => {
    event.stopPropagation();
    if (modelDropdownBtn.disabled || !modelDropdown || !modelDropdownMenu) return;
    const nextOpen = !modelDropdownMenu.classList.contains("open");
    modelDropdown.classList.toggle("open", nextOpen);
    modelDropdownMenu.classList.toggle("open", nextOpen);
    modelDropdownBtn.setAttribute("aria-expanded", String(nextOpen));
});

document.addEventListener("click", (event) => {
    if (modelDropdown && !modelDropdown.contains(event.target)) closeSettingsModelDropdown();
});

document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") closeSettingsModelDropdown();
});

window.addEventListener("forma:settings-model-sync", syncSettingsModelDropdown);

function syncAiSettings(user = window.formaUser) {
    if (!user || user.isGuest) return;
    const preferences = user.preferences || {};
    const modelLabel = document.getElementById("modelName");
    if (modelLabel && preferences.model) modelLabel.textContent = "Модель " + preferences.model;
    if (modelSetting && preferences.model) {
        if ([...modelSetting.options].some((o) => o.value === preferences.model)) {
            modelSetting.value = preferences.model;
        }
    }
    if (webSearchSetting) webSearchSetting.checked = preferences.webSearchEnabled !== false;
    syncSettingsModelDropdown();
    renderVerifiedCards(preferences.model);
    if (preferences.model) {
        window.dispatchEvent(new CustomEvent("forma:composer-model-sync", { detail: { model: preferences.model } }));
    }
}

async function selectVerifiedModel(requestedModel) {
    if (!requestedModel || !modelSetting) return;
    const previousModel = window.formaUser?.preferences?.model || modelSetting.value;
    const tr = (s) => (typeof window.formaT === "function" ? window.formaT(s) : s);
    modelSetting.disabled = true;
    syncSettingsModelDropdown();
    modelStatus.textContent = tr(`Переключаю на ${requestedModel}…`);
    try {
        const user = await window.formaUpdatePreferences({ model: requestedModel });
        modelSetting.value = user.preferences.model;
        modelStatus.textContent = tr(user.preferences.model === "auto"
            ? "Активный режим: Авто (умный подбор модели)"
            : `Активная модель: ${user.preferences.model} (проверено API)`);
        renderVerifiedCards(user.preferences.model);
        window.dispatchEvent(new CustomEvent("forma:composer-model-sync", { detail: { model: user.preferences.model } }));
    } catch (error) {
        modelSetting.value = previousModel;
        modelStatus.textContent = tr("Не удалось сохранить модель: " + error.message);
    } finally {
        modelSetting.disabled = false;
        syncSettingsModelDropdown();
    }
}

function renderVerifiedCards(activeModelId = window.formaUser?.preferences?.model || "") {
    if (!verifiedGrid) return;
    const tr = (s) => (typeof window.formaT === "function" ? window.formaT(s) : s);
    verifiedGrid.replaceChildren();
    verifiedModelsList.forEach((m) => {
        const card = document.createElement("button");
        card.type = "button";
        card.className = "settings-model-card" + (m.id === activeModelId ? " active" : "");
        const latency = m.latencyMs ? tr(`${m.latencyMs} мс`) : "OK";
        card.innerHTML = `
            <div class="settings-model-card-top">
                <span class="settings-model-dot"></span>
                <strong></strong>
                <span class="settings-model-ms"></span>
            </div>
            <small></small>
        `;
        card.querySelector("strong").textContent = m.name;
        card.querySelector(".settings-model-ms").textContent = latency;
        card.querySelector("small").textContent = m.id;
        card.addEventListener("click", () => selectVerifiedModel(m.id));
        verifiedGrid.appendChild(card);
    });
}

async function loadModelCatalog(force = false) {
    if (!modelSetting || modelCatalogLoading || !window.formaUser || window.formaUser.isGuest) return;
    if (modelCatalogLoaded && !force) return;
    const tr = (s) => (typeof window.formaT === "function" ? window.formaT(s) : s);
    modelCatalogLoading = true;
    modelSetting.disabled = true;
    if (modelRetry) modelRetry.classList.add("is-spinning");
    modelStatus.textContent = tr("Проверяю доступность моделей на вашем API-ключе…");
    try {
        const response = await fetch(force ? "/api/models?force=1" : "/api/models");
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || tr("Не удалось проверить модели."));
        if (!Array.isArray(data.models) || !data.models.length) {
            throw new Error(tr("На этом API-ключе не найдено доступных рабочих моделей."));
        }
        verifiedModelsList = data.models;
        const autoOption = new Option(tr("Авто (умный подбор)"), "auto");
        modelSetting.replaceChildren(autoOption, ...data.models.map((m) => new Option(`${m.name} (${m.id})`, m.id)));
        modelCatalogLoaded = true;
        const savedModel = window.formaUser?.preferences?.model || "";
        if (savedModel && savedModel !== "auto" && !data.models.some((m) => m.id === savedModel) && data.models[0]) {
            await selectVerifiedModel(data.models[0].id);
        } else {
            syncAiSettings();
        }
        const total = data.totalProbed ? ` из ${data.totalProbed}` : "";
        modelStatus.textContent = tr(`Доступно и проверено: ${data.models.length}${total} рабочих моделей.`);
        window.dispatchEvent(new CustomEvent("forma:models-verified", { detail: { models: data.models } }));
    } catch (error) {
        modelStatus.textContent = tr(error.message);
    } finally {
        modelCatalogLoading = false;
        if (modelRetry) modelRetry.classList.remove("is-spinning");
        modelSetting.disabled = !modelCatalogLoaded;
        syncSettingsModelDropdown();
    }
}

modelRetry?.addEventListener("click", () => loadModelCatalog(true));
modelSetting?.addEventListener("change", () => selectVerifiedModel(modelSetting.value));

webSearchSetting?.addEventListener("change", async () => {
    const requestedValue = webSearchSetting.checked;
    webSearchSetting.disabled = true;
    try {
        await window.formaUpdatePreferences({ webSearchEnabled: requestedValue });
    } catch (error) {
        webSearchSetting.checked = !requestedValue;
        modelStatus.textContent = "Не удалось сохранить настройку веб-поиска: " + error.message;
    } finally {
        webSearchSetting.disabled = false;
    }
});

window.addEventListener("forma:profile-updated", (event) => syncAiSettings(event.detail.user));
window.addEventListener("forma:account-ready", (event) => {
    syncAiSettings(event.detail.user);
    loadModelCatalog(false);
});

if (crossMemorySetting) {
    crossMemorySetting.checked = window.formaUser?.preferences?.shareRecentChats !== false;
    crossMemorySetting.addEventListener("change", async () => {
        const requestedValue = crossMemorySetting.checked;
        crossMemorySetting.disabled = true;
        try {
            await window.formaUpdatePreferences({ shareRecentChats: requestedValue });
        } catch (error) {
            crossMemorySetting.checked = !requestedValue;
            window.formaShowError?.("Не удалось сохранить настройку памяти: " + error.message);
        } finally {
            crossMemorySetting.disabled = false;
        }
    });
}
window.addEventListener("forma:profile-updated", (event) => {
    if (crossMemorySetting) crossMemorySetting.checked = event.detail.user.preferences.shareRecentChats !== false;
});
window.addEventListener("forma:account-ready", (event) => {
    if (crossMemorySetting) crossMemorySetting.checked = event.detail.user.preferences.shareRecentChats !== false;
});

document.getElementById("openMemoryFromSettings")?.addEventListener("click", () => {
    settingsDialog.close();
    window.dispatchEvent(new CustomEvent("forma:open-memory"));
});

const accountCurrentNameValue = document.getElementById("accountCurrentNameValue");
const accountCurrentEmailValue = document.getElementById("accountCurrentEmailValue");
const accountActionDialog = document.getElementById("accountActionDialog");
const accountActionTitle = document.getElementById("accountActionTitle");
const accountActionBody = document.getElementById("accountActionBody");
const accountActionError = document.getElementById("accountActionError");
const accountActionClose = document.getElementById("accountActionClose");

function syncAccountSettingsFields() {
    if (accountCurrentNameValue) {
        accountCurrentNameValue.textContent = window.formaUser?.username || "—";
    }
    if (accountCurrentEmailValue) {
        accountCurrentEmailValue.textContent = window.formaUser?.email || "—";
    }
}

async function postAccountJson(url, method, body) {
    let resp;
    try {
        resp = await fetch(url, {
            method,
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(body)
        });
    } catch {
        throw new Error("Нет связи с сервером. Проверь, запущена ли Forma, и попробуй ещё раз.");
    }
    const data = await resp.json().catch(() => ({}));
    if (!resp.ok) throw new Error(data.error || "Ошибка выполнения запроса.");
    return data;
}

function applyUpdatedUserFromSettings(user) {
    if (!user) return;
    window.formaUser = user;
    const label = document.getElementById("accountLabel");
    const subLabel = document.getElementById("accountSubLabel");
    const menuName = document.getElementById("accountMenuName");
    const menuEmail = document.getElementById("accountMenuEmail");
    const cardName = document.getElementById("accountCardName");
    const cardEmail = document.getElementById("accountCardEmail");
    const cardUsername = document.getElementById("accountCardUsername");
    const cardEmailDetail = document.getElementById("accountCardEmailDetail");
    if (label) label.textContent = user.username || "Аккаунт";
    if (subLabel) subLabel.textContent = user.email || "";
    if (menuName) menuName.textContent = user.username || "Аккаунт";
    if (menuEmail) menuEmail.textContent = user.email || "";
    if (cardName) cardName.textContent = user.username || "Аккаунт";
    if (cardEmail) cardEmail.textContent = user.email || "";
    if (cardUsername) cardUsername.textContent = user.username || "Аккаунт";
    if (cardEmailDetail) cardEmailDetail.textContent = user.email || "";
    syncAccountSettingsFields();
    window.dispatchEvent(new CustomEvent("forma:profile-updated", { detail: { user } }));
}

function clearActionError() {
    if (!accountActionError) return;
    accountActionError.textContent = "";
    accountActionError.hidden = true;
}

function showActionError(msg) {
    if (!accountActionError) return;
    accountActionError.textContent = msg;
    accountActionError.hidden = false;
}

function openAccountActionModal(title) {
    clearActionError();
    if (accountActionTitle) accountActionTitle.textContent = title;
    if (accountActionBody) accountActionBody.innerHTML = "";
    if (accountActionDialog && !accountActionDialog.open) accountActionDialog.showModal();
}

function wireModalPasswordToggles(root) {
    root.querySelectorAll(".account-modal-eye").forEach((btn) => {
        btn.addEventListener("click", () => {
            const input = btn.closest(".account-input-wrap")?.querySelector("input");
            if (!input) return;
            const show = input.type === "password";
            input.type = show ? "text" : "password";
            btn.querySelector("i").className = show ? "fa-regular fa-eye-slash" : "fa-regular fa-eye";
        });
    });
}

function renderStepPills(step, total) {
    return `<div class="account-step-bar" aria-label="Шаг ${step} из ${total}">
        <span class="account-step-text">Шаг ${step} из ${total}</span>
        <div class="account-step-dots">${Array.from({ length: total }, (_, i) => `<span class="${i + 1 <= step ? "is-active" : ""}"></span>`).join("")}</div>
    </div>`;
}

function renderActionSuccess(message) {
    clearActionError();
    accountActionBody.innerHTML = `
        <div class="account-action-success">
            <span class="account-success-icon"><i class="fa-solid fa-circle-check"></i></span>
            <p></p>
            <button type="button" class="settings-action-btn account-action-primary" id="accountActionDoneBtn">Готово</button>
        </div>
    `;
    accountActionBody.querySelector("p").textContent = message;
    accountActionBody.querySelector("#accountActionDoneBtn").addEventListener("click", () => accountActionDialog.close());
}

accountActionClose?.addEventListener("click", () => accountActionDialog.close());

document.getElementById("openChangeNameBtn")?.addEventListener("click", () => {
    openAccountActionModal("Сменить имя профиля");
    accountActionBody.innerHTML = `
        <form class="account-settings-form is-entering" id="modalNameForm">
            <div class="account-modal-hero">
                <span class="account-modal-badge"><i class="fa-solid fa-user-pen"></i></span>
                <p class="account-step-desc">Укажите новое имя — оно сразу обновится в боковой панели и профиле.</p>
            </div>
            <label class="account-field-label">Новое имя<div class="account-input-wrap"><i class="fa-regular fa-user account-input-icon"></i><input type="text" id="modalNewNameInput" minlength="2" maxlength="32" required></div></label>
            <div class="account-action-footer">
                <button type="button" class="settings-action-btn" id="modalNameCancel">Отмена</button>
                <button type="submit" class="settings-action-btn account-action-primary" id="modalNameSave">Сохранить</button>
            </div>
        </form>
    `;
    const input = document.getElementById("modalNewNameInput");
    input.value = window.formaUser?.username || "";
    input.focus();
    document.getElementById("modalNameCancel").addEventListener("click", () => accountActionDialog.close());
    document.getElementById("modalNameForm").addEventListener("submit", async (e) => {
        e.preventDefault();
        clearActionError();
        const btn = document.getElementById("modalNameSave");
        btn.disabled = true;
        try {
            const res = await postAccountJson("/api/auth/account/username", "PATCH", { username: input.value.trim() });
            applyUpdatedUserFromSettings(res.user);
            renderActionSuccess("Имя профиля успешно изменено.");
        } catch (err) {
            showActionError(err.message);
        } finally {
            btn.disabled = false;
        }
    });
});

document.getElementById("openChangeEmailBtn")?.addEventListener("click", () => {
    let targetEmail = "";
    const renderEmailStep1 = () => {
        openAccountActionModal("Смена электронной почты");
        accountActionBody.innerHTML = `
            <form class="account-settings-form is-entering" id="modalEmailStep1">
                ${renderStepPills(1, 2)}
                <div class="account-modal-hero">
                    <span class="account-modal-badge"><i class="fa-regular fa-envelope"></i></span>
                    <p class="account-step-desc">Введите новый адрес почты — мы отправим на него 6-значный код подтверждения.</p>
                </div>
                <label class="account-field-label">Новая почта<div class="account-input-wrap"><i class="fa-regular fa-envelope account-input-icon"></i><input type="email" id="modalNewEmailInput" maxlength="254" placeholder="name@example.com" required></div></label>
                <div class="account-action-footer">
                    <button type="button" class="settings-action-btn" id="modalEmailCancel">Отмена</button>
                    <button type="submit" class="settings-action-btn account-action-primary" id="modalEmailNext1">Далее</button>
                </div>
            </form>
        `;
        const input = document.getElementById("modalNewEmailInput");
        input.focus();
        document.getElementById("modalEmailCancel").addEventListener("click", () => accountActionDialog.close());
        document.getElementById("modalEmailStep1").addEventListener("submit", async (e) => {
            e.preventDefault();
            clearActionError();
            targetEmail = input.value.trim();
            const btn = document.getElementById("modalEmailNext1");
            btn.disabled = true;
            try {
                const res = await postAccountJson("/api/auth/send-code", "POST", { purpose: "change_email", email: targetEmail });
                renderEmailStep2(res.devCode || "");
            } catch (err) {
                showActionError(err.message);
            } finally {
                btn.disabled = false;
            }
        });
    };

    const renderEmailStep2 = (devCode = "") => {
        clearActionError();
        accountActionBody.innerHTML = `
            <form class="account-settings-form is-entering" id="modalEmailStep2">
                ${renderStepPills(2, 2)}
                <div class="account-modal-hero">
                    <span class="account-modal-badge"><i class="fa-solid fa-envelope-circle-check"></i></span>
                    <p class="account-step-desc" id="modalEmailSentCopy"></p>
                </div>
                ${devCode ? `<p class="account-dev-code-pill">SMTP не настроен — код подтверждения: <strong>${devCode}</strong></p>` : ""}
                <label class="account-field-label">Код подтверждения<input type="text" class="account-otp-input" id="modalEmailCodeInput" inputmode="numeric" maxlength="6" placeholder="••••••" required></label>
                <div class="account-action-footer">
                    <button type="button" class="settings-action-btn" id="modalEmailBack">Назад</button>
                    <button type="submit" class="settings-action-btn account-action-primary" id="modalEmailNext2" disabled>Далее</button>
                </div>
            </form>
        `;
        accountActionBody.querySelector("#modalEmailSentCopy").textContent = `Мы отправили 6-значный код на ${targetEmail}. Введите его ниже:`;
        const codeInput = document.getElementById("modalEmailCodeInput");
        const nextBtn = document.getElementById("modalEmailNext2");
        codeInput.focus();
        codeInput.addEventListener("input", () => {
            codeInput.value = codeInput.value.replace(/\D/g, "").slice(0, 6);
            codeInput.classList.toggle("is-complete", codeInput.value.length === 6);
            nextBtn.disabled = codeInput.value.length !== 6;
        });
        document.getElementById("modalEmailBack").addEventListener("click", renderEmailStep1);
        document.getElementById("modalEmailStep2").addEventListener("submit", async (e) => {
            e.preventDefault();
            clearActionError();
            nextBtn.disabled = true;
            try {
                const res = await postAccountJson("/api/auth/account/email", "PATCH", {
                    newEmail: targetEmail,
                    verificationCode: codeInput.value.trim()
                });
                applyUpdatedUserFromSettings(res.user);
                renderActionSuccess("Почта успешно изменена.");
            } catch (err) {
                showActionError(err.message);
                nextBtn.disabled = codeInput.value.length !== 6;
            }
        });
    };

    renderEmailStep1();
});

document.getElementById("openChangePassBtn")?.addEventListener("click", () => {
    let oldPass = "";
    let newPass = "";

    const renderPassStep1 = () => {
        openAccountActionModal("Смена пароля");
        accountActionBody.innerHTML = `
            <form class="account-settings-form is-entering" id="modalPassStep1">
                ${renderStepPills(1, 2)}
                <div class="account-modal-hero">
                    <span class="account-modal-badge"><i class="fa-solid fa-shield-halved"></i></span>
                    <p class="account-step-desc">Введите текущий и новый пароль. На следующем шаге мы отправим код на вашу почту.</p>
                </div>
                <label class="account-field-label">Старый пароль<div class="account-input-wrap"><i class="fa-solid fa-lock account-input-icon"></i><input type="password" id="modalOldPassInput" maxlength="128" required><button type="button" class="account-modal-eye" aria-label="Показать пароль"><i class="fa-regular fa-eye"></i></button></div></label>
                <label class="account-field-label">Новый пароль (от 10 символов)<div class="account-input-wrap"><i class="fa-solid fa-key account-input-icon"></i><input type="password" id="modalNewPassInput" minlength="10" maxlength="128" required><button type="button" class="account-modal-eye" aria-label="Показать пароль"><i class="fa-regular fa-eye"></i></button></div></label>
                <label class="account-field-label">Повторите новый пароль<div class="account-input-wrap"><i class="fa-solid fa-check-double account-input-icon"></i><input type="password" id="modalRepeatPassInput" minlength="10" maxlength="128" required><button type="button" class="account-modal-eye" aria-label="Показать пароль"><i class="fa-regular fa-eye"></i></button></div></label>
                <p class="account-pass-match" id="modalPassMatchNote" hidden></p>
                <div class="account-action-footer">
                    <button type="button" class="settings-action-btn" id="modalPassCancel">Отмена</button>
                    <button type="submit" class="settings-action-btn account-action-primary" id="modalPassConfirm1">Подтвердить</button>
                </div>
            </form>
        `;
        wireModalPasswordToggles(accountActionBody);
        const oldInput = document.getElementById("modalOldPassInput");
        const newInput = document.getElementById("modalNewPassInput");
        const repeatInput = document.getElementById("modalRepeatPassInput");
        const matchNote = document.getElementById("modalPassMatchNote");
        const confirmBtn = document.getElementById("modalPassConfirm1");
        oldInput.focus();

        const checkMatch = () => {
            if (!repeatInput.value) {
                matchNote.hidden = true;
                return false;
            }
            const same = newInput.value === repeatInput.value;
            matchNote.textContent = same ? "Пароли совпадают" : "Новые пароли не совпадают";
            matchNote.className = `account-pass-match ${same ? "is-ok" : "is-bad"}`;
            matchNote.hidden = false;
            return same;
        };
        newInput.addEventListener("input", checkMatch);
        repeatInput.addEventListener("input", checkMatch);

        document.getElementById("modalPassCancel").addEventListener("click", () => accountActionDialog.close());
        document.getElementById("modalPassStep1").addEventListener("submit", async (e) => {
            e.preventDefault();
            clearActionError();
            if (newInput.value !== repeatInput.value) {
                showActionError("Новые пароли не совпадают. Проверьте ввод.");
                repeatInput.focus();
                return;
            }
            oldPass = oldInput.value;
            newPass = newInput.value;
            confirmBtn.disabled = true;
            try {
                const res = await postAccountJson("/api/auth/send-code", "POST", {
                    purpose: "change_password",
                    currentPassword: oldPass
                });
                renderPassStep2(res.email || window.formaUser?.email || "", res.devCode || "");
            } catch (err) {
                showActionError(err.message);
            } finally {
                confirmBtn.disabled = false;
            }
        });
    };

    const renderPassStep2 = (emailAddr, devCode = "") => {
        clearActionError();
        accountActionBody.innerHTML = `
            <form class="account-settings-form is-entering" id="modalPassStep2">
                ${renderStepPills(2, 2)}
                <div class="account-modal-hero">
                    <span class="account-modal-badge"><i class="fa-solid fa-envelope-open-text"></i></span>
                    <p class="account-step-desc" id="modalPassSentCopy"></p>
                </div>
                ${devCode ? `<p class="account-dev-code-pill">SMTP не настроен — код подтверждения: <strong>${devCode}</strong></p>` : ""}
                <label class="account-field-label">Код подтверждения<input type="text" class="account-otp-input" id="modalPassCodeInput" inputmode="numeric" maxlength="6" placeholder="••••••" required></label>
                <div class="account-action-footer">
                    <button type="button" class="settings-action-btn" id="modalPassBack">Назад</button>
                    <button type="submit" class="settings-action-btn account-action-primary" id="modalPassConfirm2" disabled>Подтвердить</button>
                </div>
            </form>
        `;
        accountActionBody.querySelector("#modalPassSentCopy").textContent = `Мы отправили 6-значный код на ${emailAddr}. Введите его для смены пароля:`;
        const codeInput = document.getElementById("modalPassCodeInput");
        const submitBtn = document.getElementById("modalPassConfirm2");
        codeInput.focus();
        codeInput.addEventListener("input", () => {
            codeInput.value = codeInput.value.replace(/\D/g, "").slice(0, 6);
            codeInput.classList.toggle("is-complete", codeInput.value.length === 6);
            submitBtn.disabled = codeInput.value.length !== 6;
        });
        document.getElementById("modalPassBack").addEventListener("click", renderPassStep1);
        document.getElementById("modalPassStep2").addEventListener("submit", async (e) => {
            e.preventDefault();
            clearActionError();
            submitBtn.disabled = true;
            try {
                await postAccountJson("/api/auth/account/password", "PATCH", {
                    currentPassword: oldPass,
                    newPassword: newPass,
                    verificationCode: codeInput.value.trim()
                });
                renderActionSuccess("Пароль успешно изменён.");
            } catch (err) {
                showActionError(err.message);
                submitBtn.disabled = codeInput.value.length !== 6;
            }
        });
    };

    renderPassStep1();
});

const clearAllChatsBtn = document.getElementById("clearAllChatsBtn");
clearAllChatsBtn?.addEventListener("click", async () => {
    if (!window.formaClearAllChats) return;
    clearAllChatsBtn.disabled = true;
    try {
        await window.formaClearAllChats();
        settingsDialog.close();
    } catch (error) {
        window.formaShowError?.("Не удалось очистить диалоги: " + (error?.message || "ошибка"));
    } finally {
        clearAllChatsBtn.disabled = false;
    }
});

const accentGrid = document.getElementById("settingsAccentGrid");

function renderAccentGrid() {
    if (!accentGrid) return;
    const list = window.formaAccentThemes || [];
    if (!list.length) return;
    const active = window.formaGetActiveAccent?.() || list[0];
    const isDark = document.documentElement.dataset.theme === "dark";

    accentGrid.replaceChildren();
    list.forEach((theme) => {
        const isThemeDark = theme.isDefault ? isDark : theme.mode === "dark";
        const surf = (isThemeDark ? theme.dark : theme.light) || { paper: "#0a0a0a", white: "#141414", ink: "#f5f5f5", sidebar: "#0e0e0e" };
        const limeColor = !isThemeDark && theme.lightLime ? theme.lightLime : theme.lime;
        const coralColor = !isThemeDark && theme.lightCoral ? theme.lightCoral : theme.coral;
        const mintColor = !isThemeDark && theme.lightMint ? theme.lightMint : theme.mint;
        const card = document.createElement("button");
        card.type = "button";
        card.className = "settings-choice-card" + (theme.name === active.name ? " active" : "");
        card.innerHTML = `
            <div class="settings-theme-preview is-accent-custom" style="--tw-bg:${surf.paper};--tw-side:${surf.sidebar};--tw-card:${surf.white};--tw-ink:${surf.ink};" aria-hidden="true">
                <div class="theme-win-side">
                    <span class="theme-win-logo"></span>
                    <span class="theme-win-pill" style="background:${limeColor};"></span>
                    <span class="theme-win-line"></span>
                    <span class="theme-win-line short"></span>
                </div>
                <div class="theme-win-main">
                    <span class="theme-win-top"></span>
                    <span class="theme-win-bubble user" style="border-color:${limeColor}66;"></span>
                    <span class="theme-win-bubble ai" style="background:${mintColor}33;"></span>
                    <span class="theme-win-composer" style="border-color:${limeColor}88;"><span style="background:${coralColor};"></span></span>
                </div>
            </div>
            <div class="accent-option-foot" style="width:100%;">
                <div class="accent-option-info">
                    <strong></strong>
                    <span class="settings-accent-dots">
                        <span style="background:${limeColor}"></span>
                        <span style="background:${coralColor}"></span>
                        <span style="background:${mintColor}"></span>
                    </span>
                </div>
                <i class="fa-solid fa-check accent-option-check"></i>
            </div>
        `;
        card.querySelector("strong").textContent = typeof window.formaT === "function" ? window.formaT(theme.name) : theme.name;
        card.addEventListener("click", () => {
            window.formaSelectAccent?.(theme.name);
            syncThemeCards();
            renderAccentGrid();
        });
        accentGrid.appendChild(card);
    });
}

window.addEventListener("DOMContentLoaded", renderAccentGrid);
renderAccentGrid();
window.addEventListener("forma:language-changed", () => {
    const activeTab = document.querySelector(".settings-tab.active")?.dataset?.tab;
    if (settingsDialog?.open && activeTab) selectSettingsTab(activeTab);
    syncSettingsModelDropdown();
    renderVerifiedCards();
    renderAccentGrid();
    renderVoiceProfilesGrid();
});

function syncThemeCards() {
    const activeAccent = window.formaGetActiveAccent?.();
    const isDefault = !activeAccent || Boolean(activeAccent.isDefault);
    const current = document.documentElement.dataset.theme === "light" ? "light" : "dark";
    lightBtn?.classList.toggle("active", isDefault && current === "light");
    darkBtn?.classList.toggle("active", isDefault && current === "dark");
}

function setThemeMode(targetTheme) {
    window.formaSetColorMode?.(targetTheme);
    syncThemeCards();
    renderAccentGrid();
}

lightBtn?.addEventListener("click", () => setThemeMode("light"));
darkBtn?.addEventListener("click", () => setThemeMode("dark"));
syncThemeCards();
