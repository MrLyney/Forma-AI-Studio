import {brand} from "./brand.js";
function buildVerificationEmailHtml({ title, subtitle, code }) {
    return `<!doctype html>
<html lang="ru">
<head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1.0"></head>
<body style="margin:0;padding:32px 20px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif;color:#111827;line-height:1.6;">
  <div style="max-width:480px;margin:0 auto;">
    <p style="margin:0 0 24px;font-size:13px;font-weight:700;letter-spacing:0.06em;text-transform:uppercase;color:#6b7280;">${brand.name}</p>
    <h1 style="margin:0 0 12px;font-size:22px;line-height:1.3;font-weight:700;color:#111827;">${title}</h1>
    <p style="margin:0 0 24px;font-size:15px;color:#374151;">${subtitle}</p>
    <p style="margin:0 0 6px;font-size:12px;font-weight:600;text-transform:uppercase;letter-spacing:0.06em;color:#6b7280;">Ваш код подтверждения</p>
    <p style="margin:0 0 24px;font-family:'SFMono-Regular',Consolas,'Liberation Mono',Menlo,monospace;font-size:32px;font-weight:700;color:#111827;letter-spacing:2px;">${code}</p>
    <p style="margin:0;font-size:13px;color:#6b7280;">Код действителен 10 минут. Если вы не запрашивали это действие, просто проигнорируйте письмо.</p>
  </div>
</body>
</html>`;
}

export function message({ to, code, purpose }) {
    const purposeMeta = {
        login: {
            subject: `${code} — код входа в ${brand.name}`,
            title: "Подтвердите вход",
            subtitle: "Введите этот код подтверждения в окне входа. Никому его не сообщайте."
        },
        register: {
            subject: `${code} — код подтверждения регистрации в ${brand.name}`,
            title: "Подтвердите регистрацию",
            subtitle: "Чтобы завершить создание аккаунта, введите этот код подтверждения:"
        },
        change_email: {
            subject: `${code} — код подтверждения смены почты в ${brand.name}`,
            title: "Подтвердите новую почту",
            subtitle: `Чтобы привязать этот адрес к аккаунту ${brand.name}, введите этот код подтверждения:`
        },
        change_password: {
            subject: `${code} — код подтверждения смены пароля в ${brand.name}`,
            title: "Подтвердите смену пароля",
            subtitle: `Чтобы завершить смену пароля в аккаунте ${brand.name}, введите этот код подтверждения:`
        }
    };
    const meta = purposeMeta[purpose] || {
        subject: `${code} — код подтверждения ${brand.name}`,
        title: "Код подтверждения",
        subtitle: "Введите этот код подтверждения:"
    };
    const text = `${meta.title}\n\nВаш код подтверждения: ${code}\n\nКод действителен 10 минут. Если вы не запрашивали это действие, просто проигнорируйте письмо.`;
    const html = buildVerificationEmailHtml({ title: meta.title, subtitle: meta.subtitle, code });

    return {subject:meta.subject,html,text};
}
export function format({from,to,subject,text,html}) {
        const safeSubject = `=?UTF-8?B?${Buffer.from(subject, "utf8").toString("base64")}?=`;
        const boundary = `forma_alt_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
        const payload = [
            `From: ${brand.name} <${from}>`,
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

return payload;
}
