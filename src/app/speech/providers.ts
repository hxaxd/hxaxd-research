import { z } from 'zod';

export const speechProviders = {
  deepseek: {
    providerId: 'deepseek',
    name: 'DeepSeek',
    origin: 'https://api.deepseek.com',
    keyEndpoint: '/api/model-providers/deepseek/key',
    transcription: { path: '/v1/tools/asr', protocol: 'file', audioFormat: 'wav', maxSeconds: 120, maxBytes: 8 * 1024 * 1024 },
    textLimit: { units: 10000, hanWeight: 2 },
    voice: z.enum(['stella', 'tide']),
    defaultVoice: 'stella',
  },
} as const;

export type RegisteredSpeechProvider = (typeof speechProviders)[keyof typeof speechProviders];
const registered = Object.values(speechProviders);
export function speechProvider(id: string | null) {
  return registered.find(provider => provider.providerId === id);
}
function acceptsVoice(id: string, voice: string) {
  return speechProvider(id)?.voice.safeParse(voice).success ?? false;
}

export const synthesisPreferencesSchema = z.record(z.string(), z.string())
  .refine(values => Object.entries(values).every(([id, voice]) => acceptsVoice(id, voice)));

export const synthesisSelectionSchema = z.object({ providerId: z.string(), voice: z.string() })
  .refine(({ providerId, voice }) => acceptsVoice(providerId, voice));
export type SynthesisSelection = z.infer<typeof synthesisSelectionSchema>;

export const synthesisSettingsSchema = z.object({
  providerId: z.string(),
  name: z.string(),
  voice: z.string(),
  textLimit: z.object({ units: z.number(), hanWeight: z.number() }),
  voices: z.array(z.object({ id: z.string(), name: z.string() })),
});

export function fitsSpeechLimit(text: string, limit: { units: number; hanWeight: number }) {
  let total = 0;
  for (const character of text) {
    total += /\p{Script=Han}/u.test(character) ? limit.hanWeight : 1;
    if (total > limit.units) return false;
  }
  return true;
}
