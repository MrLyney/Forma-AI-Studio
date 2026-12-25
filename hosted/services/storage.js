import {randomUUID} from "node:crypto";
import {readFile,writeFile,mkdir,rename} from "node:fs/promises";
import {dirname,join} from "node:path";
const USER_ID_PATTERN = /^(?:guest-)?[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export function createStorage(DATA_DIRECTORY) {
const UPLOADS_DIRECTORY = join(DATA_DIRECTORY, "uploads");
const queues = new Map();
async function persistUploadedImages(attachments) {
    const urls = new Map();
    for (const attachment of attachments) {
        if (attachment.kind !== "image" || !attachment.data) continue;
        await mkdir(UPLOADS_DIRECTORY, { recursive: true });
        const mime = String(attachment.mimeType || "").toLowerCase();
        const ext = mime.includes("png") ? "png" : mime.includes("webp") ? "webp" : mime.includes("gif") ? "gif" : "jpg";
        const filename = `${randomUUID()}.${ext}`;
        await writeFile(join(UPLOADS_DIRECTORY, filename), Buffer.from(attachment.data, "base64"));
        urls.set(attachment, `/uploads/${filename}`);
    }
    return urls;
}

async function loadChats(userId) {
    try {
        const content = await readFile(chatHistoryFile(userId), "utf8");
        const chats = JSON.parse(content.replace(/^\uFEFF/, ""));
        return Array.isArray(chats) ? chats : [];
    } catch (error) {
        if (error.code === "ENOENT") return [];
        throw error;
    }
}

function chatHistoryFile(userId) {
    const safeId = String(userId || "");
    if (!USER_ID_PATTERN.test(safeId)) {
        throw new Error("Invalid user identifier");
    }
    const directory = safeId.startsWith("guest-") ? "guests" : "accounts";
    return join(DATA_DIRECTORY, directory, safeId, "chats.json");
}

async function writeChats(userId, chats) {
    const chatsFile = chatHistoryFile(userId);
    await mkdir(dirname(chatsFile), { recursive: true });
    const temporaryFile = `${chatsFile}.tmp`;
    await writeFile(temporaryFile, JSON.stringify(chats, null, 2), "utf8");
    await rename(temporaryFile, chatsFile);
}


function updateChats(userId, update) {
    const previous=queues.get(userId) || Promise.resolve();
    const operation=previous.then(async()=>{
        const chats=await loadChats(userId);
        const result=await update(chats);
        await writeChats(userId,chats);
        return result;
    });
    const pending=operation.catch(()=>{}).finally(()=>{
        if(queues.get(userId)===pending) queues.delete(userId);
    });
    queues.set(userId,pending);
    return operation;
}
async function readChats(userId) {
    await queues.get(userId);
    return loadChats(userId);
}
return {loadChats:readChats,writeChats,updateChats,persistUploadedImages};
}
