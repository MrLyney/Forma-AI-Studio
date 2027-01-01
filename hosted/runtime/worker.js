import {socialRoute} from "./social.js";
import labels from "../.generated/labels.json";
const uiLabels=new Set(labels);
import {interfaceAI} from "../services/interface-ai.js";
import {changeStyle} from "./writing-style.js";
import {synthesize} from "./voice.js";
const VOICE_PROFILE_IDS = ["alisa", "sofia", "polina", "dmitry", "maxim", "artem"];
const LEGACY_VOICE_PROFILE_MAP = {
    aurora: "alisa",
    lyra: "sofia",
    solaris: "polina",
    orion: "dmitry",
    atlas: "maxim",
    pulse: "artem"
};
function workspacePreferences(source){
    const result={};
    if (source.projects !== undefined) {
        if (!Array.isArray(source.projects) || source.projects.length > 20) return null;
        const projects = [];
        for (const p of source.projects) {
            if (!p || typeof p.id !== "string" || typeof p.name !== "string") return null;
            const id = p.id.trim().slice(0, 48);
            const name = p.name.trim().slice(0, 48);
            const systemPrompt = typeof p.systemPrompt === "string" ? p.systemPrompt.trim().slice(0, 2000) : "";
            if (!id || !name) return null;
            projects.push({ id, name, systemPrompt });
        }
        result.projects = projects;
    }
    if (source.savedPrompts !== undefined) {
        if (!Array.isArray(source.savedPrompts) || source.savedPrompts.length > 40) return null;
        const savedPrompts = [];
        for (const sp of source.savedPrompts) {
            if (!sp || typeof sp.id !== "string" || typeof sp.title !== "string" || typeof sp.prompt !== "string") return null;
            const id = sp.id.trim().slice(0, 48);
            const title = sp.title.trim().slice(0, 60);
            const prompt = sp.prompt.trim().slice(0, 2000);
            const slash = (typeof sp.slash === "string" ? sp.slash : title).replace(/[^a-zA-Z0-9а-яА-ЯёЁ_-]/g, "").toLowerCase().slice(0, 24);
            if (!id || !title || !prompt) return null;
            savedPrompts.push({ id, slash: slash || "prompt", title, prompt });
        }
        result.savedPrompts = savedPrompts;
    }
    return result;
}
import {migrate,rest,updateAccount} from "./database.js";
import {accountRoute,readAccount} from "./accounts.js";
import {mailReady} from "./smtp.js";
import {GoogleGenAI} from "@google/genai";
import {registerChat} from "../routes/chat.js";
import {registerHistory} from "../routes/history.js";
import {registerMemory} from "../routes/memory.js";
import {createLlmService,fallbackTitle} from "../services/llm-service.js";
import {parseChatAttachments} from "../services/attachments.js";
import {probeModel} from "../services/probe.js";
import {identity,fail,createStorage,cleanup} from "./store.js";
import {dispatch} from "./bridge.js";
import assets from "../.generated/assets.json";

function json(obj,status=200,cookie){
    const headers={"Cache-Control":"private, no-store"};
    if(cookie) headers["Set-Cookie"]=cookie;
    return Response.json(obj,{status,headers});
}

