import { defineConfig, globalIgnores } from 'eslint/config';
import nextVitals from 'eslint-config-next/core-web-vitals';
import nextTypescript from 'eslint-config-next/typescript';
export default defineConfig([
  ...nextVitals,
  ...nextTypescript,
  globalIgnores(['.runtime/**', 'public/pdf-assets/**', 'src/skills/**']),
  {
    files: ['src/app/reader/components/ImagePreview.tsx', 'src/app/conversations/components/ImageAttachment.tsx'],
    rules: { '@next/next/no-img-element': 'off' },
  },
]);
