// PCM scheduling adapted from MYRAA contributors (2026), see /assets/MYRAA-LICENSE.txt.
export function startLive(url,ui) {
    const abort=new AbortController(), playing=new Set();
    let input,output,stream,node,mic,socket,next=0,timeout,ready=false,retries=0,started=false;
    let question="",answer="";
    function flush(){
        for(const source of playing) {source.onended=null;source.stop();}
        playing.clear();
        next=0;
    }
    function stop(){
        if(abort.signal.aborted) return;
        abort.abort();
        clearTimeout(timeout);
        flush();
        socket?.close();
        mic?.disconnect();
        node?.disconnect();
        node?.port.close();
        stream?.getTracks().forEach(track=>track.stop());
        input?.close();
        output?.close();
    }
    function fail(){
        if(!abort.signal.aborted) {stop();ui.error();}
    }
    async function connect(){
        ready=started=false;
        timeout=setTimeout(fail,14000);
        const token=await fetch(url,{method:"POST",body:"{}",headers:{"Content-Type":"application/json"},
            credentials:"omit",redirect:"error",signal:abort.signal});
        if(!token.ok) throw Error();
        const {name,setup}=await token.json();
        if(abort.signal.aborted) return;
        if(!name?.startsWith("auth_tokens/")) throw Error();
        const ws=socket=new WebSocket("wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContentConstrained?access_token="+encodeURIComponent(name));
        ws.binaryType="arraybuffer";
        ws.onopen=()=>ws.send(JSON.stringify({setup}));
        ws.onclose=()=>{
            if(abort.signal.aborted) return;
            clearTimeout(timeout);
            flush();
            if(!ready || retries++) return fail();
            question=answer="";
            ui.state("Reconnecting");
            connect().catch(fail);
        };
        ws.onmessage=({data})=>{
            if(abort.signal.aborted || socket!==ws) return;
            try {
                const msg=JSON.parse(typeof data==="string"?data:new TextDecoder().decode(data));
                if(msg.error) return fail();
                if(msg.setupComplete){
                    ready=true;
                }
                const c=msg.serverContent;
                if(!c) return;
                if(c.interrupted){
                    flush();
                    ui.state("Interrupted");
                    question=answer="";
                    ui.caption("");
                }
                if(c.inputTranscription?.text){
                    question+=c.inputTranscription.text;
                    ui.caption(question);
                    if(!playing.size) ui.state("Thinking");
                }
                if(c.outputTranscription?.text){
                    answer+=c.outputTranscription.text;
                    ui.caption(answer);
                }
                for(const part of c.modelTurn?.parts||[]){
                    if(!part.inlineData?.mimeType.startsWith("audio/pcm")) continue;
                    const bytes=Uint8Array.from(atob(part.inlineData.data),v=>v.charCodeAt(0));
                    const pcm=new Int16Array(bytes.buffer);
                    const buffer=output.createBuffer(1,pcm.length,24000);
                    const samples=buffer.getChannelData(0);
                    for(let i=0;i<pcm.length;i++) samples[i]=pcm[i]/32768;
                    const source=output.createBufferSource();
                    source.buffer=buffer;
                    source.connect(meter);
                    next=Math.max(output.currentTime+.025,next);
                    source.start(next);
                    next+=buffer.duration;
                    playing.add(source);
                    ui.state("Speaking");
                    source.onended=()=>{
                        playing.delete(source);
                        if(!playing.size && !abort.signal.aborted) ui.state("Listening");
                    };
                }
                if(c.turnComplete){
                    ui.turn(question,answer);
                    question=answer="";
                    ui.caption("");
                    if(!playing.size && !abort.signal.aborted) ui.state("Listening");
                }
            } catch {fail();}
        };
    }
    let meter;
    async function start(){
        input=new AudioContext({sampleRate:16000});
        output=new AudioContext();
        meter=output.createAnalyser();
        meter.fftSize=512;
        meter.connect(output.destination);
        const samples=new Float32Array(512);
        ui.analyse(()=>{
            meter.getFloatTimeDomainData(samples);
            let sum=0;
            for(const s of samples) sum+=s*s;
            return Math.min(1,Math.sqrt(sum/512)*7);
        });
        await Promise.all([input.resume(),output.resume(),input.audioWorklet.addModule("/assets/pcm.js")]);
        if(abort.signal.aborted) return;
        stream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true}});
        if(abort.signal.aborted) {stream.getTracks().forEach(t=>t.stop());return;}
        stream.getTracks().forEach(t=>t.onended=fail);
        node=new AudioWorkletNode(input,"capture",{outputChannelCount:[1]});
        node.onprocessorerror=fail;
        mic=input.createMediaStreamSource(stream);
        // Keep a pull path through the graph. The worklet leaves its output silent.
        mic.connect(node).connect(input.destination);
        node.port.onmessage=({data})=>{
            if(!ready || abort.signal.aborted || socket.readyState!==1 || socket.bufferedAmount>64000) return;
            const audio={data:btoa(String.fromCharCode(...new Uint8Array(data))),mimeType:"audio/pcm;rate=16000"};
            socket.send(JSON.stringify({realtimeInput:{audio}}));
            if(!started){
                started=true;
                clearTimeout(timeout);
                ui.state("Listening");
            }
        };
        await connect();
    }
    start().catch(fail);
    return stop;
}
