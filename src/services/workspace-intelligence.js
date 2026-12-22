/**
 * Automatic task role adaptation (guided by prompt + onboarding test),
 * comparison/timeline/fact-check intent detection, and jailed workspace file index.
 */
import { readdir, readFile, realpath, stat } from "node:fs/promises";
import { extname, join, relative, resolve, sep } from "node:path";

const TEXT_EXTENSIONS = new Set([
    ".js", ".mjs", ".cjs", ".ts", ".tsx", ".jsx", ".json", ".md", ".txt",
    ".html", ".css", ".svg", ".yml", ".yaml", ".webmanifest"
]);

const SAFE_ROOT_FILES = new Set(["README.md", "package.json", "LICENSE"]);
const SAFE_SUBDIRS = ["src", "public", "ai-docs", "test"];
const FORBIDDEN_SEGMENTS = new Set([".git", "node_modules", "data", "uploads", ".env"]);

export function detectQueryIntents(message = "") {
    const text = String(message || "").trim();
    const lower = text.toLowerCase();

    const compareMatch =
        text.match(/(?:сравни|порівняй|compare)\s+(.{2,60}?)\s+(?:и|с|і|з|and|vs\.?|versus)\s+(.{2,60}?)(?:[?.!,;\n]|$)/iu)
        || text.match(/(.{2,50}?)\s+(?:vs\.?|versus|или|чи|or)\s+(.{2,50}?)\s*(?:что лучше|що краще|какой лучше|which is better|compar|[?!]|$)/iu);
    const isComparison = Boolean(compareMatch) || /(?:сравн(?:и|ение|ить)|порівняй|compare|vs\.?|versus|что выбрать между|що вибрати між)/iu.test(lower);
    const comparedEntities = compareMatch
        ? [compareMatch[1].trim(), compareMatch[2].trim()].filter((x) => x.length >= 2 && x.length <= 64)
        : [];

    const isFactCheck = /(?:провер\p{L}*\s+(?:факт\p{L}*|точность|достоверность|свежесть|актуальность|текст|статью|пост)|подтверд\p{L}*\s+(?:точность|свежесть|факт\p{L}*)|перевір\p{L}*\s+(?:факт\p{L}*|достовірність|точність|свіжість)|fact[- ]?check|verify\s+(?:accuracy|freshness|claims?|this text))/iu.test(lower)
        || (text.length >= 160 && /(?:правда\s+ли|это\s+правда|миф\s+или|фейк|реально\s+ли\s+это|is\s+this\s+true|true\s+or\s+false)/iu.test(lower));

    const isTimelineWorthy = /(?:хронолог|история\s+(?:развития|создания|выхода|патч)|истори\p{L}*\s+верс|путь\s+развития|таймлайн|этап\p{L}*\s+развит|timeline|chronology|history\s+of|evolution\s+of|changelog|release\s+history|біографі|биография|історія\s+)/iu.test(lower);

    let autoRole = "assistant";
    if (/(?:проверь\s+код|ревью|review|ошибк|баг|debug|stack\s*trace|рефактор|оптимизир|архитектур|why\s+does.*fail|find\s+bugs?)/iu.test(lower)) {
        autoRole = "reviewer";
    } else if (/(?:объясни|поясни|разбери|научи|как\s+решить|как\s+понять|не\s+понимаю|explain|teach\s+me|walk\s+me\s+through|help\s+me\s+understand)/iu.test(lower)) {
        autoRole = "tutor";
    } else if (/(?:отредактируй|перепиши|улучши\s+текст|сократи|выжимк|без\s+воды|proofread|rewrite|polish\s+this\s+text|summarize|сделай\s+короче)/iu.test(lower)) {
        autoRole = "editor";
    }

    return {
        isComparison,
        comparedEntities,
        isFactCheck,
        isTimelineWorthy,
        autoRole
    };
}

