import {rest,accountFields} from "./database.js";
import {fail,count,hash} from "./store.js";
import {issueSession,passwordKey,requestLoginCode} from "./accounts.js";

const base="https://jeoyhjcvbkmldyacumgb.supabase.co/auth/v1";
const providers=["google","github","discord"];
const cookie=(v,age=600)=>"__Host-forma_oauth="+v+"; Path=/; SameSite=Lax; Secure; HttpOnly; Max-Age="+age;
const random=()=>crypto.randomUUID().replaceAll("-","")+crypto.randomUUID().replaceAll("-","");
export async function challenge(value){
    const bytes=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(value));
    return btoa(String.fromCharCode(...new Uint8Array(bytes))).replaceAll("+","-").replaceAll("/","_").replace(/=+$/,"");
}
async function enabled(env){
    const r=await fetch(base+"/settings",{headers:{apikey:env.SUPABASE_SECRET_KEY},redirect:"error",signal:AbortSignal.timeout(5000)});
    if(!r.ok)throw fail("Сервис входа временно недоступен.",503);
    const {external}=await r.json();
    return providers.filter(p=>external?.[p]===true);
}
export function identityData(user,provider){
    const item=user?.identities?.find(i=>i.provider===provider);
    const data=item?.identity_data,email=String(user?.email||"").toLowerCase();
    if(!providers.includes(provider)||!user?.email_confirmed_at||!user.id||!data?.email_verified||
       data.email_verified!==true||!email||email!==data.email?.toLowerCase())throw fail("Провайдер не подтвердил адрес почты. Войдите по почте.",403);
    let avatar="";
    try{
        const photo=new URL(data.avatar_url||data.picture);
        if(photo.protocol==="https:"&&!photo.username&&!photo.password&&photo.href.length<=1200&&
            /^(?:lh\d+\.googleusercontent\.com|avatars\.githubusercontent\.com|cdn\.discordapp\.com)$/.test(photo.hostname))avatar=photo.href;
    }catch{}
    return {email,avatar,uid:user.id};
}
export async function socialRoute(req,env,path,json){
    if(path==="/api/auth/social/providers"&&req.method==="GET")return json({providers:await enabled(env)});
    if(req.method!=="POST")throw fail("Метод недоступен.",405);
    const raw=await req.text();
    if(raw.length>2048)throw fail("Слишком большой запрос.");
    const body=JSON.parse(raw);
    await count(env.DB,"oauth:"+await hash(req.headers.get("CF-Connecting-IP")||"public"),30,60000);
    const stored=req.headers.get("cookie")?.match(/(?:^|;\s*)__Host-forma_oauth=([a-z]+)\.([a-f0-9]{64})(?:;|$)/);
    if(path==="/api/auth/social/start"){
        if(!(await enabled(env)).includes(body.provider))throw fail("Этот способ входа пока не подключён.");
        const verifier=random(),url=new URL(base+"/authorize");
        url.search=new URLSearchParams({provider:body.provider,redirect_to:new URL("/",req.url).href,
            code_challenge:await challenge(verifier),code_challenge_method:"s256"});
        return json({url:url.href},200,cookie(body.provider+"."+verifier));
    }
    if(!stored)throw fail("Начните вход заново.",401);
    if(path==="/api/auth/social/exchange"){
        if(!providers.includes(stored[1])||!body.code||typeof body.code!=="string")throw fail("Начните вход заново.");
        const res=await fetch(base+"/token?grant_type=pkce",{method:"POST",redirect:"error",
            headers:{apikey:env.SUPABASE_SECRET_KEY,"Content-Type":"application/json"},
            body:JSON.stringify({auth_code:body.code,code_verifier:stored[2]}),signal:AbortSignal.timeout(10000)});
        if(!res.ok)throw fail("Не удалось завершить вход. Попробуйте ещё раз.",401);
        const {user}=await res.json();
        const data=identityData(user,stored[1]);
        const [row]=await rest(env,"forma_users?select="+accountFields+"&email=eq."+encodeURIComponent(data.email));
        if(row){
            if(row.preferences?.socialId&&row.preferences.socialId!==data.uid)throw fail("Войдите по почте.",403);
            return requestLoginCode(req,env,row.owner,data.email,json);
        }
        const ticket=random();
        await env.DB.prepare("DELETE FROM forma_codes WHERE target LIKE 'social:%' AND expires<=?").bind(Date.now()).run();
        await env.DB.prepare("INSERT INTO forma_codes(target,code_hash,attempts,expires) VALUES (?,?,0,?)")
            .bind("social:"+await hash(ticket),JSON.stringify(data),Date.now()+600000).run();
        return json({needsName:true},200,cookie("name."+ticket));
    }
    if(path!=="/api/auth/social/create"||stored[1]!=="name")throw fail("Начните вход заново.",401);
    const username=String(body.username||"").trim();
    if(username.length<2||username.length>40||/[<>\x00-\x1f]/.test(username))throw fail("Введите имя от 2 до 40 символов.");
    const row=await env.DB.prepare("DELETE FROM forma_codes WHERE target=? AND expires>? RETURNING code_hash")
        .bind("social:"+await hash(stored[2]),Date.now()).first();
    if(!row)throw fail("Время входа истекло.",401);
    const {email,avatar,uid}=JSON.parse(row.code_hash);
    const id=crypto.randomUUID();
    await rest(env,"forma_users","POST",{id,email,username,date_of_birth:null,password_hash:await passwordKey(random()),
        preferences:{onboardingComplete:true,avatar,socialId:uid}});
    return issueSession(req,env,id,json);
}
