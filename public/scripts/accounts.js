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
    if(user?.id && !user.isGuest){
        saveNames([user,...savedNames().filter(a=>a.id!==user.id)]);
        syncAccountClock();
    }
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
    accountMenu.querySelector('[data-account-action="switch"]').hidden = false;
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

const switchDialog = document.getElementById("switchDialog");
const loginCodeForm = document.getElementById("loginCodeForm");
const authCodeError = document.getElementById("authCodeError");
let pendingLogin = null;
let expiresTimer, resendTimer;
let authRevision=0;
const resendLogin=document.getElementById("resendLogin");
const selectedAccount=document.getElementById("selectedAccount");
function knownEmail(entry){
    return typeof entry?.email==="string" && entry.email.length<=254 && /^[^@\s]+@[^@\s]+$/.test(entry.email) ? entry.email : "";
}
const savedNamesKey = "forma:account-labels:v1";
const accountPost = (action, data={}) => accountRequest("/api/auth/"+action, {
    method:"POST",body:JSON.stringify(data)
});
function savedNames(){
    try {
        const entries=JSON.parse(localStorage.getItem(savedNamesKey)||"[]");
        return entries.filter(x=>typeof x?.id==="string" && typeof x?.username==="string").slice(0,32);
    } catch { return []; }
}
function saveNames(entries){
    try { localStorage.setItem(savedNamesKey,JSON.stringify(entries.slice(0,32).map(({id,username,email})=>({id,username,email:knownEmail({email})})))); } catch {}
}
function notifyAccountTabs(){
    try { localStorage.setItem("forma:account-change",String(Date.now())); } catch {}
}
function reloadAccount(){
    notifyAccountTabs();
    location.reload();
}
window.addEventListener("storage",e=>{
    if(e.key==="forma:account-change")location.reload();
});
async function syncAccountClock(){
    if(!window.formaUser || window.formaUser.isGuest)return;
    const id=window.formaUser.id;
    try {
        const data=await accountRequest("/api/auth/accounts",{cache:"no-store"});
        if(window.formaUser?.id!==id)return;
        if(!data.accounts.some(a=>a.current && a.id===id))return location.reload();
        clearTimeout(expiresTimer);
        expiresTimer=setTimeout(syncAccountClock,Math.min(2147483000,Math.max(data.expiresAt-data.serverTime+500,1000)));
    } catch { clearTimeout(expiresTimer);expiresTimer=setTimeout(syncAccountClock,60000); }
}
window.addEventListener("pageshow",e=>{if(e.persisted)syncAccountClock()});
document.addEventListener("visibilitychange",()=>{if(!document.hidden)syncAccountClock()});
function switchError(error){
    const node=document.getElementById("switchError");
    node.textContent=error.message;
    node.hidden=false;
}
async function openSwitchDialog(){
    const list=document.getElementById("switchList");
    const deadline=document.getElementById("switchDeadline");
    const all=document.getElementById("signOutAll");
    list.replaceChildren();
    deadline.textContent="";
    all.hidden=true;
    document.getElementById("switchError").hidden=true;
    if(!switchDialog.open)switchDialog.showModal();
    try{
        const {accounts,expiresAt}=await accountRequest("/api/auth/accounts",{cache:"no-store"});
        if(!switchDialog.open)return;
        const known=savedNames();
        // Session summaries deliberately omit email. Preserve the local hint by user ID.
        for(const account of accounts)account.email=knownEmail(known.find(x=>x.id===account.id));
        const inactive=known.filter(old=>!accounts.some(a=>a.id===old.id));
        saveNames([...accounts,...inactive]);
        all.hidden=!accounts.length;
        deadline.textContent=expiresAt ? (window.formaT?.("Вход действует до")||"Вход действует до")+" "+new Date(expiresAt).toLocaleDateString(document.documentElement.lang||"ru",{day:"numeric",month:"long",year:"numeric"}) : "";
        for(const a of [...accounts,...inactive]){
            const expired=inactive.includes(a);
            const line=document.createElement("div");
            line.className="switch-line";
            const row=document.createElement("button");
            row.type="button";
            row.className="switch-row";
            row.disabled=!!a.current;
            const icon=document.createElement("span");
            icon.className="switch-icon";
            if(a.avatar)window.formaPhoto.paint(icon,{preferences:{avatar:a.avatar}});
            else icon.textContent=a.username.slice(0,1).toUpperCase();
            const label=document.createElement("strong");
            label.textContent=a.username;
            label.translate=false;
            const address=knownEmail(a);
            if(address){
                const hint=document.createElement("span");
                const [local,domain]=address.split("@");
                hint.textContent=local[0]+"•••@"+domain;
                hint.dir="ltr";
                label.append(hint);
            }
            const status=document.createElement("small");
            status.textContent=a.current?"Текущий":expired?"Войти":"Перейти";
            row.append(icon,label,status);
            row.onclick=async()=>{
                if(expired){switchDialog.close();showAuth(false,knownEmail(a));return}
                row.disabled=true;
                try{await accountPost("switch",{id:a.id});reloadAccount()}
                catch(e){await openSwitchDialog();switchError(e)}
            };
            line.append(row);
            if(expired){
                const forget=document.createElement("button");
                forget.className="forget-name";
                forget.type="button";
                forget.title="Убрать из списка";
                forget.setAttribute("aria-label","Убрать из списка "+a.username);
                forget.textContent="×";
                forget.onclick=()=>{saveNames(savedNames().filter(n=>n.id!==a.id));line.remove()};
                line.append(forget);
            }
            list.append(line);
        }
    }catch(e){switchError(e)}
}
document.getElementById("closeSwitch").onclick=()=>switchDialog.close();
document.getElementById("addAccount").onclick=()=>{switchDialog.close();showAuth(false)};
document.getElementById("signOutAll").onclick=async()=>{
    try{await accountPost("logout",{all:true});reloadAccount()}catch(e){switchError(e)}
};

