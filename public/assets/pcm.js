// PCM conversion adapted from MYRAA contributors (2026), see MYRAA-LICENSE.txt.
class Capture extends AudioWorkletProcessor {
    buffer = new DataView(new ArrayBuffer(1280));
    offset = 0;
    process([input]) {
        if(input[0]) for(const sample of input[0]){
            const s=Math.min(1,Math.max(-1,sample));
            this.buffer.setInt16(this.offset,s<0?s*32768:s*32767,true);
            this.offset+=2;
            if(this.offset===1280){
                this.port.postMessage(this.buffer.buffer);
                this.offset=0;
            }
        }
        return true;
    }
}
registerProcessor("capture",Capture);
