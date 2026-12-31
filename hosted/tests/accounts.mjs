// Run the Worker handlers with in-memory SQL and a fake mail transport. No network.
import {strict as assert} from "node:assert";
import {DatabaseSync} from "node:sqlite";
import {readFileSync} from "node:fs";
import {registerHooks} from "node:module";
const hooks=registerHooks({
    resolve(name,ctx,next){
        if(name==="./smtp.js")return {shortCircuit:true,url:"data:text/javascript,export async function deliver(env,msg){env.outbox.push(msg)}"};
        return next(name,ctx);
    }
});
const {accountRoute,issueSession,passwordKey,readAccount}=await import("../runtime/accounts.js");
const {socialRoute}=await import("../runtime/social.js");
const db=new DatabaseSync(":memory:");
for(const file of ["0000_studio","0001_forma"])db.exec(readFileSync(new URL("../drizzle/"+file+".sql",import.meta.url),"utf8"));
const env={outbox:[],DB:{prepare(sql){
    const stmt=db.prepare(sql);
    return {bind:(...args)=>({run:()=>stmt.run(...args),first:()=>stmt.get(...args)})};
}}};
const password="Local-test-password";
const users=new Map();
for(const username of ["Ada","Lin"]){
    const owner=crypto.randomUUID();
    users.set(owner,{owner,email:username.toLowerCase()+"@example.org",username,preferences:{},password_hash:await passwordKey(password)});
}
const [a,b]=users.values();
const sessions=new Map();
const oldFetch=globalThis.fetch;
globalThis.fetch=async(url,options)=>{
    const u=new URL(url);
    const q=k=>u.searchParams.get(k)?.replace(/^eq\./,"");
    if(u.pathname.endsWith("/token"))return Response.json({user:{id:"test",email:a.email,email_confirmed_at:"yes",
        identities:[{provider:"google",identity_data:{email:a.email,email_verified:true}}]}});
    if(u.pathname.endsWith("/forma_users"))return Response.json([...users.values()].filter(x=>q("email")?x.email===q("email"):x.owner===q("id")));
    if(u.pathname.endsWith("/forma_cleanup"))return Response.json([]);
    assert.ok(u.pathname.endsWith("/forma_sessions"));
    if(options.method==="POST"){
        const row=JSON.parse(options.body);
        sessions.set(row.token_hash,row);
        return new Response(null,{status:201});
    }
    const result=[];
    for(const row of sessions.values()){
        if(!q("token_hash")?.includes(row.token_hash))continue;
        if(options.method==="DELETE")sessions.delete(row.token_hash);
        else if(row.expires_ms>Date.now())result.push({...row,account:users.get(row.user_id)});
    }
    return Response.json(result);
};
let cookie="";
const json=(body,status,setCookie)=>{
    if(setCookie)cookie=setCookie.split(";")[0];
    return body;
};
const req=body=>new Request("https://example.org/",{headers:{cookie},method:body?"POST":"GET",body:body&&JSON.stringify(body)});
const auth=(action,body)=>accountRoute(req(body),env,"/api/auth/"+action,null,json);
try{
    await issueSession(req(),env,a.owner,json);
    const first=(await auth("accounts")).expiresAt;
    const challenge=await auth("login",{email:b.email,password});
    assert.equal(challenge.needsCode,true);
    assert.equal(sessions.size,1);
    await assert.rejects(auth("login",{...challenge,verificationCode:"000000"}));
    const resend={...challenge,resend:true};
    await assert.rejects(auth("login",resend));
    await assert.rejects(auth("login",{...resend,challenge:crypto.randomUUID()}));
    assert.equal(env.outbox.length,1);
    db.exec("UPDATE forma_codes SET expires=expires-61000; DELETE FROM usage");
    await auth("login",resend);
    assert.equal(env.outbox.length,2);
    if(env.outbox[0].code!==env.outbox[1].code)await assert.rejects(auth("login",{...challenge,verificationCode:env.outbox[0].code}));
    const verify={...challenge,verificationCode:env.outbox[1].code};
    await auth("login",verify);
    await assert.rejects(auth("login",verify));
    await assert.rejects(auth("login",resend));
    assert.equal((await auth("accounts")).expiresAt,first);
    assert.equal((await readAccount(req(),env)).id,b.owner);
    await auth("switch",{id:a.owner});
    assert.equal((await readAccount(req(),env)).id,a.owner);
    await auth("logout",{});
    await assert.rejects(auth("switch",{id:a.owner}));
    await auth("switch",{id:b.owner});
    const oauth=req({code:"test"});
    oauth.headers.set("cookie",cookie+"; __Host-forma_oauth=google."+"a".repeat(64));
    const pending=await socialRoute(oauth,env,"/api/auth/social/exchange",json);
    assert.ok(pending.needsCode);
    assert.equal((await readAccount(req(),env)).id,b.owner);
    await auth("login",{...pending,verificationCode:env.outbox.at(-1).code});
    assert.equal((await readAccount(req(),env)).id,a.owner);
    await auth("logout",{all:true});
    assert.equal(sessions.size,0);
    console.log("PASS account switching, OTP, OAuth, logout and shared expiry");
}finally{
    globalThis.fetch=oldFetch;
    db.close();
    hooks.deregister();
}
