// Search starting points, not a trust allowlist. Relevance and page evidence are
// mandatory even for a recognized domain. Exact hosts or their subdomains only.
const directories = [
    [/кино|фильм|сериал|фільм|серіал|movie|filmography|imdb|tmdb/iu,"film and television",["imdb.com","themoviedb.org","afi.com","bfi.org.uk"],"Verify release territory, cut, season and credited role. Prefer distributor announcements."],
    [/монитор|монітор|наушник|навушник|телевизор|headphones|displayport|oled/iu,"device testing",["rtings.com","tftcentral.co.uk","displayport.org"],"Match exact model, panel and revision. Distinguish measured performance from advertised specs."],
    [/акци[ияй]|дивиденд|насдак|бирж|dividend|earnings|nasdaq|equities/iu,"securities",["sec.gov","nasdaq.com","nyse.com","investor.gov"],"Use filings and exchange records. Identify ticker, currency, session and quote delay."],
    [/криптовалют|bitcoin|ethereum|биткоин|біткоїн/iu,"digital assets",["bitcoin.org","ethereum.org","coinbase.com","kraken.com"],"State currency, exchange and UTC observation time. Do not infer future prices."],
    [/математик|интеграл|теорем|производн|calculus|integral|theorem/iu,"mathematics",["dlmf.nist.gov","ocw.mit.edu","mathworld.wolfram.com"],"Check assumptions and domain, distinguish the statement from examples."],
    [/линукс|linux|ubuntu|debian|systemd|archlinux/iu,"Linux",["kernel.org","man7.org","ubuntu.com","debian.org","wiki.archlinux.org"],"Match distribution and version before giving commands."],
    [/android|андроид|андроїд|macos|\bios\b|windows|виндовс/iu,"operating systems",["developer.android.com","support.google.com","support.apple.com","learn.microsoft.com","support.microsoft.com"],"Use vendor release notes matching OS and build."],
    [/майнкрафт|minecraft|terraria|террария|террарія/iu,"sandbox games",["minecraft.net","minecraft.wiki","terraria.org","terraria.wiki.gg"],"Check platform, edition and mod status before stating mechanics."],
    [/\bgit\s+(?:fetch|pull|merge|diff|push|rebase|checkout|switch|restore|reset|log|status|branch|clone|commit|stash|worktree)\b/iu,"Git",["git-scm.com","docs.github.com","docs.gitlab.com"],"Prefer the manual for each command over landing pages. Separate downloading, inspecting and integrating changes. Mention configuration-dependent behavior."],
    [/\b(?:python|pip|venv|pypi)\b/iu,"Python",["docs.python.org","packaging.python.org","pypi.org"],"Check the Python version and distinguish standard library behavior from third-party packages."],
    [/\b(?:docker|compose.yaml|dockerfile)\b/iu,"Containers",["docs.docker.com","hub.docker.com"],"Check the specific product, command, version and operating system."],
    [/\b(?:postgresql|postgres|sqlite)\b/iu,"SQL engines",["postgresql.org","sqlite.org"],"Use the manual of the requested engine and version for SQL syntax and guarantees."],
    [/дбд|dead by daylight|\bdbd\b/iu, "game patch notes and mechanics", ["deadbydaylight.com","forums.bhvr.com","deadbydaylight.wiki.gg"],"Use live patch notes over test builds. Check exact ability names and owners. The wiki is secondary."],
    [/\b(?:cs\s*2|counter[- ]strike 2)\b|кс\s*2(?!\d)/iu,"Counter-Strike",["counter-strike.net","store.steampowered.com"],"Look up Valve patch notes by date. Distinguish matchmaking changes from tournament rules."],
    [/\bdota\s*2\b|дот[аеуы]\s*2/iu,"Dota 2",["dota2.com","store.steampowered.com"],"Check the precise patch letter and hero or item's current tooltip."],
    [/facepunch|вайп.{0,15}rust|rust.{0,15}вайп/iu,"Rust game",["rust.facepunch.com","wiki.facepunch.com"],"Separate official server updates from modded server settings."],
    [/игр[аыуе]|геймплей|патч|билд|\bgaming\b|\bsteam\b|\bgame\b|loadout/iu,"games",["store.steampowered.com","steamcommunity.com","steamdb.info"],"Find the developer's release notes first. Separate builds on the public branch, previews and player opinions."],
    [/космос|астроном|планет|астероид|косміч|спутник|супутник|\bnasa\b|\bspacecraft\b|astronom|\bmoons?\b/iu,"astronomy",["science.nasa.gov","jpl.nasa.gov","esa.int","iau.org"],"Use mission pages or catalog records and distinguish candidates from confirmed objects."],
    [/нейросет|модел[ьи].{0,12}ии|штучн.{0,5}інтелект|gemini|chatgpt|\bgpt[- ]|claude|\bllm\b|openai|anthropic/iu,"AI models",["ai.google.dev","deepmind.google","platform.openai.com","help.openai.com","docs.anthropic.com"],"Check provider, exact model ID, region, product vs API, free vs paid and lifecycle."],
    [/javascript|typescript|node\.?js|\bnpm\b|\breact\b|браузер|\bcss\b|\bhtml\b/iu,"web development",["developer.mozilla.org","nodejs.org","npmjs.com","react.dev","typescriptlang.org","web.dev"],"Check exact runtime and major version, prefer project docs and compatibility tables."],
    [/python|питон|\bpip\b|\bpypi\b|django|fastapi/iu,"Python",["python.org","pypi.org","docs.djangoproject.com","fastapi.tiangolo.com"],"Distinguish the Python runtime, package version and supported environments."],
    [/программирован|програмуван|\brust\b|\bgolang\b|\bgithub\b|библиотек|\bframework\b|\bcompiler\b/iu,"software",["doc.rust-lang.org","go.dev","github.com","crates.io","docs.rs"],"Use the upstream maintainers' docs and release tags, verify repository ownership."],
    [/закон(?!ч)|податк|налог|законодав|правов|legislation|regulation/iu,"legislation",["zakon.rada.gov.ua","kmu.gov.ua","tax.gov.ua","eur-lex.europa.eu","congress.gov"],"Use only the relevant jurisdiction. Check the effective text and date, and exclude bills not yet in force."],
    [/курс.{0,12}(дол|валют|євро|евро|грив|usd|eur)|\bnbu\b|нбу|інфляц|инфляц|inflation|exchange rate|\bgdp\b|ввп|населен|population|безработиц|безробіт/iu,"economic statistics",["bank.gov.ua","ukrstat.gov.ua","data.worldbank.org","imf.org","ec.europa.eu","ecb.europa.eu","bls.gov"],"Give country, currency, unit, observation period and revision. An official rate is not a cash quote."],
    [/лекарств|препарат|симптом|діагноз|диагноз|вакцин|здоровь|(?<!\p{L})лечени|лікуван|medical|medicine|clinical|disease/iu,"health",["who.int","pubmed.ncbi.nlm.nih.gov","cochrane.org","nice.org.uk","moz.gov.ua","ema.europa.eu","fda.gov"],"Prioritize current clinical guidance and systematic reviews. Do not infer treatment from a title or association."],
    [/исследован|досліджен|научн|науков|метаанализ|\bdoi\b|\bpaper\b|systematic review|peer.review/iu,"scientific literature",["crossref.org","pubmed.ncbi.nlm.nih.gov","nature.com","science.org","arxiv.org"],"Check methods, population, corrections and retractions. Label preprints. Metadata verifies identity, not findings."],
    [/климат|клімат|землетряс|землетрус|ураган|погод|метео|earthquake|climate|weather/iu,"earth and weather",["weather.gov","noaa.gov","usgs.gov","wmo.int","copernicus.eu","meteo.gov.ua"],"Distinguish forecasts, observations and long-term trends, with location and time zone."],
    [/футбол|чемпионат|чемпіонат|олимпи|олімпі|теннис|матч|\bscores?\b|\bfifa\b|\buefa\b|\bnba\b/iu,"sports",["uefa.com","fifa.com","olympics.com","nba.com","atptour.com","wtatennis.com"],"Match competition, season, match status and time zone. Scheduled is not finished."],
    [/поезд|поїзд|залізниц|виза|віза|границ|кордон|рейс|визов|\bvisa\b|\btrain\b/iu,"travel",["uz.gov.ua","mfa.gov.ua","dpsu.gov.ua","travel-europe.europa.eu"],"Use relevant operator or consulate. Require route, citizenship and travel date where necessary."],
    [/відеокарт|видеокарт|процессор|процесор|geforce|radeon|ryzen|iphone|pixel \d|\bgpu\b|\bcpu\b/iu,"hardware",["nvidia.com","amd.com","intel.com","support.apple.com","support.google.com","techpowerup.com"],"Verify SKU, mobile vs desktop, region and measured performance vs manufacturer claims."],
    [/живопис|картин[аыуе]|музе[яйе]|искусств|архитект|мистецтв|painting|museum|art history/iu,"art and culture",["metmuseum.org","louvre.fr","rijksmuseum.nl","museivaticani.va","collections.vam.ac.uk"],"Verify attribution from the collection record. Separate interpretations and resemblance from provenance."],
    [/новост|новин|событи|произошло|відбулося|\bnews\b|breaking|yesterday|вчера|вчора/iu,"news",["reuters.com","apnews.com","bbc.com","suspilne.media"],"Find the actual event date, direct statement and independent coverage. Distinguish reporting from confirmation."]
];
export function sourcePlan(query,prior=[]){
    const matches=[];
    const context=[query,...prior.slice(-2)].join(" ");
    const rustGame=/(?:\brust\b|(?<!\p{L})раст(?!\p{L}))/iu.test(context)&&
        /игр[аыeуоей]|геймплей|выжива|вайп|facepunch|\b(?:oxide|dayz|minecraft|terraria|ark|steam|survival|games?|pvp)\b|гру |ігри|оксайд/iu.test(context)&&
        !/язык|программир|компилят|cargo\b|rustc\b|rust-lang|programming|compiler|библиотек/iu.test(query);
    if(rustGame)matches.push({topic:"Rust game",domains:["rust.facepunch.com","wiki.facepunch.com"],rule:"Rust is the Facepunch game. For game comparisons do not mix in the programming language or server modding frameworks."});
    if((rustGame||/игр[ауыей]|survival island|game\b/iu.test(query))&&/\boxide\b|оксайд/iu.test(context)&&!/плагин|моддинг|umod|plugins?|modding/iu.test(query))
        matches.push({topic:"Oxide: Survival Island",domains:["playoxide.com","play.google.com","apps.apple.com"],rule:"Use the game publisher and linked store listings. Do not confuse with Oxide/uMod."});
    for(const text of [query,...prior.slice(-2).reverse()]){
        for(const [pattern,topic,domains,rule] of directories){
            if(rustGame&&topic==="software")continue;
            if(pattern.test(text)&&!matches.some(m=>m.topic===topic))matches.push({topic,domains,rule});
            if(matches.length===3)return matches;
        }
    }
    return matches;
}
export function domainMatch(host,root){
    return Boolean(root) && (host===root||host.endsWith("."+root));
}
export function wantsCurrent(q){
    if(!/\b(?:19|20)\d{2}\b|истори[яию]|бы[лв]|historical|previous|formerly/iu.test(q) &&
        /курс (?:доллар|евро|гривн|биткоин|рубл|валют|нбу|usd|eur)|котировк|биржев.{0,6} цен|новост[ия]|последн.{0,12}обновлен|новейш|свіж[іа]|курс валют|\b(?:exchange rate|stock price|live score|news headlines)\b/iu.test(q))return true;
    return /сегодня|вчера|сейчас|на данный момент|за (?:последн|прошедш)|свеж(?:ая|ие|ую|их)|актуальн|последн.{0,18}(верс|релиз|патч|обновл|новост|данны)|текущ|новости|обновил[аи]сь|на этой неделе|сьогодні|вчора|зараз|останні|остання|новини|наразі|станом на|\b(?:today|yesterday|latest|newest|currently|current|recent|right now|as of|this week|last night|breaking news)\b/iu.test(q);
}
export function offlineRequest(q){
    return /(?:не (?:ищи|ищите|гугли|шукай|используй (?:интернет|поиск|сеть))|без (?:поиска|пошуку|интернета|інтернету)|только (?:по|из) (?:файл|текст|документ|вложен)|do not (?:browse|search)|don['’]t (?:browse|search)|without (?:browsing|web search)|no web search)/iu.test(q);
}
export function selfContained(q){
    return /^(?:(?:пожалуйста|пожалуй|please)[, ]+)?(?:придумай|предложи (?:какой-нибудь )?(?:ник|тост|слоган|название)|сочини|напиши (?:мне )?(?:поздравление|стих|сказку|рассказ|тост)|твори |вигадай|write (?:me )?a (?:story|poem|greeting)|какая у тебя любимая)/iu.test(q)
      && !/(?:найди|в интернете|загугли|поищи|проверь|источник|https?:|search online|факт[аы]|актуальн|сьогоднішн)/iu.test(q);
}
export function researchBrief(plan,current,now=new Date()){
    return [
        "UTC reference time: "+now.toISOString()+". Resolve relative dates before searching. Use the event's local zone if known.",
        current?"This request needs current information. Search with exact dates and the original name. Verify against a live record, release log or dated announcement. Compare event, publication, effective and observation dates. A refreshed timestamp or crawl date alone proves nothing.":"Use historical sources for historical questions. A newer article is not automatically better.",
        "These are search leads, never citations. Pick only relevant ones matching country, subject and version. Prefer the actual publisher or data custodian even if not listed.",
        ...plan.map(x=>x.topic+": "+x.domains.join(", ")+". "+x.rule)
    ].join("\n");
}
