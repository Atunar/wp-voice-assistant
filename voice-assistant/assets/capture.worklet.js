/* Captures mic audio at the device rate, downsamples to 16 kHz mono, and posts
 * ~32 ms Float32 chunks plus an RMS level to the main thread. */
class ATVCapture extends AudioWorkletProcessor {
  constructor() {
    super();
    this.ratio = sampleRate / 16000;
    this.out = new Float32Array(512);
    this.n = 0;
    this.pos = 0;
  }
  process(inputs) {
    const ch = inputs[0] && inputs[0][0];
    if (!ch) return true;
    // simple averaging decimator (fine for speech)
    for (let i = 0; i < ch.length; i++) {
      this.acc = (this.acc || 0) + ch[i];
      this.cnt = (this.cnt || 0) + 1;
      this.pos += 1;
      if (this.pos >= this.ratio) {
        this.pos -= this.ratio;
        this.out[this.n++] = this.acc / this.cnt;
        this.acc = 0; this.cnt = 0;
        if (this.n === this.out.length) {
          let s = 0;
          for (let k = 0; k < this.n; k++) s += this.out[k] * this.out[k];
          this.port.postMessage({ pcm: this.out.slice(), level: Math.sqrt(s / this.n) });
          this.n = 0;
        }
      }
    }
    return true;
  }
}
registerProcessor('atv-capture', ATVCapture);