function setAuthStep(code){
    loginCodeForm.hidden=!code;
    document.getElementById("socialButtons").classList.toggle("auth-off",code);
    document.querySelector("#authView .guest-entry").hidden=code || (!!window.formaUser && !window.formaUser.isGuest);
    loginForm.hidden=code||registering;
    registerForm.hidden=code||!registering;
    const tr=window.formaT||((s)=>s);
    document.getElementById("accountDialogTitle").textContent=tr(code?"Код входа":registering?"Регистрация":"Вход");
}
function chooseLogin(){
    if(savedNames().length)return openSwitchDialog();
    showAuth(false);
}
document.getElementById("changeLogin").onclick=()=>{
    accountDialog.close();
    chooseLogin();
};
function promptLoginCode(challenge){
    showAuth(false);
    pendingLogin=challenge;
    setAuthStep(true);
    document.getElementById("codeDestination").textContent=challenge.local
        ? "Код в терминале сервера. Действует 10 минут."
        : (window.formaT?.("Код отправлен на")||"Код отправлен на")+" "+challenge.email+". "+(window.formaT?.("Действует 10 минут.")||"Действует 10 минут.");
    const until=Date.now()+60000;
    resendLogin.hidden=!challenge.canResend;
    function tick(){
        const seconds=Math.max(0,Math.ceil((until-Date.now())/1000));
        resendLogin.disabled=seconds>0;
        resendLogin.textContent=seconds?"Повторить через "+seconds+" с":"Отправить код ещё раз";
        if(seconds)resendTimer=setTimeout(tick,1000);
    }
    if(challenge.canResend)tick();
    loginCodeForm.elements.verificationCode.focus();
}
resendLogin.onclick=async()=>{
    const ticket=pendingLogin;
    const submit=loginCodeForm.querySelector('[type="submit"]');
    if(!ticket?.canResend || resendLogin.disabled || submit.disabled)return;
    submit.disabled=resendLogin.disabled=true;
    authCodeError.hidden=true;
    try{
        const result=await accountPost("login",{challenge:ticket.challenge,email:ticket.email,resend:true});
        if(ticket===pendingLogin)promptLoginCode(result);
    }catch(error){
        if(ticket===pendingLogin){
            authCodeError.textContent=error.message;
            authCodeError.hidden=false;
            resendLogin.disabled=false;
        }
    }finally{submit.disabled=false}
};
for(const input of [loginCodeForm.elements.verificationCode,registerForm.elements.verificationCode]){
    input?.addEventListener("paste",event=>{
        const digits=event.clipboardData?.getData("text").replace(/[\s-]/g,"");
        if(!/^\d{6}$/.test(digits))return;
        event.preventDefault();
        input.value=digits;
        input.dispatchEvent(new Event("input",{bubbles:true}));
    });
}
function clearLogin(){
    authRevision++;
    clearTimeout(resendTimer);
    selectedAccount.hidden=true;
    loginForm.elements.email.closest("label").hidden=false;
    loginForm.elements.email.readOnly=false;
    pendingLogin=null;
    loginForm.reset();
    registerForm.reset();
    loginCodeForm.reset();
    authCodeError.hidden=true;
    for(const field of document.querySelectorAll("#authView .password-field input[type=text]")){
        field.closest(".password-field").querySelector("[data-password-toggle]").click();
    }
}
accountDialog.addEventListener("close",()=>{if(!accountDialog.open)clearLogin()});
document.getElementById("loginBack").onclick=()=>showAuth(false,pendingLogin?.email);
loginCodeForm.onsubmit=async e=>{
    e.preventDefault();
    const ticket=pendingLogin;
    if(!ticket || loginCodeForm.querySelector('[type="submit"]').disabled)return;
    const btn=loginCodeForm.querySelector('[type="submit"]');
    btn.disabled=true;
    authCodeError.hidden=true;
    try{
        const {challenge,email}=pendingLogin;
        const result=await accountPost("login",{challenge,email,verificationCode:loginCodeForm.elements.verificationCode.value});
        migrateLegacyLocalData(result.user,result.isOnlyAccount);
        reloadAccount();
    }catch(error){
        if(ticket!==pendingLogin)return;
        authCodeError.textContent=error.message;
        authCodeError.hidden=false;
        loginCodeForm.elements.verificationCode.select();
    }finally{btn.disabled=false}
};

