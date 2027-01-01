import {readStoredImage} from "../services/vision-context.js";
import {history,saveHistory} from "./database.js";
import {readAccount} from "./accounts.js";
const lastDay=86400000;
import {fail} from "./errors.js";
export {fail};
export async function hash(text) {
    const bytes=new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(text)));
    return Array.from(bytes,b=>b.toString(16).padStart(2,'0')).join('');
}
export async function count(db,bucket,max,window=lastDay) {
    const period=Math.floor(Date.now()/window);
    const row=await db.prepare("INSERT INTO usage(bucket,n,expires) VALUES (?,1,?) ON CONFLICT(bucket) DO UPDATE SET n=n+1 WHERE n<? RETURNING n")
        .bind(bucket+":"+period,(period+1)*window,max).first();
    if (!row) throw fail(window===lastDay ? "Дневной лимит публичной версии исчерпан. Попробуйте после 00:00 UTC." : "Слишком много запросов. Повторите через минуту.",429);
}
export async function identity(request,env,create=false) {
    const account=await readAccount(request,env);
    if(account)return {user:account,owner:account.id};
        const saved=request.headers.get("Cookie")?.match(/(?:^|;\s*)forma_visitor=([a-f0-9-]{36})/i)?.[1];
        if(!saved && !create) return {};
        const id=saved || crypto.randomUUID();
        const owner="g-"+await hash(id);
        return {owner,user:{id:owner,username:"Гость",isGuest:true,preferences:{onboardingComplete:true,model:"auto",shareRecentChats:false,webSearchEnabled:true}},
            cookie:!saved ? "forma_visitor="+id+"; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=86400" : undefined};
}
export function createStorage(env,owner) {
    const db=env.DB, bucket=env.BUCKET;
    // One snapshot per request. The conditional write still detects concurrent edits.
    let snapshot;
    const load=()=>snapshot ||= history(env,owner);
    async function updateChats(_,update){
        for(let attempt=0;attempt<3;attempt++){
            const pending=load();
            snapshot=undefined;
            const {chats,version}=await pending;
            const result=await update(chats);
            const body=JSON.stringify(chats);
            if (chats.length>200 || new TextEncoder().encode(body).length>12000000) throw fail("Освободите место в истории диалогов.",413);
            if(await saveHistory(env,owner,chats,version))return result;
        }
        throw fail("Диалог уже изменился. Откройте его ещё раз.",409);
    }
    async function persistUploadedImages(attachments){
        const map=new Map();
        for(const a of attachments.filter(a=>a.kind==="image")){
            const name=crypto.randomUUID();
            const data=Uint8Array.from(atob(a.data),c=>c.charCodeAt(0));
            await bucket.put("images/"+owner+"/"+name,data,{httpMetadata:{contentType:a.mimeType}});
            map.set(a,"/uploads/"+name);
        }
        return map;
    }
    const readImage=file=>readStoredImage(bucket,owner,file);
    return {readImage,loadChats:async()=> (await load()).chats,updateChats,persistUploadedImages};
}
export async function cleanup(env){
    await env.DB.prepare("DELETE FROM usage WHERE expires < ?").bind(Date.now()).run();
    const expired=await env.DB.prepare("DELETE FROM histories WHERE owner IN (SELECT owner FROM histories WHERE expires>0 AND expires<? LIMIT 25) RETURNING owner,version").bind(Date.now()).all();
    if(expired.results.length) await env.BUCKET.delete(expired.results.map(x=>"chats/"+x.owner+"/"+x.version+".json"));
}
