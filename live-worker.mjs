// Dedicated Worker. Bind LIMIT and GEMINI_API_KEY only on the server.
export default {
    async fetch(request,env) {
        const origin="https://prakash-dehuri.github.io";
        const headers={"Access-Control-Allow-Origin":origin,"Access-Control-Allow-Methods":"POST",
            "Access-Control-Allow-Headers":"Content-Type","Cache-Control":"no-store"};
        const result=(status,data={})=>Response.json(data,{status,headers});
        if(request.headers.get("Origin")!==origin || new URL(request.url).pathname!=="/live") return result(403);
        if(request.method==="OPTIONS") return new Response(null,{status:204,headers});
        if(request.method!=="POST" || request.headers.get("Content-Type")!=="application/json") return result(400);
        const ip=request.headers.get("CF-Connecting-IP");
        if(!ip || !env.LIMIT || !env.GEMINI_API_KEY) return result(503);
        try {
            if(!(await env.LIMIT.limit({key:ip})).success) return result(429);
            const setup={
                model:"models/gemini-live-1",generationConfig:{responseModalities:["AUDIO"]},
                inputAudioTranscription:{},outputAudioTranscription:{},
                systemInstruction:{parts:[{text:"You are PRAKASH AI. Answer briefly in the speaker's language, including Bengali, Hindi or English. Prakash Dehuri studies BCA at Midnapore City College. His projects include SkillBridge AI and Hidden Inflation Tracker. Never invent personal details or claim to perform actions."}]}
            };
            const response=await fetch("https://generativelanguage.googleapis.com/v1beta/auth_tokens",{
                method:"POST",headers:{"Content-Type":"application/json","x-goog-api-key":env.GEMINI_API_KEY},
                signal:AbortSignal.timeout(8000),
                body:JSON.stringify({uses:1,bidiGenerateContentSetup:setup,
                    newSessionExpireTime:new Date(Date.now()+60000),expireTime:new Date(Date.now()+600000)})
            });
            if(!response.ok) return result(502);
            const {name}=await response.json();
            if(typeof name!=="string" || !name.startsWith("auth_tokens/")) return result(502);
            return result(200,{name,setup});
        } catch { return result(503); }
    }
};
