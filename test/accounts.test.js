import test from "node:test";
import assert from "node:assert/strict";
import {mkdtempSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {once} from "node:events";

test("account switch, deadline, logout, one-use login verification",async t=>{
    const dir=mkdtempSync(join(tmpdir(),"forma-account-"));
    process.env.FORMA_DATA_DIR=dir;
    process.env.NODE_ENV="test";
    process.env.SMTP_HOST="";
    const {app,authDatabase:db}=await import("../src/server/app.js");
    const server=app.listen(0,"127.0.0.1");
    await once(server,"listening");
    t.after(()=>{server.close();db.close();rmSync(dir,{recursive:true,force:true})});
    let cookie="";
    async function request(action,body,status=200){
        const response=await fetch("http://127.0.0.1:"+server.address().port+"/api/auth/"+action,{
            method:body?"POST":"GET",headers:{cookie,"content-type":"application/json"},body:JSON.stringify(body)
        });
        const data=response.status===204?{}:await response.json();
        assert.equal(response.status,status,data.error);
        const header=response.headers.get("set-cookie");
        if(header)cookie=header.split(";")[0];
        return data;
    }
    const password="Local-Example-123";
    const register=username=>request("register",{username,password,email:username+"@example.org",dateOfBirth:"2000-01-01"},201);
    const a=await register("anna");
    const end=(await request("accounts")).expiresAt;
    assert.ok(Math.abs(end-Date.now()-30*86400000)<10000);
    const b=await register("boris");
    const group=await request("accounts");
    assert.equal(group.expiresAt,end);
    assert.equal(group.accounts.length,2);
    assert.ok(group.accounts.every(x=>!x.token && !x.email));
    const both=cookie;
    cookie="";
    await request("switch",{id:a.user.id},401);
    cookie=both;
    await request("switch",{id:a.user.id});
    assert.equal((await request("me")).user.id,a.user.id);
    await request("logout",{},204);
    await request("switch",{id:a.user.id},401);
    assert.equal((await request("me")).user,null);
    await request("switch",{id:b.user.id});
    const before=cookie;
    const email=a.user.email;
    let otp;
    const log=console.log;
    console.log=(...args)=>{const code=String(args[0]).match(/\(login\).*: (\d{6})$/);if(code)otp=code[1];else log(...args)};
    let result;
    try{result=await request("login",{email,password})}finally{console.log=log}
    assert.ok(result.needsCode && result.challenge && otp && !result.user);
    assert.equal(cookie,before);
    assert.equal((await request("me")).user.id,b.user.id);
    const second={email,challenge:result.challenge,verificationCode:otp};
    await request("login",{...second,verificationCode:"000000"},401);
    assert.equal((await request("login",second)).user.id,a.user.id);
    await request("login",second,401);
    assert.equal((await request("accounts")).expiresAt,end);
    const valid=cookie;
    await request("logout",{all:true},204);
    cookie=valid;
    assert.equal((await request("accounts")).accounts.length,0);
    await register("clara");
    db.prepare("UPDATE sessions SET expires_at=?").run(Date.now()-1);
    assert.equal((await request("accounts")).accounts.length,0);
    assert.equal((await request("me")).user,null);
});
