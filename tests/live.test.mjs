import test from "node:test";
import assert from "node:assert/strict";
import worker from "../live-worker.mjs";

test("Live Worker restricts origin, quota, token lifetime and returned fields",async t=>{
    const env={GEMINI_API_KEY:"fixture",LIMIT:{limit:async()=>({success:true})}};
    const issue=(config=env,Origin="https://prakash-dehuri.github.io")=>worker.fetch(
        new Request("https://example.org/live",{method:"POST",headers:{
            Origin,"Content-Type":"application/json","CF-Connecting-IP":"192.0.2.1"
        }}),config);
    const upstream=t.mock.method(globalThis,"fetch",async(url,options)=>{
        assert.equal(url,"https://generativelanguage.googleapis.com/v1beta/auth_tokens");
        const body=JSON.parse(options.body);
        assert.equal(body.uses,1);
        assert.ok(Date.parse(body.newSessionExpireTime)<=Date.now()+60000);
        assert.ok(Date.parse(body.expireTime)<=Date.now()+600000);
        assert.deepEqual(body.bidiGenerateContentSetup.generationConfig.responseModalities,["AUDIO"]);
        return Response.json({name:"auth_tokens/short",private:"fixture"});
    });
    assert.equal((await issue(env,"https://example.com")).status,403);
    assert.equal((await issue({})).status,503);
    assert.equal((await issue({...env,LIMIT:{limit:async()=>({success:false})}})).status,429);
    assert.equal(upstream.mock.callCount(),0);
    const response=await issue();
    assert.equal(response.status,200);
    assert.equal(response.headers.get("Cache-Control"),"no-store");
    const body=await response.json();
    assert.equal(body.name,"auth_tokens/short");
    assert.ok(!JSON.stringify(body).includes("fixture"));
});
