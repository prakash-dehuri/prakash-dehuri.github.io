import test from "node:test";
import assert from "node:assert/strict";
import worker from "../worker.mjs";

const origin = "https://prakash-dehuri.github.io";
const payload = {locale:"bn-IN",text:"হ্যালো",history:[["Hello","Hi"]]};
function send(data=payload, env={}, from=origin) {
    const body = JSON.stringify(data);
    return worker.fetch(new Request("https://example.org/chat",{method:"POST",body,headers:{
        Origin:from,"Content-Type":"application/json","Content-Length":String(Buffer.byteLength(body)),
        "CF-Connecting-IP":"192.0.2.1"
    }}),{LIMIT:{limit:async()=>({success:true})},MODEL:"test",AI:{run:()=>({response:"Hello"})},...env});
}
test("Worker gates requests before inference",async()=>{
    assert.equal((await send(payload,{},"https://example.org")).status,403);
    assert.equal((await send({...payload,history:[{}]})).status,400);
    assert.equal((await send({...payload,text:"a".repeat(601)})).status,400);
    assert.equal((await send({...payload,text:"a".repeat(25000)})).status,413);
    assert.equal((await send(payload,{LIMIT:{limit:()=>({success:false})}})).status,429);
    assert.equal((await send(payload,{AI:null})).status,503);
});
test("Worker sends bounded context and returns only text",async()=>{
    let input;
    const response = await send(payload,{AI:{run:(_,data)=>{input=data;return {response:"হ্যালো",internal:1};}}});
    assert.match(input.messages[0].content,/bn-IN/);
    assert.equal(input.messages[2].content,"Hi");
    assert.deepEqual(await response.json(),{reply:"হ্যালো"});
    const failed = await send(payload,{AI:{run(){throw Error("private");}}});
    assert.equal(failed.status,503);
    assert.deepEqual(await failed.json(),{});
});
