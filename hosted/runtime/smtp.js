import {connect} from "cloudflare:sockets";
import {message,format} from "./template.js";

async function smtp(env,mail,port){
    let socket,writer,reader;
    const hostname="smtp.gmail.com";
    const timer=setTimeout(()=>socket?.close().catch(()=>{}),12000);
    const enc=new TextEncoder(),dec=new TextDecoder();
    let pending="";
    function attach(){
        reader=socket.readable.getReader();
        writer=socket.writable.getWriter();
    }
    async function command(cmd,...expected){
        if(cmd!==null)await writer.write(enc.encode(cmd+"\r\n"));
        for(;;){
            while(!pending.includes("\r\n")){
                const {done,value}=await reader.read();
                if(done||pending.length>8192)throw Error("SMTP disconnected");
                pending+=dec.decode(value,{stream:true});
            }
            const line=pending.slice(0,pending.indexOf("\r\n"));
            pending=pending.slice(line.length+2);
            if(line[3]==="-")continue;
            if(!expected.includes(Number(line.slice(0,3))))throw Error("SMTP rejected");
            return;
        }
    }
    try{
        socket=connect({hostname,port},{secureTransport:port===465?"on":"starttls"});
        attach();
        await command(null,220);
        await command("EHLO forma-ai-studio.oakyak32.chatgpt.site",250);
        if(port===587){
            await command("STARTTLS",220);
            writer.releaseLock();reader.releaseLock();
            socket=socket.startTls();attach();
            await command("EHLO forma-ai-studio.oakyak32.chatgpt.site",250);
        }
        if(env.SMTP_USER&&env.SMTP_PASS){
            const from=env.SMTP_USER;
            await command("AUTH LOGIN",334);
            await command(btoa(from),334);
            await command(btoa(env.SMTP_PASS),235);
            if(!mail){await command("QUIT",221,250);return;}
            await command("MAIL FROM:<"+from+">",250);
            await command("RCPT TO:<"+mail.to+">",250,251);
            await command("DATA",354);
            await command(format({from,to:mail.to,...message(mail)}),250);
        }
        await command("QUIT",221,250).catch(()=>{});
    } finally {
        clearTimeout(timer);
        socket?.close().catch(()=>{});
    }
}
export async function mailReady(env){
    const claim=await env.DB.prepare("INSERT OR IGNORE INTO usage(bucket,n,expires) VALUES (?,0,?) RETURNING n").bind("smtp-once",Number.MAX_SAFE_INTEGER).first();
    if(!claim)return !!(await env.DB.prepare("SELECT n FROM usage WHERE bucket=?").bind("smtp-once").first())?.n;
    for(const port of [587]){
        try{
            await smtp(env,null,port);
            await env.DB.prepare("UPDATE usage SET n=? WHERE bucket=?").bind(1,"smtp-once").run();
            return true;
        }catch{console.warn("Mail service unavailable",port)}
    }
    return false;
}
export async function deliver(env,mail){
    if(!env.SMTP_USER||!env.SMTP_PASS)throw Error("Mail unavailable");
    await smtp(env,mail,Number(env.SMTP_PORT)||587);
}
