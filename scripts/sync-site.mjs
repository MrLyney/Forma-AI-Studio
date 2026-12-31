// Sync only explicitly shared assets. Never copy .env, user data, deployment
// config, search implementations or a server entry point into the other runtime.
import {readFileSync,writeFileSync} from "node:fs";
import {resolve,join} from "node:path";
import {fileURLToPath} from "node:url";
import {execFileSync} from "node:child_process";
import assert from "node:assert/strict";
const root=fileURLToPath(new URL("../",import.meta.url));
const [arg,mode="--check"]=process.argv.slice(2);
if(!arg||!["--check","--apply"].includes(mode))throw Error("node scripts/sync-site.mjs SITE_PATH [--check|--apply]");
const site=resolve(arg);
const read=p=>readFileSync(p,"utf8").replace(/\r\n/g,"\n");
assert.equal(JSON.parse(read(join(site,"package.json"))).name,"forma-web");
const changes=new Map();
const files=[
    ...["accounts","canvas-ai","diagrams","gemini-client","i18n","mini-chat","profile70","revisions","settings","studio","ui-controls","v2-workspace","workspace-tools","writing-style"].map(n=>"public/scripts/"+n+".js"),
    ...["mini","studio","theme-polish","v2-features","workspace70"].map(n=>"public/styles/"+n+".css")
];
for(const path of [...files,"runtime/voice.js","services/account-switch.js"]){
    const src=read(join(root,path==="runtime/voice.js"?"src/services/voice.js":path==="services/account-switch.js"?"src/services/account-switch.js":path));
    if(src!==read(join(site,path)))changes.set(path,src);
}
const app=read(join(root,"src/server/app.js"));
const html=read(join(site,"views/index.html"));
const before='<script src="/vendor/marked/';
const after='<script src="/static/scripts/settings.js';
const zoom='<dialog class="ag-block-zoom-dialog"';
function span(s,start,end){
    const a=s.lastIndexOf(start),b=s.indexOf(end,a);
    assert(a>=0&&b>a,"Template boundary not found: "+start);
    return s.slice(a,b);
}
const body=span(app,"<body>",before),dialogs=span(app,zoom,after);
for(const block of [body,dialogs])assert(!block.includes("$"+"{")&&!block.includes("<script"),"Only static HTML is shared");
let merged=html.replace(span(html,"<body>",before),()=>body);
if(merged.includes(zoom))merged=merged.replace(span(merged,zoom,after),"");
merged=merged.replace(after,()=>dialogs+after);
const versions=new Map([...app.matchAll(/(\/static\/(?:scripts|styles)\/[\w.-]+\?v=)(\d+)/g)].map(m=>[m[1],m[2]]));
merged=merged.replace(/(\/static\/(?:scripts|styles)\/[\w.-]+\?v=)(\d+)/g,(_,prefix,v)=>prefix+(versions.get(prefix)||v));
if(merged!==html)changes.set("views/index.html",merged);
if(changes.size){
    console.log("Changed shared files",...changes.keys());
    if(mode==="--check")process.exitCode=1;
    else {
        execFileSync("git",["rev-parse","--show-toplevel"],{cwd:site,stdio:"ignore"});
        const dirty=execFileSync("git",["status","--porcelain","--",...changes.keys()],{cwd:site,encoding:"utf8"});
        assert(!dirty,"Commit or reconcile these local changes first\n"+dirty);
        for(const [file,content] of changes)writeFileSync(join(site,file),content);
    }
}else console.log("Shared UI and speech profiles are in sync.");
