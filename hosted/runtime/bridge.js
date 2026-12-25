// Share the chat, memory and history handlers with the desktop edition.
export function dispatch(request,handler,user,body,params) {
    const req={body,user,params,signal:request.signal};
    return new Promise(resolve=>{
        const headers=new Headers({"Cache-Control":"no-store"});
        const encoder=new TextEncoder();
        let status=200, stream,controller;
        const res={
            headersSent:false,writableEnded:false,destroyed:false,
            status(n){status=n;return this},
            on(event,fn){if(event==="close")request.signal.addEventListener("abort",()=>{this.destroyed=true;fn()},{once:true})},
            setHeader(k,v){if(k.toLowerCase()!=="connection")headers.set(k,v)},
            flushHeaders(){
                this.headersSent=true;
                stream=new ReadableStream({start(c){controller=c},cancel:()=>{this.destroyed=true}});
                resolve(new Response(stream,{status,headers}));
            },
            write(s){if(!this.destroyed)controller.enqueue(encoder.encode(s));},
            json(obj){this.writableEnded=true;resolve(Response.json(obj,{status,headers}));},
            end(){this.writableEnded=true;if(controller){if(!this.destroyed)controller.close();}else resolve(new Response(null,{status,headers}))}
        };
        Promise.resolve().then(()=>handler(req,res)).catch(err=>{
            const error=err.isUserFacing?err.message:"Ошибка запроса. Попробуйте ещё раз.";
            if(res.headersSent){res.write("event: error\ndata: "+JSON.stringify({error})+"\n\n");res.end();}
            else res.status(err.status||500).json({error});
        });
    });
}
