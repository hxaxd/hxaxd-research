export const pcmSampleRate = 24000;
export const pcmBytesPerSample = 2;

export function monoPcmWav(chunks: ArrayBuffer[], sampleRate: number) {
  const size = chunks.reduce((total, chunk) => total + chunk.byteLength, 0);
  const header = new ArrayBuffer(44);
  const bytes = new Uint8Array(header);
  const view = new DataView(header);
  const encoder = new TextEncoder();
  bytes.set(encoder.encode('RIFF'), 0);
  view.setUint32(4, 36 + size, true);
  bytes.set(encoder.encode('WAVEfmt '), 8);
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * pcmBytesPerSample, true);
  view.setUint16(32, pcmBytesPerSample, true);
  view.setUint16(34, pcmBytesPerSample * 8, true);
  bytes.set(encoder.encode('data'), 36);
  view.setUint32(40, size, true);
  return new Blob([header, ...chunks], { type: 'audio/wav' });
}
