import {readFileSync} from "node:fs";
const template = readFileSync(new URL("./index.html",import.meta.url),"utf8");
function escape(value) {
    return String(value).replaceAll("&","&amp;").replaceAll('"',"&quot;")
        .replaceAll("<","&lt;").replaceAll(">","&gt;");
}

export function renderPage(brand,runtime,localCodeExec) {
    const publicBrand = {...brand};
    delete publicBrand.systemPrompt;
    const config = {...publicBrand,provider:runtime.label,thinking:runtime.thinking,vision:runtime.vision,localCodeExec};
    const hidden = [];
    if (!brand.features.scene) hidden.push("#forma3dStage",'[data-tab="neural"]','[data-view="neural"]');
    if (!brand.features.memory) hidden.push('[data-tab="memory"]','[data-view="memory"]');
    if (!brand.features.webSearch) hidden.push('.settings-card:has(#settingsWebSearch)','[data-ag-mode="search"]');
    if (!runtime.vision) hidden.push("#attachImageOption");
    if (!runtime.thinking) hidden.push("#agThinkingToggle","#agStrengthDock","#agStrengthLabel");
    const values = {...config, scene:brand.features.scene, json:JSON.stringify(config).replaceAll("<","\\u003c"),
        visibility:hidden.length ? hidden.join(",")+"{display:none!important}" : ""};
    return template.replace(/{{(\w+)}}/g,(_,key)=>{
        if (!Object.hasOwn(values,key)) throw Error("Unknown template value " + key);
        return ["json","visibility"].includes(key) ? values[key] : escape(values[key]);
    }).replace(/<script type="module" src="\/static\/(?:settings-neural-3d|forma-3d)\.js[^"]*"(?: defer)?><\/script>/g,
        tag=>brand.features.scene ? tag : "");
}
