import { isSmtpConfigured, sendVerificationEmail } from "../services/mail-service.js";
import { createHash, randomBytes, randomInt, randomUUID, scrypt, timingSafeEqual } from "node:crypto";
import { readFile } from "node:fs/promises";
import {join} from "node:path";
import { promisify } from "node:util";
import { DatabaseSync } from "node:sqlite";
const scryptAsync = promisify(scrypt);
const SESSION_COOKIE = "forma_session";
const GUEST_SESSION_COOKIE = "forma_guest";
const SESSION_DURATION_MS = 30 * 24 * 60 * 60 * 1000;
const AUTH_RATE_WINDOW_MS = 15 * 60 * 1000;
const AUTH_RATE_LIMIT = 8;
export function registerAccounts(app,{DATA_DIRECTORY,CHATS_FILE,MODEL,accepts,createRateLimiter,guestRateLimit,writeChats}) {
const authDatabase = new DatabaseSync(join(DATA_DIRECTORY, "accounts.sqlite"));
authDatabase.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA busy_timeout = 5000;
    PRAGMA foreign_keys = ON;
    CREATE TABLE IF NOT EXISTS users (
        id TEXT PRIMARY KEY,
        email TEXT NOT NULL COLLATE NOCASE UNIQUE,
        username TEXT NOT NULL,
        date_of_birth TEXT NOT NULL,
        password_salt TEXT NOT NULL,
        password_hash TEXT NOT NULL,
        preferences TEXT NOT NULL DEFAULT '{}',
        created_at INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS sessions (
        token_hash TEXT PRIMARY KEY,
        user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        expires_at INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS guest_sessions (
        token_hash TEXT PRIMARY KEY,
        guest_id TEXT NOT NULL UNIQUE,
        expires_at INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS email_verification_codes (
        id TEXT PRIMARY KEY,
        email TEXT NOT NULL COLLATE NOCASE,
        purpose TEXT NOT NULL,
        code_hash TEXT NOT NULL,
        attempts INTEGER NOT NULL DEFAULT 0,
        expires_at INTEGER NOT NULL,
        created_at INTEGER NOT NULL
    );
`);
authDatabase.prepare("DELETE FROM sessions WHERE expires_at <= ?").run(Date.now());
authDatabase.prepare("DELETE FROM guest_sessions WHERE expires_at <= ?").run(Date.now());
authDatabase.prepare("DELETE FROM email_verification_codes WHERE expires_at <= ?").run(Date.now());
const sessionCleanupInterval = setInterval(() => {
    const now = Date.now();
    authDatabase.prepare("DELETE FROM sessions WHERE expires_at <= ?").run(now);
    authDatabase.prepare("DELETE FROM guest_sessions WHERE expires_at <= ?").run(now);
    authDatabase.prepare("DELETE FROM email_verification_codes WHERE expires_at <= ?").run(now);
}, 60 * 60 * 1000);
sessionCleanupInterval.unref();
const preferenceChoices = {
    responseStyle: ["concise", "detailed"],
    focus: ["coding", "learning", "creative", "work"],
    experience: ["beginner", "intermediate", "advanced"],
    language: ["russian", "english", "automatic"]
};

function parsePreferences(value) {
    try {
        const parsed = JSON.parse(value || "{}");
        return {
            ...Object.fromEntries(Object.entries(preferenceChoices)
                .filter(([key, choices]) => choices.includes(parsed[key]))
                .map(([key]) => [key, parsed[key]])),
            onboardingComplete: parsed.onboardingComplete === true,
            shareRecentChats: parsed.shareRecentChats !== false,
            model: typeof parsed.model === "string" && (parsed.model === "auto" || accepts(parsed.model)) ? parsed.model : MODEL,
            webSearchEnabled: parsed.webSearchEnabled !== false
        };
    } catch {
        return { shareRecentChats: true, model: MODEL, webSearchEnabled: true };
    }
}

function safeUser(row) {
    if (!row) return null;
    return {
        id: row.id,
        email: row.email,
        username: row.username,
        dateOfBirth: row.date_of_birth,
        preferences: parsePreferences(row.preferences),
        createdAt: row.created_at
    };
}

function hashSessionToken(token) {
    return createHash("sha256").update(token).digest("hex");
}

function readCookie(req, name) {
    const cookieHeader = req.headers.cookie || "";
    for (const pair of cookieHeader.split(";")) {
        const separator = pair.indexOf("=");
        if (separator < 0 || pair.slice(0, separator).trim() !== name) continue;
        try {
            return decodeURIComponent(pair.slice(separator + 1).trim());
        } catch {
            return "";
        }
    }
    return "";
}

function setSessionCookie(res, token) {
    const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
    res.setHeader("Set-Cookie", `${SESSION_COOKIE}=${encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${SESSION_DURATION_MS / 1000}${secure}`);
}

function clearSessionCookie(res) {
    res.setHeader("Set-Cookie", `${SESSION_COOKIE}=; Path=/; HttpOnly; SameSite=Strict; Max-Age=0`);
}

const authRateLimit = createRateLimiter({
    windowMs: AUTH_RATE_WINDOW_MS,
    max: AUTH_RATE_LIMIT,
    message: "Слишком много попыток. Попробуйте позже."
});
const accountSettingsRateLimit = createRateLimiter({
    windowMs: AUTH_RATE_WINDOW_MS,
    max: 20,
    message: "Слишком много запросов. Попробуйте позже."
});

function requireAuth(req, res, next) {
    const token = readCookie(req, SESSION_COOKIE);
    if (!token || token.length > 200) return res.status(401).json({ error: "Войдите в аккаунт, чтобы продолжить." });
    const tokenHash = hashSessionToken(token);
    const row = authDatabase.prepare(`
        SELECT users.* FROM sessions
        JOIN users ON users.id = sessions.user_id
        WHERE sessions.token_hash = ? AND sessions.expires_at > ?
    `).get(tokenHash, Date.now());
    if (!row) {
        authDatabase.prepare("DELETE FROM sessions WHERE token_hash = ?").run(tokenHash);
        clearSessionCookie(res);
        return res.status(401).json({ error: "Сессия истекла. Войдите снова." });
    }
    req.user = safeUser(row);
    next();
}

function findAccountFromCookie(req) {
    const token = readCookie(req, SESSION_COOKIE);
    if (!token || token.length > 200) return null;
    const tokenHash = hashSessionToken(token);
    const row = authDatabase.prepare(`
        SELECT users.* FROM sessions
        JOIN users ON users.id = sessions.user_id
        WHERE sessions.token_hash = ? AND sessions.expires_at > ?
    `).get(tokenHash, Date.now());
    if (!row) {
        authDatabase.prepare("DELETE FROM sessions WHERE token_hash = ?").run(tokenHash);
        return null;
    }
    return safeUser(row);
}

function findGuestFromCookie(req) {
    const token = readCookie(req, GUEST_SESSION_COOKIE);
    if (!token || token.length > 200) return null;
    const tokenHash = hashSessionToken(token);
    const row = authDatabase.prepare(
        "SELECT guest_id FROM guest_sessions WHERE token_hash = ? AND expires_at > ?"
    ).get(tokenHash, Date.now());
    if (!row) {
        authDatabase.prepare("DELETE FROM guest_sessions WHERE token_hash = ?").run(tokenHash);
        return null;
    }
    return {
        id: row.guest_id,
        username: "Гость",
        isGuest: true,
        preferences: { shareRecentChats: false, onboardingComplete: true, model: MODEL, webSearchEnabled: true }
    };
}

function createGuestSession(res) {
    const token = randomBytes(32).toString("base64url");
    const guestId = `guest-${randomUUID()}`;
    const expiresAt = Date.now() + SESSION_DURATION_MS;
    authDatabase.prepare("INSERT INTO guest_sessions (token_hash, guest_id, expires_at) VALUES (?, ?, ?)")
        .run(hashSessionToken(token), guestId, expiresAt);
    const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
    res.setHeader("Set-Cookie", `${GUEST_SESSION_COOKIE}=${encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${SESSION_DURATION_MS / 1000}${secure}`);
    return guestId;
}

function requireChatAccess(req, res, next) {
    const account = findAccountFromCookie(req);
    if (account) {
        req.user = account;
        return next();
    }
    const guest = findGuestFromCookie(req);
    if (!guest) return res.status(401).json({ error: "Начните гостевой сеанс или войдите в аккаунт." });
    req.user = guest;
    next();
}

async function createSession(userId, res) {
    const token = randomBytes(32).toString("base64url");
    const expiresAt = Date.now() + SESSION_DURATION_MS;
    authDatabase.prepare("INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)")
        .run(hashSessionToken(token), userId, expiresAt);
    setSessionCookie(res, token);
}

function validDateOfBirth(value) {
    if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
    const date = new Date(`${value}T00:00:00.000Z`);
    return !Number.isNaN(date.getTime()) &&
        date.toISOString().slice(0, 10) === value &&
        date <= new Date(new Date().toISOString().slice(0, 10) + "T00:00:00.000Z");
}

function validatePreferences(source) {
    if (!source || typeof source !== "object" || Array.isArray(source)) return null;
    const result = {};
    for (const [key, choices] of Object.entries(preferenceChoices)) {
        if (source[key] !== undefined) {
            if (!choices.includes(source[key])) return null;
            result[key] = source[key];
        }
    }
    if (source.shareRecentChats !== undefined) {
        if (typeof source.shareRecentChats !== "boolean") return null;
        result.shareRecentChats = source.shareRecentChats;
    }
    if (source.onboardingComplete !== undefined) {
        if (typeof source.onboardingComplete !== "boolean") return null;
        result.onboardingComplete = source.onboardingComplete;
    }
    if (source.model !== undefined) {
        if (typeof source.model !== "string" || (source.model !== "auto" && !accepts(source.model))) return null;
        result.model = source.model;
    }
    if (source.webSearchEnabled !== undefined) {
        if (typeof source.webSearchEnabled !== "boolean") return null;
        result.webSearchEnabled = source.webSearchEnabled;
    }
    return result;
}

async function issueVerificationCode(email, purpose) {
    const normalizedEmail = String(email || "").trim().toLowerCase();
    const code = String(randomInt(100000, 1000000));
    const codeHash = hashSessionToken(code);
    const now = Date.now();
    authDatabase.prepare("DELETE FROM email_verification_codes WHERE email = ? AND purpose = ?").run(normalizedEmail, purpose);
    authDatabase.prepare(`
        INSERT INTO email_verification_codes (id, email, purpose, code_hash, attempts, expires_at, created_at)
        VALUES (?, ?, ?, ?, 0, ?, ?)
    `).run(randomUUID(), normalizedEmail, purpose, codeHash, now + 10 * 60_000, now);
    const delivery = await sendVerificationEmail({ to: normalizedEmail, code, purpose });
    return delivery;
}

function verifyEmailCode(email, purpose, code) {
    const normalizedEmail = String(email || "").trim().toLowerCase();
    const cleanCode = String(code || "").trim();
    if (!/^\d{6}$/.test(cleanCode)) {
        return { ok: false, error: "Введите 6-значный код подтверждения с почты." };
    }
    const row = authDatabase.prepare(`
        SELECT * FROM email_verification_codes
        WHERE email = ? AND purpose = ? AND expires_at > ?
        ORDER BY created_at DESC LIMIT 1
    `).get(normalizedEmail, purpose, Date.now());
    if (!row) {
        return { ok: false, error: "Код подтверждения не найден или истёк. Запросите новый код." };
    }
    if (row.attempts >= 5) {
        authDatabase.prepare("DELETE FROM email_verification_codes WHERE id = ?").run(row.id);
        return { ok: false, error: "Превышено число попыток. Запросите новый код." };
    }
    const providedHash = Buffer.from(hashSessionToken(cleanCode), "hex");
    const expectedHash = Buffer.from(row.code_hash, "hex");
    if (providedHash.length !== expectedHash.length || !timingSafeEqual(providedHash, expectedHash)) {
        authDatabase.prepare("UPDATE email_verification_codes SET attempts = attempts + 1 WHERE id = ?").run(row.id);
        return { ok: false, error: "Неверный код подтверждения." };
    }
    authDatabase.prepare("DELETE FROM email_verification_codes WHERE id = ?").run(row.id);
    return { ok: true };
}

app.post("/api/auth/send-code", accountSettingsRateLimit, async (req, res) => {
    const purpose = String(req.body?.purpose || "").trim();
    if (!["register", "change_email", "change_password"].includes(purpose)) {
        return res.status(400).json({ error: "Некорректный тип подтверждения." });
    }
    try {
        let targetEmail = "";
        if (purpose === "register") {
            targetEmail = typeof req.body?.email === "string" ? req.body.email.trim().toLowerCase() : "";
            if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(targetEmail) || targetEmail.length > 254) {
                return res.status(400).json({ error: "Введите корректный адрес электронной почты." });
            }
            const exists = authDatabase.prepare("SELECT id FROM users WHERE email = ?").get(targetEmail);
            if (exists) {
                return res.status(409).json({ error: "Аккаунт с такой почтой уже существует." });
            }
        } else {
            const account = findAccountFromCookie(req);
            if (!account) return res.status(401).json({ error: "Войдите в аккаунт." });
            if (purpose === "change_email") {
                targetEmail = typeof req.body?.email === "string" ? req.body.email.trim().toLowerCase() : "";
                if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(targetEmail) || targetEmail.length > 254) {
                    return res.status(400).json({ error: "Введите корректный новый адрес почты." });
                }
                if (targetEmail === account.email.toLowerCase()) {
                    return res.status(400).json({ error: "Новая почта совпадает с текущей." });
                }
                const exists = authDatabase.prepare("SELECT id FROM users WHERE email = ? AND id != ?").get(targetEmail, account.id);
                if (exists) {
                    return res.status(409).json({ error: "Эта почта уже привязана к другому аккаунту." });
                }
            } else {
                const currentPassword = typeof req.body?.currentPassword === "string" ? req.body.currentPassword : "";
                if (typeof req.body?.currentPassword === "string") {
                    const userRow = authDatabase.prepare("SELECT * FROM users WHERE id = ?").get(account.id);
                    const expected = Buffer.from(userRow.password_hash, "hex");
                    const actual = Buffer.from(await scryptAsync(currentPassword, userRow.password_salt, 64, { N: 16384, maxmem: 64 * 1024 * 1024 }));
                    if (!currentPassword || expected.length !== actual.length || !timingSafeEqual(expected, actual)) {
                        return res.status(401).json({ error: "Неверный текущий пароль." });
                    }
                }
                targetEmail = account.email;
            }
        }
        const delivery = await issueVerificationCode(targetEmail, purpose);
        res.json({
            ok: true,
            email: targetEmail,
            mode: delivery.mode,
            ...(delivery.devCode ? { devCode: delivery.devCode } : {})
        });
    } catch (error) {
        console.error("Verification code send failed:", error.message);
        res.status(500).json({ error: "Не удалось отправить код подтверждения на почту." });
    }
});

app.post("/api/auth/register", authRateLimit, async (req, res) => {
    const email = typeof req.body?.email === "string" ? req.body.email.trim().toLowerCase() : "";
    const username = typeof req.body?.username === "string" ? req.body.username.trim() : "";
    const dateOfBirth = req.body?.dateOfBirth;
    const password = typeof req.body?.password === "string" ? req.body.password : "";
    const verificationCode = typeof req.body?.verificationCode === "string" ? req.body.verificationCode.trim() : "";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) || email.length > 254) {
        return res.status(400).json({ error: "Введите корректный адрес электронной почты." });
    }
    if (!/^[\p{L}\p{N}_.-]{2,32}$/u.test(username)) {
        return res.status(400).json({ error: "Имя пользователя должно содержать 2–32 буквы, цифры, точку, дефис или подчёркивание." });
    }
    if (!validDateOfBirth(dateOfBirth)) {
        return res.status(400).json({ error: "Укажите корректную дату рождения, не превышающую сегодняшнюю дату." });
    }
    if (password.length < 10 || password.length > 128) {
        return res.status(400).json({ error: "Пароль должен содержать от 10 до 128 символов." });
    }
    if (verificationCode || isSmtpConfigured()) {
        const check = verifyEmailCode(email, "register", verificationCode);
        if (!check.ok) return res.status(400).json({ error: check.error });
    }

    try {
        const id = randomUUID();
        const salt = randomBytes(16).toString("hex");
        const passwordHash = (await scryptAsync(password, salt, 64, { N: 16384, maxmem: 64 * 1024 * 1024 })).toString("hex");
        authDatabase.prepare(`
            INSERT INTO users (id, email, username, date_of_birth, password_salt, password_hash, preferences, created_at)
            VALUES (?, ?, ?, ?, ?, ?, '{}', ?)
        `).run(id, email, username, dateOfBirth, salt, passwordHash, Date.now());
        const firstAccount = authDatabase.prepare("SELECT COUNT(*) AS count FROM users").get().count === 1;
        if (firstAccount) {
            try {
                const legacyChats = await readFile(CHATS_FILE, "utf8");
                const parsed = JSON.parse(legacyChats);
                if (Array.isArray(parsed)) await writeChats(id, parsed);
            } catch (error) {
                if (error.code !== "ENOENT") console.error("Legacy chat import failed:", error.message);
            }
        }
        await createSession(id, res);
        res.status(201).json({
            user: safeUser(authDatabase.prepare("SELECT * FROM users WHERE id = ?").get(id)),
            migrateLegacyData: firstAccount
        });
    } catch (error) {
        if (error.errcode === 2067 || error.message.includes("UNIQUE constraint failed: users.email")) {
            return res.status(409).json({ error: "Аккаунт с такой почтой уже существует." });
        }
        console.error("Account registration failed:", error.message);
        res.status(500).json({ error: "Не удалось создать аккаунт." });
    }
});

app.post("/api/auth/login", authRateLimit, async (req, res) => {
    const email = typeof req.body?.email === "string" ? req.body.email.trim().toLowerCase() : "";
    const password = typeof req.body?.password === "string" ? req.body.password : "";
    if (!email || email.length > 254 || !password || password.length > 128) {
        return res.status(400).json({ error: "Введите почту и пароль." });
    }
    try {
        const row = authDatabase.prepare("SELECT * FROM users WHERE email = ?").get(email);
        const salt = row?.password_salt || "forma-invalid-account-salt";
        const expected = row ? Buffer.from(row.password_hash, "hex") : Buffer.alloc(64);
        const actual = Buffer.from(await scryptAsync(password, salt, 64, { N: 16384, maxmem: 64 * 1024 * 1024 }));
        if (!row || !timingSafeEqual(expected, actual)) {
            return res.status(401).json({ error: "Неверная почта или пароль." });
        }
        await createSession(row.id, res);
        res.json({
            user: safeUser(row),
            isOnlyAccount: authDatabase.prepare("SELECT COUNT(*) AS count FROM users").get().count === 1
        });
    } catch (error) {
        console.error("Account login failed:", error.message);
        res.status(500).json({ error: "Не удалось войти в аккаунт." });
    }
});

app.get("/api/auth/me", (req, res) => {
    const token = readCookie(req, SESSION_COOKIE);
    if (!token || token.length > 200) return res.json({ user: null });
    const tokenHash = hashSessionToken(token);
    const row = authDatabase.prepare(`
        SELECT users.* FROM sessions
        JOIN users ON users.id = sessions.user_id
        WHERE sessions.token_hash = ? AND sessions.expires_at > ?
    `).get(tokenHash, Date.now());
    if (!row) {
        authDatabase.prepare("DELETE FROM sessions WHERE token_hash = ?").run(tokenHash);
        clearSessionCookie(res);
        return res.json({ user: null });
    }
    res.json({
        user: safeUser(row),
        isOnlyAccount: authDatabase.prepare("SELECT COUNT(*) AS count FROM users").get().count === 1
    });
});

app.post("/api/auth/logout", (req, res) => {
    const token = readCookie(req, SESSION_COOKIE);
    if (token) authDatabase.prepare("DELETE FROM sessions WHERE token_hash = ?").run(hashSessionToken(token));
    clearSessionCookie(res);
    res.status(204).end();
});

app.get("/api/guest/session", guestRateLimit, (req, res) => {
    const account = findAccountFromCookie(req);
    if (account) return res.json({ user: account, guest: false });
    let guest = findGuestFromCookie(req);
    if (!guest) guest = {
        id: createGuestSession(res),
        username: "Гость",
        isGuest: true,
        preferences: { shareRecentChats: false, onboardingComplete: true, model: MODEL, webSearchEnabled: true }
    };
    res.json({ user: guest, guest: true });
});

app.patch("/api/auth/profile", requireAuth, (req, res) => {
    const preferences = validatePreferences(req.body?.preferences);
    if (!preferences) return res.status(400).json({ error: "Некорректные настройки персонализации." });
    const existing = authDatabase.prepare("SELECT preferences FROM users WHERE id = ?").get(req.user.id);
    const updated = { ...parsePreferences(existing.preferences), ...preferences };
    authDatabase.prepare("UPDATE users SET preferences = ? WHERE id = ?").run(JSON.stringify(updated), req.user.id);
    const row = authDatabase.prepare("SELECT * FROM users WHERE id = ?").get(req.user.id);
    res.json({ user: safeUser(row) });
});

app.patch("/api/auth/account/username", requireAuth, accountSettingsRateLimit, (req, res) => {
    if (req.user.isGuest) return res.status(403).json({ error: "Доступно только после входа в аккаунт." });
    const username = typeof req.body?.username === "string" ? req.body.username.trim() : "";
    if (!/^[\p{L}\p{N}_.-]{2,32}$/u.test(username)) {
        return res.status(400).json({ error: "Имя пользователя должно содержать 2–32 буквы, цифры, точку, дефис или подчёркивание." });
    }
    authDatabase.prepare("UPDATE users SET username = ? WHERE id = ?").run(username, req.user.id);
    const row = authDatabase.prepare("SELECT * FROM users WHERE id = ?").get(req.user.id);
    res.json({ user: safeUser(row) });
});

app.patch("/api/auth/account/email", requireAuth, accountSettingsRateLimit, async (req, res) => {
    if (req.user.isGuest) return res.status(403).json({ error: "Доступно только после входа в аккаунт." });
    const newEmail = typeof req.body?.newEmail === "string" ? req.body.newEmail.trim().toLowerCase() : "";
    const verificationCode = typeof req.body?.verificationCode === "string" ? req.body.verificationCode.trim() : "";
    const currentPassword = typeof req.body?.currentPassword === "string" ? req.body.currentPassword : null;
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(newEmail) || newEmail.length > 254) {
        return res.status(400).json({ error: "Введите корректный новый адрес электронной почты." });
    }
    const row = authDatabase.prepare("SELECT * FROM users WHERE id = ?").get(req.user.id);
    if (!row) return res.status(404).json({ error: "Аккаунт не найден." });
    if (currentPassword !== null) {
        const expected = Buffer.from(row.password_hash, "hex");
        const actual = Buffer.from(await scryptAsync(currentPassword, row.password_salt, 64, { N: 16384, maxmem: 64 * 1024 * 1024 }));
        if (!currentPassword || expected.length !== actual.length || !timingSafeEqual(expected, actual)) {
            return res.status(401).json({ error: "Неверный текущий пароль." });
        }
    }
    const check = verifyEmailCode(newEmail, "change_email", verificationCode);
    if (!check.ok) return res.status(400).json({ error: check.error });
    const conflict = authDatabase.prepare("SELECT id FROM users WHERE email = ? AND id != ?").get(newEmail, req.user.id);
    if (conflict) return res.status(409).json({ error: "Эта почта уже используется другим аккаунтом." });
    authDatabase.prepare("UPDATE users SET email = ? WHERE id = ?").run(newEmail, req.user.id);
    const updated = authDatabase.prepare("SELECT * FROM users WHERE id = ?").get(req.user.id);
    res.json({ user: safeUser(updated) });
});

app.patch("/api/auth/account/password", requireAuth, accountSettingsRateLimit, async (req, res) => {
    if (req.user.isGuest) return res.status(403).json({ error: "Доступно только после входа в аккаунт." });
    const currentPassword = typeof req.body?.currentPassword === "string" ? req.body.currentPassword : "";
    const newPassword = typeof req.body?.newPassword === "string" ? req.body.newPassword : "";
    const verificationCode = typeof req.body?.verificationCode === "string" ? req.body.verificationCode.trim() : "";
    if (newPassword.length < 10 || newPassword.length > 128) {
        return res.status(400).json({ error: "Новый пароль должен содержать от 10 до 128 символов." });
    }
    const row = authDatabase.prepare("SELECT * FROM users WHERE id = ?").get(req.user.id);
    if (!row) return res.status(404).json({ error: "Аккаунт не найден." });
    const expected = Buffer.from(row.password_hash, "hex");
    const actual = Buffer.from(await scryptAsync(currentPassword, row.password_salt, 64, { N: 16384, maxmem: 64 * 1024 * 1024 }));
    if (!currentPassword || expected.length !== actual.length || !timingSafeEqual(expected, actual)) {
        return res.status(401).json({ error: "Неверный текущий пароль." });
    }
    const check = verifyEmailCode(row.email, "change_password", verificationCode);
    if (!check.ok) return res.status(400).json({ error: check.error });
    const newSalt = randomBytes(16).toString("hex");
    const newHash = (await scryptAsync(newPassword, newSalt, 64, { N: 16384, maxmem: 64 * 1024 * 1024 })).toString("hex");
    authDatabase.prepare("UPDATE users SET password_salt = ?, password_hash = ? WHERE id = ?").run(newSalt, newHash, req.user.id);
    res.json({ ok: true });
});


return {authDatabase, requireAuth,requireChatAccess};
}
