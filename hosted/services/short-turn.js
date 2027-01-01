// Also bundled into the hosted composer. Match a whole social turn, never a prefix.
export function socialReply(text, language="ru") {
    const q=text.trim().replace(/[.!?,\s👋🙂]+$/gu,"").toLowerCase();
    if(/^(?:hi|hey|hello|good morning|good evening)$/.test(q))return "Hi!";
    if(/^(?:привіт|вітаю|доброго ранку|добрий день|добрий вечір)$/.test(q))return "Привіт!";
    if(/^(?:привет|приветик|здравствуй(?:те)?|добрый день|доброе утро|добрый вечер|хай)$/.test(q))
        return language==="uk" && !/[ыё]/.test(q)?"Привіт!":"Привет!";
    if(/^(?:спасибо|спасибо большое|большое спасибо|благодарю)$/.test(q))return "Пожалуйста!";
    if(/^(?:дякую|дуже дякую)$/.test(q))return "Будь ласка!";
    if(/^(?:thank you|thanks)$/.test(q))return "You're welcome!";
    return "";
}

// Skip the extra model used to decide whether to search only for self-contained tasks.
export function directTask(text) {
    const q=text.trim();
    if(q.length>160 || /https?:|\d{4}|источник|проверь|найди|поищи|актуал|сегодня|цен[аы]|курс |новост|последн|джерел|знайди|сьогодні|latest|current|search|source|today/iu.test(q))return false;
    if(/^(?:переведи|переклади|translate|перефразируй|перефразуй|rephrase|исправь опечатки)\s+.+/iu.test(q))return true;
    if(/^(?:придумай|сочини|напиши|вигадай|напиши|write)\s+(?:(?:коротк\p{L}*|смешн\p{L}*|short|a)\s+){0,2}(?:поздравлени|стих|шутк|привітан|жарт|вірш|poem|joke)/iu.test(q))return true;
    if(/^(?:как дела|как ты|что умеешь|как тебя зовут|кто ты|як справи|хто ти|how are you|who are you)[?!. ]*$/iu.test(q))return true;
    return /^(?:(?:объясни|поясни|explain)[, ]+)?(?:что такое|что значит|що таке|what is|как работает|how does)\s+(?:an? )?(?:к[эе]ш|алгоритм|переменная|рекурсия|массив|функция|дробь|процент|метафора|фотосинтез|гравитация|кеш|змінна|рекурсія|масив|відсоток|фотосинтез|cache|recursion|algorithm|variable|array|gravity|photosynthesis|api|http|html|css|json|dns|sql|git|cpu|ram)(?: work)?(?:[, ]+(?:кратко|коротко|простыми словами|простими словами|в одном предложении|одним предложением|in one sentence|briefly))?[?!. ]*$/iu.test(q);
}
