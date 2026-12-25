import {readFileSync, existsSync} from "node:fs";
import {resolve} from "node:path";

export function loadBrand(path = process.env.FORMA_BRAND || "config/brand.json") {
    const cfg = JSON.parse(readFileSync(resolve(path),"utf8"));
    for (const key of ["name","shortName","wordmark","assistantName","welcome","systemPrompt"]) {
        if (typeof cfg[key] !== "string" || (key !== "systemPrompt" && key !== "welcome" && !cfg[key].trim()) ||
            (key !== "systemPrompt" && (cfg[key].length > 120 || /[<>\r\n\x00]/.test(cfg[key])))) throw Error("Invalid brand." + key);
    }
    if (!/^#[0-9a-f]{6}$/i.test(cfg.accent) || !["ru","en","uk"].includes(cfg.language) ||
        !["light","dark"].includes(cfg.theme)) throw Error("Invalid brand accent, language or theme");
    if (!/^\/static\/(?:[\w-]+\/)*[\w-]+\.(?:svg|png|webp)$/.test(cfg.logo) ||
        !existsSync(resolve("public",cfg.logo.slice(8)))) throw Error("Provide a local brand logo under /static/");
    for (const key of ["scene","memory","webSearch"]) {
        if (typeof cfg.features?.[key] !== "boolean") throw Error("Expected boolean brand.features." + key);
    }
    const {name,shortName,wordmark,assistantName,logo,language,theme,accent,welcome,systemPrompt} = cfg;
    const {scene,memory,webSearch} = cfg.features;
    return {name,shortName,wordmark,assistantName,logo,language,theme,accent,welcome,systemPrompt,features:{scene,memory,webSearch}};
}
export const brand = loadBrand();
if (process.env.FORMA_DISABLE_SEARCH === "true") brand.features.webSearch=false;
