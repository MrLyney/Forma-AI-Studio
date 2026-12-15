import net from "node:net";
import tls from "node:tls";

/**
 * Lightweight zero-dependency SMTP client for sending verification codes.
 * Falls back to local console logging when SMTP_HOST is not configured.
 */
export function isSmtpConfigured() {
    return Boolean(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS);
}

function createSmtpLineReader(socket) {
    let buffer = "";
    const waiters = [];
    const lines = [];

    socket.on("data", (chunk) => {
        buffer += chunk.toString("utf8");
        let idx;
        while ((idx = buffer.indexOf("\r\n")) !== -1) {
            const line = buffer.slice(0, idx);
            buffer = buffer.slice(idx + 2);
            if (waiters.length) {
                waiters.shift()(line);
            } else {
                lines.push(line);
            }
        }
    });

    const nextLine = () => {
        if (lines.length) return Promise.resolve(lines.shift());
        return new Promise((resolve, reject) => {
            const onErr = (err) => reject(err);
            socket.once("error", onErr);
            waiters.push((line) => {
                socket.off("error", onErr);
                resolve(line);
            });
        });
    };

    return async function readResponse() {
        const collected = [];
        while (true) {
            const line = await nextLine();
            collected.push(line);
            if (/^\d{3} /.test(line)) {
                return { code: Number(line.slice(0, 3)), text: collected.join("\n") };
            }
        }
    };
}

async function sendSmtpViaTls({ host, port, user, pass, from, to, subject, text }) {
    const useImplicitTls = port === 465;
    let socket = useImplicitTls
        ? tls.connect({ host, port, servername: host })
        : net.connect({ host, port });

    await new Promise((resolve, reject) => {
        socket.once(useImplicitTls ? "secureConnect" : "connect", resolve);
        socket.once("error", reject);
        setTimeout(() => reject(new Error("SMTP connection timeout")), 10_000).unref?.();
    });

    let readResponse = createSmtpLineReader(socket);
    const sendCmd = async (cmd, expectedCodes) => {
        if (cmd !== null) socket.write(`${cmd}\r\n`);
        const res = await readResponse();
        if (!expectedCodes.includes(res.code)) {
            throw new Error(`SMTP error ${res.code}: ${res.text}`);
        }
        return res;
    };

    try {
        await sendCmd(null, [220]);
        await sendCmd(`EHLO forma-ai.local`, [250]);

        if (!useImplicitTls) {
            await sendCmd("STARTTLS", [220]);
            socket = tls.connect({ socket, servername: host });
            await new Promise((resolve, reject) => {
                socket.once("secureConnect", resolve);
                socket.once("error", reject);
            });
            readResponse = createSmtpLineReader(socket);
            await sendCmd(`EHLO forma-ai.local`, [250]);
        }

        await sendCmd("AUTH LOGIN", [334]);
        await sendCmd(Buffer.from(user, "utf8").toString("base64"), [334]);
        await sendCmd(Buffer.from(pass, "utf8").toString("base64"), [235]);
        await sendCmd(`MAIL FROM:<${from}>`, [250]);
        await sendCmd(`RCPT TO:<${to}>`, [250, 251]);
        await sendCmd("DATA", [354]);

        const safeSubject = `=?UTF-8?B?${Buffer.from(subject, "utf8").toString("base64")}?=`;
        const payload = [
            `From: Forma AI Studio <${from}>`,
            `To: <${to}>`,
            `Subject: ${safeSubject}`,
            `MIME-Version: 1.0`,
            `Content-Type: text/plain; charset=UTF-8`,
            ``,
            text.replace(/\r?\n\./g, "\r\n.."),
            `.`
        ].join("\r\n");

        await sendCmd(payload, [250]);
        await sendCmd("QUIT", [221, 250]).catch(() => {});
    } finally {
        socket.destroy();
    }
}

export async function sendVerificationEmail({ to, code, purpose }) {
    const purposeTitles = {
        register: "Подтверждение регистрации в Forma AI Studio",
        change_email: "Подтверждение смены почты в Forma AI Studio",
        change_password: "Подтверждение смены пароля в Forma AI Studio"
    };
    const subject = purposeTitles[purpose] || "Код подтверждения Forma AI Studio";
    const text = `Ваш код подтверждения: ${code}\n\nКод действителен 10 минут. Если вы не запрашивали это действие, просто проигнорируйте письмо.`;

    if (!isSmtpConfigured()) {
        console.log(`[FORMA MAIL] (${purpose}) Код подтверждения для ${to}: ${code}`);
        return { delivered: true, mode: "local", devCode: code };
    }

    const host = process.env.SMTP_HOST;
    const port = Number(process.env.SMTP_PORT) || 587;
    const user = process.env.SMTP_USER;
    const pass = process.env.SMTP_PASS;
    const from = process.env.SMTP_FROM || user;
    await sendSmtpViaTls({ host, port, user, pass, from, to, subject, text });
    return { delivered: true, mode: "smtp" };
}
