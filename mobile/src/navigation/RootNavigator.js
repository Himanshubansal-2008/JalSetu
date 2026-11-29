import React, { useEffect, useCallback } from 'react';
import { View, ActivityIndicator, StyleSheet } from 'react-native';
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
import {
  requestNotificationPermissions,
  registerNotificationNavigation,
  handleColdStartNotification,
  consumePendingNotificationTarget,
  startAlertPolling,
  stopAlertPolling,
} from '../services/notificationService';

export const navigationRef = createNavigationContainerRef();

const Stack = createNativeStackNavigator();

export default function RootNavigator() {
  const user = useAuthStore((state) => state.user);
  const loading = useAuthStore((state) => state.loading);
  const restore = useAuthStore((state) => state.restore);

  // Restore stored session and setup notification permissions & deep-linking
  useEffect(() => {
    restore();
    requestNotificationPermissions();
    const unsubscribe = registerNotificationNavigation(navigationRef);
    return () => {
      unsubscribe?.();
    };
  }, []);

  // Background alert polling for remote events (e.g. worker reporting fault on site)
  useEffect(() => {
    if (user) {
      startAlertPolling();
    } else {
      stopAlertPolling();
    }
    return () => {
      stopAlertPolling();
    };
  }, [user]);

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
  );
}

const styles = StyleSheet.create({
  loadingContainer: {
    flex: 1,
    backgroundColor: colors.background,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
