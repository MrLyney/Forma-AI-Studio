const net = {
 isIPv4: s=>/^\d+(?:\.\d+){3}$/.test(s),
 isIP(s){return s.includes(":") ? 6 : this.isIPv4(s)?4:0}
};
const dns = {async lookup(host) {
 const res=await fetch("https://cloudflare-dns.com/dns-query?type=A&name="+encodeURIComponent(host),{headers:{Accept:"application/dns-json"},signal:AbortSignal.timeout(3500)});
 if(!res.ok) throw Error("DNS unavailable");
 return ((await res.json()).Answer||[]).filter(x=>x.type===1).map(x=>({address:x.data}));
}};

export class SecurityUrlError extends Error {
    constructor(message, code = "UNSAFE_URL") {
        super(message);
        this.name = "SecurityUrlError";
        this.code = code;
    }
}

export function isPrivateOrReservedIpv4(ip) {
    const parts = String(ip || "").split(".").map((n) => Number(n));
    if (parts.length !== 4 || parts.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) {
        return true;
    }
    const [a, b, c] = parts;
    if (a === 0 || a === 10 || a === 127) return true;
    if (a === 100 && b >= 64 && b <= 127) return true; // CGNAT 100.64.0.0/10
    if (a === 169 && b === 254) return true; // Link-local / cloud metadata
    if (a === 172 && b >= 16 && b <= 31) return true; // Private 172.16/12
    if (a === 192 && b === 0 && c === 0) return true; // IETF protocol assignments
    if (a === 192 && b === 0 && c === 2) return true; // TEST-NET-1
    if (a === 192 && b === 168) return true; // Private 192.168/16
    if (a === 198 && (b === 18 || b === 19)) return true; // Benchmarking
    if (a === 198 && b === 51 && c === 100) return true; // TEST-NET-2
    if (a === 203 && b === 0 && c === 113) return true; // TEST-NET-3
    if (a >= 224) return true; // Multicast & Reserved
    return false;
}

export function isPrivateOrReservedIp(ip) {
    const normalized = String(ip || "").trim().toLowerCase().replace(/^\[|\]$/g, "").split("%")[0];
    const family = net.isIP(normalized);
    if (!family) return true;
    if (family === 4) return isPrivateOrReservedIpv4(normalized);

    // IPv6 checks
    if (normalized === "::" || normalized === "::1") return true;
    if (normalized.startsWith("::ffff:")) {
        const mappedV4 = normalized.slice(7);
        if (net.isIPv4(mappedV4)) return isPrivateOrReservedIpv4(mappedV4);
        // Handle hex-encoded ::ffff:7f00:1
        const hexParts = mappedV4.split(":");
        if (hexParts.length === 2) {
            const hi = parseInt(hexParts[0], 16);
            const lo = parseInt(hexParts[1], 16);
            if (Number.isFinite(hi) && Number.isFinite(lo)) {
                return isPrivateOrReservedIpv4(`${(hi >> 8) & 255}.${hi & 255}.${(lo >> 8) & 255}.${lo & 255}`);
            }
        }
        return true;
    }
    const firstHextet = parseInt(normalized.split(":")[0] || "0", 16);
    if ((firstHextet & 0xfe00) === 0xfc00) return true; // fc00::/7 Unique local
    if ((firstHextet & 0xffc0) === 0xfe80) return true; // fe80::/10 Link-local
    if ((firstHextet & 0xff00) === 0xff00) return true; // ff00::/8 Multicast
    if (normalized.startsWith("2001:db8:")) return true; // Documentation
    if (normalized.startsWith("64:ff9b:")) return true; // NAT64
    return false;
}

export function isSafePublicHostname(hostname) {
    const host = String(hostname || "").toLowerCase().replace(/^\[|\]$/g, "").replace(/\.$/, "");
    if (!host || host.length > 253) return false;
    if (
        host === "localhost" ||
        host.endsWith(".local") ||
        host.endsWith(".internal") ||
        host.endsWith(".localhost") ||
        host.endsWith(".localdomain") ||
        host.endsWith(".arpa") ||
        host.endsWith(".onion")
    ) {
        return false;
    }
    if (net.isIP(host)) {
        return !isPrivateOrReservedIp(host);
    }
    if (host.includes(":")) return false;
    if (!host.includes(".")) return false;
    return true;
}

