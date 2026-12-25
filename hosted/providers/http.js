// Chat Completions and Messages use different wire formats but share one stream contract.
function failure(message) {
    return Object.assign(new Error(message), { isUserFacing: true });
}

async function* packets(response) {
    if (response.headers.get("content-type")?.includes("application/json")) {
        yield await response.json();
        return;
    }
    if (!response.body) throw failure("Сервер модели не вернул поток.");
    let pending = "";
    function decode(event) {
        const payload = event.split(/\r?\n/).filter(l => l.startsWith("data:"))
            .map(l => l.slice(5).trimStart()).join("\n").trim();
        if (!payload || payload === "[DONE]") return payload;
        try { return JSON.parse(payload); }
        catch { throw failure("Некорректное событие SSE от сервера модели."); }
    }
    for await (const chunk of response.body.pipeThrough(new TextDecoderStream())) {
        pending += chunk;
        const events = pending.split(/\r?\n\r?\n/);
        pending = events.pop();
        for (const event of events) {
            const value = decode(event);
            if (value === "[DONE]") return;
            if (value) yield value;
        }
    }
    const last = decode(pending);
    if (last && last !== "[DONE]") yield last;
}

export function toMessages(contents, anthropic = false) {
    return contents.map(({role, parts}) => {
        const content = parts.map(part => {
            if (!part.inlineData) return {type:"text", text:part.text || ""};
            const {mimeType, data} = part.inlineData;
            if (anthropic) return {type:mimeType === "application/pdf" ? "document" : "image",
                source:{type:"base64", media_type:mimeType, data}};
            if (mimeType === "application/pdf") {
                throw failure("У PDF нет доступного текстового слоя. Прикрепите текст или PDF с распознанным текстом.");
            }
            return {type:"image_url", image_url:{url:"data:" + mimeType + ";base64," + data}};
        });
        if (!content.length) throw failure("Пустое сообщение в истории.");
        return {role: role === "model" ? "assistant" : role,
            content:content.every(p => p.type === "text") ? content.map(p=>p.text).join("\n") : content};
    });
}

async function* readStream(response, anthropic) {
    let finished = false;
    for await (const event of packets(response)) {
        if (event.error || event.type === "error") throw failure("Провайдер прервал ответ. Проверьте настройки модели и лимиты.");
        const choice = event.choices?.[0];
        const text = anthropic
            ? event.delta?.text ?? event.content?.map(p=>p.text || "").join("")
            : choice?.delta?.content ?? choice?.message?.content;
        const stop = anthropic ? event.delta?.stop_reason || event.stop_reason : choice?.finish_reason;
        if (typeof text === "string" && text) yield {text};
        if (stop) {
            finished = true;
            yield {finishReason:["length","max_tokens"].includes(stop) ? "MAX_TOKENS" : "STOP"};
        }
    }
    if (!finished) throw failure("Поток оборвался до завершения ответа. Повторите запрос.");
}

export function createHttpProvider({baseUrl, apiKey, provider, timeoutMs, request = fetch}) {
    const anthropic = provider === "anthropic";
    const endpoint = baseUrl.replace(/\/+$/, "") + (anthropic ? "/messages" : "/chat/completions");
    const headers = {"Content-Type":"application/json"};
    if (anthropic) {
        headers["anthropic-version"] = "2023-06-01";
        headers["x-api-key"] = apiKey;
    } else if (apiKey) headers.Authorization = "Bearer " + apiKey;

    async function stream({model, contents, systemInstruction, maxOutputTokens = 8192, signal}) {
        const messages = toMessages(contents, anthropic);
        const body = {model, messages, stream:true};
        if (!anthropic && maxOutputTokens < 8192) body[provider === "openai" ? "max_completion_tokens" : "max_tokens"] = maxOutputTokens;
        if (anthropic) {
            body.max_tokens = maxOutputTokens;
            if (systemInstruction) body.system = systemInstruction;
        } else if (systemInstruction) messages.unshift({role:"system", content:systemInstruction});
        const timeout = AbortSignal.timeout(timeoutMs);
        const response = await request(endpoint, {method:"POST", headers, body:JSON.stringify(body),
            signal:signal ? AbortSignal.any([signal,timeout]) : timeout, redirect:"error"});
        if (!response.ok) {
            await response.body?.cancel();
            throw failure("HTTP " + response.status + ". " + ({
                401:"Проверьте ключ провайдера.",403:"Нет доступа к модели.",404:"Проверьте адрес API и имя модели.",
                429:"Лимит запросов исчерпан. Повторите позже."
            }[response.status] || "Сервер модели отклонил запрос."));
        }
        return readStream(response, anthropic);
    }
    return {stream};
}
