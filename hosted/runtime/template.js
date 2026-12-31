import {brand} from "./brand.js";
function buildVerificationEmailHtml({ title, subtitle, code }) {
    return `<!doctype html>
<html lang="ru">
<head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1.0"></head>
<body style="margin:0;padding:0;background-color:#0b0d0c;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif;color:#f2f5f2;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#0b0d0c;padding:32px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:520px;background-color:#131714;border:1px solid #252c27;border-radius:20px;overflow:hidden;">
          <tr>
            <td style="padding:28px 32px 20px;border-bottom:1px solid #202622;">
              <table role="presentation" cellspacing="0" cellpadding="0">
                <tr>
                  <td style="width:34px;height:34px;border-radius:10px;background-color:#1d241f;border:1px solid #2d3830;text-align:center;vertical-align:middle;font-size:18px;color:#ffffff;font-weight:700;">✦</td>
                  <td style="padding-left:12px;font-size:17px;font-weight:700;letter-spacing:-0.02em;color:#ffffff;">${brand.name}</td>
                </tr>
              </table>
            </td>
          </tr>
          <tr>
            <td style="padding:28px 32px 30px;">
              <h1 style="margin:0 0 10px;font-size:21px;line-height:1.3;font-weight:700;color:#ffffff;">${title}</h1>
              <p style="margin:0 0 24px;font-size:14.5px;line-height:1.55;color:#a8b3aa;">${subtitle}</p>
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
                <tr>
                  <td align="center" style="background-color:#0e110f;border:1px solid #2f3b32;border-radius:14px;padding:20px 16px;">
                    <div style="font-size:11px;text-transform:uppercase;letter-spacing:0.12em;color:#7f8c82;margin-bottom:8px;">Код подтверждения</div>
                    <div style="font-family:'SFMono-Regular',Consolas,'Liberation Mono',Menlo,monospace;font-size:34px;font-weight:700;letter-spacing:10px;color:#b8ff57;padding-left:10px;">${code}</div>
                  </td>
                </tr>
              </table>
              <p style="margin:22px 0 0;font-size:13px;line-height:1.55;color:#828e85;">
                Код действителен <strong style="color:#d6ded8;">10 минут</strong>. Никому не передавайте его. Если вы не запрашивали это действие, просто проигнорируйте письмо.
              </p>
            </td>
          </tr>
          <tr>
            <td style="padding:16px 32px;background-color:#0f1210;border-top:1px solid #1e2420;font-size:12px;color:#68736a;">
              Автоматическое уведомление от ${brand.name} · Отвечать на это письмо не нужно
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

export function message({ to, code, purpose }) {
    const purposeMeta = {
        login: {
            subject: "Код входа в Forma",
            title: "Подтвердите вход",
            subtitle: "Введите код в окне входа. Никому его не сообщайте."
        },
        register: {
            subject: `Подтверждение регистрации в ${brand.name}`,
            title: `Добро пожаловать в ${brand.name}`,
            subtitle: "Чтобы завершить создание аккаунта, введите этот 6-значный код подтверждения в окне регистрации:"
        },
        change_email: {
            subject: `Подтверждение смены почты в ${brand.name}`,
            title: "Подтвердите новую почту",
            subtitle: `Вы запросили привязку этого адреса к своему аккаунту ${brand.name}. Введите код ниже:`
        },
        change_password: {
            subject: `Подтверждение смены пароля в ${brand.name}`,
            title: "Код для смены пароля",
            subtitle: `Для завершения смены пароля в вашем аккаунте ${brand.name} введите этот код подтверждения:`
        }
    };
    const meta = purposeMeta[purpose] || {
        subject: `Код подтверждения ${brand.name}`,
        title: "Код подтверждения",
        subtitle: `Используйте этот 6-значный код для подтверждения действия в ${brand.name}:`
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
