import {toMessages} from "./http.js";

// Small integration surface for a model that exposes a single JSON endpoint.
// Adapt the body and reply field here. The rest of the app uses the stream contract.
export function createSimpleProvider({baseUrl,apiKey,timeoutMs,request=fetch}) {
    return {
        async stream({model,contents,systemInstruction,signal}) {
            const messages = toMessages(contents);
            const timeout = AbortSignal.timeout(timeoutMs);
            const response = await request(baseUrl,{
                method:"POST",redirect:"error",headers:{
                    "Content-Type":"application/json",
                    ...(apiKey ? {Authorization:"Bearer "+apiKey} : {})
                },
                signal:signal ? AbortSignal.any([signal,timeout]) : timeout,
                body:JSON.stringify({model,system:systemInstruction || "",messages})
            });
            if (!response.ok) {
                await response.body?.cancel();
                throw Object.assign(new Error("HTTP "+response.status+". Сервер модели отклонил запрос."),{isUserFacing:true});
            }
            const {reply} = await response.json();
            if (typeof reply !== "string") throw Object.assign(new Error("Нет строки reply в ответе API."),{isUserFacing:true});
            return [{text:reply},{finishReason:"STOP"}];
        }
    };
}
