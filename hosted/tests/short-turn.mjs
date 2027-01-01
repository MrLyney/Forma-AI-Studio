import assert from "node:assert/strict";
import {registerChat} from "../routes/chat.js";
import {dispatch} from "../runtime/bridge.js";
import {createLlmService} from "../services/llm-service.js";
import {socialReply,directTask} from "../services/short-turn.js";
import {createStorage} from "../runtime/store.js";
const model="gemini-3.5-flash-lite";
const handlers={},app={};
for(const verb of ["get","post","patch","delete"])app[verb]=(path,...f)=>handlers[path]=f.at(-1);
let generates=0,reads=0,updated=0;
const chats=[];
const service=createLlmService({defaultModel:model,fixedModels:[model],client:{models:{
    generateContent(){throw Error("Unexpected routing request")},
    async *generateContentStream({config}){
        generates++;
        assert(!config.tools);
        assert(!config.systemInstruction.includes("[[TITLE:"));
        yield {candidates:[{content:{parts:[{text:"Прямой ответ."}]},finishReason:"STOP"}]};
    }
}}});
const storage={loadChats:async()=>{reads++;return chats},updateChats:async(_,edit)=>{updated++;return edit(chats)},persistUploadedImages:async()=>new Map()};
registerChat(app,{runtime:{model,service,accepts:()=>true},storage});
const originalFetch=globalThis.fetch;
let external=0;
globalThis.fetch=async()=>{external++;throw Error("unexpected external call")};
async function run(message,guest=false,options={}){
    const resp=await dispatch(new Request("https://example.org"),handlers["/api/chat"],
        {id:"test",isGuest:guest,preferences:{model:"auto",webSearchEnabled:true}},
        {language:"ru",message,chatId:crypto.randomUUID(),createChat:true,showThinking:true,...options},{});
    const body=await resp.text();
    assert(!/event: (thought|status|error)\n/.test(body),body.slice(0,420));
    assert.match(body,/event: final/);
    return JSON.parse(body.split("event: final\ndata: ")[1].trim());
}
try{
    const hello=await run("Привет");
    assert.equal(hello.reply,"Привет!");
    assert.equal(generates,0);
    assert.equal(hello.chat.messages.length,2);
    const q="Объясни, что такое кэш, в одном предложении.";
    for(const guest of [true,false]){
        const reply=await run(q,guest);
        assert.equal(reply.reply,"Прямой ответ.");
        assert.equal(reply.thinkingStrength,"eco");
    }
    assert.equal(reads,0);assert.equal(updated,3);assert.equal(external,0);
    await run("Спасибо!",false,{chatId:hello.chat.id,createChat:false});
    assert.equal(chats.length,3);assert.equal(hello.chat.messages.length,2);
    assert.equal(chats.at(-1).messages.length,4);
    assert.equal(reads,1);
    await run("Hi",true,{incognito:true,createChat:false});
    assert.equal(updated,4);
    for(const text of ["Привет, что нового?","Цена биткоина сегодня","Какой сейчас курс доллара?","Что такое кэш? Найди источники","Как лечить аллергию?","Сравни Rust и Oxide"]){
        assert(!socialReply(text));assert(!directTask(text));
    }
    const beforeMath=generates;
    service.runAgentToolLoop=async()=>{throw Error("Unexpected math tool for an exact calculation")};
    assert.equal((await run("Сколько будет 15% от 1299?")).reply,"194,85");
    assert.equal(generates,beforeMath);
    // Conflict with another tab: never overwrite the other tab's write.
    let gets=0,writes=0;
    globalThis.fetch=async(url,opts)=>{
        if(opts.method==="GET")return Response.json([{version:++gets,chats:gets===1?[]:[{id:"other"}]}]);
        if(++writes===1)return Response.json([]);
        assert.deepEqual(JSON.parse(opts.body).chats.map(c=>c.id),["other","mine"]);
        return Response.json([{version:3}]);
    };
    const db=createStorage({},"a");
    await db.loadChats();
    await db.updateChats("a",list=>list.push({id:"mine"}));
    assert.equal(gets,2);assert.equal(writes,2);
    console.log("PASS inline chat, quiet routing, no extra AI, snapshot reuse, conflict retry");
}finally{globalThis.fetch=originalFetch}
