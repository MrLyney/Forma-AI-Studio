import {readFileSync} from "node:fs";
import vm from "node:vm";
import assert from "node:assert/strict";
const source=readFileSync("public/scripts/accounts.js","utf8");
const html=readFileSync("views/index.html","utf8");
let focused;
function element(){
    return {children:[],value:"",classList:{toggle(){}},append(...nodes){this.children.push(...nodes)},
        replaceChildren(){this.children=[]},focus(){focused=this},showModal(){this.open=true},close(){this.open=false},
        addEventListener(){},setAttribute(){},closest(){return this.label??=element()},querySelector(){return element()},
        reset(){for(const field of Object.values(this.elements))field.value=""}};
}
const nodes=new Map([...html.matchAll(/ id="([^"]+)"/g)].map(m=>[m[1],element()]));
const byId=id=>{assert(nodes.has(id),id);return nodes.get(id)};
for(const name of ["loginForm","registerForm","loginCodeForm"])byId(name).elements={email:element(),password:element(),verificationCode:element()};
const storage=new Map();
let accounts=[];
const context=vm.createContext({document:{getElementById:byId,createElement:element,querySelector:element,querySelectorAll:()=>[],addEventListener(){},documentElement:{lang:"ru"}},
    window:{addEventListener(){}},localStorage:{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v)},clearTimeout,setTimeout:()=>0,
    accountRequest:async()=>({accounts}),clearErrors(){}});
const run=s=>vm.runInContext(s,context);
run(source.slice(0,source.indexOf("let resolveAccountReady"))+source.slice(source.indexOf("const switchDialog"),source.indexOf("function showAuth("))+source.slice(source.indexOf("function showAuth("),source.indexOf("\n}",source.indexOf("function showAuth("))+2));
run('saveNames([{id:"abc",username:"Lee",email:"lee@example.org",password:"not-saved"}])');
assert(![...storage.values()].join("").includes("not-saved"));
accounts=[{id:"abc",username:"Lee",current:true}];
await run("openSwitchDialog()");
accounts=[];
await run("openSwitchDialog()");
await byId("switchList").children[0].children[0].onclick();
const {email,password}=byId("loginForm").elements;
assert.equal(email.value,"lee@example.org");
assert.equal(email.readOnly,true);
assert.equal(focused,password);
password.value="temporary";
run('promptLoginCode({email:"lee@example.org",canResend:true})');
assert.equal(password.value,"");
assert.equal(byId("resendLogin").disabled,true);
byId("loginBack").onclick();
assert.equal(email.value,"lee@example.org");
assert.equal(focused,password);
byId("addAccount").onclick();
assert.equal(email.value,"");
assert.equal(email.readOnly,false);
assert.equal(email.label.hidden,false);
console.log("PASS saved email across roster refresh, sign-out, back, password clearing and clean add-account");
