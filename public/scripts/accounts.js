const accountDialog = document.getElementById("accountDialog");
const accountButton = document.getElementById("accountButton");
const accountMenuButton = document.getElementById("accountMenuButton");
const accountLabel = document.getElementById("accountLabel");
const accountMenu = document.getElementById("accountMenu");
const accountProfileCard = document.getElementById("accountProfileCard");
const authView = document.getElementById("authView");
const onboardingView = document.getElementById("onboardingView");
const loginForm = document.getElementById("loginForm");
const registerForm = document.getElementById("registerForm");
const loginError = document.getElementById("loginError");
const registerError = document.getElementById("registerError");
const preferencesError = document.getElementById("preferencesError");
const savePreferencesButton = document.getElementById("savePreferences");
const preferenceBackButton = document.getElementById("preferenceBack");
const preferenceGroups = [...document.querySelectorAll(".preference-group")];
const selectedPreferences = {};
let registering = false;
let onboardingForNewSession = false;
let preferenceStep = 0;
let preferenceAnimating = false;
let resolveAccountReady;

window.formaUser = null;
window.formaStorageKey = (key) => `${key}:${window.formaUser?.id || "signed-out"}`;
window.formaAccountReady = new Promise((resolve) => {
    resolveAccountReady = resolve;
});

function migrateLegacyLocalData(user, shouldMigrate) {
    if (!user || !shouldMigrate || localStorage.getItem("forma-ai-local-owner-v1")) return;
    const keys = [
        "forma-ai-chats-v1",
        "forma-ai-active-chat-v1",
        "forma-ai-user-memory-v1",
        "forma-ai-cross-chat-memory-v1"
    ];
    for (const key of keys) {
        const value = localStorage.getItem(key);
        const accountKey = `${key}:${user.id}`;
        if (value !== null && localStorage.getItem(accountKey) === null) {
            localStorage.setItem(accountKey, value);
        }
        localStorage.removeItem(key);
    }
    localStorage.setItem("forma-ai-local-owner-v1", user.id);
}

async function accountRequest(path, options = {}) {
    const response = await fetch(path, {
        ...options,
        headers: { "Content-Type": "application/json", ...options.headers }
    });
    if (response.status === 204) return null;
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "Не удалось выполнить запрос.");
    return data;
}

window.formaUpdatePreferences = async (preferences) => {
    const result = await accountRequest("/api/auth/profile", {
        method: "PATCH",
        body: JSON.stringify({ preferences })
    });
    setCurrentUser(result.user);
    window.dispatchEvent(new CustomEvent("forma:profile-updated", { detail: { user: result.user } }));
    return result.user;
};

function setCurrentUser(user) {
    window.formaUser = user;
    window.formaPhoto.refresh(user);
    const isGuest = user?.isGuest === true;
    const tr = (s) => (typeof window.formaT === "function" ? window.formaT(s) : s);
    document.body.classList.toggle("guest-mode", isGuest);
    accountLabel.textContent = isGuest ? tr("Гость") : user?.username || tr("Аккаунт");
    document.getElementById("accountSubLabel").textContent = isGuest ? tr("Гостевой режим") : user?.email || tr("Нажми, чтобы войти");
    document.getElementById("accountMenuName").textContent = isGuest ? tr("Гостевой режим") : user?.username || tr("Аккаунт");
    document.getElementById("accountMenuEmail").textContent = isGuest ? tr("Войди, чтобы сохранить историю") : user?.email || tr("Локальный профиль");
    document.getElementById("accountCardName").textContent = isGuest ? tr("Гостевой режим") : user?.username || tr("Аккаунт");
    document.getElementById("accountCardEmail").textContent = isGuest ? tr("Войди, чтобы сохранить историю") : user?.email || tr("Локальный профиль");
    document.getElementById("accountCardUsername").textContent = isGuest ? tr("Гость") : user?.username || tr("Аккаунт");
    document.getElementById("accountCardEmailDetail").textContent = isGuest ? tr("Не указана") : user?.email || tr("Не указана");
    accountButton.title = isGuest ? tr("Гостевой режим — войти в аккаунт") : user ? `${user.username} · ${user.email}` : tr("Войти в аккаунт");
    accountMenu.querySelector('[data-account-action="signin"]').hidden = !isGuest;
    accountMenu.querySelector('[data-account-action="preferences"]').hidden = isGuest || !user;
    accountMenu.querySelector('[data-account-action="memory"]').hidden = isGuest || !user;
    accountMenu.querySelector('[data-account-action="settings"]').hidden = !user;
    accountMenu.querySelector('[data-account-action="switch"]').hidden = isGuest || !user;
    accountMenu.querySelector('[data-account-action="logout"]').hidden = isGuest || !user;
}

