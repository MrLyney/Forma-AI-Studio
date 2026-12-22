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

    // 3. Hands-Free Voice Dialogue Toggle (3-Language Auto-Detect RU/UK/EN + TTS Barge-In + Cancel Recovery)
    const voiceBtn = document.getElementById("voiceInputBtn");
    let handsFreeEnabled = false;
    let handsFreeBtn = null;
    let activeRec = null;
    let recEpoch = 0;
    let submitTimer = 0;
    let restartTimer = 0;
    let ttsSpeaking = false;
    let ttsText = "";
    let ttsStartedAt = 0;
    let ttsEndedAt = 0;
    let lastVoiceSubmitText = "";
    let lastVoiceSubmitAt = 0;
    let detectedVoiceLang = "";
    let vadDisabledForSession = false;

    let vadStream = null;
    let vadAudioCtx = null;
    let vadAnalyser = null;
    let vadRafTimer = 0;
    let turnRecorder = null;
    let turnChunks = [];
    let turnRecording = false;
    let vadSpeechFrames = 0;
    let vadSilenceSince = 0;
    let vadStartedAt = 0;
    let vadNoiseFloor = 0.008;
    let vadCalibFrames = 0;
    let transcribeInFlight = false;

    const STOP_VOICE_ONLY_RE = /^(?:стоп|хватит|подожди|стой|перебиваю|замолчи|тише|отмена|stop|wait|cancel|quiet|hold on|зупинись|досить|почекай|скасуй)[.!?\s]*$/i;
    const BARGE_IN_TRIGGER_RE = /(?:^|\s)(?:стоп|хватит|подожди|стой|перебиваю|замолчи|тише|отмена|stop|wait|cancel|quiet|hold on|зупинись|досить|почекай|скасуй)(?=\s|$|[.,!?])/i;
    const UKRAINIAN_SPEECH_RE = /(?:^|[^\p{L}\p{N}])(?:що|як|чи|це|він|вона|вони|будь ласка|дякую|привіт|доброго|ранок|вечір|справи|можна|чому|коли|де|скільк\p{L}*|треба|немає|нічого|зараз|сьогодні|українськ\p{L}*|будь|хочу|скажи|розкажи|покажи|знайди|порівняй)(?=$|[^\p{L}\p{N}])/iu;

    function detectVoiceSpeechLang(text, preferredLang = "") {
        const clean = String(text || "").trim();
        const safePref = ["ru", "uk", "en"].includes(String(preferredLang || "").toLowerCase())
            ? String(preferredLang).toLowerCase()
            : "";
        if (clean) {
            if (/[іїєґ]/iu.test(clean)) return "uk";
            if (UKRAINIAN_SPEECH_RE.test(clean) && !/[ыэъё]/iu.test(clean)) return "uk";
            if (/[а-яё]/iu.test(clean)) {
                return safePref === "uk" && !/[ыэъё]/iu.test(clean) ? "uk" : "ru";
            }
            if (/[a-z]{2,}/i.test(clean)) return "en";
        }
        return safePref || "ru";
    }

    function voiceLangToBcp47(lang) {
        if (lang === "uk") return "uk-UA";
        if (lang === "en") return "en-US";
        return "ru-RU";
    }

    const VOICE_PROFILE_STORAGE_KEY = "forma-voice-profile";
    const FORMA_VOICE_PROFILES = [
        {
            id: "aurora",
            name: { ru: "Аврора", uk: "Аврора", en: "Aurora" },
            role: { ru: "Спокойный баланс", uk: "Спокійний баланс", en: "Balanced Clarity" },
            desc: {
                ru: "Мягкий, ясный женский тембр для повседневного общения и поиска.",
                uk: "М’який, чіткий жіночий тембр для щоденного спілкування та пошуку.",
                en: "Calm, warm female tone tuned for everyday conversation and research."
            },
            sample: {
                ru: "Привет! Я Аврора. Подскажу факты и помогу с любой задачей.",
                uk: "Привіт! Я Аврора. Підкажу факти й допоможу з будь-яким завданням.",
                en: "Hello! I am Aurora. Ask me anything and I will help right away."
            },
            pitch: 1.08,
            rate: 1.0,
            voiceHints: ["svetlana", "irina", "lesya", "polina", "aria", "jenny", "zira", "samantha", "female"],
            avatarSvg: `<svg width="26" height="26" viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="14" cy="11" r="4.5"/><path d="M6.5 23.5c1.6-4.1 4.4-5.8 7.5-5.8s5.9 1.7 7.5 5.8"/><path d="M14 2.5v2M7 5l1.3 1.4M21 5l-1.3 1.4"/></svg>`
        },
        {
            id: "orion",
            name: { ru: "Орион", uk: "Оріон", en: "Orion" },
            role: { ru: "Технический баритон", uk: "Технічний баритон", en: "Deep Analyst" },
            desc: {
                ru: "Уверенный мужской голос для архитектуры, кода и глубоких разборов.",
                uk: "Впевнений чоловічий голос для архітектури, коду та глибокого аналізу.",
                en: "Steady lower baritone tailored for engineering, code, and analysis."
            },
            sample: {
                ru: "На связи Орион. Готов разобрать код, логи и архитектуру проекта.",
                uk: "На зв’язку Оріон. Готовий розібрати код, логи та архітектуру проєкту.",
                en: "Orion online. Ready to review code, architecture, and systems."
            },
            pitch: 0.86,
            rate: 0.96,
            voiceHints: ["dmitry", "ostap", "pavel", "david", "guy", "andrew", "daniel", "male"],
            avatarSvg: `<svg width="26" height="26" viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="14,3 23,8.5 23,19.5 14,25 5,19.5 5,8.5"/><path d="M8.5 13h11M11 17.5h6"/></svg>`
        },
        {
            id: "lyra",
            name: { ru: "Лира", uk: "Ліра", en: "Lyra" },
            role: { ru: "Живой темп", uk: "Жвавий темп", en: "Energetic Muse" },
            desc: {
                ru: "Лёгкий и выразительный голос для динамичных идей и быстрых диалогов.",
                uk: "Легкий і виразний голос для динамічних ідей та швидких діалогів.",
                en: "Bright, expressive delivery built for fast brainstorming and dialogue."
            },
            sample: {
                ru: "Привет! Это Лира — давай быстро придумаем и проверим крутую идею!",
                uk: "Привіт! Це Ліра — нумо швидко вигадаємо й перевіримо круту ідею!",
                en: "Hi! I am Lyra — let us brainstorm fast and explore something new!"
            },
            pitch: 1.18,
            rate: 1.08,
            voiceHints: ["dariya", "kateryna", "emma", "ava", "hazel", "tessa", "female"],
            avatarSvg: `<svg width="26" height="26" viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 16v-2a8 8 0 0 1 16 0v2"/><rect x="4" y="15" width="4" height="7" rx="2"/><rect x="20" y="15" width="4" height="7" rx="2"/><path d="M11 21c1.8 1.4 4.2 1.4 6 0"/></svg>`
        },
        {
            id: "atlas",
            name: { ru: "Атлас", uk: "Атлас", en: "Atlas" },
            role: { ru: "Наставник", uk: "Наставник", en: "Calm Mentor" },
            desc: {
                ru: "Неспешный глубокий тон для обучения, пошаговых гайдов и чтения.",
                uk: "Неспішний глибокий тон для навчання, покрокових порад і пояснень.",
                en: "Measured, grounded voice suited for step-by-step teaching and study."
            },
            sample: {
                ru: "Здравствуйте. Я Атлас. Объясню сложную тему спокойно и по шагам.",
                uk: "Вітаю. Я Атлас. Поясню складну тему спокійно та крок за кроком.",
                en: "Greetings. I am Atlas. I will walk you through every detail clearly."
            },
            pitch: 0.78,
            rate: 0.91,
            voiceHints: ["ostap", "dmitry", "george", "mark", "ryan", "male"],
            avatarSvg: `<svg width="26" height="26" viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="14" cy="14" r="9.5"/><ellipse cx="14" cy="14" rx="4.2" ry="9.5"/><path d="M5 14h18"/></svg>`
        },
        {
            id: "solaris",
            name: { ru: "Солярис", uk: "Соляріс", en: "Solaris" },
            role: { ru: "Студийный ИИ", uk: "Студійний ШІ", en: "Studio Core" },
            desc: {
                ru: "Ровный нейтральный синтез в духе бортового научного ассистента.",
                uk: "Рівний нейтральний синтез у стилі бортового наукового асистента.",
                en: "Clean, neutral studio cadence inspired by orbital AI systems."
            },
            sample: {
                ru: "Система Солярис активна. Голосовой канал и синтез настроены.",
                uk: "Система Соляріс активна. Голосовий канал та синтез налаштовані.",
                en: "Solaris core active. Voice synthesis channel calibrated and ready."
            },
            pitch: 1.0,
            rate: 1.03,
            voiceHints: ["google", "microsoft", "natural", "enhanced"],
            avatarSvg: `<svg width="26" height="26" viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="14" cy="14" r="3.5"/><circle cx="14" cy="14" r="8"/><path d="M14 2.5v3M14 22.5v3M2.5 14h3M22.5 14h3"/></svg>`
        },
        {
            id: "pulse",
            name: { ru: "Пульс", uk: "Пульс", en: "Pulse" },
            role: { ru: "Новости и сводки", uk: "Новини та факти", en: "Briefing Pro" },
            desc: {
                ru: "Чёткий репортёрский тембр и ускоренная подача для быстрых сводок.",
                uk: "Чіткий репортерський тембр і прискорена подача для новин і фактів.",
                en: "Crisp broadcaster cadence built for rapid news and live summaries."
            },
            sample: {
                ru: "Пульс в эфире. Главные факты и свежие обновления за секунду.",
                uk: "Пульс в ефірі. Головні факти та свіжі оновлення за секунду.",
                en: "Pulse live. Delivering headlines and verified summaries rapidly."
            },
            pitch: 0.94,
            rate: 1.12,
            voiceHints: ["brian", "christopher", "maxim", "vladimir", "guy"],
            avatarSvg: `<svg width="26" height="26" viewBox="0 0 28 28" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 15h4l2.5-7 3.5 12 3-8 2 3h5"/><circle cx="14" cy="14" r="10.5" stroke-dasharray="3 3"/></svg>`
        }
    ];

    function getActiveVoiceProfileId() {
        const pref = window.formaUser?.preferences?.voiceProfile;
        if (FORMA_VOICE_PROFILES.some((p) => p.id === pref)) return pref;
        const stored = localStorage.getItem(VOICE_PROFILE_STORAGE_KEY);
        if (FORMA_VOICE_PROFILES.some((p) => p.id === stored)) return stored;
        return FORMA_VOICE_PROFILES[0].id;
    }

    function getActiveVoiceProfile() {
        const id = getActiveVoiceProfileId();
        return FORMA_VOICE_PROFILES.find((p) => p.id === id) || FORMA_VOICE_PROFILES[0];
    }

    function setActiveVoiceProfileId(profileId) {
        const found = FORMA_VOICE_PROFILES.find((p) => p.id === profileId) || FORMA_VOICE_PROFILES[0];
        localStorage.setItem(VOICE_PROFILE_STORAGE_KEY, found.id);
        if (window.formaUser?.preferences) window.formaUser.preferences.voiceProfile = found.id;
        syncHandsFreeBtnTooltip();
        window.dispatchEvent(new CustomEvent("forma:voice-profile-sync", { detail: { profile: found } }));
        return found;
    }

    function applyVoiceProfileToUtterance(utter, text, preferredLang = "") {
        const profile = getActiveVoiceProfile();
        const profileIdx = FORMA_VOICE_PROFILES.findIndex((p) => p.id === profile.id);
        const uiLang = typeof window.formaGetLang === "function" ? window.formaGetLang() : "ru";
        const replyLang = detectVoiceSpeechLang(text, preferredLang || uiLang);
        utter.lang = voiceLangToBcp47(replyLang);
        utter.pitch = profile.pitch;
        utter.rate = profile.rate;
        try {
            const voices = window.speechSynthesis?.getVoices?.() || [];
            const langVoices = voices.filter((v) => String(v.lang || "").toLowerCase().startsWith(replyLang));
            if (langVoices.length) {
                const hinted = langVoices.find((v) => profile.voiceHints.some((h) => String(v.name || "").toLowerCase().includes(h)));
                utter.voice = hinted || langVoices[Math.max(0, profileIdx) % langVoices.length];
            }
        } catch {}
        return { profile, lang: replyLang };
    }

    function syncHandsFreeBtnTooltip() {
        if (!handsFreeBtn) return;
        const lang = typeof window.formaGetLang === "function" ? window.formaGetLang() : "ru";
        const activeProf = getActiveVoiceProfile();
        const profName = activeProf.name[lang] || activeProf.name.ru;
        handsFreeBtn.title = `${tr("Живой голосовой диалог (авто-отправка и озвучивание)")} · ${profName}`;
    }

    window.formaVoiceProfiles = FORMA_VOICE_PROFILES;
    window.formaGetActiveVoiceProfile = getActiveVoiceProfile;
    window.formaSetVoiceProfile = setActiveVoiceProfileId;
    window.formaApplyVoiceProfile = applyVoiceProfileToUtterance;
    window.addEventListener("forma:account-ready", (ev) => {
        const pref = ev?.detail?.user?.preferences?.voiceProfile;
        if (pref && FORMA_VOICE_PROFILES.some((p) => p.id === pref)) {
            setActiveVoiceProfileId(pref);
        }
    });
    window.addEventListener("forma:profile-updated", (ev) => {
        const pref = ev?.detail?.user?.preferences?.voiceProfile;
        if (pref && FORMA_VOICE_PROFILES.some((p) => p.id === pref)) {
            setActiveVoiceProfileId(pref);
        }
    });

    function updateVoiceLangBadge(lang = "") {
        if (!handsFreeBtn) return;
        const badge = handsFreeBtn.querySelector(".voice-lang-tag");
        if (!badge) return;
        const label = lang === "uk" ? "UA" : lang === "en" ? "EN" : lang === "ru" ? "RU" : "AUTO";
        badge.textContent = label;
    }

    function normalizeSpeechCompare(value) {
        return String(value || "")
            .toLowerCase()
            .replace(/[^\p{L}\p{N}\s]+/gu, " ")
            .replace(/\s+/g, " ")
            .trim();
    }

    function isLikelyTtsEcho(spoken, reference) {
        const spokenNorm = normalizeSpeechCompare(spoken);
        const refNorm = normalizeSpeechCompare(reference);
        if (spokenNorm.length < 3) return true;
        if (BARGE_IN_TRIGGER_RE.test(spokenNorm)) return false;
        if (!refNorm) return false;
        if (refNorm.includes(spokenNorm)) return true;
        const spokenWords = spokenNorm.split(" ").filter((w) => w.length >= 2);
        if (spokenWords.length <= 1) return true;
        const refWords = new Set(refNorm.split(" ").filter((w) => w.length >= 2));
        const matched = spokenWords.filter((w) => refWords.has(w)).length;
        return spokenWords.length <= 6 && (matched / spokenWords.length) >= 0.78;
    }

    function isCurrentlyGenerating() {
        return Boolean(document.querySelector("#composer .is-stop"));
    }

    function stopActiveRecognition() {
        recEpoch += 1;
        clearTimeout(submitTimer);
        submitTimer = 0;
        clearTimeout(restartTimer);
        restartTimer = 0;
        if (activeRec) {
            const rec = activeRec;
            activeRec = null;
            rec.onresult = null;
            rec.onerror = null;
            rec.onend = null;
            try { rec.abort(); } catch {
                try { rec.stop(); } catch {}
            }
        }
    }

    function stopVadRecorder(discard = true) {
        if (turnRecorder) {
            const rec = turnRecorder;
            turnRecorder = null;
            if (discard) {
                rec.ondataavailable = null;
                rec.onstop = null;
            }
            if (rec.state !== "inactive") {
                try { rec.stop(); } catch {}
            }
        }
        if (discard) turnChunks = [];
        turnRecording = false;
        vadSpeechFrames = 0;
        vadSilenceSince = 0;
    }

    function teardownVad() {
        clearInterval(vadRafTimer);
        vadRafTimer = 0;
        stopVadRecorder(true);
        if (vadStream) {
            try { vadStream.getTracks().forEach((t) => t.stop()); } catch {}
            vadStream = null;
        }
        if (vadAudioCtx) {
            try { vadAudioCtx.close(); } catch {}
            vadAudioCtx = null;
        }
        vadAnalyser = null;
        vadCalibFrames = 0;
        vadNoiseFloor = 0.008;
        transcribeInFlight = false;
        handsFreeBtn?.classList.remove("is-transcribing");
    }

    function cancelTts() {
        if (ttsSpeaking) ttsEndedAt = Date.now();
        ttsSpeaking = false;
        ttsText = "";
        ttsStartedAt = 0;
        try { window.speechSynthesis?.cancel(); } catch {}
    }

    function disableHandsFree() {
        handsFreeEnabled = false;
        handsFreeBtn?.classList.remove("is-active", "is-transcribing");
        handsFreeBtn?.setAttribute("aria-pressed", "false");
        updateVoiceLangBadge("");
        stopActiveRecognition();
        teardownVad();
        cancelTts();
    }

    function scheduleListenRestart(delay = 260) {
        clearTimeout(restartTimer);
        restartTimer = setTimeout(() => {
            restartTimer = 0;
            if (!handsFreeEnabled) return;
            if (vadStream && vadAnalyser) return;
            if (!ttsSpeaking && !isCurrentlyGenerating()) {
                startHandsFreeListen({ bargeIn: false });
            }
        }, delay);
    }

    function submitVoiceQuestion(questionText, voiceLang = "") {
        const clean = String(questionText || "").trim();
        const msgInput = document.getElementById("messageInput");
        const composer = document.getElementById("composer");
        if (!composer || !msgInput) return;
        stopActiveRecognition();
        if (STOP_VOICE_ONLY_RE.test(clean)) {
            msgInput.value = "";
            msgInput.dispatchEvent(new Event("input"));
            scheduleListenRestart(220);
            return;
        }
        if (clean.length < 2) {
            scheduleListenRestart(260);
            return;
        }
        const resolvedLang = detectVoiceSpeechLang(clean, voiceLang || detectedVoiceLang);
        detectedVoiceLang = resolvedLang;
        updateVoiceLangBadge(resolvedLang);
        const now = Date.now();
        if (clean === lastVoiceSubmitText && now - lastVoiceSubmitAt < 2500) {
            msgInput.value = "";
            msgInput.dispatchEvent(new Event("input"));
            scheduleListenRestart(300);
            return;
        }
        if (isCurrentlyGenerating()) {
            scheduleListenRestart(350);
            return;
        }
        lastVoiceSubmitText = clean;
        lastVoiceSubmitAt = now;
        window.formaPendingVoiceLang = resolvedLang;
        window.formaPendingVoiceInput = true;
        msgInput.value = clean;
        msgInput.dispatchEvent(new Event("input"));
        composer.requestSubmit();
    }

    function blobToBase64(blob) {
        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => {
                const res = String(reader.result || "");
                const idx = res.indexOf(",");
                resolve(idx >= 0 ? res.slice(idx + 1) : res);
            };
            reader.onerror = () => reject(reader.error || new Error("Audio read failed"));
            reader.readAsDataURL(blob);
        });
    }

    async function processRecordedUtterance(blob, mimeType, echoSnapshot) {
        if (!handsFreeEnabled || !blob || blob.size < 900) return;
        transcribeInFlight = true;
        handsFreeBtn?.classList.add("is-transcribing");
        try {
            const audioBase64 = await blobToBase64(blob);
            if (!handsFreeEnabled || !audioBase64) return;
            const resp = await fetch("/api/voice/transcribe", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    audioBase64,
                    mimeType: mimeType || "audio/webm",
                    hintLanguage: detectedVoiceLang || (typeof window.formaGetLang === "function" ? window.formaGetLang() : "ru")
                })
            });
            if (!handsFreeEnabled) return;
            if (!resp.ok) {
                if (resp.status === 503 || resp.status === 429) {
                    vadDisabledForSession = true;
                    teardownVad();
                    startHandsFreeListen({ bargeIn: ttsSpeaking });
                }
                return;
            }
            const data = await resp.json();
            if (data?.configured === false) {
                vadDisabledForSession = true;
                teardownVad();
                startHandsFreeListen({ bargeIn: ttsSpeaking });
                return;
            }
            const transcript = String(data?.transcript || "").trim();
            if (!transcript || data?.isNoiseOrSilence) return;
            if (echoSnapshot && isLikelyTtsEcho(transcript, echoSnapshot)) return;
            const lang = detectVoiceSpeechLang(transcript, data?.language || detectedVoiceLang);
            detectedVoiceLang = lang;
            updateVoiceLangBadge(lang);
            if (STOP_VOICE_ONLY_RE.test(transcript)) {
                cancelTts();
                const msgInput = document.getElementById("messageInput");
                if (msgInput) {
                    msgInput.value = "";
                    msgInput.dispatchEvent(new Event("input"));
                }
                return;
            }
            if (ttsSpeaking) cancelTts();
            submitVoiceQuestion(transcript, lang);
        } catch {
            // Transient network error: keep VAD listening without stalling
        } finally {
            transcribeInFlight = false;
            handsFreeBtn?.classList.remove("is-transcribing");
        }
    }

    async function startMultilingualVadSession() {
        const canVad = !vadDisabledForSession
            && !window.formaUser?.isGuest
            && Boolean(navigator.mediaDevices?.getUserMedia)
            && typeof MediaRecorder !== "undefined"
            && typeof (window.AudioContext || window.webkitAudioContext) === "function";
        if (!canVad) return false;
        try {
            const stream = await navigator.mediaDevices.getUserMedia({
                audio: {
                    echoCancellation: true,
                    noiseSuppression: true,
                    autoGainControl: true
                }
            });
            if (!handsFreeEnabled) {
                stream.getTracks().forEach((t) => t.stop());
                return false;
            }
            const AudioCtx = window.AudioContext || window.webkitAudioContext;
            const ctx = new AudioCtx();
            const source = ctx.createMediaStreamSource(stream);
            const analyser = ctx.createAnalyser();
            analyser.fftSize = 1024;
            source.connect(analyser);

            vadStream = stream;
            vadAudioCtx = ctx;
            vadAnalyser = analyser;
            vadNoiseFloor = 0.008;
            vadCalibFrames = 0;

            const preferredMimes = [
                "audio/webm;codecs=opus",
                "audio/webm",
                "audio/ogg;codecs=opus",
                "audio/mp4"
            ];
            const chosenMime = preferredMimes.find((m) => MediaRecorder.isTypeSupported?.(m)) || "";
            const samples = new Float32Array(analyser.fftSize);

            vadRafTimer = setInterval(() => {
                if (!handsFreeEnabled || !vadAnalyser || !vadStream) return;
                if (isCurrentlyGenerating() || transcribeInFlight) {
                    if (turnRecording) stopVadRecorder(true);
                    return;
                }
                vadAnalyser.getFloatTimeDomainData(samples);
                let sumSq = 0;
                for (let i = 0; i < samples.length; i++) sumSq += samples[i] * samples[i];
                const rms = Math.sqrt(sumSq / samples.length);

                if (!turnRecording && !ttsSpeaking && vadCalibFrames < 18) {
                    vadNoiseFloor = vadCalibFrames === 0 ? rms : (vadNoiseFloor * 0.8 + rms * 0.2);
                    vadCalibFrames += 1;
                }
                const speechThresh = Math.max(vadNoiseFloor * 2.5, ttsSpeaking ? 0.065 : 0.022);
                const now = Date.now();
                const isSpeech = rms > speechThresh;

                if (isSpeech) {
                    vadSilenceSince = 0;
                    if (!turnRecording) {
                        turnRecording = true;
                        turnChunks = [];
                        vadSpeechFrames = 1;
                        vadStartedAt = now;
                        const echoSnap = ttsSpeaking || (now - ttsEndedAt < 900) ? ttsText : "";
                        try {
                            const rec = chosenMime
                                ? new MediaRecorder(vadStream, { mimeType: chosenMime })
                                : new MediaRecorder(vadStream);
                            turnRecorder = rec;
                            rec.ondataavailable = (ev) => {
                                if (ev.data && ev.data.size > 0) turnChunks.push(ev.data);
                            };
                            rec.onstop = () => {
                                const chunks = turnChunks.slice();
                                const frames = vadSpeechFrames;
                                turnChunks = [];
                                turnRecording = false;
                                turnRecorder = null;
                                vadSpeechFrames = 0;
                                vadSilenceSince = 0;
                                if (!handsFreeEnabled || frames < 4 || !chunks.length) return;
                                const blobType = rec.mimeType || chosenMime || "audio/webm";
                                processRecordedUtterance(new Blob(chunks, { type: blobType }), blobType, echoSnap);
                            };
                            rec.start(220);
                        } catch {
                            vadDisabledForSession = true;
                            teardownVad();
                            startHandsFreeListen({ bargeIn: ttsSpeaking });
                        }
                    } else {
                        vadSpeechFrames += 1;
                        if (ttsSpeaking && vadSpeechFrames >= 5 && now - ttsStartedAt >= 320) {
                            cancelTts();
                        }
                        if (now - vadStartedAt >= 18_000) {
                            stopVadRecorder(false);
                        }
                    }
                } else if (turnRecording) {
                    if (!vadSilenceSince) vadSilenceSince = now;
                    if (now - vadSilenceSince >= 850) {
                        stopVadRecorder(false);
                    }
                }
            }, 50);

            return true;
        } catch (err) {
            if (err?.name === "NotAllowedError" || err?.name === "PermissionDeniedError") {
                disableHandsFree();
                window.formaShowToast?.(tr("Доступ к микрофону запрещён."));
                return true;
            }
            teardownVad();
            return false;
        }
    }

    if (voiceBtn?.parentElement) {
        handsFreeBtn = document.createElement("button");
        handsFreeBtn.type = "button";
        handsFreeBtn.id = "voiceHandsFreeBtn";
        handsFreeBtn.className = "voice-handsfree-pill";
        handsFreeBtn.setAttribute("aria-pressed", "false");
        handsFreeBtn.innerHTML = `<i class="fa-solid fa-headset" aria-hidden="true"></i><span>${tr("Живой диалог")}</span><span class="voice-lang-tag">AUTO</span>`;
        syncHandsFreeBtnTooltip();
        voiceBtn.insertAdjacentElement("afterend", handsFreeBtn);

        handsFreeBtn.addEventListener("click", async () => {
            const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
            const hasMediaVad = Boolean(navigator.mediaDevices?.getUserMedia && typeof MediaRecorder !== "undefined");
            if (!SpeechRec && !hasMediaVad) {
                window.formaShowToast?.(tr("Голосовой ввод поддерживается в Chrome, Edge и Safari."));
                return;
            }
            if (handsFreeEnabled) {
                disableHandsFree();
                return;
            }
            handsFreeEnabled = true;
            handsFreeBtn.classList.add("is-active");
            handsFreeBtn.setAttribute("aria-pressed", "true");
            updateVoiceLangBadge(detectedVoiceLang || "");
            window.formaShowToast?.(tr("Живой диалог включён: говорите — я отвечу голосом."));

            const vadStarted = await startMultilingualVadSession();
            if (!vadStarted && handsFreeEnabled && !isCurrentlyGenerating() && !ttsSpeaking) {
                startHandsFreeListen({ bargeIn: false });
            }
        });

        voiceBtn.addEventListener("click", () => {
            if (handsFreeEnabled) {
                stopActiveRecognition();
                stopVadRecorder(true);
                cancelTts();
            }
        });

        window.addEventListener("forma:language-changed", () => {
            if (!handsFreeBtn) return;
            syncHandsFreeBtnTooltip();
            const span = handsFreeBtn.querySelector("span:not(.voice-lang-tag)");
            if (span) span.textContent = tr("Живой диалог");
        });
    }

    function startHandsFreeListen({ bargeIn = false } = {}) {
        if (!handsFreeEnabled) return;
        if (vadStream && vadAnalyser) return;
        const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
        const msgInput = document.getElementById("messageInput");
        const composer = document.getElementById("composer");
        if (!SpeechRec || !msgInput || !composer) return;
        if (!bargeIn && isCurrentlyGenerating()) return;

        stopActiveRecognition();
        const myEpoch = recEpoch;
        const rec = new SpeechRec();
        activeRec = rec;
        const uiLang = typeof window.formaGetLang === "function" ? window.formaGetLang() : "ru";
        const listenLang = detectedVoiceLang || uiLang;
        rec.lang = voiceLangToBcp47(listenLang);
        rec.interimResults = true;
        rec.continuous = bargeIn;

        let capturedText = "";
        let bargeInTriggered = !bargeIn;
        let resultOffset = 0;

        rec.onresult = (ev) => {
            if (myEpoch !== recEpoch || !handsFreeEnabled) return;
            let raw = "";
            for (let i = resultOffset; i < ev.results.length; i++) {
                raw += `${ev.results[i][0].transcript} `;
            }
            const cur = raw.trim();
            if (!cur) return;

            if (!bargeInTriggered && ttsSpeaking) {
                if (Date.now() - ttsStartedAt < 320 && cur.split(/\s+/).length <= 1) {
                    return;
                }
                if (isLikelyTtsEcho(cur, ttsText)) {
                    return;
                }
                bargeInTriggered = true;
                cancelTts();
            }

            if (STOP_VOICE_ONLY_RE.test(cur)) {
                capturedText = "";
                msgInput.value = "";
                msgInput.dispatchEvent(new Event("input"));
                clearTimeout(submitTimer);
                submitTimer = setTimeout(() => {
                    if (myEpoch !== recEpoch || !handsFreeEnabled) return;
                    resultOffset = ev.results.length;
                    if (bargeIn) {
                        stopActiveRecognition();
                        scheduleListenRestart(200);
                    }
                }, 420);
                return;
            }

            const guessLang = detectVoiceSpeechLang(cur, listenLang);
            if (guessLang && guessLang !== detectedVoiceLang) {
                detectedVoiceLang = guessLang;
                updateVoiceLangBadge(guessLang);
            }

            capturedText = cur.slice(0, 4000);
            msgInput.value = capturedText;
            msgInput.dispatchEvent(new Event("input"));

            if (bargeIn) {
                clearTimeout(submitTimer);
                const lastRes = ev.results[ev.results.length - 1];
                const debounceMs = lastRes?.isFinal ? 520 : 1050;
                submitTimer = setTimeout(() => {
                    if (myEpoch !== recEpoch || !handsFreeEnabled) return;
                    if (capturedText.length >= 2) {
                        submitVoiceQuestion(capturedText, detectedVoiceLang || listenLang);
                    }
                }, debounceMs);
            }
        };

        rec.onerror = (ev) => {
            if (myEpoch !== recEpoch) return;
            if (ev?.error === "not-allowed" || ev?.error === "service-not-allowed") {
                disableHandsFree();
                window.formaShowToast?.(tr("Доступ к микрофону запрещён."));
            }
        };

        rec.onend = () => {
            if (myEpoch !== recEpoch) return;
            activeRec = null;
            clearTimeout(submitTimer);
            submitTimer = 0;
            if (!handsFreeEnabled) return;
            if (ttsSpeaking && bargeIn) {
                try { startHandsFreeListen({ bargeIn: true }); } catch {}
                return;
            }
            if (bargeInTriggered && capturedText.length >= 2 && !isCurrentlyGenerating()) {
                submitVoiceQuestion(capturedText, detectedVoiceLang || listenLang);
                return;
            }
            if (!ttsSpeaking && !isCurrentlyGenerating()) {
                scheduleListenRestart(260);
            }
        };

        try {
            rec.start();
        } catch {
            if (myEpoch === recEpoch) {
                activeRec = null;
                if (handsFreeEnabled && !ttsSpeaking && !isCurrentlyGenerating()) {
                    scheduleListenRestart(450);
                }
            }
        }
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
        if (!clean) {
            scheduleListenRestart(240);
            return;
        }
        stopActiveRecognition();
        cancelTts();
        try {
            const utter = new SpeechSynthesisUtterance(clean);
            const uiLang = typeof window.formaGetLang === "function" ? window.formaGetLang() : "ru";
            applyVoiceProfileToUtterance(utter, clean, detectedVoiceLang || uiLang);
            ttsSpeaking = true;
            ttsText = clean;
            ttsStartedAt = Date.now();
            const finishPlayback = () => {
                if (!ttsSpeaking) return;
                ttsEndedAt = Date.now();
                ttsSpeaking = false;
                ttsText = "";
                ttsStartedAt = 0;
                stopActiveRecognition();
                if (handsFreeEnabled && !isCurrentlyGenerating()) {
                    scheduleListenRestart(260);
                }
            };
            utter.onend = finishPlayback;
            utter.onerror = finishPlayback;
            window.speechSynthesis.speak(utter);
            if (!vadStream || !vadAnalyser) {
                setTimeout(() => {
                    if (handsFreeEnabled && ttsSpeaking) {
                        startHandsFreeListen({ bargeIn: true });
                    }
                }, 260);
            }
        } catch {
            ttsSpeaking = false;
            ttsText = "";
            if (handsFreeEnabled) scheduleListenRestart(300);
        }
    });

    const recoverVoiceAfterStop = () => {
        if (!handsFreeEnabled) return;
        cancelTts();
        stopActiveRecognition();
        stopVadRecorder(true);
        lastVoiceSubmitText = "";
        lastVoiceSubmitAt = 0;
        scheduleListenRestart(280);
    };
    window.addEventListener("forma:reply-aborted", recoverVoiceAfterStop);
    window.addEventListener("forma:reply-error", recoverVoiceAfterStop);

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
