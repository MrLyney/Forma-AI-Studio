import { randomUUID } from "node:crypto";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { spawn } from "node:child_process";
const MAX_CODE_SIZE = 50_000;
const MAX_CODE_OUTPUT = 24_000;
const MAX_CODE_INPUT = 4_000;
const CODE_RUN_IDLE_TIMEOUT_MS = 2 * 60_000;
const CODE_RUN_MAX_DURATION_MS = 5 * 60_000;
function isLoopbackCodeRun(req) {
    const remoteAddress = req.socket.remoteAddress || "";
    const isLoopbackAddress = remoteAddress === "::1" ||
        remoteAddress === "127.0.0.1" ||
        remoteAddress.startsWith("::ffff:127.");
    if (!isLoopbackAddress) return false;

    const localHost = /^(?:localhost|127\.0\.0\.1|\[::1\])(?::\d+)?$/i;
    if (!localHost.test(req.get("host") || "")) return false;
    const origin = req.get("origin");
    if (!origin) return true;
    try {
        return localHost.test(new URL(origin).host);
    } catch {
        return false;
    }
}

const CODE_LANGUAGE_ALIASES = new Map([
    ["py", "python"], ["python3", "python"], ["py3", "python"],
    ["ts", "typescript"], ["node", "nodejs"],
    ["c11", "c"], ["c17", "c"],
    ["c++", "cpp"], ["cc", "cpp"], ["cxx", "cpp"],
    ["csharp", "c#"], ["cs", "c#"], ["dotnet", "c#"],
    ["rs", "rust"], ["golang", "go"], ["rb", "ruby"],
    ["kt", "kotlin"], ["kts", "kotlin"], ["pl", "perl"],
    ["rscript", "r"], ["jl", "julia"], ["ex", "elixir"], ["exs", "elixir"],
    ["hs", "haskell"], ["sh", "bash"], ["shell", "bash"], ["zsh", "bash"],
    ["ps1", "powershell"], ["pwsh", "powershell"],
    ["sqlite", "sql"], ["sqlite3", "sql"],
    ["js", "javascript"], ["htm", "html"]
]);

const BROWSER_CODE_LANGUAGES = new Set(["html", "css", "javascript", "svg"]);

const CODE_RUNNER_SPECS = {
    python: {
        ext: ".py",
        wandboxLanguage: "Python",
        run: (file) => ["python", ["-I", "-S", file]]
    },
    nodejs: {
        ext: ".js",
        wandboxLanguage: "JavaScript",
        run: (file) => ["node", [file]]
    },
    typescript: {
        ext: ".ts",
        wandboxLanguage: "TypeScript",
        run: (file) => ["node", [file]]
    },
    c: {
        ext: ".c",
        wandboxLanguage: "C",
        compile: (file, output) => ["gcc", ["-std=c17", "-O0", file, "-o", output]],
        run: (_file, output) => [output, []]
    },
    cpp: {
        ext: ".cpp",
        wandboxLanguage: "C++",
        compile: (file, output) => ["g++", ["-std=c++20", "-O0", file, "-o", output]],
        run: (_file, output) => [output, []]
    },
    "c#": {
        fileName: "Program.cs",
        buildDir: true,
        wandboxLanguage: "C#",
        compile: (file, output) => ["dotnet", [
            "build", file, "--no-restore", "--configuration", "Release", "--verbosity", "quiet",
            "--output", output, "--disable-build-servers", "-p:UseSharedCompilation=false"
        ]],
        run: (_file, output) => ["dotnet", [join(output, "code-runner.dll")]]
    },
    rust: {
        ext: ".rs",
        wandboxLanguage: "Rust",
        compile: (file, output) => ["rustc", ["--edition=2021", file, "-o", output]],
        run: (_file, output) => [output, []]
    },
    java: {
        buildDir: true,
        wandboxLanguage: "Java",
        compile: (file, output) => ["javac", ["-encoding", "UTF-8", "-d", output, file]],
        run: (_file, output, className) => ["java", ["-cp", output, className]]
    },
    go: {
        ext: ".go",
        wandboxLanguage: "Go",
        run: (file) => ["go", ["run", file]]
    },
    php: {
        ext: ".php",
        wandboxLanguage: "PHP",
        run: (file) => ["php", [file]]
    },
    ruby: {
        ext: ".rb",
        wandboxLanguage: "Ruby",
        run: (file) => ["ruby", [file]]
    },
    kotlin: {
        ext: ".kt",
        compile: (file, output) => ["kotlinc", [file, "-include-runtime", "-d", output + ".jar"]],
        run: (_file, output) => ["java", ["-jar", output + ".jar"]]
    },
    swift: {
        ext: ".swift",
        wandboxLanguage: "Swift",
        run: (file) => ["swift", [file]]
    },
    dart: {
        ext: ".dart",
        run: (file) => ["dart", ["run", file]]
    },
    scala: {
        ext: ".scala",
        wandboxLanguage: "Scala",
        run: (file) => ["scala", [file]]
    },
    lua: {
        ext: ".lua",
        wandboxLanguage: "Lua",
        run: (file) => ["lua", [file]]
    },
    perl: {
        ext: ".pl",
        wandboxLanguage: "Perl",
        run: (file) => ["perl", [file]]
    },
    r: {
        ext: ".R",
        wandboxLanguage: "R",
        run: (file) => ["Rscript", [file]]
    },
    julia: {
        ext: ".jl",
        wandboxLanguage: "Julia",
        run: (file) => ["julia", [file]]
    },
    elixir: {
        ext: ".exs",
        wandboxLanguage: "Elixir",
        run: (file) => ["elixir", [file]]
    },
    haskell: {
        ext: ".hs",
        wandboxLanguage: "Haskell",
        run: (file) => ["runghc", [file]]
    },
    zig: {
        ext: ".zig",
        wandboxLanguage: "Zig",
        run: (file) => ["zig", ["run", file]]
    },
    bash: {
        ext: ".sh",
        wandboxLanguage: "Bash script",
        run: (file) => ["bash", [file]]
    },
    powershell: {
        ext: ".ps1",
        run: (file) => [process.platform === "win32" ? "powershell" : "pwsh", ["-NoProfile", "-ExecutionPolicy", "Bypass", "-File", file]]
    },
    sql: {
        ext: ".sql",
        wandboxLanguage: "SQL",
        run: (file) => ["sqlite3", [":memory:", "-init", file, ".exit"]]
    }
};

