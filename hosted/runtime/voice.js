const speakers = {
    alisa: ["Sulafat", "Warm, engaged and reassuring, with a gentle smile and short pauses."],
    sofia: ["Zephyr", "Bright and curious. Light, expressive, lively inflection, like sharing a discovery with a friend."],
    polina: ["Kore", "Composed mature woman, lower register. Confident and concise. Crisp diction and deliberate emphasis on key words, relaxed not formal."],
    dmitry: ["Algenib", "Very low, slightly gravelly male bass-baritone. Engaged, assured, thoughtful, with short pauses between ideas."],
    maxim: ["Charon", "Mature male voice. Clear, even, conversational, a patient mentor explaining something over coffee."],
    artem: ["Fenrir", "Adult male voice in a mid-low register, energetic and friendly. Natural lively rhythm, with an easy smile. Avoid high-pitched delivery."]
};

export async function synthesize(body, invoke, signal, keys=[]) {
    const text = typeof body.text === "string" ? body.text.trim() : "";
    if (!Object.hasOwn(speakers, body.profile) || !text || text.length > 600)
        return new Response(null, {status:400});
    const [voiceName, character] = speakers[body.profile];
    const style = character + " Speak at a lively, fluent conversational pace with quick transitions and brief natural pauses. Keep articulation clear.";
    for (const model of ["gemini-3.8-flash-lite-tts","gemini-3.8-flash-tts","gemini-3.1-flash-tts-preview"]) {
        if (signal?.aborted) break;
        try {
            let audio;
            if(keys.length && model.startsWith("gemini-3.8")){
                for(const key of keys){
                    const response=await fetch("https://generativelanguage.googleapis.com/v1beta/interactions",{
                        method:"POST",signal,headers:{"Content-Type":"application/json","x-goog-api-key":key},
                        body:JSON.stringify({model,store:false,
                            input:[{type:"user_input",content:[{type:"text",text,annotations:[{type:"speech_metadata",style}]}]}],
                            response_format:{type:"audio"},generation_config:{speech_config:[{voice:voiceName}]}})
                    });
                    const result=await response.json();
                    if(!response.ok){
                        const message=String(result.error?.message||"");
                        if([401,403,429,503].includes(response.status)||/api key/i.test(message))continue;
                        break;
                    }
                    audio=result.steps?.flatMap(step=>step.content||[]).find(c=>c.type==="audio"&&c.data);
                    break;
                }
            }else{
                const result=await invoke({model,
                    contents:"Read the following aloud. "+style+"\n\n"+text,
                    config:{abortSignal:signal,responseModalities:["AUDIO"],speechConfig:{voiceConfig:{prebuiltVoiceConfig:{voiceName}}}}
                },false);
                audio=result.candidates?.[0]?.content?.parts?.find(p=>p.inlineData?.data)?.inlineData;
            }
            if(!audio) continue;
            const raw=atob(audio.data);
            const bytes=new Uint8Array(raw.length);
            for(let i=0;i<raw.length;i++) bytes[i]=raw.charCodeAt(i);
            return new Response(bytes,{headers:{"Content-Type":raw.startsWith("RIFF")?"audio/wav":"audio/L16;rate=24000","Cache-Control":"no-store","X-Voice":voiceName}});
        } catch {
            if(signal?.aborted) break;
        }
    }
    return Response.json({error:"speech_unavailable"},{status:503,headers:{"Cache-Control":"no-store"}});
}
