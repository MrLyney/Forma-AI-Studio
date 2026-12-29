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

    // 3. Hands-Free Voice Dialogue Toggle (Native 3-Language SpeechRecognition + Human 3F/3M Voices)
    const voiceBtn = document.getElementById("voiceInputBtn");
    let handsFreeEnabled = false;
    let handsFreeBtn = null;
    let activeRec = null;
    let recEpoch = 0;
    let restartTimer = 0;
    let ttsSpeaking = false;
    let micReadyAt = 0;
    let lastVoiceSubmitText = "";
    let lastVoiceSubmitAt = 0;
    let detectedVoiceLang = "";
    let pinnedVoiceLang = "";
    let cachedVoicesList = [];

    const STOP_VOICE_ONLY_RE = /^(?:стоп|хватит|подожди|стой|перебиваю|замолчи|тише|отмена|stop|wait|cancel|quiet|hold on|зупинись|досить|почекай|скасуй)[.!?\s]*$/i;
    const UKRAINIAN_SPEECH_RE = /(?:^|[^\p{L}\p{N}])(?:що|шо|як|чи|це|він|вона|вони|будь ласка|дякую|привіт|привит|доброго|ранок|вечір|справи|можна|чому|коли|де|скільк\p{L}*|скильк\p{L}*|треба|немає|нічого|зараз|сьогодні|українськ\p{L}*|будь|хочу|скажи|розкажи|покажи|знайди|порівняй|переклади)(?=$|[^\p{L}\p{N}])/iu;
    const EN_PHONETIC_CYRILLIC_RE = /(?:^|[^\p{L}\p{N}])(?:хеллоу|хелло|хай|хау\s+ар\s+ю|вот\s+ис|вотс\s+зе|тенк\s+ю|гуд\s+морнинг|гуд\s+бай|плиз|сорри|ай\s+вонт|ай\s+нид|кэн\s+ю|телл\s+ми|спик\s+инглиш|по-?английски|английск\p{L}*\s+язык)(?=$|[^\p{L}\p{N}])/iu;
    const EXPLICIT_LANG_CMD_RE = {
        en: /(?:^|[^\p{L}\p{N}])(?:speak\s+english|switch\s+to\s+english|по-?английски|на\s+английском|англійською)(?=$|[^\p{L}\p{N}])/iu,
        uk: /(?:^|[^\p{L}\p{N}])(?:speak\s+ukrainian|українською|по-?украински|на\s+украинском)(?=$|[^\p{L}\p{N}])/iu,
        ru: /(?:^|[^\p{L}\p{N}])(?:speak\s+russian|по-?русски|на\s+русском|російською)(?=$|[^\p{L}\p{N}])/iu
    };

    function detectVoiceSpeechLang(text, preferredLang = "") {
        const clean = String(text || "").trim();
        const safePref = ["ru", "uk", "en"].includes(String(preferredLang || "").toLowerCase())
            ? String(preferredLang).toLowerCase()
            : "";
        if (clean) {
            if (EXPLICIT_LANG_CMD_RE.en.test(clean)) return "en";
            if (EXPLICIT_LANG_CMD_RE.uk.test(clean)) return "uk";
            if (EXPLICIT_LANG_CMD_RE.ru.test(clean)) return "ru";
            if (/[іїєґ]/iu.test(clean)) return "uk";
            if (UKRAINIAN_SPEECH_RE.test(clean) && !/[ыэъё]/iu.test(clean)) return "uk";
            if (EN_PHONETIC_CYRILLIC_RE.test(clean)) return "en";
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
    const LEGACY_VOICE_MAP = {
        aurora: "alisa",
        lyra: "sofia",
        solaris: "polina",
        orion: "dmitry",
        atlas: "maxim",
        pulse: "artem"
    };
    const FEMALE_VOICE_RE = /^(?:svetlana|dariya|irina|polina|kateryna|lesya|alyona|tatyana|elena|milena|natasha|aria|jenny|emma|ava|sonia|libby|michelle|clara|samantha|victoria|karen|tessa|hazel|zira|katya|female|женск|ирина|алиcа|алиса|татьяна|милена|елена|светлана|наталья|ксения|женский|женская|katja|alyona|ekaterina|googlefemale)$/i;
    const MALE_VOICE_RE = /^(?:dmitry|ostap|pavel|maxim|artem|yuri|alex|guy|andrew|brian|christopher|eric|ryan|george|daniel|david|mark|thomas|arthur|male|мужск|павел|дмитрий|дмитро|максим|артём|остап|юрий|мужской|мужчина|yuri|alex|aleksandr|milovan)$/i;
    const NATURAL_VOICE_RE = /natural|online|neural|wavenet|studio|enhanced|premium|google/i;

    // 3 Female + 3 Male natural-toned profiles (minimal pitch shift to preserve human timbre)
    const FORMA_VOICE_PROFILES = [
        {
            id: "alisa",
            gender: "female",
            name: { ru: "Алиса", uk: "Аліса", en: "Alisa" },
            role: { ru: "Женский · Тёплый и спокойный", uk: "Жіночий · Теплий і спокійний", en: "Female · Warm & Calm" },
            desc: {
                ru: "Мягкий, естественный женский голос для комфортного живого общения.",
                uk: "М’який, природний жіночий голос для комфортного живого спілкування.",
                en: "Soft, natural female voice tuned for comfortable everyday conversation."
            },
            sample: {
                ru: "Привет! Я Алиса. Готова обсудить любые вопросы и помочь с поиском.",
                uk: "Привіт! Я Аліса. Готова обговорити будь-які питання та допомогти.",
                en: "Hello! I am Alisa. Ask me anything and let us talk naturally."
            },
            pitch: 1,
            rate: 1.07,
            voiceHints: ["svetlana", "aria", "lesya", "polina", "irina", "google русский"],
        },
        {
            id: "sofia",
            gender: "female",
            name: { ru: "София", uk: "Софія", en: "Sofia" },
            role: { ru: "Женский · Живой и мягкий", uk: "Жіночий · Живий і м’який", en: "Female · Warm & Lively" },
            desc: {
                ru: "Выразительный и лёгкий женский тембр без резких перепадов.",
                uk: "Виразний і легкий жіночий тембр для жвавих діалогів та ідей.",
                en: "Expressive, natural female tone tailored for fluid dialogue and ideas."
            },
            sample: {
                ru: "Привет! Меня зовут София. Давай разберём всё по порядку и без лишней воды.",
                uk: "Привіт! Мене звати Софія. Розберімо все по черзі та зрозуміло.",
                en: "Hi! I am Sofia. Let us break everything down clearly together."
            },
            pitch: 1.1,
            rate: 1.19,
            voiceHints: ["dariya", "jenny", "kateryna", "emma", "ava", "elena"],
        },
        {
            id: "polina",
            gender: "female",
            name: { ru: "Полина", uk: "Поліна", en: "Polina" },
            role: { ru: "Женский · Чёткий и деловой", uk: "Жіночий · Чіткий і діловий", en: "Female · Clear & Crisp" },
            desc: {
                ru: "Собранный женский голос с чёткой дикцией для фактов, чтения и работы.",
                uk: "Зібраний жіночий голос із чіткою дикцією для фактів та роботи.",
                en: "Articulate female cadence designed for clear briefings and study."
            },
            sample: {
                ru: "Здравствуйте! Я Полина. Зачитаю факты, выводы и ключевые детали.",
                uk: "Вітаю! Я Поліна. Озвучу факти, висновки та головні деталі.",
                en: "Greetings! I am Polina. Here to deliver verified facts clearly."
            },
            pitch: 0.94,
            rate: 1.15,
            voiceHints: ["polina", "sonia", "milena", "katya", "zira", "samantha"],
        },
        {
            id: "dmitry",
            gender: "male",
            name: { ru: "Дмитрий", uk: "Дмитро", en: "Dmitry" },
            role: { ru: "Мужской · Глубокий баритон", uk: "Чоловічий · Глибокий баритон", en: "Male · Deep Baritone" },
            desc: {
                ru: "Спокойный, ровный мужской баритон для технических разборов и кода.",
                uk: "Спокійний, рівний чоловічий баритон для технічних розборів і коду.",
                en: "Calm, grounded male baritone ideal for engineering and analysis."
            },
            sample: {
                ru: "Привет, на связи Дмитрий. Спокойно разберём код, логи и архитектуру.",
                uk: "Привіт, на зв’язку Дмитро. Спокійно розберемо код та архітектуру.",
                en: "Hello, Dmitry speaking. Ready for deep technical discussions."
            },
            pitch: 0.86,
            rate: 1.05,
            voiceHints: ["dmitry", "andrew", "george", "david", "daniel"],
        },
        {
            id: "maxim",
            gender: "male",
            name: { ru: "Максим", uk: "Максим", en: "Maxim" },
            role: { ru: "Мужской · Естественный и ясный", uk: "Чоловічий · Природний і ясний", en: "Male · Natural & Clear" },
            desc: {
                ru: "Живой нейтральный мужской голос с естественной интонацией собеседника.",
                uk: "Живий нейтральний чоловічий голос із природною інтонацією.",
                en: "Natural conversational male tone with clear, balanced pacing."
            },
            sample: {
                ru: "Привет! Это Максим. Спрашивай о чём угодно — отвечу кратко и по делу.",
                uk: "Привіт! Це Максим. Запитуй про що завгодно — відповім по суті.",
                en: "Hey there, I am Maxim. Ask anything and we will figure it out fast."
            },
            pitch: 0.97,
            rate: 1.12,
            voiceHints: ["pavel", "guy", "ostap", "mark", "ryan"],
        },
        {
            id: "artem",
            gender: "male",
            name: { ru: "Артём", uk: "Артем", en: "Artem" },
            role: { ru: "Мужской · Дружелюбный тембр", uk: "Чоловічий · Дружній тембр", en: "Male · Friendly Tone" },
            desc: {
                ru: "Энергичный мужской голос для повседневных вопросов и свежих новостей.",
                uk: "Енергійний чоловічий голос для щоденних питань і свіжих новин.",
                en: "Warm, upbeat male delivery great for quick answers and news."
            },
            sample: {
                ru: "Привет! Я Артём. Подскажу свежие новости, цены и идеи за пару секунд.",
                uk: "Привіт! Я Артем. Підкажу свіжі новини, ціни та ідеї за мить.",
                en: "Hi! I am Artem. Here to help with fresh news and everyday answers."
            },
            pitch: 1.05,
            rate: 1.21,
            voiceHints: ["maxim", "brian", "christopher", "eric", "ostap", "dmitry"],
        }
    ];

    function refreshVoicesCache() {
        try {
            const list = window.speechSynthesis?.getVoices?.();
            if (Array.isArray(list)) cachedVoicesList = list;
        } catch {}
        return cachedVoicesList;
    }

    if (typeof window !== "undefined" && "speechSynthesis" in window) {
        refreshVoicesCache();
        try { window.speechSynthesis.addEventListener?.("voiceschanged", refreshVoicesCache); } catch {}
    }

    function getActiveVoiceProfileId() {
        const pref = LEGACY_VOICE_MAP[window.formaUser?.preferences?.voiceProfile] || window.formaUser?.preferences?.voiceProfile;
        if (FORMA_VOICE_PROFILES.some((p) => p.id === pref)) return pref;
        const rawStored = localStorage.getItem(VOICE_PROFILE_STORAGE_KEY);
        const stored = LEGACY_VOICE_MAP[rawStored] || rawStored;
        if (FORMA_VOICE_PROFILES.some((p) => p.id === stored)) return stored;
        return FORMA_VOICE_PROFILES[0].id;
    }

    function getActiveVoiceProfile() {
        const id = getActiveVoiceProfileId();
        return FORMA_VOICE_PROFILES.find((p) => p.id === id) || FORMA_VOICE_PROFILES[0];
    }

    function setActiveVoiceProfileId(profileId) {
        const mapped = LEGACY_VOICE_MAP[profileId] || profileId;
        const found = FORMA_VOICE_PROFILES.find((p) => p.id === mapped) || FORMA_VOICE_PROFILES[0];
        localStorage.setItem(VOICE_PROFILE_STORAGE_KEY, found.id);
        if (window.formaUser?.preferences) window.formaUser.preferences.voiceProfile = found.id;
        syncHandsFreeBtnTooltip();
        window.dispatchEvent(new CustomEvent("forma:voice-profile-sync", { detail: { profile: found } }));
        return found;
    }

    function selectNaturalBrowserVoice(profile, replyLang) {
        const candidates = refreshVoicesCache().filter(v => v.lang?.split(/[-_]/)[0].toLowerCase() === replyLang)
            .filter(v => {
                const name = v.name.toLowerCase().split(/[^\p{L}]+/u);
                const female = name.some(x => FEMALE_VOICE_RE.test(x));
                const male = name.some(x => MALE_VOICE_RE.test(x));
                return profile.gender === "female" ? female && !male : male && !female;
            });
        const used = new Set();
        for (const p of FORMA_VOICE_PROFILES.filter(p=>p.gender===profile.gender)) {
            const score = v => {
                const hint = p.voiceHints.findIndex(h=>v.name.toLowerCase().includes(h));
                return (hint < 0 ? 0 : 80-hint*4) + (NATURAL_VOICE_RE.test(v.name) ? 25 : 0)
                    - (used.has(v.voiceURI || v.name) ? 200 : 0);
            };
            const voice = candidates.sort((a,b)=>score(b)-score(a))[0];
            if (!voice || p.id === profile.id) return voice;
            used.add(voice.voiceURI || voice.name);
        }
    }

    let currentAudio, context;
    const samples = new Map();
    // Suppress the microphone across all chunks, device speech and the speaker tail.
    function micBlocked() {
        return Boolean(currentAudio) || Date.now() < micReadyAt;
    }
    window.formaMicBlocked = micBlocked;
    function endAudio(job) {
        if (currentAudio !== job) return;
        currentAudio = null;
        micReadyAt = Date.now() + 650;
        job.finish?.();
        if (handsFreeEnabled) scheduleListenRestart(650);
    }
    function stopAudio(owner) {
        const job = currentAudio;
        if (!job || (owner && owner !== job.owner)) return;
        job.controller.abort();
        job.source?.stop();
        if (job.native) window.speechSynthesis?.cancel();
        endAudio(job);
    }
    window.formaStopAudio = stopAudio;
    window.formaUnlockAudio = () => {
        try {
            context ||= new (window.AudioContext || window.webkitAudioContext)();
            context.resume().catch(()=>{});
        } catch {}
    };

    async function loadSpeech(job, text) {
        const key = job.profile.id + ":" + text;
        if (job.owner === "preview" && samples.has(key)) return samples.get(key);
        const timeout = new AbortController();
        const cancel = () => timeout.abort();
        job.controller.signal.addEventListener("abort",cancel);
        const timer = setTimeout(cancel, 24000);
        try {
            const res = await fetch("/api/voice/speak", {
                method:"POST", headers:{"Content-Type":"application/json"},
                body:JSON.stringify({profile:job.profile.id,text}), signal:timeout.signal
            });
            if (!res.ok || !res.headers.get("content-type")?.startsWith("audio/")) throw Error();
            const data = await res.arrayBuffer();
            let buffer;
            if (res.headers.get("content-type").includes("wav")) buffer = await context.decodeAudioData(data);
            else {
                const pcm = new Int16Array(data);
                buffer = context.createBuffer(1,pcm.length,24000);
                const out = buffer.getChannelData(0);
                for (let i=0;i<pcm.length;i++) out[i]=pcm[i]/32768;
            }
            if (job.owner==="preview") samples.set(key,buffer);
            return buffer;
        } finally {
            clearTimeout(timer);
            job.controller.signal.removeEventListener("abort",cancel);
        }
    }

    function playSpeech(job,buffer) {
        return new Promise(resolve=>{
            const source=context.createBufferSource();
            job.source=source;
            source.buffer=buffer;
            source.playbackRate.value=1.04;
            source.connect(context.destination);
            source.onended=()=>{source.disconnect();job.source=null;resolve();};
            source.start();
        });
    }

    window.formaSpeak = async (owner,text,lang,finish,profile=getActiveVoiceProfile()) => {
        stopAudio();
        stopActiveRecognition();
        window.formaAbortDictation?.();
        const job = currentAudio = {owner,profile,finish,controller:new AbortController()};
        window.formaUnlockAudio();
        const parts=[];
        let rest=text.trim();
        while(rest.length>520) {
            const start=rest.slice(0,520);
            const end=Math.max(start.lastIndexOf(". "),start.lastIndexOf("? "),start.lastIndexOf("! "));
            const cut=end>170 ? end+1 : start.lastIndexOf(" ")>150 ? start.lastIndexOf(" ") : 520;
            parts.push(rest.slice(0,cut));
            rest=rest.slice(cut).trimStart();
        }
        if(rest) parts.push(rest);
        let i=0;
        try {
            if(!context || context.state==="closed") throw Error();
            const load = n=>loadSpeech(job,parts[n]).catch(()=>null);
            let next=load(0);
            for(;i<parts.length;i++) {
                const buffer=await next;
                if(currentAudio!==job) return;
                if(!buffer || context.state!=="running") throw Error();
                if(i+1<parts.length) next=load(i+1);
                await playSpeech(job,buffer);
                if(currentAudio!==job) return;
            }
        } catch {
            if(currentAudio!==job) return;
            job.controller.abort();
            const msg=(ru,uk,en)=>window.formaShowToast?.(({ru,uk,en})[window.formaGetLang?.()]||ru);
            const voice=selectNaturalBrowserVoice(profile,detectVoiceSpeechLang(text,lang));
            if(voice && window.SpeechSynthesisUtterance) {
                msg("Временно используется голос устройства","Тимчасово використовується голос пристрою","Using device voice temporarily");
                const utter=new SpeechSynthesisUtterance(parts.slice(i).join(" "));
                Object.assign(utter,{voice,lang:voice.lang,pitch:profile.pitch,rate:profile.rate});
                job.native=true;
                utter.onend=utter.onerror=()=>{endAudio(job);};
                try { window.speechSynthesis.speak(utter); return; } catch {}
            }
            msg("Выбранный голос временно недоступен","Обраний голос тимчасово недоступний","Selected voice temporarily unavailable");
        }
        endAudio(job);
    };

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
    window.addEventListener("forma:account-ready", (ev) => {
        const pref = ev?.detail?.user?.preferences?.voiceProfile;
        if (pref) setActiveVoiceProfileId(pref);
    });
    window.addEventListener("forma:profile-updated", (ev) => {
        const pref = ev?.detail?.user?.preferences?.voiceProfile;
        if (pref) setActiveVoiceProfileId(pref);
    });

    function updateVoiceLangBadge(lang = "") {
        if (!handsFreeBtn) return;
        const badge = handsFreeBtn.querySelector(".voice-lang-tag");
        if (!badge) return;
        const active = pinnedVoiceLang || lang;
        const label = active === "uk" ? "UA" : active === "en" ? "EN" : active === "ru" ? "RU" : "AUTO";
        badge.textContent = label;
    }

    function isCurrentlyGenerating() {
        return Boolean(document.querySelector("#composer .is-stop"));
    }

    function stopActiveRecognition() {
        recEpoch += 1;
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

    function cancelTts() {
        ttsSpeaking = false;
        stopAudio("live");
    }

    function disableHandsFree() {
        handsFreeEnabled = false;
        pinnedVoiceLang = "";
        handsFreeBtn?.classList.remove("is-active");
        handsFreeBtn?.setAttribute("aria-pressed", "false");
        updateVoiceLangBadge("");
        stopActiveRecognition();
        cancelTts();
    }

    function scheduleListenRestart(delay = 220) {
        clearTimeout(restartTimer);
        if (!handsFreeEnabled || currentAudio) return;
        restartTimer = setTimeout(() => {
            restartTimer = 0;
            if (handsFreeEnabled && !ttsSpeaking && !isCurrentlyGenerating()) startHandsFreeListen();
        }, Math.max(delay, micReadyAt - Date.now()));
    }

    document.getElementById("composer")?.addEventListener("submit", () => {
        stopActiveRecognition();
        window.formaAbortDictation?.();
    }, true);

    function submitVoiceQuestion(questionText, voiceLang = "") {
        if (micBlocked()) return;
        const clean = String(questionText || "").trim();
        const msgInput = document.getElementById("messageInput");
        const composer = document.getElementById("composer");
        if (!composer || !msgInput) return;
        stopActiveRecognition();
        if (STOP_VOICE_ONLY_RE.test(clean)) {
            msgInput.value = "";
            msgInput.dispatchEvent(new Event("input"));
            scheduleListenRestart(200);
            return;
        }
        if (clean.length < 2) {
            scheduleListenRestart(220);
            return;
        }
        const resolvedLang = pinnedVoiceLang || detectVoiceSpeechLang(clean, voiceLang || detectedVoiceLang);
        detectedVoiceLang = resolvedLang;
        updateVoiceLangBadge(resolvedLang);
        const now = Date.now();
        if (clean === lastVoiceSubmitText && now - lastVoiceSubmitAt < 2500) {
            msgInput.value = "";
            msgInput.dispatchEvent(new Event("input"));
            scheduleListenRestart(260);
            return;
        }
        if (isCurrentlyGenerating()) {
            scheduleListenRestart(320);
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

    handsFreeBtn = document.getElementById("voiceHandsFreeBtn");
    if (handsFreeBtn) {
        syncHandsFreeBtnTooltip();
        handsFreeBtn.insertAdjacentHTML("beforeend", '<span class="voice-lang-tag" title="AUTO / RU / UA / EN">AUTO</span>');
        handsFreeBtn.addEventListener("click", (ev) => {
            const langTag = ev.target.closest(".voice-lang-tag");
            if (langTag && handsFreeEnabled) {
                ev.stopPropagation();
                const cycle = ["", "ru", "uk", "en"];
                const nextIdx = (cycle.indexOf(pinnedVoiceLang) + 1) % cycle.length;
                pinnedVoiceLang = cycle[nextIdx];
                if (pinnedVoiceLang) detectedVoiceLang = pinnedVoiceLang;
                updateVoiceLangBadge(detectedVoiceLang);
                if (!ttsSpeaking && !isCurrentlyGenerating()) {
                    startHandsFreeListen();
                }
                return;
            }
            const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
            if (!SpeechRec) {
                window.formaShowToast?.(tr("Голосовой ввод поддерживается в Chrome, Edge и Safari."));
                return;
            }
            if (handsFreeEnabled) {
                disableHandsFree();
                return;
            }
            window.formaUnlockAudio();
            window.formaAbortDictation?.();
            handsFreeEnabled = true;
            handsFreeBtn.classList.add("is-active");
            handsFreeBtn.setAttribute("aria-pressed", "true");
            updateVoiceLangBadge(detectedVoiceLang || "");
            window.formaShowToast?.(tr("Живой диалог включён: говорите — я отвечу голосом."));
            if (!isCurrentlyGenerating() && !ttsSpeaking) {
                startHandsFreeListen();
            }
        });

        voiceBtn.addEventListener("click", () => {
            if (handsFreeEnabled) stopActiveRecognition();
        });

        window.addEventListener("forma:language-changed", () => {
            if (!handsFreeBtn) return;
            syncHandsFreeBtnTooltip();
            const span = handsFreeBtn.querySelector("span:not(.voice-lang-tag)");
            if (span) span.textContent = tr("Живой диалог");
        });
    }

    function startHandsFreeListen() {
        if (!handsFreeEnabled || currentAudio || ttsSpeaking || isCurrentlyGenerating()) return;
        if (micBlocked()) return scheduleListenRestart(0);
        if (voiceBtn?.classList.contains("is-listening")) return;
        const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
        const msgInput = document.getElementById("messageInput");
        const composer = document.getElementById("composer");
        if (!SpeechRec || !msgInput || !composer) return;


        stopActiveRecognition();
        const myEpoch = recEpoch;
        const rec = new SpeechRec();
        activeRec = rec;
        const uiLang = typeof window.formaGetLang === "function" ? window.formaGetLang() : "ru";
        const listenLang = pinnedVoiceLang || detectedVoiceLang || uiLang;
        rec.lang = voiceLangToBcp47(listenLang);
        rec.interimResults = true;
        rec.continuous = false;

        let capturedText = "";
        let resultOffset = 0;

        rec.onresult = (ev) => {
            if (myEpoch !== recEpoch || !handsFreeEnabled || micBlocked() || isCurrentlyGenerating()) return;
            let raw = "";
            for (let i = resultOffset; i < ev.results.length; i++) {
                raw += `${ev.results[i][0].transcript} `;
            }
            const cur = raw.trim();
            if (!cur) return;

            if (STOP_VOICE_ONLY_RE.test(cur)) {
                capturedText = "";
                msgInput.value = "";
                msgInput.dispatchEvent(new Event("input"));
                resultOffset = ev.results.length;
                return;
            }

            if (!pinnedVoiceLang) {
                const guessLang = detectVoiceSpeechLang(cur, listenLang);
                if (guessLang && guessLang !== detectedVoiceLang) {
                    detectedVoiceLang = guessLang;
                    updateVoiceLangBadge(guessLang);
                }
            }

            capturedText = cur.slice(0, 4000);
            msgInput.value = capturedText;
            msgInput.dispatchEvent(new Event("input"));

        };

        rec.onerror = (ev) => {
            if (myEpoch !== recEpoch) return;
            const errCode = String(ev?.error || "");
            if (errCode === "not-allowed" || errCode === "service-not-allowed") {
                disableHandsFree();
                window.formaShowToast?.(tr("Доступ к микрофону запрещён."));
            } else if (errCode === "audio-capture") {
                disableHandsFree();
                window.formaShowToast?.(tr("Микрофон не найден или занят другим приложением."));
            } else if (errCode === "language-not-supported") {
                pinnedVoiceLang = "";
                detectedVoiceLang = listenLang === "uk" ? "ru" : "en";
                updateVoiceLangBadge(detectedVoiceLang);
            }
        };

        rec.onend = () => {
            if (myEpoch !== recEpoch) return;
            activeRec = null;
            if (!handsFreeEnabled) return;
            if (micBlocked()) return;
            if (capturedText.length >= 2 && !isCurrentlyGenerating()) {
                submitVoiceQuestion(capturedText, pinnedVoiceLang || detectedVoiceLang || listenLang);
                return;
            }
            if (!ttsSpeaking && !isCurrentlyGenerating()) {
                scheduleListenRestart(180);
            }
        };

        try {
            rec.start();
        } catch {
            if (myEpoch === recEpoch) {
                activeRec = null;
                if (handsFreeEnabled && !ttsSpeaking && !isCurrentlyGenerating()) {
                    scheduleListenRestart(350);
                }
            }
        }
    }

    const spokenReplies = new WeakSet();

    function cleanTextForSpeech(rawText) {
        return String(rawText || "")
            .replace(/```[\s\S]*?```/g, " ")
            .replace(/!\[[^\]]*\]\([^)]+\)/g, "")
            .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
            .replace(/[#*_`>~]/g, " ")
            .replace(/\s+/g, " ")
            .trim()
            .slice(0, 1400);
    }

    function speakAssistantReply(ev, { isEarlyReady = false } = {}) {
        const clean = cleanTextForSpeech(ev.detail?.text || "");
        if (!clean) {
            if (!isEarlyReady && handsFreeEnabled) scheduleListenRestart(180);
            return;
        }
        if (!isEarlyReady && !pinnedVoiceLang) {
            const uiLang = typeof window.formaGetLang === "function" ? window.formaGetLang() : "ru";
            const detectedReplyLang = detectVoiceSpeechLang(clean, detectedVoiceLang || uiLang);
            detectedVoiceLang = detectedReplyLang;
            updateVoiceLangBadge(detectedReplyLang);
        }
        if (!handsFreeEnabled) return;
        const token = ev.detail?.speechToken;
        if (token && spokenReplies.has(token)) {
            if (!isEarlyReady && !ttsSpeaking) scheduleListenRestart(180);
            return;
        }
        if (token) spokenReplies.add(token);
        stopActiveRecognition();
        cancelTts();
        try {
            const uiLang = typeof window.formaGetLang === "function" ? window.formaGetLang() : "ru";
            ttsSpeaking = true;
            const finishPlayback = () => {
                if (!ttsSpeaking) return;
                ttsSpeaking = false;
                stopActiveRecognition();
                if (handsFreeEnabled && !isCurrentlyGenerating()) {
                    scheduleListenRestart(180);
                }
            };
            window.formaSpeak("live",clean,pinnedVoiceLang || detectedVoiceLang || uiLang,finishPlayback);
        } catch {
            ttsSpeaking = false;
            if (handsFreeEnabled) scheduleListenRestart(260);
        }
    }

    window.addEventListener("forma:reply-ready", (ev) => speakAssistantReply(ev, { isEarlyReady: true }));
    window.addEventListener("forma:reply-complete", (ev) => speakAssistantReply(ev, { isEarlyReady: false }));

    const recoverVoiceAfterStop = () => {
        if (!handsFreeEnabled) return;
        cancelTts();
        stopActiveRecognition();
        lastVoiceSubmitText = "";
        lastVoiceSubmitAt = 0;
        scheduleListenRestart(200);
    };
    window.addEventListener("forma:reply-aborted", recoverVoiceAfterStop);
    window.addEventListener("forma:reply-error", recoverVoiceAfterStop);

    // 4. `#` File Mention Autocomplete (User chat files + safe workspace files)
    const msgInputEl = document.getElementById("messageInput");
    const hashMenu = document.getElementById("hashFileMenu");
    let chatFiles = [];
    let hashFiltered = [];
    let hashActiveIdx = 0;
    let hashRange = null;
    let lastIndexFetch = 0;

    let indexGeneration = 0;
    function clearAccountState() {
        indexGeneration++;
        lastIndexFetch = 0;
        chatFiles = [];
        closeHashMenu();
        hashMenu?.replaceChildren();
        incognitoBtn?.classList.remove("is-active");
        incognitoBtn?.setAttribute("aria-pressed", "false");
    }
    window.addEventListener("forma:account-logout", clearAccountState);
    window.addEventListener("forma:account-ready", clearAccountState);

    async function refreshFileIndex() {
        const generation = indexGeneration;
        if (window.formaUser?.isGuest) return;
        const now = Date.now();
        if (now - lastIndexFetch < 12000 && chatFiles.length) return;
        lastIndexFetch = now;
        try {
            const resp = await fetch("/api/files/index");
            if (!resp.ok) return;
            const data = await resp.json();
            if (generation !== indexGeneration) return;
            chatFiles = Array.isArray(data.chatFiles) ? data.chatFiles : [];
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
            if (typeof entry.text === "string" && entry.text) {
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
        hashFiltered = chatFiles
            .filter((item) => item.name.toLowerCase().includes(q))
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
            codeEl.textContent = item.name;
            const metaEl = document.createElement("span");
            metaEl.className = "hash-file-item-meta";
            metaEl.textContent = item.kind==="image"
                ? [item.attachedAt && new Date(item.attachedAt).toLocaleDateString(window.formaGetLang?.()||"ru"),
                    item.size && new Intl.NumberFormat(window.formaGetLang?.()||"ru",{style:"unit",unit:"kilobyte",maximumFractionDigits:1}).format(item.size/1024)].filter(Boolean).join(" · ")
                : item.chatTitle || "";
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

    // 6. Interactive Tables (Sort by Column + Click Cell Copy)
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
            (th.querySelector(".table-header-label") || th).appendChild(arrow);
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

        if (Array.isArray(extras.passport) && extras.passport.length) {
            const sec = makeEl("section", "drawer-extra-section drawer-passport-section");
            const grid = makeEl("div", "drawer-passport-grid");
            extras.passport.slice(0, 6).forEach((item) => {
                if (!item?.label || !item?.value) return;
                const cell = makeEl("div", "drawer-passport-item");
                cell.append(
                    makeEl("span", "drawer-passport-label", String(item.label).trim()),
                    makeEl("strong", "drawer-passport-value", String(item.value).trim())
                );
                grid.appendChild(cell);
            });
            if (grid.childElementCount) {
                sec.appendChild(grid);
                articleEl.prepend(sec);
            }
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