async function beginGuestSession() {
    const button = document.getElementById("guestContinue");
    button.disabled = true;
    clearErrors();
    try {
        const result = await accountRequest("/api/guest/session");
        if (!result.guest) {
            finishAccountSetup(result.user);
            return;
        }
        setCurrentUser(result.user);
        accountDialog.close();
        resolveAccountReady(result.user);
        window.dispatchEvent(new CustomEvent("forma:account-ready", { detail: { user: result.user } }));
    } catch (error) {
        loginError.textContent = error.message;
        loginError.hidden = false;
        if (!accountDialog.open) accountDialog.showModal();
    } finally {
        button.disabled = false;
    }
}

function clearErrors() {
    [loginError, registerError, preferencesError].forEach((item) => {
        item.hidden = true;
        item.textContent = "";
    });
}

function showAuth(register = false) {
    registering = register;
    clearErrors();
    authView.hidden = false;
    onboardingView.hidden = true;
    loginForm.hidden = register;
    registerForm.hidden = !register;
    const regHint = document.getElementById("registerCodeHint");
    if (regHint) {
        regHint.hidden = true;
        regHint.textContent = "";
    }
    const tr = (s) => (typeof window.formaT === "function" ? window.formaT(s) : s);
    document.getElementById("accountDialogTitle").textContent = tr(register ? "Создай аккаунт" : "С возвращением");
    document.getElementById("authDescription").textContent = tr(register
        ? "Создайте профиль для сохранения чатов и настроек."
        : "Войдите, чтобы открыть свои диалоги и настройки.");
    accountDialog.setAttribute("aria-labelledby", "accountDialogTitle");
    document.getElementById("accountDialogClose")?.setAttribute("aria-label", tr(register ? "Закрыть окно регистрации" : "Закрыть окно входа"));
    if (!accountDialog.open) accountDialog.showModal();
    (register ? registerForm : loginForm).querySelector("input")?.focus();
}

function updatePreferenceButton() {
    const complete = preferenceGroups.every((group) => selectedPreferences[group.dataset.preferenceGroup]);
    const isLastStep = preferenceStep === preferenceGroups.length - 1;
    savePreferencesButton.hidden = !isLastStep;
    savePreferencesButton.disabled = !complete || !isLastStep;
    preferenceBackButton.disabled = preferenceStep === 0 || preferenceAnimating;
    document.getElementById("skipPreferences").disabled = preferenceAnimating;
}

function renderPreferenceStep(direction = "next") {
    preferenceGroups.forEach((group, index) => {
        group.hidden = index !== preferenceStep;
        if (index !== preferenceStep) return;
        group.classList.remove("enter-next", "enter-previous");
        void group.offsetWidth;
        group.classList.add(direction === "previous" ? "enter-previous" : "enter-next");
        for (const button of group.querySelectorAll("[data-value]")) {
            button.setAttribute("aria-pressed", String(button.dataset.value === selectedPreferences[group.dataset.preferenceGroup]));
        }
    });
    const tr = (s) => (typeof window.formaT === "function" ? window.formaT(s) : s);
    const questionNumber = preferenceStep + 1;
    const percentage = Math.round((questionNumber / preferenceGroups.length) * 100);
    document.getElementById("preferenceProgressText").textContent = tr(`Вопрос ${questionNumber} из ${preferenceGroups.length}`);
    document.getElementById("preferenceProgressPercent").textContent = `${percentage}%`;
    document.getElementById("preferenceProgressBar").style.width = `${percentage}%`;
    updatePreferenceButton();
}

function movePreferenceStep(direction) {
    if (preferenceAnimating) return;
    const nextStep = preferenceStep + direction;
    if (nextStep < 0 || nextStep >= preferenceGroups.length) return;
    preferenceAnimating = true;
    updatePreferenceButton();
    window.setTimeout(() => {
        preferenceStep = nextStep;
        preferenceAnimating = false;
        renderPreferenceStep(direction < 0 ? "previous" : "next");
    }, 170);
}

function showOnboarding(user, isFirstSetup = false) {
    clearErrors();
    authView.hidden = true;
    onboardingView.hidden = false;
    const tr = (s) => (typeof window.formaT === "function" ? window.formaT(s) : s);
    document.getElementById("onboardingTitle").textContent = tr(isFirstSetup ? "Настроим Forma" : "Персонализация");
    accountDialog.setAttribute("aria-labelledby", "onboardingTitle");
    document.getElementById("accountDialogClose")?.setAttribute("aria-label", tr("Закрыть окно персонализации"));
    const existing = user?.preferences || {};
    preferenceStep = 0;
    preferenceAnimating = false;
    for (const group of preferenceGroups) {
        const key = group.dataset.preferenceGroup;
        selectedPreferences[key] = existing[key] || "";
    }
    if (!accountDialog.open) accountDialog.showModal();
    renderPreferenceStep();
}

