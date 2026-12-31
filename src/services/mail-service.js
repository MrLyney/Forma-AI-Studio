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

async function sendSmtpViaTls({ host, port, user, pass, from, to, subject, text, html }) {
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
        const boundary = `forma_alt_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
        const payload = [
            `From: Forma AI Studio <${from}>`,
            `To: <${to}>`,
            `Subject: ${safeSubject}`,
            `MIME-Version: 1.0`,
            `Content-Type: multipart/alternative; boundary="${boundary}"`,
            ``,
            `--${boundary}`,
            `Content-Type: text/plain; charset=UTF-8`,
            `Content-Transfer-Encoding: base64`,
            ``,
            Buffer.from(text, "utf8").toString("base64").replace(/(.{76})/g, "$1\r\n"),
            ``,
            `--${boundary}`,
            `Content-Type: text/html; charset=UTF-8`,
            `Content-Transfer-Encoding: base64`,
            ``,
            Buffer.from(html, "utf8").toString("base64").replace(/(.{76})/g, "$1\r\n"),
            ``,
            `--${boundary}--`,
            `.`
        ].join("\r\n");

        await sendCmd(payload, [250]);
        await sendCmd("QUIT", [221, 250]).catch(() => {});
    } finally {
        socket.destroy();
    }
}

function buildVerificationEmailHtml({ title, subtitle, code }) {
    return `<!doctype html>
<html lang="ru">
<head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1.0"></head>
<body style="margin:0;padding:32px 20px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif;color:#111827;line-height:1.6;">
  <div style="max-width:480px;margin:0 auto;">
    <p style="margin:0 0 24px;font-size:13px;font-weight:700;letter-spacing:0.06em;text-transform:uppercase;color:#6b7280;">Forma AI Studio</p>
    <h1 style="margin:0 0 12px;font-size:22px;line-height:1.3;font-weight:700;color:#111827;">${title}</h1>
    <p style="margin:0 0 24px;font-size:15px;color:#374151;">${subtitle}</p>
    <p style="margin:0 0 6px;font-size:12px;font-weight:600;text-transform:uppercase;letter-spacing:0.06em;color:#6b7280;">Ваш код подтверждения</p>
    <p style="margin:0 0 24px;font-family:'SFMono-Regular',Consolas,'Liberation Mono',Menlo,monospace;font-size:32px;font-weight:700;color:#111827;letter-spacing:2px;">${code}</p>
    <p style="margin:0;font-size:13px;color:#6b7280;">Код действителен 10 минут. Если вы не запрашивали это действие, просто проигнорируйте письмо.</p>
  </div>
</body>
</html>`;
}

export async function sendVerificationEmail({ to, code, purpose }) {
    const purposeMeta = {
        login: {
            subject: `${code} — код входа в Forma AI Studio`,
            title: "Подтвердите вход",
            subtitle: "Введите этот код подтверждения в окне входа. Никому его не сообщайте."
        },
        register: {
            subject: `${code} — код подтверждения регистрации в Forma AI Studio`,
            title: "Подтвердите регистрацию",
            subtitle: "Чтобы завершить создание аккаунта, введите этот код подтверждения:"
        },
        change_email: {
            subject: `${code} — код подтверждения смены почты в Forma AI Studio`,
            title: "Подтвердите новую почту",
            subtitle: "Чтобы привязать этот адрес к аккаунту Forma AI Studio, введите этот код подтверждения:"
        },
        change_password: {
            subject: `${code} — код подтверждения смены пароля в Forma AI Studio`,
            title: "Подтвердите смену пароля",
            subtitle: "Чтобы завершить смену пароля в аккаунте Forma AI Studio, введите этот код подтверждения:"
        }
    };
    const meta = purposeMeta[purpose] || {
        subject: `${code} — код подтверждения Forma AI Studio`,
        title: "Код подтверждения",
        subtitle: "Введите этот код подтверждения:"
    };
    const text = `${meta.title}\n\nВаш код подтверждения: ${code}\n\nКод действителен 10 минут. Если вы не запрашивали это действие, просто проигнорируйте письмо.`;
    const html = buildVerificationEmailHtml({ title: meta.title, subtitle: meta.subtitle, code });

    if (!isSmtpConfigured()) {
        console.log(`[FORMA MAIL] (${purpose}) Код подтверждения для ${to}: ${code}`);
        return { delivered: true, mode: "local", devCode: code };
    }

    const host = process.env.SMTP_HOST;
    const port = Number(process.env.SMTP_PORT) || 587;
    const user = process.env.SMTP_USER;
    const pass = process.env.SMTP_PASS;
    const from = process.env.SMTP_FROM || user;
    await sendSmtpViaTls({ host, port, user, pass, from, to, subject: meta.subject, text, html });
    return { delivered: true, mode: "smtp" };
}
