import * as Crypto from 'expo-crypto';

export function generateUuid(): string {
  try {
    if (typeof Crypto.randomUUID === 'function') {
      const value = Crypto.randomUUID();
      if (typeof value === 'string' && value.length > 0) {
        return value;
      }
    }
  } catch {
    // Fallback below
  }
  // RFC 4122 v4 fallback for environments where native randomUUID is mocked
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}