function finishAccountSetup(user) {
    setCurrentUser(user);
    accountDialog.close();
    resolveAccountReady(user);
    window.dispatchEvent(new CustomEvent("forma:account-ready", { detail: { user } }));
}

async function savePreferences(complete, skip = false) {
    preferencesError.hidden = true;
    savePreferencesButton.disabled = true;
    try {
        const preferences = { onboardingComplete: complete };
        if (!skip) Object.assign(preferences, selectedPreferences);
        const result = await accountRequest("/api/auth/profile", {
            method: "PATCH",
            body: JSON.stringify({ preferences })
        });
        const user = result.user;
        setCurrentUser(user);
        if (registering || onboardingForNewSession) {
            registering = false;
            onboardingForNewSession = false;
            finishAccountSetup(user);
        }
        else {
            accountDialog.close();
            resolveAccountReady(user);
            window.dispatchEvent(new CustomEvent("forma:profile-updated", { detail: { user } }));
        }
    } catch (error) {
        preferencesError.textContent = error.message;
        preferencesError.hidden = false;
        updatePreferenceButton();
    }
}

loginForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    clearErrors();
    const formData = new FormData(loginForm);
    const submit = loginForm.querySelector("[type=submit]");
    submit.disabled = true;
    try {
        const result = await accountRequest("/api/auth/login", {
            method: "POST",
            body: JSON.stringify({
                email: formData.get("email"),
                password: formData.get("password")
            })
        });
        migrateLegacyLocalData(result.user, result.isOnlyAccount);
        registering = false;
        setCurrentUser(result.user);
        if (!result.user.preferences.onboardingComplete) {
            onboardingForNewSession = true;
            showOnboarding(result.user, true);
        } else {
            finishAccountSetup(result.user);
        }
    } catch (error) {
        loginError.textContent = error.message;
        loginError.hidden = false;
    } finally {
        submit.disabled = false;
    }
});

const registerSendCodeBtn = document.getElementById("registerSendCodeBtn");
const registerCodeHint = document.getElementById("registerCodeHint");

registerSendCodeBtn?.addEventListener("click", async () => {
    clearErrors();
    const emailInput = registerForm.querySelector('input[name="email"]');
    const email = String(emailInput?.value || "").trim();
    if (!email) {
        registerError.textContent = "Сначала введите адрес электронной почты.";
        registerError.hidden = false;
        emailInput?.focus();
        return;
    }
    registerSendCodeBtn.disabled = true;
    try {
        const res = await accountRequest("/api/auth/send-code", {
            method: "POST",
            body: JSON.stringify({ purpose: "register", email })
        });
        registerCodeHint.textContent = res.devCode
            ? `SMTP не настроен — ваш код подтверждения: ${res.devCode}`
            : `Код подтверждения отправлен на ${res.email}. Проверьте почту.`;
        registerCodeHint.hidden = false;
        document.getElementById("registerVerificationCode")?.focus();
    } catch (error) {
        registerError.textContent = error.message;
        registerError.hidden = false;
    } finally {
        registerSendCodeBtn.disabled = false;
    }
});

registerForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    clearErrors();
    const formData = new FormData(registerForm);
    const verificationCode = String(formData.get("verificationCode") || "").trim();
    if (!/^\d{6}$/.test(verificationCode)) {
        registerError.textContent = "Нажмите «Отправить код» и введите 6-значный код с почты.";
        registerError.hidden = false;
        document.getElementById("registerVerificationCode")?.focus();
        return;
    }
    const submit = registerForm.querySelector("[type=submit]");
    submit.disabled = true;
    try {
        const result = await accountRequest("/api/auth/register", {
            method: "POST",
            body: JSON.stringify({
                username: formData.get("username"),
                email: formData.get("email"),
                dateOfBirth: formData.get("dateOfBirth"),
                password: formData.get("password"),
                verificationCode
            })
        });
        migrateLegacyLocalData(result.user, result.migrateLegacyData);
        registering = true;
        onboardingForNewSession = true;
        setCurrentUser(result.user);
        showOnboarding(result.user, true);
    } catch (error) {
        registerError.textContent = error.message;
        registerError.hidden = false;
    } finally {
        submit.disabled = false;
    }
});

document.querySelectorAll("[data-auth-view]").forEach((button) => {
    button.addEventListener("click", () => showAuth(button.dataset.authView === "register"));
});

document.querySelectorAll(".preference-group [data-value]").forEach((button) => {
    button.addEventListener("click", () => {
        if (preferenceAnimating) return;
        const group = button.closest(".preference-group");
        selectedPreferences[group.dataset.preferenceGroup] = button.dataset.value;
        group.querySelectorAll("[data-value]").forEach((option) => {
            option.setAttribute("aria-pressed", String(option === button));
        });
        updatePreferenceButton();
        if (preferenceStep < preferenceGroups.length - 1) movePreferenceStep(1);
    });
});

