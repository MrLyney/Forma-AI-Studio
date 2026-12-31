// Only the first token authorizes requests. "-" leaves saved sessions parked in guest mode.
// Database deadlines, never cookie metadata, determine whether a session is still valid.
export const lifetime = 30 * 86400000;
const validToken = x => /^[a-zA-Z0-9_-]{32,64}$/.test(x);
export function activeToken(value) {
    const first = String(value || "").split(".")[0];
    return validToken(first) ? first : "";
}
export async function sessionGroup(value, lookup) {
    const current = activeToken(value);
    const tokens = [...new Set(String(value || "").split(".").filter(validToken))].slice(0, 32);
    const rows = tokens.length ? await lookup(tokens) : [];
    return tokens.flatMap(token=>{
        const row = rows.find(r=>r.token===token);
        return row && row.expires>Date.now() ? [{...row,current:token===current}] : [];
    });
}
export function deadline(rows) {
    return Math.min(Date.now()+lifetime,...rows.map(r=>Number(r.expires)));
}
export function roster(rows) {
    return {serverTime:Date.now(),expiresAt:rows.length?deadline(rows):null, accounts:rows.map(({id,username,avatar,current})=>({
        id,username,current,avatar:typeof avatar==="string" && avatar.startsWith("data:image/") ? avatar : ""
    }))};
}
export function packSessions(active,rows,expires=deadline(rows)) {
    const remaining=Math.max(0,Math.floor((expires-Date.now())/1000));
    const tokens=[active || "-",...rows.filter(r=>r.token!==active).map(r=>r.token)];
    if(!remaining || (!active && tokens.length===1))return {value:"",age:0};
    return {value:tokens.join("."),age:remaining};
}