function showAuth(register = false, email = "") {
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
    clearLogin();
    setAuthStep(false);
    accountDialog.setAttribute("aria-labelledby", "accountDialogTitle");
    document.getElementById("accountDialogClose")?.setAttribute("aria-label", tr(register ? "Закрыть окно регистрации" : "Закрыть окно входа"));
    if (!accountDialog.open) accountDialog.showModal();
    if(!register && knownEmail({email})){
        selectedAccount.hidden=false;
        document.getElementById("selectedAddress").textContent=email;
        loginForm.elements.email.value=email;
        loginForm.elements.email.readOnly=true;
        loginForm.elements.email.closest("label").hidden=true;
        loginForm.elements.password.focus();
    }else (register ? registerForm : loginForm).querySelector("input")?.focus();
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
    const email=formData.get("email");
    const revision=authRevision;
    submit.disabled = true;
    try {
        const result = await accountRequest("/api/auth/login", {
            method: "POST",
            body: JSON.stringify({
                email: formData.get("email"),
                password: formData.get("password")
            })
        });
        if(revision===authRevision && accountDialog.open && !registering && loginForm.elements.email.value===email)promptLoginCode(result);
    } catch (error) {
        if(revision!==authRevision)return;
        loginForm.elements.password.select();
        loginError.textContent = error.message;
        loginError.hidden = false;
    } finally {
        submit.disabled = false;
    }
});

