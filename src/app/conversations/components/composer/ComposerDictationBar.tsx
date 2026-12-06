import './ComposerDictationBar.css';

import { ArrowUp, Check, ListEnd, LoaderCircle, X } from 'lucide-react';
import { useEffect, useLayoutEffect, useRef, type RefObject } from 'react';
import { useTranslations } from 'use-intl';

import type { useVoiceInput } from './use-voice-input';

const waveWeights = Array.from({ length: 18 }, (_, index) => 0.56 + 0.44 * Math.sin(Math.PI * index / 17));

function VoiceWaveform({ levelRef }: { levelRef: RefObject<number> }) {
  const waveform = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const node = waveform.current;
    if (!node) return;
    const bars = node.querySelectorAll('i');
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    const levels = waveWeights.map(() => 0);
    const scales = waveWeights.map(() => 0.16);
    let frame = 0;
    let lastSample = -Infinity;
    let lastFrame = 0;
    function draw(now: number) {
      if (now - lastSample >= 32) {
        levels.copyWithin(1, 0);
        levels[0] = levelRef.current;
        lastSample = now;
      }
      const blend = 1 - Math.exp(-(now - lastFrame) / 36);
      lastFrame = now;
      bars.forEach((bar, index) => {
        const target = 0.16 + 0.84 * levels[index] * waveWeights[index];
        scales[index] += (target - scales[index]) * blend;
        bar.style.transform = `scaleY(${scales[index].toFixed(3)})`;
      });
      frame = requestAnimationFrame(draw);
    }
    function syncMotion() {
      cancelAnimationFrame(frame);
      levels.fill(0);
      scales.fill(0.16);
      bars.forEach(bar => bar.style.removeProperty('transform'));
      if (!reduced.matches) {
        lastSample = -Infinity;
        lastFrame = performance.now();
        frame = requestAnimationFrame(draw);
      }
    }
    syncMotion();
    reduced.addEventListener('change', syncMotion);
    return () => {
      cancelAnimationFrame(frame);
      reduced.removeEventListener('change', syncMotion);
    };
  }, [levelRef]);

  return <span className="voice-waveform" ref={waveform} aria-hidden="true">{waveWeights.map((_, i) => <i key={i} />)}</span>;
}

export function ComposerDictationBar({ voice, queued, canSend }: {
  voice: ReturnType<typeof useVoiceInput>;
  queued: boolean;
  canSend: boolean;
}) {
  const t = useTranslations('speech');
  const bar = useRef<HTMLDivElement>(null);
  const confirm = useRef<HTMLButtonElement>(null);
  const previous = useRef(voice.state);
  useLayoutEffect(() => {
    const options = { preventScroll: true };
    if (previous.current === 'recording' && voice.state === 'finishing') bar.current?.focus(options);
    else if (voice.state === 'recording' && document.activeElement === bar.current) confirm.current?.focus(options);
    previous.current = voice.state;
  }, [voice.state]);
  useLayoutEffect(() => { (confirm.current ?? bar.current)?.focus({ preventScroll: true }); }, []);

  const elapsed = `${Math.floor(voice.elapsed / 60)}:${String(voice.elapsed % 60).padStart(2, '0')}`;
  const cancel = t('cancel');
  const finish = t('stopRecording');
  const send = t(queued ? 'finishAndQueue' : 'finishAndSend');
  const Send = queued ? ListEnd : ArrowUp;
  return <div className="dictation" tabIndex={-1} ref={bar}>
    <button type="button" className="icon-button voice-cancel" aria-label={cancel} title={cancel} onClick={voice.cancel}>
      <X size={18} aria-hidden="true" />
    </button>
    <div className="dictation-status" role="status">
      {voice.state === 'recording' && !voice.connecting ? <span className="recording-dot" aria-hidden="true" />
        : <LoaderCircle size={15} className="tool-spinner" aria-hidden="true" />}
      {voice.state === 'recording' && <VoiceWaveform levelRef={voice.levelRef} />}
      <span>{voice.pending || t(voice.state === 'permission' ? 'permissionPending' : voice.state === 'finishing'
        ? 'processing' : voice.connecting ? 'connecting' : 'recording')}</span>
    </div>
    {voice.state === 'recording' && <>
      <time className="voice-time" aria-label={t('recordingTime', { value0: elapsed })}>{elapsed}</time>
      <button type="button" className="icon-button voice-send" aria-label={send} title={send} disabled={!canSend}
        onClick={() => void voice.stop('send')}><Send size={18} aria-hidden="true" /></button>
      <button ref={confirm} type="button" className="send-button voice-confirm" aria-label={finish} title={finish}
        onClick={() => void voice.stop('draft')}><Check size={18} aria-hidden="true" /></button>
    </>}
  </div>;
}
