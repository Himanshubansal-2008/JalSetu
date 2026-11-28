/**
 * notificationService.js
 * Local notifications, background alert polling, and deep-link navigation service.
 *
 * Capabilities:
 * - Permission prompt handling and Android notification channel setup
 * - Redundant alert suppression: suppresses notifications when user is actively viewing target content
 * - Deep-link tap response: waits for navigation readiness and enforces role-based route permissions
 * - Backend alert polling: periodically checks /api/alerts so admin devices receive notifications
 *   for newly reported faults or low-stock items submitted from other devices
 */

import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import apiClient from '../api/apiClient';
import { useAuthStore } from '../store/authStore';

// Configure foreground notification presentation
Notifications.setNotificationHandler({
  handleNotification: async (notification) => {
    // Suppress notification if user is already viewing that specific screen/item
    const targetData = notification.request.content.data;
    if (targetData?.screen && currentActiveScreen?.screen === targetData.screen) {
      if (!targetData.params?.id || currentActiveScreen?.params?.id === targetData.params.id) {
        return {
          shouldShowAlert: false,
          shouldPlaySound: false,
          shouldSetBadge: false,
        };
      }
    }

    return {
      shouldShowAlert: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
    };
  },
});

// Currently active screen state for redundant alert suppression
let currentActiveScreen = null;

export function setActiveScreen(screen, params = null) {
  currentActiveScreen = { screen, params };
}

export function clearActiveScreen() {
  currentActiveScreen = null;
}

/**
 * Request notification permissions and configure Android notification channels.
 */
export async function requestNotificationPermissions() {
  try {
    const { status: existingStatus } = await Notifications.getPermissionsAsync();
    let finalStatus = existingStatus;

    if (existingStatus !== 'granted') {
      const { status } = await Notifications.requestPermissionsAsync();
      finalStatus = status;
    }

    if (finalStatus !== 'granted') {
      return false;
    }

    // Configure notification channels for Android
    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync('jalsetu_alerts', {
        name: 'JalSetu Operations Alerts',
        importance: Notifications.AndroidImportance.HIGH,
        vibrationPattern: [0, 250, 250, 250],
        lightColor: '#0B6BCB',
      });
    }

    return true;
  } catch (err) {
    console.warn('[NotificationService] Permission request failed:', err?.message);
    return false;
  }
}

/**
 * Trigger an immediate local notification with target deep-link payload.
 * Skips if user is already viewing the exact target screen and item.
 */
export async function triggerLocalNotification({ title, body, data = {} }) {
  try {
    // Avoid redundant alert if already viewing that screen & record
    if (data?.screen && currentActiveScreen?.screen === data.screen) {
      if (!data.params?.id || currentActiveScreen?.params?.id === data.params.id) {
        return null;
      }
    }

    return await Notifications.scheduleNotificationAsync({
      content: {
        title,
        body,
        data,
        sound: true,
        channelId: 'jalsetu_alerts',
      },
      trigger: null, // trigger immediately
    });
  } catch (err) {
    console.warn('[NotificationService] Failed to schedule notification:', err?.message);
    return null;
  }
}

/**
 * Convenience trigger: Asset Breakdown or Fault reported
 */
export async function notifyAssetFault({ assetId, assetName, reason }) {
  return triggerLocalNotification({
    title: '⚠️ Asset Breakdown Reported',
    body: `${assetName || 'An asset'} was marked FAULTY: ${reason || 'Immediate inspection required'}.`,
    data: {
      screen: 'AssetDetail',
      params: { id: assetId },
    },
  });
}

/**
 * Convenience trigger: Low Inventory Reorder Level reached
 */
export async function notifyLowStock({ itemId, itemName, remainingQty, unit }) {
  return triggerLocalNotification({
    title: '📦 Low Stock Alert',
    body: `${itemName || 'Inventory item'} is low (${remainingQty} ${unit} remaining). Reorder required.`,
    data: {
      screen: 'StockTransaction',
      params: { itemId, itemName, unit, mode: 'IN' },
    },
  });
}

/**
 * Convenience trigger: Monthly Water Bills Generated
 */
export async function notifyBillsGenerated({ month, createdCount }) {
  return triggerLocalNotification({
    title: '💧 Monthly Bills Generated',
    body: `${createdCount} water bills generated for ${month}. Tap to review pending dues.`,
    data: {
      screen: 'Bills',
      params: { status: 'PENDING' },
    },
  });
}

/**
 * Registers deep-link response listener. When user taps notification,
 * waits for navigation container readiness and validates route permissions
 * according to the active user's role.
 */
