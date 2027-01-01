import assert from "node:assert/strict";
import {readFileSync as read} from "node:fs";
import vm from "node:vm";
import {synthesize} from "../runtime/voice.js";
const html=read("views/index.html","utf8");
const scripts=["gemini-client","v2-workspace","mini-chat","profile70","studio","i18n","ui-controls"];
for(const name of scripts){
    const file="public/scripts/"+name+".js";
    new vm.Script(read(file,"utf8"),{filename:file});
    const minimum={"profile70":261,"gemini-client":270,"mini-chat":270,"ui-controls":251,"studio":251};
    const version=html.split("/static/scripts/"+name+".js?v=")[1];
    assert(Number.parseInt(version,10)>=(minimum[name]||250),name);
}
const ids=[...html.matchAll(/\bid="([\w-]+)"/g)].map(m=>m[1]);
for(const id of ["agCanvasFixErrorsBtn","agCanvasCodeGutter","agCanvasColorStrip","agCanvasPopoutBtn","agCanvasReplaceAllBtn","agBlockZoomDialog","agShortcutsDialog","zenFocusToggle","agZenExitPill"])
    assert.equal(ids.filter(i=>i===id).length,1,id);
const ui=read("public/scripts/v2-workspace.js","utf8");
assert(ui.includes("/api/voice/speak"));
const names=new Set();
const signal=new AbortController().signal;
for(const profile of ["alisa","artem","dmitry","maxim","polina","sofia"]){
    assert(ui.includes('id: "'+profile+'"'));
    const result=await synthesize({profile,text:"Test"},async ({config})=>{
        names.add(config.speechConfig.voiceConfig.prebuiltVoiceConfig.voiceName);
        return {candidates:[{content:{parts:[{inlineData:{data:btoa("RIFF mock")}}]}}]};
    },signal);
    assert.equal(result.status,200);
    assert.equal(result.headers.get("content-type"),"audio/wav");
    assert.equal(result.headers.get("cache-control"),"no-store");
}
assert.equal(names.size,6);
assert.equal((await synthesize({profile:"bad",text:"test"},null,signal)).status,400);
assert.equal((await synthesize({profile:"alisa",text:"x".repeat(601)},null,signal)).status,400);
assert.equal((await synthesize({profile:"alisa",text:"test"},async()=>{throw Error()},signal)).status,503);
console.log("PASS 2.5.0 controls, voice selection, audio payload, limits and failure");