export function buildAdaptiveRoleInstruction(message, preferences = {}, isGuest = false) {
    if (isGuest) return "";
    const intents = detectQueryIntents(message);
    const focus = preferences?.focus || "";
    const responseStyle = preferences?.responseStyle || "";
    const experience = preferences?.experience || "";

    const notes = [];

    if (intents.autoRole === "reviewer" || (focus === "coding" && /```/.test(String(message || "")))) {
        const depth = experience === "beginner"
            ? "Объясняй найденные ошибки простыми словами с понятным примером исправления."
            : experience === "advanced"
                ? "Действуй как сильный senior-ревьюер: сразу указывай корневую причину, граничные случаи, безопасность и сложность без базовых вступлений."
                : "Выдели конкретные ошибки, риски и покажи чистое исправление.";
        notes.push(`[АВТО-РОЛЬ: КОД-РЕВЬЮЕР]: ${depth}`);
    } else if (intents.autoRole === "tutor" || focus === "learning") {
        notes.push(
            experience === "beginner"
                ? "[АВТО-РОЛЬ: НАСТАВНИК]: Объясняй пошагово простым человеческим языком, на наглядных аналогиях и без лишнего жаргона."
                : "[АВТО-РОЛЬ: НАСТАВНИК]: Разбирай логику от сути к деталям и в конце предложи короткий проверочный шаг или вопрос для закрепления."
        );
    } else if (intents.autoRole === "editor" || responseStyle === "concise") {
        notes.push("[АВТО-РОЛЬ: РЕДАКТОР]: Пиши ёмко, чётко и без воды — сохраняй смысл, убирай канцелярит и повторы.");
    }

    if (intents.isComparison) {
        notes.push(
            "[РЕЖИМ СРАВНЕНИЯ 2 ОБЪЕКТОВ]: Пользователь сравнивает варианты"
            + (intents.comparedEntities.length === 2 ? ` (${intents.comparedEntities[0]} и ${intents.comparedEntities[1]})` : "")
            + ". Если пользователь не задал критерии сравнения, САМ выбери 5–7 самых важных для этой категории критериев (цена/ценность, реальные характеристики/возможности, сильные стороны, слабые стороны, кому подойдёт). Оформи сравнение с Markdown-таблицей, выводами по каждому варианту и честным вердиктом."
        );
    }

    if (intents.isFactCheck) {
        notes.push(
            "[РЕЖИМ АУДИТОРА / ФАКТ-ЧЕКЕРА]: Пользователь просит проверить точность и свежесть утверждений или текста. Разбей текст на ключевые проверяемые тезисы, сопоставь КАЖДЫЙ со свежими источниками в досье и пометь статусом: **Подтверждено**, **Спорно или устарело** либо **Не найдено в источниках**, указав дату актуальности и источник."
        );
    }

    return notes.join("\n");
}

export async function collectSafeWorkspaceFiles(projectRoot, { maxFiles = 180 } = {}) {
    const out = [];
    for (const fileName of SAFE_ROOT_FILES) {
        if (out.length >= maxFiles) break;
        const abs = join(projectRoot, fileName);
        try {
            const st = await stat(abs);
            if (st.isFile() && st.size <= 160_000) {
                out.push({ path: fileName, name: fileName, ext: extname(fileName).slice(1) || "txt", size: st.size });
            }
        } catch {}
    }

    async function walk(relDir) {
        if (out.length >= maxFiles) return;
        const absDir = join(projectRoot, relDir);
        let entries = [];
        try {
            entries = await readdir(absDir, { withFileTypes: true });
        } catch {
            return;
        }
        for (const entry of entries) {
            if (out.length >= maxFiles) break;
            if (!entry?.name || entry.name.startsWith(".") || FORBIDDEN_SEGMENTS.has(entry.name)) continue;
            const childRel = `${relDir}/${entry.name}`;
            if (entry.isDirectory()) {
                await walk(childRel);
            } else if (entry.isFile()) {
                const ext = extname(entry.name).toLowerCase();
                if (!TEXT_EXTENSIONS.has(ext)) continue;
                try {
                    const st = await stat(join(projectRoot, childRel));
                    if (st.size <= 160_000) {
                        out.push({ path: childRel.replace(/\\/g, "/"), name: entry.name, ext: ext.slice(1) || "txt", size: st.size });
                    }
                } catch {}
            }
        }
    }

    for (const dir of SAFE_SUBDIRS) {
        await walk(dir);
    }
    return out;
}

export async function resolveSafeWorkspaceFile(projectRoot, rawRelPath) {
    const normalized = String(rawRelPath || "").replace(/\\/g, "/").replace(/^\/+/, "").trim();
    if (!normalized || normalized.includes("..") || normalized.includes("\0")) return null;
    const firstSeg = normalized.split("/")[0];
    const allowed = SAFE_ROOT_FILES.has(normalized) || SAFE_SUBDIRS.includes(firstSeg);
    if (!allowed) return null;
    const parts = normalized.split("/");
    if (parts.some((p) => !p || p.startsWith(".") || FORBIDDEN_SEGMENTS.has(p))) return null;
    const ext = extname(normalized).toLowerCase();
    if (!TEXT_EXTENSIONS.has(ext) && !SAFE_ROOT_FILES.has(normalized)) return null;

    const rootReal = await realpath(projectRoot);
    const targetAbs = resolve(rootReal, normalized);
    let targetReal;
    try {
        targetReal = await realpath(targetAbs);
    } catch {
        return null;
    }
    const rel = relative(rootReal, targetReal);
    if (!rel || rel.startsWith("..") || rel.includes(`..${sep}`)) return null;

    const st = await stat(targetReal);
    if (!st.isFile() || st.size > 160_000) return null;
    const content = await readFile(targetReal, "utf8");
    return {
        path: rel.replace(/\\/g, "/"),
        name: parts.at(-1),
        ext: ext.slice(1) || "txt",
        size: st.size,
        text: content.slice(0, 60_000)
    };
}