function attachmentPreview(body){
    const parsed=parseChatAttachments([body.attachment]);
    const item=parsed.attachments[0];
    if(!item || parsed.error)return json({error:parsed.error||"Файл недоступен."},400);
    return json({name:item.name,kind:item.kind,text:item.text||"",language:item.language||"text"});
}
function page(path){
    const a=assets[path];
    const headers={"Content-Type":a.mime,"Cache-Control":path==="/"||path.endsWith(".js")?"no-cache, must-revalidate":"public, max-age=3600","X-Content-Type-Options":"nosniff","Referrer-Policy":"no-referrer"};
    const bytes=Uint8Array.from(atob(a.base64),c=>c.charCodeAt(0));
    return new Response(a.gz?new Blob([bytes]).stream().pipeThrough(new DecompressionStream("gzip")):bytes,{headers});
}
async function run(request,env,ctx){
    const url=new URL(request.url);
    const path=url.pathname, method=request.method, db=env.DB;
    if(method==="GET" && Object.hasOwn(assets,path))return page(path);
    if(path.startsWith("/sandbox/preview/")){
        const id=path.slice("/sandbox/preview/".length);
        if(!/^[a-f0-9-]{36}$/.test(id))return new Response(null,{status:404});
        const obj=await env.BUCKET.get("preview/"+id);
        if(!obj||Number(obj.customMetadata.expires)<Date.now())return new Response(null,{status:404});
        return new Response(obj.body,{headers:{"Content-Type":"text/html; charset=utf-8","Content-Security-Policy":"sandbox allow-scripts allow-forms allow-modals allow-popups","Cache-Control":"no-store"}});
    }
    if(path==="/api/health"){
        let phase="check";
        try{
            await rest(env,"forma_users?select=id&limit=0");
            phase="init";
            await migrate(env);
        }catch(e){
            return json({status:"unavailable",phase,error:e.name,code:e.dbCode,service:e.dbStatus,configured:!!env.SUPABASE_SECRET_KEY},503);
        }
    }else if(path!=="/api/auth/logout"&&path.startsWith("/api/auth/"))await migrate(env);
    const model=env.GEMINI_MODEL;
    const ids=[...new Set([model,"gemini-3.1-flash-lite","gemini-3.5-flash"])].filter(Boolean);
    if(path==="/api/health")return json({status:"ok",database:"supabase",mail:await mailReady(env),mode:"gemini",model,localCodeExec:false,provider:"Gemini",features:{scene:true,webSearch:true,memory:true,thinking:true,vision:true}});
    if(!path.startsWith("/api/") && !path.startsWith("/uploads/"))return new Response("Not found",{status:404});
    if(method!=="GET" && method!=="HEAD" && request.headers.get("Origin")!==url.origin)throw fail("Откройте приложение заново.",403);
    if(method!=="GET" && method!=="HEAD" && !(request.headers.get("content-type")||"").includes("application/json") && method!=="DELETE")throw fail("Нужен JSON.",415);
    if(path.startsWith("/api/auth/social/"))return socialRoute(request,env,path,json);
    if(["/api/auth/logout","/api/auth/accounts","/api/auth/switch"].includes(path))return accountRoute(request,env,path,null,json);
    const {owner,user,cookie}=await identity(request,env,path==="/api/guest/session");
    if(user?.preferences) {
        const id=user.preferences.voiceProfile;
        user.preferences.voiceProfile=VOICE_PROFILE_IDS.includes(id)?id:(Object.hasOwn(LEGACY_VOICE_PROFILE_MAP,id)?LEGACY_VOICE_PROFILE_MAP[id]:"alisa");
    }
    if(path==="/api/auth/me")return json({user:user && !user.isGuest ? user : null});
    if(path==="/api/guest/session") {
        if(Math.random()<0.1)ctx.waitUntil(cleanup(env));
        return json({user,guest:user.isGuest},200,cookie);
    }
    if(["/api/auth/register","/api/auth/login","/api/auth/send-code","/api/auth/account/email","/api/auth/account/password"].includes(path))return accountRoute(request,env,path,user,json);
    if(!user)throw fail("Войдите в Forma.",401);
    const guest=user.isGuest;
    if(guest && !(method==="POST" && /^\/api\/chats\/[a-f0-9-]{36}\/stop$/i.test(path)) && !["/api/chats","/api/chat","/api/voice/speak","/api/interface-ai"].includes(path)) throw fail("Войдите в аккаунт Forma.",403);
    if(path.startsWith("/uploads/") && (method==="GET"||method==="HEAD")){
        if(!/^\/uploads\/[a-f0-9-]{36}$/i.test(path))throw fail("Файл не найден.",404);
        if(method==="HEAD"){
            const meta=await env.BUCKET.head("images/"+owner+"/"+path.slice(9));
            if(!meta)throw fail("Файл не найден.",404);
            return new Response(null,{headers:{"Content-Length":String(meta.size),"Last-Modified":new Date(meta.uploaded).toUTCString(),"Cache-Control":"private, no-store"}});
        }
        const obj=await env.BUCKET.get("images/"+owner+"/"+path.slice(9));
        if(!obj)throw fail("Изображение недоступно.",404);
        return new Response(obj.body,{headers:{"Content-Type":obj.httpMetadata.contentType,"Cache-Control":"private, max-age=3600"}});
    }
    if(path==="/api/models" && method==="GET")return json({models:ids.map(id=>({id,name:id})),verified:false,totalProbed:0,checkedAt:null});
    if(Number(request.headers.get("content-length"))>12582912)throw fail("Максимальный размер вложений в веб-версии — 8 МБ.",413);
    const raw=method==="GET" ? "" : await request.text();
    if(raw.length>12582912)throw fail("Слишком большой запрос.",413);
    const body=raw?JSON.parse(raw):{};
    if(!body||typeof body!=="object")throw fail("Некорректный запрос.");
    if(path==="/api/auth/profile" && method==="PATCH"){
        const p=body.preferences||{};
        if(p.model!=null && p.model!=="auto"&&!ids.includes(p.model))throw fail("Выберите доступную модель.");
        if(Object.hasOwn(p,"avatar")){
            if(typeof p.avatar!=="string"||p.avatar.length>90000||p.avatar&&!/^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/]+={0,2}$/.test(p.avatar))throw fail("Некорректный формат аватара.");
            user.preferences.avatar=p.avatar;
        }
        const workspace=workspacePreferences(p);
        if(!workspace)throw fail("Некорректные данные проекта.");
        Object.assign(user.preferences,workspace);
        if(["auto","quick","extended","deep"].includes(p.researchMode))user.preferences.researchMode=p.researchMode;
        const choices={voiceProfile:VOICE_PROFILE_IDS,language:["russian","english","automatic"],focus:["coding","learning","creative","work"],experience:["beginner","intermediate","advanced"],responseStyle:["concise","detailed"]};
        for(const [key,values] of Object.entries(choices))if(values.includes(p[key]))user.preferences[key]=p[key];
        for(const k of ["shareRecentChats","webSearchEnabled","onboardingComplete"])if(typeof p[k]==="boolean")user.preferences[k]=p[k];
        if(p.model)user.preferences.model=p.model;
        await updateAccount(env,owner,{preferences:user.preferences});
        return json({user});
    }
    if(path==="/api/auth/account/username"&&method==="PATCH"){
        const name=String(body.username||"").trim();
        if(name.length<2 || name.length>40)throw fail("Введите имя от 2 до 40 символов.");
        await updateAccount(env,owner,{username:name});
        return json({user:{...user,username:name}});
    }
    if(path==="/api/limits"&&method==="GET"){
        const now=Date.now();
        const d=new Date(now);
        const dayStart=Date.UTC(d.getUTCFullYear(),d.getUTCMonth(),d.getUTCDate(),0,0,0,0);
        const nextDayStart=Date.UTC(d.getUTCFullYear(),d.getUTCMonth(),d.getUTCDate()+1,0,0,0,0);
        const bh=Math.floor(d.getUTCHours()/5)*5;
        const bucketStart=Date.UTC(d.getUTCFullYear(),d.getUTCMonth(),d.getUTCDate(),bh,0,0,0);
        const bucketResetAt=bh+5>=24?nextDayStart:Date.UTC(d.getUTCFullYear(),d.getUTCMonth(),d.getUTCDate(),bh+5,0,0,0);
        const key="usage/"+owner;
        const obj=await env.BUCKET.get(key).catch(()=>null);
        const rawList=obj?await obj.json().catch(()=>[]):[];
        const list=(Array.isArray(rawList)?rawList:[]).filter(ts=>Number.isFinite(ts)&&ts>=dayStart);
        const hits5h=list.filter(ts=>ts>=bucketStart);
        const rem5h=Math.max(0,100-hits5h.length);
        const rem24h=Math.max(0,300-list.length);
        return json({
            betaUnlimited:true,
            keyCount:[env.GEMINI_API_KEY,env.GEMINI_API_KEY_2,env.GEMINI_API_KEY_3].filter(k=>k?.trim()).length||1,
            minute:{remainingPct:100},
            daily:{remainingPct:100},
            userLimits:{
                tier:"free",
                fiveHour:{limit:100,used:hits5h.length,remaining:rem5h,remainingPct:Math.round((rem5h/100)*100),resetAt:bucketResetAt},
                daily:{limit:300,used:list.length,remaining:rem24h,remainingPct:Math.round((rem24h/300)*100),resetAt:nextDayStart}
            }
        });
    }
    if(path==="/api/attachments/preview"&&method==="POST")return attachmentPreview(body);
    if(path==="/api/code/preview"&&method==="POST"){
        if(typeof body.html!=="string"||!body.html.trim()||body.html.length>300000)throw fail("Некорректный HTML.");
        const id=crypto.randomUUID();
        await env.BUCKET.put("preview/"+id,body.html,{customMetadata:{expires:String(Date.now()+900000)}});
        return json({url:"/sandbox/preview/"+id});
    }
    if(path==="/api/code/sessions"&&method==="POST"){
        const lang=String(body.language||"").trim().toLowerCase();
        const src=typeof body.source==="string"?body.source:"";
        const compilers={python:"cpython-3.12.7",py:"cpython-3.12.7",javascript:"nodejs-20.17.0",js:"nodejs-20.17.0",node:"nodejs-20.17.0",typescript:"typescript-5.6.2",ts:"typescript-5.6.2",c:"gcc-13.2.0-c","c++":"gcc-13.2.0",cpp:"gcc-13.2.0",rust:"rust-1.82.0",go:"go-1.23.2",java:"openjdk-jdk-22+36","c#":"mono-6.12.0.199",cs:"mono-6.12.0.199",csharp:"mono-6.12.0.199",php:"php-8.3.12",ruby:"ruby-3.3.5",bash:"bash",sh:"bash",sql:"sqlite-3.46.1",lua:"lua-5.4.7",perl:"perl-5.40.0",r:"r-4.4.1",haskell:"ghc-9.10.1",elixir:"elixir-1.17.3",scala:"scala-3.5.1",swift:"swift-6.0.1"};
        const compiler=compilers[lang];
        if(!compiler)throw fail("Этот язык не поддерживается облачным runner.",400);
        if(!src.trim()||src.length>64000)throw fail("Некорректный размер кода.",400);
        const sessionId=crypto.randomUUID();
        await env.BUCKET.put("codesess/"+owner+"/"+sessionId,JSON.stringify({compiler,code:src}),{customMetadata:{expires:String(Date.now()+180000)}});
        return json({sessionId},202);
    }
    if(path.startsWith("/api/code/sessions/")&&path.endsWith("/events")&&method==="GET"){
        const sessionId=path.slice("/api/code/sessions/".length,-"/events".length);
        if(!/^[a-f0-9-]{36}$/i.test(sessionId))throw fail("Сессия не найдена.",404);
        const key="codesess/"+owner+"/"+sessionId;
        const obj=await env.BUCKET.get(key);
        if(obj)ctx.waitUntil(env.BUCKET.delete(key));
        if(!obj || !(Number(obj.customMetadata?.expires)>Date.now()))throw fail("Сессия запуска не найдена.",404);
        const {compiler,code}=await obj.json();
        const wandbox=await fetch("https://wandbox.org/api/compile.json",{
            method:"POST",
            headers:{"Content-Type":"application/json"},
            body:JSON.stringify({compiler,code,"compiler-option-raw":""}),
            signal:AbortSignal.timeout(25000)
        }).then(r=>r.json()).catch(()=>({program_error:"Cloud sandbox request failed",status:"1"}));
        const output=[wandbox.compiler_message,wandbox.compiler_error,wandbox.program_message,wandbox.program_error].filter(Boolean).join("\n").trim();
        const exitCode=Number(wandbox.status??(wandbox.compiler_error?1:0));
        const sse=`data: ${JSON.stringify({type:"status",status:"running"})}\n\n`+
            (output?`data: ${JSON.stringify({type:"output",text:output+"\n"})}\n\n`:"")+
            `data: ${JSON.stringify({type:"done",phase:wandbox.compiler_error?"compile":"run",exitCode,timedOut:false,output})}\n\n`;
        return new Response(sse,{headers:{"Content-Type":"text/event-stream; charset=utf-8","Cache-Control":"no-store"}});
    }
    if(path.startsWith("/api/code/sessions/")&&method==="DELETE"){
        const id=path.slice("/api/code/sessions/".length);
        if(/^[a-f0-9-]{36}$/i.test(id))await env.BUCKET.delete("codesess/"+owner+"/"+id);
        return json({ok:true});
    }
    if(path.startsWith("/api/code/"))throw fail("Этот режим запуска кода доступен в локальной версии.",403);
    const storage=createStorage(env,owner);
    const styleRequest=path==="/api/chat" && method==="POST" && body.writingStyle;
    const applyStyle=async service=>json(await changeStyle({body,user,storage,model,service,signal:request.signal,save:async profile=>{
        const account=await readAccount(request,env);
        if(!account||account.id!==owner)throw fail("Войдите в аккаунт заново.",401);
        if(account.preferences.writingStyle?.rules!==user.preferences.writingStyle?.rules)throw fail("Стиль уже изменён в другом окне.",409);
        if(profile)account.preferences.writingStyle=profile;
        else delete account.preferences.writingStyle;
        await updateAccount(env,owner,{preferences:account.preferences});
    }}));
    if(styleRequest && ["reset","show"].includes(styleRequest.type))return applyStyle();
    const registry=new Map();
    const app=Object.fromEntries(["get","post","patch","delete"].map(key=>[key,(p,...fns)=>registry.set(key.toUpperCase()+" "+p,fns.at(-1))]));
    registerHistory(app,storage);
    if(path==="/api/interface-ai"||path==="/api/voice/speak"||path==="/api/voice/transcribe"||path==="/api/canvas/chat"||path==="/api/chat"||path==="/api/chat/compare"||path.startsWith("/api/memory/")||path==="/api/models/probe"){
        if(method!=="POST")throw fail("Метод недоступен.",405);
        if(path==="/api/chat"||path==="/api/canvas/chat"||path==="/api/chat/compare"){
            // Overlap history with quota I/O. The route still awaits authorization and quota.
            if(path==="/api/chat" && !body.incognito && !styleRequest && (!body.createChat || user.preferences.shareRecentChats))
                storage.loadChats(owner).catch(()=>{});
            const now=Date.now();
            const d=new Date(now);
            const dayStart=Date.UTC(d.getUTCFullYear(),d.getUTCMonth(),d.getUTCDate(),0,0,0,0);
            const bucketStart=Date.UTC(d.getUTCFullYear(),d.getUTCMonth(),d.getUTCDate(),Math.floor(d.getUTCHours()/5)*5,0,0,0);
            const key="usage/"+owner;
            const obj=await env.BUCKET.get(key).catch(()=>null);
            const rawList=obj?await obj.json().catch(()=>[]):[];
            const list=(Array.isArray(rawList)?rawList:[]).filter(ts=>Number.isFinite(ts)&&ts>=dayStart);
            const hits5h=list.filter(ts=>ts>=bucketStart);
            if(hits5h.length>=100)throw fail("Исчерпан 5-часовой лимит (100 запросов).",429);
            if(list.length>=300)throw fail("Исчерпан суточный лимит (300 запросов).",429);
            list.push(now);
            ctx.waitUntil(env.BUCKET.put(key,JSON.stringify(list)));
        }
        if(!env.GEMINI_API_KEY||!model)throw fail("Модель не настроена.",503);
        const keys=[...new Set([env.GEMINI_API_KEY,env.GEMINI_API_KEY_2,env.GEMINI_API_KEY_3]
            .map(key=>key?.trim()).filter(Boolean))];
        const clients=keys.map(apiKey=>new GoogleGenAI({apiKey,httpOptions:{timeout:75000}}));
        let active=0;
        async function invoke(options,stream){
            const start=active;
            for(let i=0;i<clients.length;i++){
                const index=(start+i)%clients.length;
                const {models}=clients[index];
                try{
                    const result=stream?await models.generateContentStream(options):await models.generateContent(options);
                    active=index;
                    return result;
                }catch(error){
                    // Fail over only before a response is handed to the chat stream.
                    if(options.config?.abortSignal?.aborted||i+1===clients.length||
                       ![401,403,429,503].includes(Number(error.status??error.code)))throw error;
                }
            }
        }
        if(path==="/api/interface-ai"){
            if(raw.length>12000)return json([],400);
            if(body.task==="translate"&&(!Array.isArray(body.labels)||body.labels.some(x=>!uiLabels.has(x))))return json([],400);
            try{return json(await interfaceAI(body,opts=>invoke({...opts,model},false),request.signal));}
            catch{return json([]);}
        }
        if(path==="/api/voice/speak")return synthesize(body,invoke,request.signal,keys);
        const client={branches:clients,models:{
            generateContentStream(options){
                options.config.maxOutputTokens=Math.min(guest?1200:6000,options.config.maxOutputTokens);
                return invoke(options,true);
            },
            generateContent:options=>invoke(options,false)
        }};
        const service=createLlmService({client,apiKey:"",defaultModel:model,fixedModels:ids});
        service.getKeyPoolSize=()=>clients.length;
        service.background=task=>ctx.waitUntil(task);
        service.searchInteractions=async(model,input,signal)=>{
            const response=await fetch("https://generativelanguage.googleapis.com/v1beta/interactions",{
                method:"POST",signal:AbortSignal.any([signal,AbortSignal.timeout(32000)]),
                headers:{"Content-Type":"application/json","x-goog-api-key":keys[active]},
                body:JSON.stringify({model,input,tools:[{type:"google_search"}],store:false})
            });
            if(!response.ok)throw Object.assign(new Error(),{status:response.status});return response.json();
        };
        if(styleRequest)return applyStyle(service);
        service.generateTitle=async text=>fallbackTitle(text);
        const runtime={provider:"gemini",model,thinking:true,vision:true,accepts:id=>ids.includes(id),service};
        if(path==="/api/models/probe"){
            const target=body.model==="auto"?model:body.model;
            if(!ids.includes(target))throw fail("Выберите модель.");
            return json(await probeModel(runtime,target));
        }
        if(path==="/api/chat" && guest) {
            body.model=model;
            body.thinkingStrength="eco";
            body.webSearch=false;
        }
        registerMemory(app,{llmService:service,loadChats:storage.loadChats});
        registerChat(app,{runtime,storage});
    }
    const action=path.match(/^\/api\/chats\/([a-f0-9-]+)\/(variant|truncate)$/i);
    if(action){
        const fn=registry.get(method+" /api/chats/:id/"+action[2]);
        if(!fn)throw fail("Нет такого действия.",404);
        return dispatch(request,fn,user,body,{id:action[1]});
    }
    const id=path.match(/^\/api\/chats\/([a-f0-9-]+)\/stop$/i)?.[1] || path.match(/^\/api\/chats\/([a-f0-9-]+)$/i)?.[1];
    const handler=registry.get(method+" "+(id?"/api/chats/:id"+(path.endsWith("/stop")?"/stop":""):path));
    if(!handler)throw fail("Нет такого действия.",404);
    return dispatch(request,handler,user,body,{id});
}
export default {async fetch(request,env,ctx){
    try{return await run(request,env,ctx);}
    catch(err){
        console.error("Forma request",new URL(request.url).pathname.split("/").slice(0,3).join("/"),err.name,err.status||500);
        return json({error:err.isUserFacing?err.message:"Сервис временно недоступен. Попробуйте ещё раз."},err.isUserFacing?err.status:500);
    }
}};