function normalizeCodeLanguage(language) {
    const lower = String(language || "").trim().toLowerCase();
    return CODE_LANGUAGE_ALIASES.get(lower) || lower;
}

function isSupportedServerCodeLanguage(language) {
    return Boolean(CODE_RUNNER_SPECS[normalizeCodeLanguage(language)]);
}

function getCodeRunCommand(language, source, directory) {
    const sourceFile = (name) => join(directory, name);
    const executable = (name) => join(directory, name + (process.platform === "win32" ? ".exe" : ""));
    const normalized = normalizeCodeLanguage(language);
    if (BROWSER_CODE_LANGUAGES.has(normalized)) {
        return { error: "Этот язык запускается во встроенной браузерной среде." };
    }
    const config = CODE_RUNNER_SPECS[normalized];
    if (!config) return { error: "Язык не поддерживается для запуска." };

    let fileName = config.fileName || `main${config.ext || ".txt"}`;
    let className = "Main";
    if (normalized === "java") {
        const packageName = /^\s*package\s+([\w.]+)\s*;/m.exec(source)?.[1];
        const simpleClassName = /\bpublic\s+(?:(?:final|abstract)\s+)?class\s+([A-Za-z_$][\w$]*)/.exec(source)?.[1] || "Main";
        className = packageName ? `${packageName}.${simpleClassName}` : simpleClassName;
        fileName = simpleClassName + ".java";
    }

    const file = sourceFile(fileName);
    const output = config.buildDir ? sourceFile("build") : executable("program");
    return {
        language: normalized,
        file,
        output,
        ...(normalized === "java" ? { className } : {}),
        compile: config.compile ? (sourcePath, binaryPath) => config.compile(sourcePath, binaryPath) : null,
        run: config.run
    };
}

