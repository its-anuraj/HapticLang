import { useEffect, useState } from 'react';
import NetInfo from '@react-native-community/netinfo';

export function useNetworkStatus() {
  const [isConnected, setIsConnected] = useState<boolean>(true);

  useEffect(() => {
    let mounted = true;
    NetInfo.fetch().then((state) => {
      if (mounted) {
        setIsConnected(state.isConnected !== false);
      }
    });

    const unsub = NetInfo.addEventListener((state) => {
      if (mounted) {
        setIsConnected(state.isConnected !== false);
      }
    });

    return () => {
      mounted = false;
      unsub();
    };
  }, []);

  return { isConnected, isOffline: !isConnected };
}
