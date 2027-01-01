import {collectLabels} from "./services/ui-catalog.js";
import fs from "node:fs";
import {build} from "esbuild";
import {gzipSync} from "node:zlib";
import {resolve,dirname} from "node:path";

const read=f=>fs.readFileSync(f,"utf8").replaceAll("\r\n","\n");
function replace(s,from,to) {
    if (!s.includes(from)) throw Error("Missing integration point: "+from);
    return s.replace(from,()=>to);
}
const assets={};
const types={json:"application/json",png:"image/png",webmanifest:"application/manifest+json",js:"application/javascript",css:"text/css",svg:"image/svg+xml",html:"text/html",woff2:"font/woff2",woff:"font/woff",ttf:"font/ttf"};
function add(path,data) {
    const ext=path==="/"?"html":path.split(".").pop();
    const gz=ext!=="woff2"&&ext!=="png";
    const mime=types[ext]||"text/plain";
    assets[path]={size:data.length,mime:mime+(gz?"; charset=utf-8":""),gz,base64:(gz?gzipSync(data):data).toString("base64")};
}
function file(path,src){add(path,fs.readFileSync(src))}
const html=read("views/index.html").replace('<html lang="ru">','<html lang="ru" data-inline-chat="1">').replace(/(src="\/static\/(?:accounts|settings|gemini-client)\.js\?v=\d+)"/g,'$1-forma160b"');add("/",html);
for(const name of fs.readdirSync("public",{recursive:true}).filter(x=>fs.statSync("public/"+x).isFile())){
    if(name==="scripts/gemini-client.js"){
        const helpers=await build({stdin:{contents:'import {socialReply} from "./services/short-turn.js"; window.formaSocialReply=socialReply;',resolveDir:resolve(".")},bundle:true,write:false,format:"iife"});
        add("/static/"+name,Buffer.concat([helpers.outputFiles[0].contents,fs.readFileSync("public/"+name)]));
        continue;
    }
    if(!["brand.css","brand.js","nova.svg"].includes(name))file("/static/"+name,"public/"+name);
}
const labels=JSON.stringify(collectLabels(html,"public"));
add("/static/ui-labels.json",Buffer.from(labels));
for(const f of ["sw.js","manifest.webmanifest","favicon.svg"])assets["/"+f]=assets["/static/"+f];
const vendors={
    "fontawesome":"@fortawesome/fontawesome-free","highlight":"@highlightjs/cdn-assets","three":"three","marked":"marked","dompurify":"dompurify","katex":"katex"
};
for(const [key,pkg] of Object.entries(vendors)){
    const dir="node_modules/"+pkg;
    for (const name of fs.readdirSync(dir).filter(name=>name.startsWith("LICENSE")))file("/vendor/"+key+"/"+name,dir+"/"+name);
}
for(const [key,paths] of Object.entries({
    fontawesome:["css/all.min.css",...fs.readdirSync("node_modules/@fortawesome/fontawesome-free/webfonts").map(n=>"webfonts/"+n)],
    highlight:["styles/github-dark.min.css","highlight.min.js"],three:["build/three.module.js","build/three.core.js"],marked:["lib/marked.umd.js"],
    dompurify:["dist/purify.min.js"],katex:["dist/katex.min.css","dist/katex.min.js",...fs.readdirSync("node_modules/katex/dist/fonts").filter(n=>n.endsWith(".woff2")).map(n=>"dist/fonts/"+n)]
}))for(const f of paths)file("/vendor/"+key+"/"+f.replace(/^(?:dist|lib|build)\//,""),"node_modules/"+vendors[key]+"/"+f);
for(const match of html.matchAll(/(?:href|src)="(\/(?:static|vendor)\/[^"?]+)/g))if(!assets[match[1]])throw Error("Missing "+match[1]);
fs.mkdirSync(".generated",{recursive:true});
fs.writeFileSync(".generated/labels.json",labels);
fs.writeFileSync(".generated/assets.json",JSON.stringify(assets));
const options={
    entryPoints:["runtime/worker.js"],outfile:"dist/server/index.js",platform:"browser",format:"esm",target:"es2022",external:["cloudflare:sockets"],bundle:true,minify:true,
    inject:[resolve("runtime/shims.js")],define:{"process.env":"{}"},
    plugins:[{name:"portable",setup(b){
        b.onResolve({filter:/node:(?:zlib|crypto)$/},({path})=>({path:resolve("runtime/"+path.slice(5)+".js")}));
        b.onResolve({filter:/config\/brand\.js$/},()=>({path:resolve("runtime/brand.js")}));
        b.onLoad({filter:/[\\/]services[\\/]attachments\.js$/},({path})=>({contents:read(path).replaceAll("100 * 1024 * 1024","8 * 1024 * 1024").replaceAll("100 МБ","8 МБ"),resolveDir:dirname(path)}));
    }}]
};
await build(options);
fs.mkdirSync("dist/.openai",{recursive:true});
if(fs.existsSync(".openai/hosting.json"))fs.copyFileSync(".openai/hosting.json","dist/.openai/hosting.json");
fs.cpSync("drizzle","dist/.openai/drizzle",{recursive:true});
console.log("Worker ready",Object.keys(assets).length,"assets ·",fs.statSync(options.outfile).size,"bytes");
