class Frames extends AudioWorkletProcessor {
  constructor(){super(); this.chunk=new Float32Array(1024);this.n=0}
  process(inputs){
    const channel=inputs[0]?.[0]
    if(channel)for(const x of channel){
      this.chunk[this.n++]=x
      if(this.n===1024){this.port.postMessage(this.chunk);this.n=0}
    }
    return true
  }
}
registerProcessor('frames',Frames)
