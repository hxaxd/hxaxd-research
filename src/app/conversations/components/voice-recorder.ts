import { pcmBytesPerSample, pcmSampleRate } from '@/app/speech/wav';

const pcmProcessor = `
class PcmRecorder extends AudioWorkletProcessor {
  constructor() {
    super();
    this.samples = new Int16Array(${pcmSampleRate / 10});
    this.offset = 0;
    this.inputPerSample = sampleRate / ${pcmSampleRate};
    this.remaining = this.inputPerSample;
    this.sum = 0;
    this.stopped = false;
    this.port.onmessage = () => {
      this.stopped = true;
      if (this.offset) this.flush();
      this.port.postMessage('stopped');
    };
  }
  flush() {
    const bytes = new ArrayBuffer(this.offset * ${pcmBytesPerSample});
    const view = new DataView(bytes);
    for (let i = 0; i < this.offset; i++) view.setInt16(i * ${pcmBytesPerSample}, this.samples[i], true);
    this.port.postMessage(bytes, [bytes]);
    this.offset = 0;
  }
  write(value) {
    const sample = Math.max(-1, Math.min(1, value));
    this.samples[this.offset++] = sample < 0 ? sample * 32768 : sample * 32767;
    if (this.offset === this.samples.length) this.flush();
  }
  process(inputs) {
    if (this.stopped) return false;
    const input = inputs[0][0];
    if (input) for (const value of input) {
      let weight = 1;
      while (weight >= this.remaining) {
        weight -= this.remaining;
        this.write((this.sum + value * this.remaining) / this.inputPerSample);
        this.sum = 0;
        this.remaining = this.inputPerSample;
      }
      this.sum += value * weight;
      this.remaining -= weight;
    }
    return true;
  }
}
registerProcessor('pcm-recorder', PcmRecorder);
`;

export type PcmRecording = { stop: () => Promise<void>; cancel: () => void };

export async function recordPcm(context: AudioContext, stream: MediaStream, onAudio: (audio: ArrayBuffer) => void): Promise<PcmRecording> {
  const moduleUrl = URL.createObjectURL(new Blob([pcmProcessor], { type: 'text/javascript' }));
  try {
    await context.resume();
    await context.audioWorklet.addModule(moduleUrl);
  } finally {
    URL.revokeObjectURL(moduleUrl);
  }
  const source = context.createMediaStreamSource(stream);
  const recorder = new AudioWorkletNode(context, 'pcm-recorder', { channelCount: 1, channelCountMode: 'explicit' });
  let stopped: () => void;
  const flushed = new Promise<void>(resolve => { stopped = resolve; });
  recorder.port.onmessage = event => {
    if (event.data === 'stopped') stopped();
    else onAudio(event.data);
  };
  source.connect(recorder);
  recorder.connect(context.destination);
  let closed = false;
  function cancel() {
    if (closed) return;
    closed = true;
    recorder.port.onmessage = null;
    source.disconnect();
    recorder.disconnect();
    stopped();
  }
  return {
    async stop() {
      recorder.port.postMessage('stop');
      await flushed;
      cancel();
    },
    cancel,
  };
}
