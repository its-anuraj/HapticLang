import { useEffect, useState } from 'react';
import { AccessibilityInfo } from 'react-native';

export function useScreenReaderStatus(): boolean {
  const [screenReaderEnabled, setScreenReaderEnabled] = useState(false);

  useEffect(() => {
    let mounted = true;
    if (typeof AccessibilityInfo?.isScreenReaderEnabled === 'function') {
      AccessibilityInfo.isScreenReaderEnabled()
        .then((enabled) => {
          if (mounted) setScreenReaderEnabled(Boolean(enabled));
        })
        .catch(() => undefined);
    }

    const sub =
      typeof AccessibilityInfo?.addEventListener === 'function'
        ? AccessibilityInfo.addEventListener('screenReaderChanged', (enabled) => {
            if (mounted) setScreenReaderEnabled(Boolean(enabled));
          })
        : null;

    return () => {
      mounted = false;
      sub?.remove();
    };
  }, []);

  return screenReaderEnabled;
}