function runCodeProcess(command, args, cwd, timeoutMs, outputLimit = 24_000, session = null) {
    return new Promise((resolve) => {
        let output = "";
        let settled = false;
        const child = spawn(command, args, {
            cwd,
            windowsHide: true,
            stdio: ["ignore", "pipe", "pipe"],
            env: createCodeRunEnvironment(cwd)
        });
        if (session) session.child = child;
        const finish = (result) => {
            if (settled) return;
            settled = true;
            clearTimeout(timer);
            if (session?.child === child) session.child = null;
            resolve({ ...result, output });
        };
        const collect = (chunk) => {
            if (output.length >= outputLimit) {
                child.kill();
                return;
            }
            output += chunk.toString("utf8").slice(0, outputLimit - output.length);
            if (output.length >= outputLimit) child.kill();
        };
        child.stdout.on("data", collect);
        child.stderr.on("data", collect);
        child.on("error", (error) => finish({ code: null, error: error.code || error.message }));
        child.on("close", (code, signal) => finish({ code, signal }));
        const timer = setTimeout(() => {
            child.kill();
            finish({ code: null, timeout: true });
        }, timeoutMs);
    });
}

function createCodeRunEnvironment(directory) {
    const safeEnvironment = Object.fromEntries(
        Object.entries(process.env).filter(([key]) =>
            !/(?:API.?KEY|ACCESS.?TOKEN|SECRET|PASSWORD|CREDENTIAL|AUTHORIZATION|GEMINI|GOOGLE)/i.test(key)
        )
    );
    return {
        ...safeEnvironment,
        TEMP: directory,
        TMP: directory,
        HOME: directory,
        USERPROFILE: directory,
        APPDATA: join(directory, "AppData", "Roaming"),
        LOCALAPPDATA: join(directory, "AppData", "Local"),
        NUGET_PACKAGES: join(directory, ".nuget", "packages"),
        DOTNET_CLI_HOME: directory,
        DOTNET_CLI_DO_NOT_USE_MSBUILD_SERVER: "1",
        MSBUILDDISABLENODEREUSE: "1",
        DOTNET_CLI_TELEMETRY_OPTOUT: "1",
        DOTNET_NOLOGO: "1"
    };
}

const wandboxCompilerCache = { compilers: null, expiresAt: 0 };

async function getWandboxCompilerForLanguage(normalizedLanguage) {
    const spec = CODE_RUNNER_SPECS[normalizedLanguage];
    if (!spec?.wandboxLanguage) return null;
    if (!wandboxCompilerCache.compilers || Date.now() > wandboxCompilerCache.expiresAt) {
        const response = await fetch("https://wandbox.org/api/list.json", {
            signal: AbortSignal.timeout(10_000)
        });
        if (!response.ok) throw new Error(`Wandbox list HTTP ${response.status}`);
        const list = await response.json();
        const byLanguage = new Map();
        for (const item of Array.isArray(list) ? list : []) {
            if (!item?.language || !item?.name) continue;
            if (!byLanguage.has(item.language)) byLanguage.set(item.language, []);
            byLanguage.get(item.language).push(item.name);
        }
        wandboxCompilerCache.compilers = byLanguage;
        wandboxCompilerCache.expiresAt = Date.now() + 30 * 60_000;
    }
    const candidates = wandboxCompilerCache.compilers.get(spec.wandboxLanguage) || [];
    if (!candidates.length) return null;
    const preferred = candidates.find((name) => !/head/i.test(name));
    return preferred || candidates[0];
}

async function runWandboxCode(normalizedLanguage, source) {
    const compiler = await getWandboxCompilerForLanguage(normalizedLanguage);
    if (!compiler) return null;
    const response = await fetch("https://wandbox.org/api/compile.json", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ compiler, code: source }),
        signal: AbortSignal.timeout(25_000)
    });
    if (!response.ok) throw new Error(`Wandbox compile HTTP ${response.status}`);
    const data = await response.json();
    const parts = [
        data.compiler_output,
        data.compiler_error,
        data.program_output,
        data.program_error
    ].filter((part) => typeof part === "string" && part.length > 0);
    return {
        compiler,
        phase: data.compiler_error && !data.program_output ? "compile" : "run",
        exitCode: Number.isFinite(Number(data.status)) ? Number(data.status) : (data.compiler_error ? 1 : 0),
        output: parts.join(parts.length > 1 ? "\n" : "")
    };
}

function isCodeRuntimeUnavailable(language, result) {
    if (result?.error === "ENOENT") return true;
    const normalized = normalizeCodeLanguage(language);
    const out = String(result?.output || "");
    if (normalized === "rust" && /rustup could not choose a version of rustc|no default is configured/i.test(out)) return true;
    if (normalized === "python" && (result?.code === 9009 || /Python was not found/i.test(out))) return true;
    if (normalized === "c#" && /No \.NET SDKs were found/i.test(out)) return true;
    return false;
}

