/* Plays queued 24 kHz Float32 PCM. "interrupt" clears the queue (visitor talked over). */
class ATVPlayback extends AudioWorkletProcessor {
  constructor() {
    super();
    this.q = [];
    this.off = 0;
    this.tick = 0;
    this.port.onmessage = (e) => {
      if (e.data === 'interrupt') { this.q = []; this.off = 0; }
      else if (e.data instanceof Float32Array) this.q.push(e.data);
    };
  }
  process(inputs, outputs) {
    const out = outputs[0][0];
    let i = 0, s = 0;
    while (i < out.length && this.q.length) {
      const b = this.q[0];
      const n = Math.min(out.length - i, b.length - this.off);
      for (let k = 0; k < n; k++) { const v = b[this.off++]; out[i++] = v; s += v * v; }
      if (this.off >= b.length) { this.q.shift(); this.off = 0; }
    }
    while (i < out.length) out[i++] = 0;
    if (++this.tick % 8 === 0) this.port.postMessage({ level: Math.sqrt(s / out.length), playing: this.q.length > 0 });
    return true;
  }
}
registerProcessor('atv-playback', ATVPlayback);
