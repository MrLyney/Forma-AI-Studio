import {readdirSync,readFileSync} from "node:fs";
import {join} from "node:path";

// Only UI strings from shipped assets may be sent to the translation service.
export function collectLabels(html,root){
    const labels=new Set();
    function add(raw){
        const s=raw.trim();
        if(s.length>1 && s.length<=200 && /[а-яё]/i.test(s) && !/[<>{}\n]/.test(s))labels.add(s);
    }
    const scripts=join(root,"scripts");
    for(const name of readdirSync(scripts).filter(n=>n.endsWith(".js")&&n!=="i18n.js")){
        const source=readFileSync(join(scripts,name),"utf8");
        for(const match of source.matchAll(/(["'\x60])([^\n'"\x60]{2,200})\1/g))add(match[2]);
        html+="\n"+source;
    }
    for(const match of html.matchAll(/>([^<>\n]{2,200})<|(?:title|placeholder|aria-label|alt)="([^"]{2,200})"/g))add(match[1]||match[2]);
    return [...labels];
}
