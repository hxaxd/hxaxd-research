export function readPreference(key: string) {
  try {
    return localStorage.getItem(key);
  } catch (error) {
    if (error instanceof DOMException && error.name === 'SecurityError') return null;
    throw error;
  }
}

export function parsePreference(value: string | null): unknown {
  if (value === null) return null;
  try {
    return JSON.parse(value);
  } catch (error) {
    if (error instanceof SyntaxError) return null;
    throw error;
  }
}

export function rememberPreference(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch (error) {
    if (!(error instanceof DOMException && (error.name === 'SecurityError' || error.name === 'QuotaExceededError'))) throw error;
  }
}