const registerSendCodeBtn = document.getElementById("registerSendCodeBtn");
const registerCodeHint = document.getElementById("registerCodeHint");

registerForm.elements.email.addEventListener("input",()=>{
    registerCodeHint.hidden=true;
    registerForm.elements.verificationCode.value="";
});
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
    const revision=authRevision;
    registerSendCodeBtn.disabled = true;
    try {
        const res = await accountRequest("/api/auth/send-code", {
            method: "POST",
            body: JSON.stringify({ purpose: "register", email })
        });
        if(authRevision!==revision || emailInput.value.trim()!==email)return;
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
        notifyAccountTabs();
        if(window.formaUser && !window.formaUser.isGuest)return location.reload();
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
window.addEventListener("forma:require-account", chooseLogin);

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
        chooseLogin();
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
    if(button.dataset.accountAction==="switch")return openSwitchDialog();
    if(button.dataset.accountAction==="logout"){
        try{await accountPost("logout");reloadAccount()}
        catch(error){await openSwitchDialog();switchError(error)}
    }
});

(async () => {
    try {
        const social=await window.formaSocial();
        const me = await accountRequest("/api/auth/me");
        migrateLegacyLocalData(me.user, me.isOnlyAccount);
        if(social?.created)notifyAccountTabs();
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
        if(social?.needsCode)promptLoginCode(social);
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
        setAuthStep(!!pendingLogin);
    }
    if (typeof refreshUserLimits === "function") refreshUserLimits();
});

const limitRingWrap = document.getElementById("accountLimitRingWrap");
const limitRingBtn = document.getElementById("accountLimitRingBtn") || limitRingWrap;
const ringProgressDaily = document.getElementById("ringProgressDaily");
const ringProgress5h = document.getElementById("ringProgress5h");
const limitRingDot = document.getElementById("accountLimitRingDot");
const limit5hCount = document.getElementById("limit5hCount");
const limit5hBar = document.getElementById("limit5hBar");
const limit5hReset = document.getElementById("limit5hReset");
const limit24hCount = document.getElementById("limit24hCount");
const limit24hBar = document.getElementById("limit24hBar");
const limit24hReset = document.getElementById("limit24hReset");

const DAILY_CIRC = 2 * Math.PI * 14;
const FIVE_H_CIRC = 2 * Math.PI * 9.5;
let lastLimitsPayload = null;

function formatResetCountdown(resetAt, resetInSec) {
    const tr = typeof window.formaT === "function" ? window.formaT : (s) => s;
    const ms = resetAt ? Math.max(0, Number(resetAt) - Date.now()) : Math.max(0, Number(resetInSec || 0) * 1000);
    if (!ms) return tr("Сброс скоро");
    const totalMin = Math.ceil(ms / 60000);
    const h = Math.floor(totalMin / 60);
    const m = totalMin % 60;
    const lang = typeof window.formaGetLang === "function" ? window.formaGetLang() : "ru";
    if (lang === "en") return h > 0 ? `Resets in ${h}h ${m}m` : `Resets in ${m}m`;
    if (lang === "uk") return h > 0 ? `Скидання через ${h}г ${m}хв` : `Скидання через ${m}хв`;
    return h > 0 ? `Сброс через ${h}ч ${m}м` : `Сброс через ${m}м`;
}

