import {activeToken,sessionGroup,deadline,roster,packSessions} from "../services/account-switch.js";
import {rest,accountFields,updateAccount} from "./database.js";
import {hash,fail,count} from "./store.js";
import {validDateOfBirth} from "./validation.js";
const enc=new TextEncoder();
const rawSessions=req=>req.headers.get("cookie")?.match(/(?:^|;\s*)forma_session=([^;]+)/)?.[1]||"";
const token=req=>activeToken(rawSessions(req));
const cookie=(active,rows,expires)=>{
    const {value,age}=packSessions(active,rows,expires);
    return "forma_session="+value+"; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age="+age;
};
async function savedSessions(req,env) {
    return sessionGroup(rawSessions(req),async tokens=>{
        const hashes=await Promise.all(tokens.map(hash));
        const rows=await rest(env,"forma_sessions?token_hash=in.("+hashes.join(",")+")&expires_ms=gt."+Date.now()+
            "&select=token_hash,user_id,expires_ms,account:forma_users(username,preferences)");
        return rows.filter(r=>r.account).map(r=>({
            token:tokens[hashes.indexOf(r.token_hash)],id:r.user_id,username:r.account.username,
            expires:Number(r.expires_ms),avatar:r.account.preferences?.avatar
        }));
    });
}
async function revoke(env,rows){
    if(!rows.length)return;
    const hashes=await Promise.all(rows.map(r=>hash(r.token)));
    await rest(env,"forma_sessions?token_hash=in.("+hashes.join(",")+")","DELETE");
}
const safe=r=>({id:r.owner,username:r.username,email:r.email,dateOfBirth:r.birth,isGuest:false,preferences:typeof r.preferences==="string"?JSON.parse(r.preferences):r.preferences});
export async function readAccount(req,env){
    const t=token(req);
    if(!t)return null;
    const [row]=await rest(env,"forma_sessions?token_hash=eq."+await hash(t)+"&expires_ms=gt."+Date.now()+"&select=account:forma_users("+accountFields+")");
    return row?.account?safe(row.account):null;
}
export async function passwordKey(password,salt=crypto.randomUUID()){
    const key=await crypto.subtle.importKey("raw",enc.encode(password),"PBKDF2",false,["deriveBits"]);
    const bits=await crypto.subtle.deriveBits({name:"PBKDF2",salt:enc.encode(salt),iterations:100000,hash:"SHA-256"},key,256);
    return salt+":"+btoa(String.fromCharCode(...new Uint8Array(bits)));
}
async function checkPassword(row,password){
    const actual=await passwordKey(password,row?.password_hash.split(":")[0]);
    if(!row||await hash(actual)!==await hash(row.password_hash))throw fail("Неверная почта или пароль.",401);
}
function validPassword(value){
    if(typeof value!=="string"||value.length<10||value.length>128)throw fail("Пароль должен содержать от 10 до 128 символов.");
}
function emailValue(s){
    const e=String(s||"").trim().toLowerCase();
    if(e.length>254||!/^[a-z0-9._%+'-]+@[a-z0-9.-]+\.[a-z]{2,}$/.test(e))throw fail("Введите корректный адрес электронной почты.");
    return e;
}
async function redeem(db,target,code){
    const row=await db.prepare("DELETE FROM forma_codes WHERE target=? AND code_hash=? AND attempts<5 AND expires>? RETURNING target")
        .bind(target,await hash(target+":"+String(code||"").trim()),Date.now()).first();
    if(!row){
        await db.prepare("UPDATE forma_codes SET attempts=attempts+1 WHERE target=? AND attempts<5").bind(target).run();
        throw fail("Неверный или просроченный код подтверждения.");
    }
}
export async function accountRoute(req,env,path,user,json){
    const db=env.DB;
    const action=path.split("/").at(-1);
    const patch=["email","password"].includes(action);
    if(action==="accounts" && req.method==="GET")return json(roster(await savedSessions(req,env)));
    if(req.method!==(patch?"PATCH":"POST"))throw fail("Метод недоступен.",405);
    const raw=await req.text();
    if(raw.length>4096)throw fail("Слишком большой запрос.");
    const b=JSON.parse(raw||"{}");
    if(action==="logout"||action==="switch"){
        const rows=await savedSessions(req,env);
        if(action==="logout"){
            const remove=rows.filter(r=>b.all===true||r.current);
            await revoke(env,remove);
            return json({ok:true},200,cookie(null,rows.filter(r=>!remove.includes(r))));
        }
        const selected=rows.find(r=>r.id===b.id);
        if(!selected)throw fail("Войдите в этот аккаунт заново.",401);
        return json({ok:true},200,cookie(selected.token,rows));
    }
    const subject=user&&!user.isGuest?user:null;
    const id=subject?.id;
    const addr=await hash(req.headers.get("CF-Connecting-IP")||user?.id||"public");
    await count(db,"auth:"+addr,15,60000);
    if(Math.random()<0.04)await rest(env,"rpc/forma_cleanup","POST",{});
    const purpose=action==="send-code"?b.purpose:patch?"change_"+action:action;
    if((purpose==="login" && action!=="login") || !["register","change_email","change_password","login"].includes(purpose))throw fail("Некорректный тип подтверждения.");
    if(purpose.startsWith("change_")&&!id)throw fail("Войдите в аккаунт.",401);
    const email=emailValue(purpose==="change_password"?subject.email:action==="email"?b.newEmail:b.email);
    const target=await hash(purpose+":"+email+":"+(purpose==="register"?"":id));
    const [row]=await rest(env,"forma_users?select=owner:id,password_hash&email=eq."+encodeURIComponent(email));
    if(purpose==="change_password"||purpose==="change_email"&&b.currentPassword){
        const [current]=await rest(env,"forma_users?select=password_hash&id=eq."+id);
        await checkPassword(current,String(b.currentPassword||""));
    }
    if(purpose!=="login"&&purpose!=="change_password"&&row)throw fail("Аккаунт с такой почтой уже существует.",409);
    if(action==="send-code"){
        await count(db,"mail:"+await hash(email),1,60000);
        await count(db,"mail-client:"+addr,6,3600000);
        await count(db,"mail-day",100);
        const code=String(100000+crypto.getRandomValues(new Uint32Array(1))[0]%900000);
        const digest=await hash(target+":"+code);
        await db.prepare("INSERT OR REPLACE INTO forma_codes(target,code_hash,expires) VALUES (?,?,?)").bind(target,digest,Date.now()+600000).run();
        try{await (await import("./smtp.js")).deliver(env,{to:email,code,purpose});}
        catch{
            await db.prepare("DELETE FROM forma_codes WHERE target=? AND code_hash=?").bind(target,digest).run();
            throw fail("Не удалось отправить код подтверждения на почту.",503);
        }
        return json({ok:true,mode:"smtp",email});
    }
    if(patch){
        if(action==="password")validPassword(b.newPassword);
        await redeem(db,target,b.verificationCode);
        if(action==="email")await updateAccount(env,id,{email});
        else {
            await rest(env,"forma_sessions?user_id=eq."+id+"&token_hash=neq."+await hash(token(req)),"DELETE");
            await updateAccount(env,id,{password_hash:await passwordKey(b.newPassword)});
        }
        return json({ok:true,user:await readAccount(req,env)});
    }
    let owner=row?.owner;
    if(action==="login"){
        await count(db,"login:"+await hash(email),12,600000);
        if(!b.challenge){
            if(typeof b.password!=="string"||!b.password||b.password.length>128)throw fail("Введите почту и пароль.");
            await checkPassword(row,b.password);
            return requestLoginCode(req,env,owner,email,json);
        }
        if(!owner || typeof b.challenge!=="string" || !/^[a-f0-9-]{36}$/.test(b.challenge))throw fail("Начните вход заново.",401);
        if(b.resend===true)return requestLoginCode(req,env,owner,email,json,b.challenge);
        await redeem(db,await hash("login:"+owner+":"+email+":"+b.challenge),b.verificationCode);
    }else{
        validPassword(b.password);
        const name=String(b.username||"").trim();
        if(!/^[\p{L}\p{N}_.-]{2,32}$/u.test(name))throw fail("Укажите корректное имя пользователя.");
        if(!validDateOfBirth(b.dateOfBirth))throw fail("Укажите корректную дату рождения.");
        await redeem(db,target,b.verificationCode);
        owner=crypto.randomUUID();
        await rest(env,"forma_users","POST",{id:owner,email,username:name,date_of_birth:b.dateOfBirth,password_hash:await passwordKey(b.password)});
    }
    return issueSession(req,env,owner,json);
}
export async function requestLoginCode(req,env,owner,email,json,previous=null){
    const challenge=previous || crypto.randomUUID();
    const target=await hash("login:"+owner+":"+email+":"+challenge);
    const addr=await hash(req.headers.get("CF-Connecting-IP")||"public");
    const old=previous && await env.DB.prepare("SELECT code_hash,expires FROM forma_codes WHERE target=? AND attempts<5 AND expires>?").bind(target,Date.now()).first();
    if(previous && !old)throw fail("Начните вход заново.",401);
    if(old && old.expires>Date.now()+540000)throw fail("Повторить отправку можно через минуту.",429);
    await count(env.DB,"login-mail:"+await hash(email),1,60000);
    await count(env.DB,"login-client:"+addr,12,3600000);
    await count(env.DB,"mail-day",100);
    const code=String(100000+crypto.getRandomValues(new Uint32Array(1))[0]%900000);
    const digest=await hash(target+":"+code);
    if(old){
        // A concurrent successful redemption must never be revived by resend.
        const updated=await env.DB.prepare("UPDATE forma_codes SET code_hash=?,expires=? WHERE target=? AND code_hash=? AND attempts<5 AND expires>? RETURNING target")
            .bind(digest,Date.now()+600000,target,old.code_hash,Date.now()).first();
        if(!updated)throw fail("Начните вход заново.",401);
    }else await env.DB.prepare("INSERT INTO forma_codes(target,code_hash,expires) VALUES (?,?,?)").bind(target,digest,Date.now()+600000).run();
    try{await (await import("./smtp.js")).deliver(env,{to:email,code,purpose:"login"});}
    catch{
        if(old)await env.DB.prepare("UPDATE forma_codes SET code_hash=?,expires=? WHERE target=? AND code_hash=?").bind(old.code_hash,old.expires,target,digest).run();
        else await env.DB.prepare("DELETE FROM forma_codes WHERE target=? AND code_hash=?").bind(target,digest).run();
        throw fail("Письмо не отправлено. Попробуйте позже.",503);
    }
    return json({needsCode:true,challenge,email,canResend:true});
}
export async function issueSession(req,env,owner,json){
    const rows=await savedSessions(req,env);
    const expires=deadline(rows),session=crypto.randomUUID();
    await rest(env,"forma_sessions","POST",{token_hash:await hash(session),user_id:owner,expires_ms:expires});
    const keep=rows.filter(r=>r.id!==owner).slice(0,31);
    await revoke(env,rows.filter(r=>!keep.includes(r)));
    const [account]=await rest(env,"forma_users?select="+accountFields+"&id=eq."+owner);
    return json({user:safe(account)},200,cookie(session,keep,expires));
}
