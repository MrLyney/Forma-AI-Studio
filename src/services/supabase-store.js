import { createClient } from "@supabase/supabase-js";
import { createHash, pbkdf2, randomBytes, randomUUID, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";

const pbkdf2Async = promisify(pbkdf2);
const scryptAsync = promisify(scrypt);

export function hashToken(token) {
    return createHash("sha256").update(token).digest("hex");
}

export async function verifyPasswordAgainstRow(password, row) {
    if (!row || typeof password !== "string" || !password) return false;
    const scheme = row.password_scheme || (row.password_salt ? "scrypt" : "pbkdf2-sha256-100000");
    if (scheme === "pbkdf2-sha256-100000") {
        const raw = String(row.password_hash || "");
        const sep = raw.indexOf(":");
        if (sep < 1) return false;
        const saltPart = raw.slice(0, sep);
        const hashPart = raw.slice(sep + 1);
        const expected = Buffer.from(hashPart, "base64");
        const actual = await pbkdf2Async(password, saltPart, 100_000, 32, "sha256");
        return expected.length > 0 && expected.length === actual.length && timingSafeEqual(expected, actual);
    }
    const salt = row.password_salt || "forma-invalid-account-salt";
    const expected = Buffer.from(String(row.password_hash || ""), "hex");
    const actual = Buffer.from(await scryptAsync(password, salt, 64, { N: 16384, maxmem: 64 * 1024 * 1024 }));
    return expected.length > 0 && expected.length === actual.length && timingSafeEqual(expected, actual);
}

export async function hashPasswordPbkdf2(password) {
    const salt = randomUUID();
    const derived = await pbkdf2Async(password, salt, 100_000, 32, "sha256");
    return `${salt}:${derived.toString("base64")}`;
}

export function createSupabaseStore({ url, secretKey, sessionDurationMs }) {
    const sb = createClient(url, secretKey, {
        auth: { persistSession: false, autoRefreshToken: false }
    });

    const guestOwnerKey = (guestId) => `g-${hashToken(guestId)}`;

    return {
        isSupabase: true,
        client: sb,

        async cleanupExpired() {
            const now = Date.now();
            await Promise.all([
                sb.from("forma_sessions").delete().lte("expires_ms", now),
                sb.from("forma_codes").delete().lte("expires_ms", now)
            ]);
        },

        async getUserById(id) {
            const { data } = await sb.from("forma_users").select("*").eq("id", id).maybeSingle();
            return data || null;
        },

        async getUserByEmail(email) {
            const norm = String(email || "").trim().toLowerCase();
            const { data } = await sb.from("forma_users").select("*").eq("email", norm).maybeSingle();
            return data || null;
        },

        async emailExists(email, excludeUserId = null) {
            const norm = String(email || "").trim().toLowerCase();
            let q = sb.from("forma_users").select("id").ilike("email", norm);
            if (excludeUserId) q = q.neq("id", excludeUserId);
            const { data } = await q.maybeSingle();
            return Boolean(data);
        },

        async countUsers() {
            const { count } = await sb.from("forma_users").select("id", { count: "exact", head: true });
            return count || 0;
        },

        async createUser({ id, email, username, dateOfBirth, password }) {
            const passwordHash = await hashPasswordPbkdf2(password);
            const nowIso = new Date().toISOString();
            const { data, error } = await sb.from("forma_users").insert({
                id,
                email: email.toLowerCase(),
                username,
                date_of_birth: dateOfBirth,
                password_hash: passwordHash,
                password_scheme: "pbkdf2-sha256-100000",
                password_salt: null,
                preferences: {},
                created_at: nowIso,
                updated_at: nowIso
            }).select("*").single();
            if (error) throw error;
            return data;
        },

        async updateUserPreferences(id, preferences) {
            const { data, error } = await sb.from("forma_users")
                .update({ preferences, updated_at: new Date().toISOString() })
                .eq("id", id)
                .select("*")
                .single();
            if (error) throw error;
            return data;
        },

        async updateUsername(id, username) {
            const { data, error } = await sb.from("forma_users")
                .update({ username, updated_at: new Date().toISOString() })
                .eq("id", id)
                .select("*")
                .single();
            if (error) throw error;
            return data;
        },

        async updateEmail(id, email) {
            const { data, error } = await sb.from("forma_users")
                .update({ email: email.toLowerCase(), updated_at: new Date().toISOString() })
                .eq("id", id)
                .select("*")
                .single();
            if (error) throw error;
            return data;
        },

        async updatePassword(id, newPassword) {
            const passwordHash = await hashPasswordPbkdf2(newPassword);
            const { error } = await sb.from("forma_users")
                .update({
                    password_hash: passwordHash,
                    password_scheme: "pbkdf2-sha256-100000",
                    password_salt: null,
                    updated_at: new Date().toISOString()
                })
                .eq("id", id);
            if (error) throw error;
        },

        async listSessions(tokens) {
            const hashes=tokens.map(t=>hashToken(t));
            const {data,error}=await sb.from("forma_sessions").select("token_hash,user_id,expires_ms,account:forma_users(username,preferences)")
                .in("token_hash",hashes).gt("expires_ms",Date.now());
            if(error)throw error;
            return data.filter(r=>r.account).map(r=>({token:tokens[hashes.indexOf(r.token_hash)],id:r.user_id,expires:Number(r.expires_ms),
                username:r.account.username,avatar:r.account.preferences?.avatar}));
        },

        async createSession(userId, expiresMs = Date.now() + sessionDurationMs) {
            const token = randomBytes(32).toString("base64url");
            const tokenHash = hashToken(token);

            const { error } = await sb.from("forma_sessions").insert({
                token_hash: tokenHash,
                user_id: userId,
                expires_ms: expiresMs,
                created_at: new Date().toISOString()
            });
            if (error) throw error;
            return token;
        },

        async getUserBySessionToken(token) {
            if (!token || token.length > 200) return null;
            const tokenHash = hashToken(token);
            const { data: session } = await sb.from("forma_sessions")
                .select("user_id, expires_ms")
                .eq("token_hash", tokenHash)
                .maybeSingle();
            if (!session || Number(session.expires_ms) <= Date.now()) {
                if (session) await sb.from("forma_sessions").delete().eq("token_hash", tokenHash);
                return null;
            }
            return this.getUserById(session.user_id);
        },

        async deleteSession(token) {
            if (!token) return;
            const { error } = await sb.from("forma_sessions").delete().eq("token_hash", hashToken(token));
            if (error) throw error;
        },

        async issueVerificationCode(email, purpose, code) {
            const normalizedEmail = String(email || "").trim().toLowerCase();
            const dbPurpose = purpose.startsWith("login-") ? "login" : purpose;
            const target = `${dbPurpose}:${normalizedEmail}`;
            const codeHash = hashToken(purpose.startsWith("login-") ? `${purpose}:${code}` : code);
            const now = Date.now();
            await sb.from("forma_codes").delete().eq("target", target);
            const { error } = await sb.from("forma_codes").insert({
                target,
                code_hash: codeHash,
                attempts: 0,
                expires_ms: now + 10 * 60_000,
                created_at: new Date(now).toISOString()
            });
            if (error) throw error;
        },

        async verifyEmailCode(email, purpose, cleanCode) {
            const normalizedEmail = String(email || "").trim().toLowerCase();
            const dbPurpose = purpose.startsWith("login-") ? "login" : purpose;
            const target = `${dbPurpose}:${normalizedEmail}`;
            const { data: row } = await sb.from("forma_codes")
                .select("*")
                .eq("target", target)
                .gt("expires_ms", Date.now())
                .maybeSingle();
            if (!row) {
                return { ok: false, error: "Код подтверждения не найден или истёк. Запросите новый код." };
            }
            if ((row.attempts || 0) >= 5) {
                await sb.from("forma_codes").delete().eq("target", target);
                return { ok: false, error: "Превышено число попыток. Запросите новый код." };
            }
            const providedHash = Buffer.from(hashToken(purpose.startsWith("login-") ? `${purpose}:${cleanCode}` : cleanCode), "hex");
            const expectedHash = Buffer.from(String(row.code_hash || ""), "hex");
            if (providedHash.length !== expectedHash.length || !timingSafeEqual(providedHash, expectedHash)) {
                await sb.from("forma_codes").update({ attempts: (row.attempts || 0) + 1 }).eq("target", target);
                return { ok: false, error: "Неверный код подтверждения." };
            }
            const {data:used,error}=await sb.from("forma_codes").delete().eq("target", target)
                .eq("code_hash",row.code_hash).lt("attempts",5).gt("expires_ms",Date.now()).select("target");
            if(error)throw error;
            return used?.length ? {ok:true} : {ok:false,error:"Код уже использован или истёк."};
        },

        async loadChats(userId) {
            const isGuest = String(userId).startsWith("guest-");
            const owner = isGuest ? guestOwnerKey(userId) : userId;
            let lastErr = null;
            for (let attempt = 0; attempt < 3; attempt++) {
                const { data, error } = await sb.from("forma_histories")
                    .select("chats")
                    .eq("owner", owner)
                    .maybeSingle();
                if (!error) return Array.isArray(data?.chats) ? data.chats : [];
                lastErr = error;
                if (attempt < 2) await new Promise((r) => setTimeout(r, 250 * (attempt + 1)));
            }
            throw lastErr || new Error("Supabase loadChats failed");
        },

        async writeChats(userId, chats) {
            const isGuest = String(userId).startsWith("guest-");
            const owner = isGuest ? guestOwnerKey(userId) : userId;
            let lastErr = null;
            for (let attempt = 0; attempt < 3; attempt++) {
                const { error } = await sb.from("forma_histories").upsert({
                    owner,
                    user_id: isGuest ? null : userId,
                    version: randomUUID(),
                    chats: Array.isArray(chats) ? chats : [],
                    expires_ms: isGuest ? Date.now() + sessionDurationMs : null,
                    updated_at: new Date().toISOString()
                }, { onConflict: "owner" });
                if (!error) return;
                lastErr = error;
                if (attempt < 2) await new Promise((r) => setTimeout(r, 250 * (attempt + 1)));
            }
            throw lastErr || new Error("Supabase writeChats failed");
        }
    };
}
