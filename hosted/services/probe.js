export async function probeModel(runtime,model) {
    if(!runtime.service.isConfigured()) throw Error("Configure a provider first.");
    if(!runtime.accepts(model)) throw Error("Unknown model");
    const start=performance.now();
    const stream=await runtime.service.openChatStream({
        model,contents:[{role:"user",parts:[{text:"Reply with OK."}]}],
        maxOutputTokens:64,temperature:0,signal:AbortSignal.timeout(30000)
    });
    let text="";
    for await (const part of stream) text+=part.text || "";
    if (!text.trim()) throw Error("Empty reply");
    return {model,verified:true,latencyMs:Math.max(1,Math.round(performance.now()-start))};
}
