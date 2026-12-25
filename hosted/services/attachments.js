import {
    extractAttachmentContent,
    IMAGE_MIME_TYPES,
    isSupportedUploadFile
} from "../file-extractor.js";
const MAX_CHAT_ATTACHMENT_BYTES = 100 * 1024 * 1024;
const MAX_CHAT_ATTACHMENTS = 10;
const MAX_CHAT_IMAGE_BYTES = 4 * 1024 * 1024;
export function parseChatAttachments(input) {
    if (input === undefined) return { attachments: [], error: null };
    if (!Array.isArray(input) || input.length > MAX_CHAT_ATTACHMENTS) {
        return { attachments: [], error: `Можно прикрепить не более ${MAX_CHAT_ATTACHMENTS} файлов.` };
    }

    let totalBytes = 0;
    const attachments = [];
    for (const candidate of input) {
        if (
            !candidate ||
            typeof candidate.name !== "string" ||
            typeof candidate.mimeType !== "string" ||
            typeof candidate.data !== "string"
        ) {
            return { attachments: [], error: "Не удалось прочитать один из прикреплённых файлов." };
        }
        const name = candidate.name.split(/[\\/]/).at(-1).slice(0, 180);
        const mimeType = candidate.mimeType.toLowerCase();
        const extension = name.includes(".") ? name.split(".").at(-1).toLowerCase() : "";
        const isImage = IMAGE_MIME_TYPES.has(mimeType);
        if (!isSupportedUploadFile(name, mimeType)) {
            return { attachments: [], error: `Формат файла «${name}» не поддерживается.` };
        }
        const encodedData = candidate.data.replace(/^data:[^,]*;base64,/i, "");
        if (!/^[\da-z+/]*={0,2}$/i.test(encodedData) || encodedData.length % 4 !== 0) {
            return { attachments: [], error: `Файл «${name}» имеет неверный формат данных.` };
        }
        const size = Buffer.byteLength(encodedData, "base64");
        const maxFileBytes = 100 * 1024 * 1024;
        if (size === 0 || size > maxFileBytes) {
            return { attachments: [], error: `Файл «${name}» пуст или превышает допустимый размер.` };
        }
        totalBytes += size;
        if (totalBytes > MAX_CHAT_ATTACHMENT_BYTES) {
            return { attachments: [], error: "Общий размер вложений превышает 100 МБ." };
        }

        if (isImage) {
            const data = Buffer.from(encodedData, "base64");
            const signatureValid = mimeType === "image/png"
                ? data.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))
                : mimeType === "image/jpeg"
                    ? data[0] === 255 && data[1] === 216 && data[2] === 255
                    : mimeType === "image/gif"
                        ? data.subarray(0, 3).toString("ascii") === "GIF"
                        : data.subarray(0, 4).toString("ascii") === "RIFF" && data.subarray(8, 12).toString("ascii") === "WEBP";
            if (!signatureValid) return { attachments: [], error: `Содержимое файла «${name}» не совпадает с форматом изображения.` };
            let previewData;
            if (candidate.previewData !== undefined) {
                const previewMimeType = candidate.previewMimeType;
                const previewEncoded = candidate.previewData;
                if (
                    !["image/jpeg", "image/png", "image/webp"].includes(previewMimeType) ||
                    typeof previewEncoded !== "string" ||
                    !/^[\da-z+/]*={0,2}$/i.test(previewEncoded) ||
                    previewEncoded.length % 4 !== 0
                ) {
                    return { attachments: [], error: `Миниатюра файла «${name}» имеет неверный формат.` };
                }
                const previewBytes = Buffer.from(previewEncoded, "base64");
                const previewSignatureValid = previewMimeType === "image/jpeg"
                    ? previewBytes[0] === 255 && previewBytes[1] === 216 && previewBytes[2] === 255
                    : previewMimeType === "image/png"
                        ? previewBytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))
                        : previewBytes.subarray(0, 4).toString("ascii") === "RIFF" && previewBytes.subarray(8, 12).toString("ascii") === "WEBP";
                if (!previewBytes.length || previewBytes.length > MAX_CHAT_IMAGE_BYTES || !previewSignatureValid) {
                    return { attachments: [], error: `Миниатюра файла «${name}» повреждена или слишком велика.` };
                }
                previewData = `data:${previewMimeType};base64,${previewEncoded}`;
            } else {
                previewData = `data:${mimeType};base64,${encodedData}`;
            }
            attachments.push({ name, kind: "image", mimeType, data: encodedData, size, ...(previewData ? { previewData } : {}) });
            continue;
        }

        const data = Buffer.from(encodedData, "base64");
        const extracted = extractAttachmentContent(name, mimeType, data);
        if (extracted.error) {
            return { attachments: [], error: extracted.error };
        }
        attachments.push({
            name,
            kind: extracted.kind,
            language: extracted.language || extension || "text",
            text: extracted.text,
            ...(extracted.summary ? { summary: extracted.summary } : {}),
            ...(extracted.rawData ? { rawData: extracted.rawData } : {}),
            size
        });
    }
    return { attachments, error: null };
}