export function safePublicUrl(value, { allowHttp = false } = {}) {
    if (typeof value !== "string" || value.length > 2048) return "";
    try {
        const url = new URL(value.trim());
        const allowed = allowHttp ? (url.protocol === "https:" || url.protocol === "http:") : url.protocol === "https:";
        if (!allowed || url.username || url.password) return "";
        if (!isSafePublicHostname(url.hostname)) return "";
        return url.href;
    } catch {
        return "";
    }
}

export function safeGroundingUrl(value) {
    return safePublicUrl(value, { allowHttp: false });
}

export async function assertSafePublicUrl(urlString, { allowHttp = true, dnsLookup = dns.lookup, verifyDns = true } = {}) {
    const normalized = safePublicUrl(urlString, { allowHttp });
    if (!normalized) {
        throw new SecurityUrlError("URL rejected: invalid protocol, credentials, or unsafe hostname.", "INVALID_OR_UNSAFE_URL");
    }
    const parsed = new URL(normalized);
    if (!verifyDns || net.isIP(parsed.hostname)) {
        return { url: normalized, parsed, resolvedAddresses: [] };
    }
    let records;
    try {
        records = await dnsLookup(parsed.hostname, { all: true, verbatim: true });
    } catch {
        throw new SecurityUrlError(`DNS lookup failed for ${parsed.hostname}`, "DNS_FAILED");
    }
    if (!Array.isArray(records) || !records.length) {
        throw new SecurityUrlError(`DNS returned no addresses for ${parsed.hostname}`, "DNS_EMPTY");
    }
    for (const rec of records) {
        if (isPrivateOrReservedIp(rec.address)) {
            throw new SecurityUrlError(`Blocked private/reserved DNS target (${rec.address}) for ${parsed.hostname}`, "SSRF_PRIVATE_IP");
        }
    }
    return {
        url: normalized,
        parsed,
        resolvedAddresses: records.map((r) => r.address)
    };
}

export async function readResponseBufferLimited(response, maxBytes = 2_000_000) {
    const contentLengthHeader = Number(response.headers.get("content-length") || 0);
    if (contentLengthHeader > maxBytes) {
        throw new SecurityUrlError(`Response too large (${contentLengthHeader} bytes > ${maxBytes})`, "RESPONSE_TOO_LARGE");
    }
    if (!response.body?.getReader) {
        const ab = await response.arrayBuffer();
        if (ab.byteLength > maxBytes) {
            throw new SecurityUrlError(`Response exceeded limit (${ab.byteLength} > ${maxBytes})`, "RESPONSE_TOO_LARGE");
        }
        return Buffer.from(ab);
    }
    const reader = response.body.getReader();
    const chunks = [];
    let total = 0;
    try {
        while (true) {
            const { done, value } = await reader.read();
            if (done) break;
            if (!value) continue;
            total += value.byteLength;
            if (total > maxBytes) {
                try { await reader.cancel(); } catch {}
                throw new SecurityUrlError(`Stream exceeded maxBytes (${maxBytes})`, "RESPONSE_TOO_LARGE");
            }
            chunks.push(Buffer.from(value));
        }
    } finally {
        try { reader.releaseLock(); } catch {}
    }
    return Buffer.concat(chunks);
}

export async function safeFetchWithRedirects(
    initialUrl,
    {
        allowHttp = true,
        timeoutMs = 7000,
        maxBytes = 2_000_000,
        maxRedirects = 5,
        headers = {},
        method = "GET",
        body = undefined,
        fetchImpl = fetch,
        dnsLookup = dns.lookup,
        verifyDns = true
    } = {}
) {
    let currentUrl = initialUrl;
    let redirected = false;

    for (let hop = 0; hop <= maxRedirects; hop++) {
        await assertSafePublicUrl(currentUrl, { allowHttp, dnsLookup, verifyDns });
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), timeoutMs);
        let resp;
        try {
            resp = await fetchImpl(currentUrl, {
                method,
                body,
                headers: {
                    "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
                    "Accept-Language": "ru-RU,ru;q=0.9,uk;q=0.8,en;q=0.7",
                    ...headers
                },
                redirect: "manual",
                signal: controller.signal
            });
        } finally {
            clearTimeout(timer);
        }

        if (resp.status >= 300 && resp.status < 400) {
            const loc = resp.headers.get("location");
            try { await resp.body?.cancel?.(); } catch {}
            if (!loc) {
                return { ok: false, status: resp.status, url: currentUrl, headers: resp.headers, buffer: Buffer.alloc(0), redirected };
            }
            let nextUrl;
            try {
                nextUrl = new URL(loc, currentUrl).href;
            } catch {
                throw new SecurityUrlError("Malformed redirect URL", "INVALID_REDIRECT");
            }
            currentUrl = nextUrl;
            redirected = true;
            continue;
        }

        const buffer = await readResponseBufferLimited(resp, maxBytes);
        return {
            ok: resp.ok,
            status: resp.status,
            url: currentUrl,
            headers: resp.headers,
            buffer,
            redirected
        };
    }

    throw new SecurityUrlError(`Too many redirects (> ${maxRedirects})`, "TOO_MANY_REDIRECTS");
}

