import test from "node:test";
import assert from "node:assert/strict";
import {getSharedBrowserEngine,runUniversalSearchPass as lookup} from "../src/utils/web-search.js";

test("Concurrent queries share work only with identical context",async t=>{
    let requests=0;
    t.mock.method(getSharedBrowserEngine(),"searchWebViaPlaywright",async()=>[]);
    t.mock.method(getSharedBrowserEngine(),"openUrl",async()=>null);
    t.mock.method(globalThis,"fetch",async()=>{requests++;throw Error("offline fixture")});
    const prefix="document ".repeat(18);
    const context={originalMessage:"https://developer.mozilla.org/en-US/docs/Web"};
    const [a,b]=await Promise.all([lookup(prefix+"alpha",context),lookup(prefix+"alpha",context)]);
    const count=requests;
    assert.ok(count>0);
    assert.ok(a.sources.length);
    assert.deepEqual(a,b);
    a.sources[0].title="modified";
    assert.notEqual(b.sources[0].title,"modified");
    const cached=await lookup(prefix+"alpha",context);
    assert.equal(cached.fromCache,true);
    assert.equal(requests,count);
    assert.notEqual(cached.sources[0].title,"modified");
    for(const [suffix,overrides] of [["beta",{}],["alpha",{limitPerProvider:2}],["alpha",{searchQueries:["different"]}],["alpha",{useCache:false}]]){
        const before=requests;
        const result=await lookup(prefix+suffix,{...context,...overrides});
        assert.ok(!result.fromCache);
        assert.ok(requests>before);
    }
    const second=await lookup(prefix+"alpha",{originalMessage:"https://www.w3.org/TR/"});
    assert.ok(second.sources.some(s=>s.domain==="w3.org"));
    assert.ok(!second.sources.some(s=>s.domain==="developer.mozilla.org"));
});
