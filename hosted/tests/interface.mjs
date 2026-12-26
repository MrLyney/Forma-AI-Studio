import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {runInNewContext} from "node:vm";
import {interfaceAI} from "../services/interface-ai.js";
import {collectLabels} from "../services/ui-catalog.js";
import {loadVisualContext,wantsPreviousImage} from "../services/vision-context.js";
import {readStoredImage} from "../services/vision-context.js";
const src=readFileSync("public/scripts/gemini-client.js","utf8");
const slice=(a,b)=>src.slice(src.indexOf(a),src.indexOf(b,src.indexOf(a)+a.length));
const question="Поздравь сестру с днём рождения";
const labels=await interfaceAI({question,answer:"С днём рождения!",lang:"ru"},async opts=>{
    assert.equal(JSON.parse(opts.contents).question,question);
    return {text:JSON.stringify(["Добавь эмодзи","Добавь эмодзи","<img onerror=alert(1)>","Поздравь одним предложением"])};
});
assert.deepEqual(labels,["Добавь эмодзи","Поздравь одним предложением"]);
const catalog=collectLabels('<button>Загрузить эскиз</button>',"public");
assert(catalog.includes("Загрузить эскиз"));
assert(catalog.includes("Оконный режим"));
assert.deepEqual(await interfaceAI({task:"translate",labels:["Загрузить эскиз"],lang:"en"},async()=>({text:'["Upload sketch"]'})),["Upload sketch"]);
const msg={text:"A",activeVariant:0,variants:[{text:"A"},{text:"B"},{text:"C"}]};
let shown="A",save,requests=[];
const activeId="chat";
const context={activeId,currentChat:()=>({id:activeId,messages:[msg]}),isChatGenerating:()=>false,stopSpeechSynthesis(){},
    messages:{querySelector:()=>({replaceWith(){}})},renderMessage:(_,text)=>shown=text,cacheChats(){},showToast(){},
    api:async(_,opts)=>{requests.push(JSON.parse(opts.body).variantIndex);return new Promise(resolve=>save=resolve)}};
runInNewContext(slice("const variantWrites","async function regenerateResponse"),context);
context.switchMessageVariant(activeId,0,1);
assert.equal(shown,"B");
context.switchMessageVariant(activeId,0,2);
assert.equal(shown,"C");
await new Promise(r=>setImmediate(r));
assert.deepEqual(requests,[2]);
save();
await new Promise(r=>setImmediate(r));
const storage={readImage:file=>readStoredImage({get:async path=>{
    assert.equal(path,"images/user/00000000-0000-4000-8000-000000000000");
    return {httpMetadata:{contentType:"image/jpeg"},size:3,arrayBuffer:async()=>new Uint8Array([255,216,255]).buffer};
}},"user",file)};
const image={url:"/uploads/00000000-0000-4000-8000-000000000000",kind:"image",name:"file.jfif"};
const restored=await loadVisualContext({text:"А в ней есть мораль?",files:[],history:[{role:"user",attachments:[image]}],read:storage.readImage});
assert.equal(restored[0].data,"/9j/");
assert(!wantsPreviousImage("Когда будет дождь?"));
assert.equal(await storage.readImage({url:"/uploads/../other"}),null);
const imageCheck=runInNewContext(slice("function safeGeneratedImageUrl","function collectMessageGalleryImages")+"\nsafeGeneratedImageUrl");
assert.equal(imageCheck(image.url),image.url);
assert.equal(imageCheck("/uploads/../other"),"");
const viewer={viewerImage:{},viewerCode:{querySelector:()=>viewer.node,style:{}},node:{},viewerCodePanel:{},viewerImageViewport:{},viewerTitle:{},
    viewerZoomLabel:{},viewerImageZoomControls:{},attachmentImageZoom:1,stopAttachmentViewerMedia(){},safeExternalUrl:()=>"",safeDataImageUrl:()=>"",
    safeGeneratedImageUrl:imageCheck,attachmentViewer:{showModal(){this.open=true;}},setAttachmentImageZoom(){}};
runInNewContext(slice("function openAttachmentViewer","function openMessageAttachmentPreview"),viewer);
viewer.openAttachmentViewer(image);
assert.equal(viewer.viewerImage.src,image.url);
viewer.openAttachmentViewer({name:"snippet.js",kind:"code",text:"const x = '<b>'"});
assert.equal(viewer.node.textContent,"const x = '<b>'");
assert.equal(viewer.viewerCodePanel.hidden,false);
console.log("PASS contextual actions, UI labels, rapid switching, owner-scoped image recall and previews");