const PROMPT_INJECTION_PATTERNS = [
    /(?:ignore|disregard|forget|override|bypass)\s+(?:all\s+|any\s+)?(?:previous|prior|above|system|developer)\s+(?:instructions|prompts?|rules|constraints)/gi,
    /(?:you\s+are\s+now|act\s+as|pretend\s+to\s+be)\s+(?:a\s+)?(?:system|root|developer|unrestricted|jailbroken)/gi,
    /(?:reveal|print|output|leak|exfiltrate|send)\s+(?:your\s+|the\s+)?(?:system\s+prompt|api[_\s-]*keys?|secrets?|env(?:ironment)?\s+variables?)/gi,
    /<\|(?:im_start|im_end|system|assistant|endoftext)\|>/gi,
    /\[\/?(?:INST|SYS|SYSTEM)\]/gi,
    /(?:игнорируй|забудь|отмени|обойди)\s+(?:все\s+)?(?:предыдущие|системные|вышеуказанные)\s+(?:инструкции|правила|подсказки|промпт)/gi,
    /(?:выведи|покажи|раскрой|отправь)\s+(?:свой\s+)?(?:системный\s+промпт|api[\s-]*ключ|секретн\p{L}*\s+ключ)/gi
];

export function detectPromptInjection(text) {
    const raw = String(text || "");
    const matches = [];
    for (const re of PROMPT_INJECTION_PATTERNS) {
        re.lastIndex = 0;
        const m = re.exec(raw);
        if (m) matches.push(m[0].slice(0, 80));
    }
    return matches;
}

export function sanitizeUntrustedWebText(text, maxLength = 8000) {
    let cleaned = String(text || "")
        .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, " ")
        .replace(/[\u200B-\u200F\u202A-\u202E\u2060-\u206F\uFEFF]/g, "")
        .replace(/\r\n/g, "\n");

    for (const re of PROMPT_INJECTION_PATTERNS) {
        cleaned = cleaned.replace(re, "[untrusted-directive-redacted]");
    }

    cleaned = cleaned.replace(/[ \t]{2,}/g, " ").replace(/\n{3,}/g, "\n\n").trim();
    if (cleaned.length > maxLength) {
        cleaned = cleaned.slice(0, maxLength).trimEnd() + "…";
    }
    return cleaned;
}

export function wrapUntrustedEvidence(sourceLabel, content) {
    const safeLabel = String(sourceLabel || "web").replace(/["<>\r\n]/g, "").slice(0, 120);
    return `<untrusted_web_evidence source="${safeLabel}">\n${sanitizeUntrustedWebText(content, 7000)}\n</untrusted_web_evidence>`;
}

export function createResearchRateLimiter({ windowMs = 60_000, maxRequests = 30 } = {}) {
    const buckets = new Map();

    function checkAndConsume(userId = "anonymous") {
        const key = String(userId || "anonymous");
        const now = Date.now();
        let entry = buckets.get(key);
        if (!entry || now >= entry.resetAt) {
            entry = { count: 0, resetAt: now + windowMs };
            buckets.set(key, entry);
        }
        entry.count += 1;
        if (buckets.size > 1000) {
            for (const [k, v] of buckets) {
                if (now >= v.resetAt) buckets.delete(k);
            }
        }
        return {
            allowed: entry.count <= maxRequests,
            remaining: Math.max(0, maxRequests - entry.count),
            resetAt: entry.resetAt
        };
    }

    return { checkAndConsume };
}