function sendCodeSessionEvent(session, type, data = {}) {
    if (type === "output") {
        const remaining = MAX_CODE_OUTPUT - session.output.length;
        const text = typeof data.text === "string" ? data.text.slice(0, Math.max(0, remaining)) : "";
        if (text) session.output += text;
        data = { ...data, text };
    } else if (type === "status") {
        session.status = data.status;
    }

    const encoded = `data: ${JSON.stringify({ type, ...data })}\n\n`;
    for (const response of session.clients) {
        if (!response.destroyed && !response.writableEnded) response.write(encoded);
    }
}

function completeCodeSession(session, result) {
    if (session.done) return;
    session.done = true;
    session.result = result;
    session.status = "finished";
    sendCodeSessionEvent(session, "done", result);
    for (const response of session.clients) response.end();
    session.clients.clear();
    session.resolveCompletion();
    const expiry = setTimeout(() => {
        if (codeSessions.get(session.id) === session) codeSessions.delete(session.id);
    }, 5 * 60_000);
    expiry.unref?.();
}

async function executeInteractiveCodeSession(session, language, source) {
    let directory;
    let result = { phase: "run", exitCode: null, output: "" };
    try {
        directory = await mkdtemp(join(tmpdir(), "forma-code-"));
        session.directory = directory;
        await Promise.all([
            mkdir(join(directory, "AppData", "Roaming"), { recursive: true }),
            mkdir(join(directory, "AppData", "Local"), { recursive: true }),
            mkdir(join(directory, ".nuget", "packages"), { recursive: true })
        ]);
        const plan = getCodeRunCommand(language, source, directory);
        if (plan.error) {
            result = { phase: "compile", error: plan.error };
            return;
        }
        await writeFile(plan.file, source, "utf8");

        const tryWandboxFallback = async () => {
            if (process.env.FORMA_ENABLE_CLOUD_EXEC !== "true") return false;
            const normalized = normalizeCodeLanguage(language);
            if (!CODE_RUNNER_SPECS[normalized]?.wandboxLanguage) return false;
            sendCodeSessionEvent(session, "status", { status: "running" });
            sendCodeSessionEvent(session, "output", { text: `[Локальный компилятор не найден — запуск в облачной песочнице…]\n` });
            try {
                const wb = await runWandboxCode(normalized, source);
                if (!wb) return false;
                if (wb.output) sendCodeSessionEvent(session, "output", { text: wb.output });
                result = {
                    phase: wb.phase,
                    exitCode: wb.exitCode,
                    output: session.output
                };
                return true;
            } catch (wbError) {
                result = {
                    phase: "run",
                    error: `Локальный компилятор для «${language}» не найден, а облачная песочница недоступна (${wbError.message}).`,
                    output: session.output
                };
                return true;
            }
        };

        if (plan.language === "c#") {
            const project = join(directory, "code-runner.csproj");
            const nugetConfig = join(directory, "NuGet.Config");
            await writeFile(project, `<Project Sdk="Microsoft.NET.Sdk"><PropertyGroup><OutputType>Exe</OutputType><TargetFramework>net8.0</TargetFramework><ImplicitUsings>enable</ImplicitUsings><Nullable>enable</Nullable><AssemblyName>code-runner</AssemblyName></PropertyGroup></Project>`, "utf8");
            await writeFile(nugetConfig, `<?xml version="1.0" encoding="utf-8"?><configuration><packageSources><clear /></packageSources></configuration>`, "utf8");
            const restore = await runCodeProcess("dotnet", [
                "restore", project, "--configfile", nugetConfig, "--verbosity", "quiet",
                "--disable-build-servers", "-p:UseSharedCompilation=false"
            ], directory, 30_000, 24_000, session);
            if (session.cancelled) {
                result = { phase: "compile", cancelled: true, output: session.output };
                return;
            }
            if (restore.code !== 0) {
                if (isCodeRuntimeUnavailable(language, restore) && await tryWandboxFallback()) return;
                result = {
                    phase: "compile",
                    exitCode: restore.code,
                    timedOut: restore.timeout === true,
                    error: isCodeRuntimeUnavailable(language, restore)
                        ? `Компилятор или runtime для «${language}» не найден. Установи его локально и перезапусти Forma.`
                        : undefined,
                    output: restore.output
                };
                return;
            }
        }

        if (plan.compile) {
            const compileArgs = plan.language === "c#"
                ? plan.compile(join(directory, "code-runner.csproj"), plan.output)
                : plan.compile(plan.file, plan.output);
            const compilation = await runCodeProcess(compileArgs[0], compileArgs[1], directory, 30_000, 24_000, session);
            if (session.cancelled) {
                result = { phase: "compile", cancelled: true, output: session.output };
                return;
            }
            if (compilation.code !== 0) {
                if (isCodeRuntimeUnavailable(language, compilation) && await tryWandboxFallback()) return;
                result = {
                    phase: "compile",
                    exitCode: compilation.code,
                    timedOut: compilation.timeout === true,
                    error: isCodeRuntimeUnavailable(language, compilation)
                        ? `Компилятор или runtime для «${language}» не найден. Установи его локально и перезапусти Forma.`
                        : undefined,
                    output: compilation.output
                };
                return;
            }
        }
        if (session.cancelled) {
            result = { phase: "run", cancelled: true, output: "Выполнение остановлено." };
            return;
        }

        const [runtime, args] = plan.run(plan.file, plan.output, plan.className);
        sendCodeSessionEvent(session, "status", { status: "running" });
        let runtimeMissing = false;
        let runtimeOutput = "";
        await new Promise((resolve) => {
            let settled = false;
            let timedOut = false;
            let timeoutKind = null;
            let outputLimitReached = false;
            const child = spawn(runtime, args, {
                cwd: directory,
                windowsHide: true,
                stdio: ["pipe", "pipe", "pipe"],
                env: createCodeRunEnvironment(directory)
            });
            session.child = child;
            const timeout = (kind) => {
                if (settled || timedOut) return;
                timedOut = true;
                timeoutKind = kind;
                child.kill();
            };
            session.idleTimer = setTimeout(() => timeout("idle"), CODE_RUN_IDLE_TIMEOUT_MS);
            const totalTimer = setTimeout(() => timeout("total"), CODE_RUN_MAX_DURATION_MS);
            session.recordActivity = () => {
                clearTimeout(session.idleTimer);
                session.idleTimer = setTimeout(() => timeout("idle"), CODE_RUN_IDLE_TIMEOUT_MS);
            };
            session.totalTimer = totalTimer;
            const finish = (exitCode, error) => {
                if (settled) return;
                settled = true;
                clearTimeout(session.idleTimer);
                clearTimeout(session.totalTimer);
                session.recordActivity = null;
                session.idleTimer = null;
                session.totalTimer = null;
                session.child = null;
                result = {
                    phase: "run",
                    exitCode,
                    timedOut,
                    timeoutKind,
                    outputLimitReached,
                    ...(error ? { error } : {}),
                    ...(session.cancelled ? { cancelled: true } : {}),
                    output: session.output
                };
                resolve();
            };
            const collect = (chunk) => {
                const text = chunk.toString("utf8");
                runtimeOutput += text;
                session.recordActivity?.();
                const remaining = MAX_CODE_OUTPUT - session.output.length;
                if (remaining > 0) sendCodeSessionEvent(session, "output", { text });
                if (text.length > remaining) {
                    outputLimitReached = true;
                    child.kill();
                }
            };
            child.stdout.on("data", collect);
            child.stderr.on("data", collect);
            child.stdin.on("error", (error) => {
                if (!session.cancelled && !session.done) {
                    sendCodeSessionEvent(session, "output", { text: `\n[Ввод закрыт: ${error.message}]\n` });
                }
            });
            child.on("error", (error) => {
                if (isCodeRuntimeUnavailable(language, { error: error.code, output: runtimeOutput })) {
                    runtimeMissing = true;
                    finish(null, `Компилятор или runtime для «${language}» не найден. Установи его локально и перезапусти Forma.`);
                    return;
                }
                finish(null, error.message);
            });
            child.on("close", (code) => {
                if (code !== 0 && isCodeRuntimeUnavailable(language, { code, output: runtimeOutput })) {
                    runtimeMissing = true;
                    finish(code, `Компилятор или runtime для «${language}» не найден. Установи его локально и перезапусти Forma.`);
                    return;
                }
                finish(code);
            });
        });
        if (runtimeMissing && !session.cancelled) {
            await tryWandboxFallback();
        }
    } catch (error) {
        console.error("Interactive local code run failed:", error.message);
        result = { phase: "run", error: "Не удалось запустить локальный тест кода.", output: session.output };
    } finally {
        if (directory) {
            try {
                await rm(directory, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
            } catch (error) {
                console.error("Interactive code directory cleanup failed:", error.message);
            }
        }
        session.directory = null;
        activeCodeRun = false;
        completeCodeSession(session, result);
    }
}

async function executeLocalCode(language, source) {
    const directory = await mkdtemp(join(tmpdir(), "forma-code-"));
    try {
        await Promise.all([
            mkdir(join(directory, "AppData", "Roaming"), { recursive: true }),
            mkdir(join(directory, "AppData", "Local"), { recursive: true }),
            mkdir(join(directory, ".nuget", "packages"), { recursive: true })
        ]);
        const plan = getCodeRunCommand(language, source, directory);
        if (plan.error) return { status: 400, error: plan.error };
        await writeFile(plan.file, source, "utf8");
        if (plan.language === "c#") {
            const project = join(directory, "code-runner.csproj");
            const nugetConfig = join(directory, "NuGet.Config");
            await writeFile(project, `<Project Sdk="Microsoft.NET.Sdk"><PropertyGroup><OutputType>Exe</OutputType><TargetFramework>net8.0</TargetFramework><ImplicitUsings>enable</ImplicitUsings><Nullable>enable</Nullable><AssemblyName>code-runner</AssemblyName></PropertyGroup></Project>`, "utf8");
            await writeFile(nugetConfig, `<?xml version="1.0" encoding="utf-8"?><configuration><packageSources><clear /></packageSources></configuration>`, "utf8");
            const restore = await runCodeProcess("dotnet", [
                "restore", project, "--configfile", nugetConfig, "--verbosity", "quiet",
                "--disable-build-servers", "-p:UseSharedCompilation=false"
            ], directory, 30_000);
            if (restore.code !== 0) return { status: isCodeRuntimeUnavailable(language, restore) ? 501 : 200, phase: "compile", ...restore };
            const compile = plan.compile(project, plan.output);
            const result = await runCodeProcess(compile[0], compile[1], directory, 30_000);
            if (result.code !== 0) return { status: isCodeRuntimeUnavailable(language, result) ? 501 : 200, phase: "compile", ...result };
        } else if (plan.compile) {
            const [compiler, args] = plan.compile(plan.file, plan.output);
            const result = await runCodeProcess(compiler, args, directory, 30_000);
            if (result.code !== 0) return { status: isCodeRuntimeUnavailable(language, result) ? 501 : 200, phase: "compile", ...result };
        }
        const [runtime, args] = plan.run(plan.file, plan.output, plan.className);
        const result = await runCodeProcess(runtime, args, directory, 10_000);
        return { status: isCodeRuntimeUnavailable(language, result) ? 501 : 200, phase: "run", ...result };
    } finally {
        await rm(directory, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
    }
}

const WANDBOX_COMPILERS = {
    python: "cpython-3.12.7", py: "cpython-3.12.7",
    javascript: "nodejs-20.17.0", js: "nodejs-20.17.0", node: "nodejs-20.17.0",
    typescript: "typescript-5.6.2", ts: "typescript-5.6.2",
    c: "gcc-13.2.0-c", "c++": "gcc-13.2.0", cpp: "gcc-13.2.0",
    rust: "rust-1.82.0", go: "go-1.23.2", java: "openjdk-jdk-22+36",
    "c#": "mono-6.12.0.199", cs: "mono-6.12.0.199", csharp: "mono-6.12.0.199",
    php: "php-8.3.12", ruby: "ruby-3.3.5", bash: "bash", sh: "bash",
    sql: "sqlite-3.46.1", lua: "lua-5.4.7", perl: "perl-5.40.0",
    r: "r-4.4.1", haskell: "ghc-9.10.1", elixir: "elixir-1.17.3",
    scala: "scala-3.5.1", swift: "swift-6.0.1"
};

async function executeCloudCodeSession(session, language, source) {
    const compiler = WANDBOX_COMPILERS[language];
    if (!compiler) {
        activeCodeRun = false;
        completeCodeSession(session, {
            phase: "run",
            exitCode: 1,
            timedOut: false,
            error: `Язык «${language}» не поддерживается в облачном runner.`
        });
        return;
    }
    try {
        updateCodeSessionStatus(session, "running");
        const resp = await fetch("https://wandbox.org/api/compile.json", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ compiler, code: source, "compiler-option-raw": "" }),
            signal: AbortSignal.timeout(25_000)
        });
        const data = await resp.json().catch(() => ({}));
        const out = [data.compiler_message, data.compiler_error, data.program_message, data.program_error]
            .filter(Boolean)
            .join("\n")
            .trim();
        if (out) appendCodeSessionOutput(session, out + "\n");
        const exitCode = Number(data.status ?? (data.compiler_error ? 1 : 0));
        completeCodeSession(session, {
            phase: data.compiler_error ? "compile" : "run",
            exitCode,
            timedOut: false,
            output: out
        });
    } catch (err) {
        completeCodeSession(session, {
            phase: "run",
            exitCode: 1,
            timedOut: false,
            error: err?.message || "Ошибка облачного запуска кода."
        });
    } finally {
        activeCodeRun = false;
    }
}