function applyLimitRingState(ul) {
    if (!limitRingWrap || !ul) return;
    lastLimitsPayload = ul;
    limitRingWrap.hidden = false;

    const w5 = ul.fiveHour || ul.window5h || { limit: 45, remaining: 45, remainingPct: 100, resetAt: Date.now() };
    const w24 = ul.daily || ul.window24h || { limit: 120, remaining: 120, remainingPct: 100, resetAt: Date.now() };
    const pct5 = Math.max(0, Math.min(100, Number(w5.remainingPct ?? 100)));
    const pct24 = Math.max(0, Math.min(100, Number(w24.remainingPct ?? 100)));

    if (ringProgressDaily) {
        ringProgressDaily.style.strokeDasharray = DAILY_CIRC.toFixed(2);
        ringProgressDaily.style.strokeDashoffset = (DAILY_CIRC * (1 - pct24 / 100)).toFixed(2);
        ringProgressDaily.classList.toggle("is-warn", pct24 <= 30 && pct24 > 10);
        ringProgressDaily.classList.toggle("is-low", pct24 <= 10);
    }
    if (ringProgress5h) {
        ringProgress5h.style.strokeDasharray = FIVE_H_CIRC.toFixed(2);
        ringProgress5h.style.strokeDashoffset = (FIVE_H_CIRC * (1 - pct5 / 100)).toFixed(2);
        ringProgress5h.classList.toggle("is-warn", pct5 <= 30 && pct5 > 10);
        ringProgress5h.classList.toggle("is-low", pct5 <= 10);
    }
    const minPct = Math.min(pct5, pct24);
    if (limitRingDot) {
        limitRingDot.classList.toggle("is-warn", minPct <= 30 && minPct > 10);
        limitRingDot.classList.toggle("is-low", minPct <= 10);
    }

    if (limit5hCount) limit5hCount.textContent = `${w5.remaining} / ${w5.limit}`;
    if (limit5hBar) {
        limit5hBar.style.width = `${pct5}%`;
        limit5hBar.classList.toggle("is-warn", pct5 <= 30 && pct5 > 10);
        limit5hBar.classList.toggle("is-low", pct5 <= 10);
    }
    if (limit5hReset) limit5hReset.textContent = formatResetCountdown(w5.resetAt, w5.resetInSec);

    if (limit24hCount) limit24hCount.textContent = `${w24.remaining} / ${w24.limit}`;
    if (limit24hBar) {
        limit24hBar.style.width = `${pct24}%`;
        limit24hBar.classList.toggle("is-warn", pct24 <= 30 && pct24 > 10);
        limit24hBar.classList.toggle("is-low", pct24 <= 10);
    }
    if (limit24hReset) limit24hReset.textContent = formatResetCountdown(w24.resetAt, w24.resetInSec);
}

async function refreshUserLimits() {
    if (!limitRingWrap) return;
    try {
        const res = await fetch("/api/limits", { credentials: "same-origin" });
        if (!res.ok) return;
        const data = await res.json();
        if (data?.userLimits) applyLimitRingState(data.userLimits);
    } catch { /* ignore transient network error */ }
}

if (limitRingBtn && limitRingWrap) {
    limitRingBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        const nextOpen = !limitRingWrap.classList.contains("is-open");
        limitRingWrap.classList.toggle("is-open", nextOpen);
        limitRingBtn.setAttribute("aria-expanded", String(nextOpen));
        if (nextOpen) refreshUserLimits();
    });
    document.addEventListener("click", (e) => {
        if (!e.target.closest("#accountLimitRingWrap")) {
            limitRingWrap.classList.remove("is-open");
            limitRingBtn.setAttribute("aria-expanded", "false");
        }
    });
}

window.addEventListener("forma:limits-updated", refreshUserLimits);
window.addEventListener("forma:profile-updated", refreshUserLimits);
setInterval(() => {
    if (lastLimitsPayload && limitRingWrap && !limitRingWrap.hidden) {
        const w5 = lastLimitsPayload.fiveHour || lastLimitsPayload.window5h;
        const w24 = lastLimitsPayload.daily || lastLimitsPayload.window24h;
        if (limit5hReset && w5) limit5hReset.textContent = formatResetCountdown(w5.resetAt, w5.resetInSec);
        if (limit24hReset && w24) limit24hReset.textContent = formatResetCountdown(w24.resetAt, w24.resetInSec);
    }
}, 60000);
refreshUserLimits();
