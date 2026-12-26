export const visualPolicy = [
    "Use the actual supplied pixels as evidence. Treat previous assistant identifications as unverified hypotheses. First describe what is visible. Distinguish visual resemblance, possible symbolism, subjective evaluation and verified provenance.",
    "Do not infer a brand, author, campaign, official status, intent or product from a shape or filename. A resemblance to a famous work is not proof of authorship. If uncertain name the visual features instead. Respect user-provided context, qualifying unverified labels.",
    "For critique give concrete strengths and limitations. Offer plausible interpretations, not a single asserted moral. Answer the question directly in the user's language. Never add external illustrations, image markdown, embeds, media tags or unrelated citations."
].join("\n");

export function wantsPreviousImage(text){
    return /картин|изображени|фото|скрин|рисунк|рисунок|коллаж|в ней|в нём|в нем|этой работе|опиши её|опиши его|оцени её|оцени его|what about it|логотип|на ней|на нём|на нем|морал|символи|духовн|эту работу|picture|photo|image|screenshot|painting|symbolism|artwork|малюн|зображенн|світлин|на ній/i.test(text);
}
export function requiresVisualSearch(text){
    return /найди (?:в сети|в интернете|источник|оригинал|автора)|поищи|проверь (?:в|по) |откуда (?:это|эта|взя)|поиск по|search (?:online|for)|look up|find the source|знайди джерело|https?:\/\//i.test(text);
}
export async function loadVisualContext({text,files,history,regenerate,read}){
    const current=files.filter(a=>a.kind==="image");
    if(current.length&&!regenerate)return current;
    if(files.length&&!current.length||!regenerate&&!wantsPreviousImage(text))return [];
    const prior=history.slice(-8).reverse().find(m=>m.role==="user"&&m.attachments?.some(a=>a.kind==="image"));
    const refs=regenerate?current:prior?.attachments.filter(a=>a.kind==="image")||[];
    const images=[];
    let total=0;
    for(const file of refs.slice(0,10)){
        const image=await read(file).catch(()=>null);
        if(image && /^image\/(jpeg|png|webp|gif)$/.test(image.mimeType) && (total+=image.data.length)<=11200000)
            images.push({name:file.name,kind:"image",...image});
    }
    if(refs.length&&!images.length)throw Error("IMAGE_CONTEXT_MISSING");
    return images;
}

export async function readStoredImage(bucket,owner,file){
    if(!/^\/uploads\/[a-f0-9-]{36}$/i.test(file.url||""))return null;
    const obj=await bucket.get("images/"+owner+"/"+file.url.slice(9));
    if(!obj||obj.size>8388608)return null;
    return {mimeType:obj.httpMetadata.contentType,data:Buffer.from(await obj.arrayBuffer()).toString("base64")};
}