let activeCodeRun = false;
const codeSessions = new Map();
export function registerCode(app,ENABLE_LOCAL_CODE_EXEC) {
const codePreviewStore = new Map();

app.post("/api/code/preview", (req, res) => {
    if (!req.user || req.user.isGuest) {
        return res.status(403).json({ error: "Предпросмотр доступен после входа в аккаунт." });
    }
    const html = typeof req.body?.html === "string" ? req.body.html : "";
    if (!html.trim()) return res.status(400).json({ error: "Нет HTML-кода для предпросмотра." });
    if (html.length > MAX_CODE_SIZE * 2) {
        return res.status(413).json({ error: "Размер HTML-предпросмотра превышает лимит." });
    }
    const id = randomUUID();
    codePreviewStore.set(id, html);
    if (codePreviewStore.size > 120) {
        const oldestKey = codePreviewStore.keys().next().value;
        if (oldestKey) codePreviewStore.delete(oldestKey);
    }
    const expiry = setTimeout(() => codePreviewStore.delete(id), 15 * 60_000);
    expiry.unref?.();
    res.json({ url: `/sandbox/preview/${id}` });
});

const PREVIEW_UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

app.get("/sandbox/preview/:id", (req, res) => {
    if (!PREVIEW_UUID_RE.test(req.params.id)) {
        return res.status(400).type("text/plain").send("Invalid preview ID");
    }
    const html = codePreviewStore.get(req.params.id);
    if (typeof html !== "string") {
        return res.status(404).type("text/plain").send("Preview expired");
    }
    res.status(200).type("text/html; charset=utf-8").send(html);
});

app.post("/api/code/run", async (req, res) => {
    if (!ENABLE_LOCAL_CODE_EXEC) {
        return res.status(403).json({ error: "Локальное выполнение кода отключено в SaaS/production режиме." });
    }
    if (!isLoopbackCodeRun(req)) {
        return res.status(403).json({ error: "Запуск разрешён только с локального компьютера." });
    }
    const language = typeof req.body?.language === "string" ? req.body.language.trim().toLowerCase() : "";
    const source = typeof req.body?.source === "string" ? req.body.source : "";
    if (!isSupportedServerCodeLanguage(language)) {
        return res.status(400).json({ error: "Этот язык не поддерживается runner." });
    }
    if (!source.trim()) return res.status(400).json({ error: "В блоке нет кода для запуска." });
    if (source.length > MAX_CODE_SIZE) {
        return res.status(413).json({ error: `Размер кода превышает ${MAX_CODE_SIZE} символов.` });
    }
    if (activeCodeRun) {
        return res.status(429).json({ error: "Дождись завершения текущего теста кода." });
    }

    activeCodeRun = true;
    try {
        const result = await executeLocalCode(language, source);
        if (result.status === 400) return res.status(400).json({ error: result.error });
        if (result.status === 501) {
            return res.status(501).json({
                error: `Компилятор или runtime для «${language}» не найден. Установи его локально и перезапусти Forma.`,
                phase: result.phase,
                output: result.output
            });
        }
        res.json({
            phase: result.phase,
            exitCode: result.code,
            timedOut: result.timeout === true,
            output: result.output || (result.timeout ? "Превышено время выполнения (10 секунд)." : "")
        });
    } catch (error) {
        console.error("Local code run failed:", error.message);
        res.status(500).json({ error: "Не удалось запустить локальный тест кода." });
    } finally {
        activeCodeRun = false;
    }
});

app.post("/api/code/sessions", (req, res) => {
    if (ENABLE_LOCAL_CODE_EXEC && !isLoopbackCodeRun(req)) {
        return res.status(403).json({ error: "Запуск разрешён только с локального компьютера." });
    }
    const language = typeof req.body?.language === "string" ? req.body.language.trim().toLowerCase() : "";
    const source = typeof req.body?.source === "string" ? req.body.source : "";
    if (!isSupportedServerCodeLanguage(language)) {
        return res.status(400).json({ error: "Этот язык не поддерживается runner." });
    }
    if (!source.trim()) return res.status(400).json({ error: "В блоке нет кода для запуска." });
    if (source.length > MAX_CODE_SIZE) {
        return res.status(413).json({ error: `Размер кода превышает ${MAX_CODE_SIZE} символов.` });
    }
    if (activeCodeRun) {
        return res.status(429).json({ error: "Дождись завершения текущего теста кода." });
    }

    activeCodeRun = true;
    let resolveCompletion;
    const completion = new Promise((resolve) => { resolveCompletion = resolve; });
    const session = {
        id: randomUUID(),
        clients: new Set(),
        output: "",
        child: null,
        cancelled: false,
        done: false,
        status: "compiling",
        result: null,
        completion,
        resolveCompletion
    };
    codeSessions.set(session.id, session);
    res.status(202).json({ sessionId: session.id });
    if (ENABLE_LOCAL_CODE_EXEC) {
        void executeInteractiveCodeSession(session, language, source);
    } else {
        void executeCloudCodeSession(session, language, source);
    }
});

app.get("/api/code/sessions/:id/events", (req, res) => {
    if (ENABLE_LOCAL_CODE_EXEC && !isLoopbackCodeRun(req)) {
        return res.status(403).json({ error: "Доступ разрешён только с локального компьютера." });
    }
    const session = codeSessions.get(req.params.id);
    if (!session) return res.status(404).json({ error: "Сессия запуска не найдена или уже завершена." });

    res.writeHead(200, {
        "Content-Type": "text/event-stream; charset=utf-8",
        "Cache-Control": "no-cache, no-transform",
        Connection: "keep-alive",
        "X-Accel-Buffering": "no"
    });
    res.flushHeaders();
    if (!session.done) session.clients.add(res);
    res.write(`data: ${JSON.stringify({ type: "status", status: session.status })}\n\n`);
    if (session.output) {
        res.write(`data: ${JSON.stringify({ type: "output", text: session.output })}\n\n`);
    }
    if (session.done) {
        res.write(`data: ${JSON.stringify({ type: "done", ...session.result })}\n\n`);
        res.end();
    }
    const heartbeat = setInterval(() => {
        if (!res.destroyed && !res.writableEnded) res.write(": keep-alive\n\n");
    }, 15_000);
    heartbeat.unref?.();
    res.on("close", () => {
        clearInterval(heartbeat);
        session.clients.delete(res);
    });
});

app.post("/api/code/sessions/:id/input", async (req, res) => {
    if (!isLoopbackCodeRun(req)) {
        return res.status(403).json({ error: "Ввод разрешён только с локального компьютера." });
    }
    const session = codeSessions.get(req.params.id);
    if (!session) return res.status(404).json({ error: "Сессия запуска не найдена или уже завершена." });
    const line = req.body?.line;
    if (typeof line !== "string" || line.length > MAX_CODE_INPUT || /[\r\n]/.test(line)) {
        return res.status(400).json({ error: `Введи одну строку длиной не более ${MAX_CODE_INPUT} символов.` });
    }
    if (session.done || !session.child?.stdin.writable) {
        return res.status(409).json({ error: "Программа уже завершила работу или сейчас не принимает ввод." });
    }

    try {
        await new Promise((resolve, reject) => {
            session.child.stdin.write(`${line}\n`, (error) => error ? reject(error) : resolve());
        });
        session.recordActivity?.();
        res.status(202).json({ accepted: true });
    } catch (error) {
        if (session.done || session.child?.stdin.destroyed) {
            return res.status(409).json({ error: "Программа уже завершила работу." });
        }
        console.error("Interactive code input failed:", error.message);
        res.status(500).json({ error: "Не удалось передать ввод программе." });
    }
});

app.delete("/api/code/sessions/:id", async (req, res) => {
    if (!isLoopbackCodeRun(req)) {
        return res.status(403).json({ error: "Остановка разрешена только с локального компьютера." });
    }
    const session = codeSessions.get(req.params.id);
    if (!session) return res.status(204).end();
    if (!session.done) {
        session.cancelled = true;
        session.child?.kill();
        await session.completion;
    }
    res.status(204).end();
});


}