savePreferencesButton.addEventListener("click", () => savePreferences(true));
document.getElementById("skipPreferences").addEventListener("click", () => savePreferences(true, true));
preferenceBackButton.addEventListener("click", () => movePreferenceStep(-1));
document.getElementById("guestContinue").addEventListener("click", beginGuestSession);
window.addEventListener("forma:require-account", () => showAuth(false));

document.querySelectorAll("[data-password-toggle]").forEach((button) => {
    button.addEventListener("click", () => {
        const input = button.closest(".password-field").querySelector("input");
        const visible = input.type === "password";
        input.type = visible ? "text" : "password";
        button.setAttribute("aria-label", visible ? "Скрыть пароль" : "Показать пароль");
        button.title = visible ? "Скрыть пароль" : "Показать пароль";
        button.querySelector("i").className = visible ? "fa-regular fa-eye-slash" : "fa-regular fa-eye";
    });
});

function closeAccountPopovers() {
    accountMenu.hidden = true;
    accountProfileCard.hidden = true;
    accountMenuButton.setAttribute("aria-expanded", "false");
    accountButton.setAttribute("aria-expanded", "false");
}

accountButton.addEventListener("click", () => {
    const open = accountProfileCard.hidden;
    closeAccountPopovers();
    accountProfileCard.hidden = !open;
    accountButton.setAttribute("aria-expanded", String(open));
});

accountMenuButton.addEventListener("click", () => {
    const open = accountMenu.hidden;
    closeAccountPopovers();
    accountMenu.hidden = !open;
    accountMenuButton.setAttribute("aria-expanded", String(open));
});

document.addEventListener("click", (event) => {
    if (!event.target.closest(".account-control")) {
        closeAccountPopovers();
    }
});

accountMenu.addEventListener("click", async (event) => {
    const button = event.target.closest("[data-account-action]");
    if (!button) return;
    closeAccountPopovers();
    if (button.dataset.accountAction === "preferences" && window.formaUser) {
        registering = false;
        showOnboarding(window.formaUser);
        return;
    }
    if (button.dataset.accountAction === "signin") {
        showAuth(false);
        return;
    }
    if (button.dataset.accountAction === "memory") {
        window.dispatchEvent(new CustomEvent("forma:open-memory"));
        return;
    }
    if (button.dataset.accountAction === "settings") {
        window.dispatchEvent(new CustomEvent("forma:open-settings"));
        return;
    }
    if (button.dataset.accountAction === "switch" || button.dataset.accountAction === "logout") {
        try {
            await accountRequest("/api/auth/logout", { method: "POST", body: "{}" });
            if (button.dataset.accountAction === "logout") {
                await beginGuestSession();
            } else {
                setCurrentUser(null);
                window.dispatchEvent(new CustomEvent("forma:account-logout"));
                showAuth(false);
            }
        } catch (error) {
            loginError.textContent = error.message;
            loginError.hidden = false;
            showAuth(false);
        }
    }
});

(async () => {
    try {
        await window.formaSocial();
        const me = await accountRequest("/api/auth/me");
        migrateLegacyLocalData(me.user, me.isOnlyAccount);
        if (!me.user) {
            await beginGuestSession();
        } else if (!me.user.preferences.onboardingComplete) {
            setCurrentUser(me.user);
            onboardingForNewSession = true;
            showOnboarding(me.user, true);
            resolveAccountReady(null);
        } else {
            setCurrentUser(me.user);
            resolveAccountReady(me.user);
            window.dispatchEvent(new CustomEvent("forma:profile-updated", { detail: { user: me.user } }));
        }
    } catch (error) {
        resolveAccountReady(null);
        showAuth(false);
        const message = document.getElementById("loginError");
        message.textContent = typeof window.formaT === "function" ? window.formaT(error.message) : error.message;
        message.hidden = false;
    }
})();

window.addEventListener("forma:language-changed", () => {
    if (typeof window.formaUser !== "undefined") setCurrentUser(window.formaUser);
    if (onboardingView && !onboardingView.hidden) {
        document.getElementById("onboardingTitle").textContent = (window.formaT || ((s) => s))(
            onboardingForNewSession ? "Настроим Forma" : "Персонализация"
        );
        renderPreferenceStep("next");
    } else if (accountDialog?.open && authView && !authView.hidden) {
        const tr = window.formaT || ((s) => s);
        document.getElementById("accountDialogTitle").textContent = tr(registering ? "Создай аккаунт" : "С возвращением");
        document.getElementById("authDescription").textContent = tr(registering
            ? "Создайте профиль для сохранения чатов и настроек."
            : "Войдите, чтобы открыть свои диалоги и настройки.");
    }
});