export function registerNotificationNavigation(navigationRef) {
  const subscription = Notifications.addNotificationResponseReceivedListener((response) => {
    const data = response.notification?.request?.content?.data;
    if (!data?.screen) return;

    const performNavigation = () => {
      if (!navigationRef?.isReady?.()) return false;

      const user = useAuthStore.getState().user;
      if (!user) {
        try {
          navigationRef.navigate('Login');
        } catch (e) {}
        return true;
      }

      const role = (user.role || '').toUpperCase();
      const isSuperAdmin = role === 'SUPER_ADMIN' || Boolean(user.isSuperAdmin || user.isMainAdmin);
      const isGpAdmin = !isSuperAdmin && role === 'ADMIN';
      const isWorker = !isSuperAdmin && !isGpAdmin;

      const targetScreen = data.screen;
      const targetParams = data.params || {};

      // Role permission guards
      const adminOnlyScreens = [
        'Bills',
        'Finance',
        'CashBook',
        'Ledger',
        'LedgerEntryDetail',
        'Consumers',
        'ConsumerDetail',
        'ManageWorkers',
      ];
      const superAdminOnlyScreens = [
        'MainAdminRoot',
        'PlatformOverview',
        'PendingApprovals',
        'GpDirectory',
      ];

      // Block workers from accessing admin or super-admin screens
      if (
        isWorker &&
        (adminOnlyScreens.includes(targetScreen) || superAdminOnlyScreens.includes(targetScreen))
      ) {
        navigationRef.navigate('Home');
        return true;
      }

      // Block GP Admins from accessing Super Admin platform oversight
      if (isGpAdmin && superAdminOnlyScreens.includes(targetScreen)) {
        navigationRef.navigate('Home');
        return true;
      }

      // Super Admins stay within platform oversight unless profile
      if (
        isSuperAdmin &&
        !superAdminOnlyScreens.includes(targetScreen) &&
        targetScreen !== 'Profile'
      ) {
        navigationRef.navigate('MainAdminRoot');
        return true;
      }

      try {
        navigationRef.navigate(targetScreen, targetParams);
      } catch (err) {
        console.warn('[NotificationService] Deep-link navigation fallback:', err?.message);
        try {
          navigationRef.navigate(isSuperAdmin ? 'MainAdminRoot' : 'Home');
        } catch (fallbackErr) {}
      }
      return true;
    };

    if (!performNavigation()) {
      let attempts = 0;
      const interval = setInterval(() => {
        attempts += 1;
        if (performNavigation() || attempts > 20) {
          clearInterval(interval);
        }
      }, 100);
    }
  });

  return () => {
    subscription.remove();
  };
}

// ================= Backend Alert Polling Service ================= //

let pollingTimer = null;
const knownFaultyAssetIds = new Set();
const knownLowStockItemIds = new Set();
let isFirstPoll = true;

/**
 * Periodically polls /api/alerts to detect newly reported faults or low-stock items.
 * Intended for GP Admins and Super Admins to receive real-time notifications when
 * field workers report issues from other devices.
 */
export function startAlertPolling(intervalMs = 30000) {
  if (pollingTimer) return;

  const pollAlerts = async () => {
    try {
      const user = useAuthStore.getState().user;
      if (!user) return;

      const role = (user.role || '').toUpperCase();
      const isAdmin = role === 'ADMIN' || role === 'SUPER_ADMIN' || user.isSuperAdmin;
      if (!isAdmin) return;

      const res = await apiClient.get('/alerts');
      const alerts = res.data?.alerts;
      if (!alerts) return;

      const faultyAssets = alerts.faultyAssets || [];
      const lowStockItems = alerts.lowStockItems || [];

      if (isFirstPoll) {
        // Seed initial known sets without notifying for existing state
        faultyAssets.forEach((a) => knownFaultyAssetIds.add(a.id));
        lowStockItems.forEach((i) => knownLowStockItemIds.add(i.id));
        isFirstPoll = false;
        return;
      }

      // Detect newly reported faulty assets
      for (const asset of faultyAssets) {
        if (!knownFaultyAssetIds.has(asset.id)) {
          knownFaultyAssetIds.add(asset.id);
          const latestEvent = asset.events?.[0];
          notifyAssetFault({
            assetId: asset.id,
            assetName: asset.name,
            reason: latestEvent?.note || asset.notes || 'Reported faulty by field worker',
          });
        }
      }

      // Detect newly depleted inventory items
      for (const item of lowStockItems) {
        if (!knownLowStockItemIds.has(item.id)) {
          knownLowStockItemIds.add(item.id);
          notifyLowStock({
            itemId: item.id,
            itemName: item.name,
            remainingQty: item.quantity,
            unit: item.unit,
          });
        }
      }
    } catch (err) {
      // Quiet fail on network interruption
    }
  };

  // Immediate first run then repeat
  pollAlerts();
  pollingTimer = setInterval(pollAlerts, intervalMs);
}

export function stopAlertPolling() {
  if (pollingTimer) {
    clearInterval(pollingTimer);
    pollingTimer = null;
  }
}
