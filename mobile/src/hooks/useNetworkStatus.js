import { useState, useEffect } from 'react';
import NetInfo from '@react-native-community/netinfo';

/**
 * useNetworkStatus
 * Subscribes to NetInfo and exposes { isOnline }.
 * - isConnected === false  → offline
 * - isInternetReachable === false → offline
 * - null values (unknown) are treated as online to avoid false positives.
 * Unsubscribes automatically on unmount.
 */
export function useNetworkStatus() {
  const [isOnline, setIsOnline] = useState(true);

  useEffect(() => {
    const unsubscribe = NetInfo.addEventListener((state) => {
      const online =
        state.isConnected !== false && state.isInternetReachable !== false;
      setIsOnline(online);
    });
    return () => {
      unsubscribe();
    };
  }, []);

  return { isOnline };
}
