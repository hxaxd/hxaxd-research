import { createTranslator } from 'use-intl/core';
import zhCN from './messages/zh-CN.json' with { type: 'json' };
import en from './messages/en.json' with { type: 'json' };
import zhWorkbench from './messages/zh-CN.workbench.json' with { type: 'json' };
import enWorkbench from './messages/en.workbench.json' with { type: 'json' };
import zhPreferences from './messages/zh-CN.preferences.json' with { type: 'json' };
import enPreferences from './messages/en.preferences.json' with { type: 'json' };

const defaultLocale = 'zh-CN';
export const localeCookie = 'research-locale';
export const messages = {
  'zh-CN': { ...zhCN, ...zhWorkbench, ...zhPreferences },
  en: { ...en, ...enWorkbench, ...enPreferences },
};
const locales = Object.keys(messages);

export function resolveLocale(value) {
  return locales.includes(value) ? value : defaultLocale;
}

export function translator(locale = defaultLocale) {
  return createTranslator({ locale, messages: messages[locale] });
}
