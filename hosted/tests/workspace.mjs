import fs from "node:fs";
import vm from "node:vm";
import assert from "node:assert/strict";
import {socialRoute,identityData} from "../runtime/social.js";
const context={};
for(const name of ["gemini-client","accounts","profile70","mini-chat"]){
    const script=new vm.Script(fs.readFileSync("public/scripts/"+name+".js","utf8"));
    if(name==="mini-chat")script.runInNewContext(context);
}
let owner="a";
const map=new Map(),storage={getItem:k=>map.get(k),setItem:(k,v)=>map.set(k,v),removeItem:k=>map.delete(k)};
const drafts=context.draftStore(storage,()=>owner);
drafts.set(null,"new");
drafts.set("chat1","first");
drafts.set("chat2","second");
drafts.set("incognito","private");
assert.equal(map.size,3);
assert.equal(drafts.get("incognito"),"");
assert.equal(drafts.get(null),"new");
owner="b";
assert.equal(drafts.get("chat1"),"");
owner="a";
drafts.set("chat1","");
assert.equal(drafts.get("chat1"),"");
assert.equal(drafts.get("chat2"),"second");
const email="a@site.test";
const data={email,email_verified:true,picture:"https://lh3.googleusercontent.com/photo"};
const user={id:"test",email,email_confirmed_at:"now",identities:[{provider:"google",identity_data:data}]};
assert.equal(identityData(user,"google").avatar,data.picture);
assert.throws(()=>identityData(user,"github"));
data.email_verified=false;
assert.throws(()=>identityData(user,"google"));
data.email_verified=true;
data.picture="https://lh3.googleusercontent.com.evil.test/photo";
assert.equal(identityData(user,"google").avatar,"");
let pending,created,session;
const env={DB:{prepare(sql){return {bind(...v){return {
    async first(){if(sql.includes("RETURNING code_hash")){const ticket=pending;pending=null;return ticket}return {n:1}},
    async run(){if(sql.startsWith("INSERT INTO forma_codes"))pending={code_hash:v[1]}}
}}}}}};
const json=(body,status,cookie)=>({body,cookie});
function request(key,body,cookie=""){
    const path="/api/auth/social/"+key;
    return socialRoute(new Request("https://forma.test"+path,{method:"POST",body:JSON.stringify(body),headers:{cookie}}),env,path,json);
}
const real=fetch;
try{
    globalThis.fetch=async(url,opts)=>{
        if(url.endsWith("/settings"))return Response.json({external:{google:true,discord:false}});
        if(url.includes("/token?"))return Response.json({user});
        if(url.includes("forma_users?"))return Response.json(created?[{...created,owner:created.id}]:[]);
        if(url.endsWith("forma_users"))created=JSON.parse(opts.body);
        if(url.endsWith("forma_sessions"))session=JSON.parse(opts.body);
        return new Response("");
    };
    await assert.rejects(request("start",{provider:"discord"}));
    const start=await request("start",{provider:"google"});
    assert(new URL(start.body.url).searchParams.get("code_challenge"));
    const exchange=await request("exchange",{code:"opaque"},start.cookie);
    assert(exchange.body.needsName);
    const result=await request("create",{username:"Иван",email:"spoof@site.test"},exchange.cookie);
    assert.equal(result.body.user.email,email);
    assert.equal(session.user_id,created.id);
    assert(result.cookie.includes("HttpOnly"));
    await assert.rejects(request("create",{username:"Иван"},exchange.cookie));
    // Existing users must not receive a new session when the mail transport is unavailable.
    session=null;
    await assert.rejects(request("exchange",{code:"other"},start.cookie),e=>e.status===503);
    assert.equal(session,null);
}finally{globalThis.fetch=real}
console.log("PASS scoped drafts, private mode, social signup, existing user, callback and profile checks");
