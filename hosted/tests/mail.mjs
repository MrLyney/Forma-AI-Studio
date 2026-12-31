import assert from "node:assert/strict";
import {build} from "esbuild";
const {outputFiles}=await build({entryPoints:["runtime/template.js"],bundle:true,write:false,platform:"node",format:"esm"});
const {message,format}=await import("data:text/javascript;base64,"+Buffer.from(outputFiles[0].contents).toString("base64"));
for(const purpose of ["register","login","change_email","change_password"]){
    const code="123456";
    const msg=message({purpose,code});
    const mime=format({...msg,from:"from@example.org",to:"to@example.org"});
    const subject=Buffer.from(mime.match(/Subject: =\?UTF-8\?B\?(.+?)\?=/)[1],"base64").toString();
    assert(subject.startsWith(code+" "));
    const parts=mime.split("Content-Transfer-Encoding: base64\r\n\r\n").slice(1).map(x=>Buffer.from(x.split("\r\n--")[0],"base64").toString());
    assert.deepEqual(parts,[msg.text,msg.html]);
    assert(msg.html.includes(">"+code+"<"));
    assert(!msg.html.includes("background:"));
    assert(msg.text.includes(code));
}
console.log("PASS mail subject, plain text and HTML for all four purposes");
