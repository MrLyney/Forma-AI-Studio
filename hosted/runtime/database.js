import {fail} from "./store.js";
export async function rest(env,path,method="GET",data,prefer="return=minimal"){
    const response=await fetch("https://jeoyhjcvbkmldyacumgb.supabase.co"+"/rest/v1/"+path,{
        method,headers:{apikey:env.SUPABASE_SECRET_KEY,"Content-Type":"application/json",Prefer:prefer},
        ...(data===undefined?{}:{body:JSON.stringify(data)}),redirect:"manual"
    });
    if(!response.ok){
        console.warn("Forma database",response.status,path.split("?")[0]);
        if(response.status===409)throw fail("Запись уже существует.",409);
        throw Object.assign(fail("База данных временно недоступна.",503),{dbStatus:response.status,dbCode: (await response.json().catch(()=>({})))?.code});
    }
    const raw=await response.text();
    return raw.trim()?JSON.parse(raw):null;
}
export async function migrate(env){
    const db=env.DB;
    const done=await db.prepare("SELECT n FROM usage WHERE bucket=?").bind("supabase-v1").first();
    if(done)return;
    const users=await db.prepare("SELECT u.owner as id,u.email,u.birth as date_of_birth,u.password_hash,p.username,p.preferences,p.created FROM forma_users u JOIN profile p ON p.owner=u.owner").all();
    if(users.results.length)await rest(env,"forma_users?on_conflict=id","POST",users.results.map(({created,preferences,...u})=>({...u,created_at:new Date(created).toISOString(),preferences:JSON.parse(preferences)})),"resolution=ignore-duplicates");
    const sessions=await db.prepare("SELECT token_hash,owner as user_id,expires as expires_ms FROM forma_sessions WHERE expires>?").bind(Date.now()).all();
    if(sessions.results.length)await rest(env,"forma_sessions","POST",sessions.results,"resolution=ignore-duplicates");
    await rest(env,"forma_users?select=id&limit=0");
    await rest(env,"rpc/forma_cleanup","POST",{});
    await db.prepare("INSERT OR IGNORE INTO usage(bucket,n,expires) VALUES (?,1,?)").bind("supabase-v1",Number.MAX_SAFE_INTEGER).run();
}
export const accountFields="owner:id,username,email,birth:date_of_birth,preferences";
export async function updateAccount(env,id,data){
    const rows=await rest(env,"forma_users?id=eq."+id+"&select=id","PATCH",data,"return=representation");
    if(!rows.length)throw fail("Войдите снова.",401);
}
export async function history(env,owner){
    const rows=await rest(env,"forma_histories?select=chats,version,expires_ms&owner=eq."+owner);
    if(rows.length){
        const row=rows[0];
        if(row.expires_ms&&row.expires_ms<Date.now())row.chats=[];
        return row;
    }
    const old=await env.DB.prepare("SELECT version FROM histories WHERE owner=? AND (expires=0 OR expires>?)").bind(owner,Date.now()).first();
    if(!old)return {chats:[],version:null};
    const obj=await env.BUCKET.get("chats/"+owner+"/"+old.version+".json");
    if(!obj)throw fail("История временно недоступна.",503);
    return {chats:await obj.json(),version:null};
}
export async function saveHistory(env,owner,chats,version){
    const guest=owner.startsWith("g-");
    const data={owner,user_id:guest?null:owner,chats,expires_ms:guest?Date.now()+86400000:null};
    const path="forma_histories?select=version"+(version?"&owner=eq."+owner+"&version=eq."+version:"");
    const rows=await rest(env,path,version?"PATCH":"POST",data,version?"return=representation":"resolution=ignore-duplicates,return=representation");
    return !!rows?.length;
}
