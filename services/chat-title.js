export const titleInstruction =
    "\n\nТолько для первого ответа: перед самим ответом выведи отдельную служебную строку [[TITLE: название диалога]]. Сформулируй тему по смыслу задачи на языке пользователя, обычно 3–7 слов, до 64 символов. Пример для вопроса «Что можно приготовить на завтрак?» — [[TITLE: Идеи для быстрого завтрака]]. Избегай вводных слов и личных данных. После строки сразу пиши сам ответ в запрошенном формате. Не повторяй служебную строку.";
export function shortTitle(value) {
    const s = String(value || "")
        .replace(/https?:\/\/\S+|\S+@\S+/gi, " ")
        .replace(/[\[\]<>{}*#\x60"«»]/g, " ")
        .replace(/\s+/g, " ")
        .trim()
        .replace(/[.!?,;:]+$/, "");
    const cap =
        s.length <= 64
            ? s
            : s
                  .slice(0, 65)
                  .replace(/\s+\S*$/, "")
                  .slice(0, 64);
    return cap.charAt(0).toUpperCase() + cap.slice(1);
}
export function subjectTitle(message, answer = "") {
    const heading = answer.match(/^#{1,3}\s+(.{5,64})$/m)?.[1];
    const clean = String(message || "").replace(
        /^(?:(?:привет|здравствуй(?:те)?|пожалуйста|можешь|можете|помоги(?:те)?|мне|расскажи(?:те)?|подскажи(?:те)?|скажи(?:те)?|хочу|узнать|please|hello|can you|could you|help me|tell me)[,!.\s]+)+/i,
        ""
    );
    return shortTitle(heading) || shortTitle(clean.split(/\n/)[0]) || shortTitle(message) || "Новый диалог";
}
export function titleStream(enabled) {
    let waiting = enabled,
        pending = "",
        title = "",
        trim = false;
    return {
        get title() {
            return title;
        },
        read(text, flush = false) {
            if (!waiting) {
                if (trim) {
                    text = text.trimStart();
                    if (text) trim = false;
                }
                return text;
            }
            pending += text;
            const part = pending.trimStart();
            if (!flush && "[[TITLE:".startsWith(part.toUpperCase())) return "";
            if (/^\[\[TITLE:/i.test(part)) {
                const end = part.indexOf("]]");
                if (end < 0 && !flush && !part.includes("\n") && part.length < 180) return "";
                const firstLine = part.split("\n", 1)[0];
                const complete = end !== -1 && end < firstLine.length;
                title = shortTitle(firstLine.slice(8, complete ? end : undefined));
                pending = part.slice(complete ? end + 2 : firstLine.length).trimStart();
                trim = !pending;
            }
            waiting = false;
            return pending;
        }
    };
}
