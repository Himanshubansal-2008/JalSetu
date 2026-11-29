import React, { useEffect, useCallback, useRef } from 'react';
import { View, Text, ActivityIndicator, StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { NavigationContainer, createNavigationContainerRef } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { useAuthStore } from '../store/authStore';
import LoginScreen from '../screens/LoginScreen';
import SignupScreen from '../screens/SignupScreen';
import MainAdminTabs from './MainAdminTabs';
import AdminTabs from './AdminTabs';
import WorkerTabs from './WorkerTabs';
import ManageWorkersScreen from '../screens/ManageWorkersScreen';
import ProfileScreen from '../screens/ProfileScreen';
import { colors } from '../theme';
import { strings } from '../strings';
import { useNetworkStatus } from '../hooks/useNetworkStatus';
import {
  ensureNotificationChannel,
  registerNotificationNavigation,
  handleColdStartNotification,
  consumePendingNotificationTarget,
  startAlertPolling,
  stopAlertPolling,
  pollAlerts,
} from '../services/notificationService';

export const navigationRef = createNavigationContainerRef();

const Stack = createNativeStackNavigator();

export default function RootNavigator() {
  const user = useAuthStore((state) => state.user);
  const loading = useAuthStore((state) => state.loading);
  const restore = useAuthStore((state) => state.restore);

  const { isOnline } = useNetworkStatus();
  const wasOnlineRef = useRef(true);
  const insets = useSafeAreaInsets();

  // Restore stored session and setup notification deep-linking (do NOT prompt for permission on mount)
  useEffect(() => {
    restore();
    const unsubscribe = registerNotificationNavigation(navigationRef);
    return () => {
      unsubscribe?.();
    };
  }, []);

  // Background alert polling for remote events (e.g. worker reporting fault on site)
  useEffect(() => {
    if (user) {
      ensureNotificationChannel();
      startAlertPolling();
    } else {
      stopAlertPolling();
    }
    return () => {
      stopAlertPolling();
    };
  }, [user]);

  // On reconnect: immediately poll alerts once.
  useEffect(() => {
    if (isOnline && !wasOnlineRef.current && user) {
      pollAlerts();
    }
    wasOnlineRef.current = isOnline;
  }, [isOnline, user]);

  // Handle cold-start notification tap and consume pending post-login notification target
  useEffect(() => {
    if (!loading && navigationRef.isReady()) {
      handleColdStartNotification(navigationRef);
      if (user) {
        consumePendingNotificationTarget(navigationRef);
      }
    }
  }, [loading, user]);

  const onNavigationReady = useCallback(() => {
    if (!loading) {
      handleColdStartNotification(navigationRef);
      if (user) {
        consumePendingNotificationTarget(navigationRef);
      }
    }
  }, [loading, user]);

  // Show centered loading spinner while checking persisted token
  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  const isSuperAdmin = Boolean(
    user?.role === 'SUPER_ADMIN' ||
    user?.role?.toUpperCase() === 'SUPER_ADMIN' ||
    user?.isSuperAdmin
  );

  const isGpAdmin = Boolean(
    !isSuperAdmin &&
    (user?.role === 'ADMIN' || user?.role?.toUpperCase() === 'ADMIN')
  );

  return (
    <View style={styles.root}>
      {!isOnline ? (
        <View style={[styles.offlineBanner, { paddingTop: Math.max(insets.top, 6) }]}>
          <Text style={styles.offlineBannerText}>{strings.offlineBanner}</Text>
        </View>
      ) : null}
      <NavigationContainer ref={navigationRef} onReady={onNavigationReady}>
        <Stack.Navigator screenOptions={{ headerShown: false }}>
          {!user ? (
            <>
              <Stack.Screen name="Login" component={LoginScreen} />
              <Stack.Screen name="Signup" component={SignupScreen} />
            </>
          ) : isSuperAdmin ? (
            <>
              <Stack.Screen name="MainAdminRoot" component={MainAdminTabs} />
            </>
          ) : isGpAdmin ? (
            <>
              <Stack.Screen name="AdminRoot" component={AdminTabs} />
              <Stack.Screen name="ManageWorkers" component={ManageWorkersScreen} />
              <Stack.Screen name="Profile" component={ProfileScreen} />
            </>
          ) : (
            <>
              <Stack.Screen name="WorkerRoot" component={WorkerTabs} />
              <Stack.Screen name="Profile" component={ProfileScreen} />
            </>
          )}
        </Stack.Navigator>
      </NavigationContainer>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  offlineBanner: {
    backgroundColor: '#B26A00',
    paddingVertical: 6,
    paddingHorizontal: 12,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 999,
  },
  offlineBannerText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '600',
  },
  loadingContainer: {
    flex: 1,
    backgroundColor: colors.background,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
