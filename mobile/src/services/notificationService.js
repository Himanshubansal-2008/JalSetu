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
import { Platform, AppState, Alert, Linking } from 'react-native';
import apiClient from '../api/apiClient';
import { useAuthStore } from '../store/authStore';
import { loadPreference, savePreference } from '../utils/storage';
import { strings } from '../strings';

// Configure foreground notification presentation safely
try {
  if (Notifications?.setNotificationHandler) {
    Notifications.setNotificationHandler({
      handleNotification: async (notification) => {
        // Suppress notification if user is already viewing that specific screen/item
        const targetData = notification.request.content.data;
        if (targetData?.screen && currentActiveScreen?.screen === targetData.screen) {
          if (!targetData.params?.id || currentActiveScreen?.params?.id === targetData.params.id) {
            return {
              shouldShowAlert: false,
              shouldShowBanner: false,
              shouldShowList: false,
              shouldPlaySound: false,
              shouldSetBadge: false,
            };
          }
        }

        return {
          shouldShowAlert: true,
          shouldShowBanner: true,
          shouldShowList: true,
          shouldPlaySound: true,
          shouldSetBadge: false,
        };
      },
    });
  }
} catch (err) {
  console.warn('[NotificationService] setNotificationHandler setup deferred:', err?.message);
}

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
/**
 * Configures the Android notification channel without prompting for OS permissions.
 */
export async function ensureNotificationChannel() {
  if (Platform.OS === 'android') {
    try {
      await Notifications.setNotificationChannelAsync('jalsetu_alerts', {
        name: 'JalSetu Operations Alerts',
        importance: Notifications.AndroidImportance.HIGH,
        vibrationPattern: [0, 250, 250, 250],
        lightColor: '#0B6BCB',
      });
    } catch (err) {
      console.warn('[NotificationService] Failed to create channel:', err?.message);
    }
  }
}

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

    await ensureNotificationChannel();
    return true;
  } catch (err) {
    console.warn('[NotificationService] Permission request failed:', err?.message);
    return false;
  }
}

/**
 * Contextual permission flow:
 * - Only called after login when the user reaches an operational screen.
 * - Explains why notifications are useful before showing the OS permission dialog.
 * - Respects user dismissal so it does not nag on every app launch.
 */
export async function requestNotificationPermissionsContextual() {
  try {
    const { status: existingStatus, canAskAgain } = await Notifications.getPermissionsAsync();
    if (existingStatus === 'granted') {
      await ensureNotificationChannel();
      return true;
    }

    const alreadyDismissed = await loadPreference('notification_prompt_dismissed', false);
    if (alreadyDismissed) {
      return false;
    }

    return new Promise((resolve) => {
      Alert.alert(
        strings.notifPermissionTitle,
        strings.notifPermissionMessage,
        [
          {
            text: strings.notifNotNow,
            style: 'cancel',
            onPress: async () => {
              await savePreference('notification_prompt_dismissed', true);
              resolve(false);
            },
          },
          {
            text: strings.notifEnableAlerts,
            onPress: async () => {
              await savePreference('notification_prompt_dismissed', true);
              if (canAskAgain === false) {
                Alert.alert(
                  strings.notifDeniedTitle,
                  strings.notifDeniedMessage,
                  [
                    { text: strings.cancel, style: 'cancel' },
                    {
                      text: strings.openSettings,
                      onPress: () => Linking.openSettings().catch(() => {}),
                    },
                  ]
                );
                resolve(false);
                return;
              }

              const granted = await requestNotificationPermissions();
              if (!granted) {
                Alert.alert(
                  strings.notifDeniedTitle,
                  strings.notifDeniedMessage,
                  [
                    { text: strings.cancel, style: 'cancel' },
                    {
                      text: strings.openSettings,
                      onPress: () => Linking.openSettings().catch(() => {}),
                    },
                  ]
                );
              }
              resolve(granted);
            },
          },
        ],
        { cancelable: true, onDismiss: () => resolve(false) }
      );
    });
  } catch (err) {
    console.warn('[NotificationService] Contextual permission failed:', err?.message);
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

// Set to deduplicate notification responses (especially cold-start responses)
const handledNotificationIds = new Set();

// Memory store for pending notification target when user taps while logged out
let pendingNotificationTarget = null;

export function getPendingNotificationTarget() {
  return pendingNotificationTarget;
}

export function setPendingNotificationTarget(target) {
  pendingNotificationTarget = target;
}

export async function consumePendingNotificationTarget(navigationRef) {
  if (!pendingNotificationTarget) return;
  const target = pendingNotificationTarget;
  pendingNotificationTarget = null;
  await routeNotificationData(target, navigationRef);
}

/**
 * Core notification routing logic shared across foreground, background,
 * and cold-start tap responses.
 */
export async function routeNotificationData(data, navigationRef) {
  if (!data?.screen) return;

  const performRouting = async () => {
    if (!navigationRef?.isReady?.()) return false;

    const targetScreen = data.screen;
    const targetParams = data.params || {};

    // 1. Check activeScreen suppression:
    // If the user is already viewing the target screen & record, do not re-navigate or duplicate
    if (currentActiveScreen?.screen === targetScreen) {
      const targetId = targetParams.id || targetParams.itemId || targetParams.assetId;
      const currentId =
        currentActiveScreen.params?.id ||
        currentActiveScreen.params?.itemId ||
        currentActiveScreen.params?.assetId;

      if (!targetId || targetId === currentId) {
        return true;
      }
    }

    // 2. Auth verification:
    const user = useAuthStore.getState().user;
    if (!user) {
      setPendingNotificationTarget({ screen: targetScreen, params: targetParams });
      try {
        navigationRef.navigate('Login');
      } catch (_e) {}
      return true;
    }

    const role = (user.role || '').toUpperCase();
    const isSuperAdmin = role === 'SUPER_ADMIN' || Boolean(user.isSuperAdmin || user.isMainAdmin);
    const isGpAdmin = !isSuperAdmin && role === 'ADMIN';
    const isWorker = !isSuperAdmin && !isGpAdmin;

    // 3. Role permission guards:
    const adminOnlyScreens = [
      'Bills',
      'Finance',
      'CashBook',
      'Ledger',
      'LedgerEntryDetail',
      'FinanceEntryForm',
      'Consumers',
      'ConsumerDetail',
      'ConsumerForm',
      'ManageWorkers',
      'StockIn',
      'InventoryForm',
    ];
    const superAdminOnlyScreens = [
      'MainAdminRoot',
      'PlatformOverview',
      'PendingApprovals',
      'GpDirectory',
    ];

    if (
      isWorker &&
      (adminOnlyScreens.includes(targetScreen) || superAdminOnlyScreens.includes(targetScreen))
    ) {
      Alert.alert(
        'Permission Denied',
        "You don't have permission to view that screen.",
        [{ text: strings.ok || 'OK' }]
      );
      try {
        navigationRef.navigate('WorkerRoot');
      } catch (_e) {}
      return true;
    }

    if (isGpAdmin && superAdminOnlyScreens.includes(targetScreen)) {
      Alert.alert(
        'Permission Denied',
        "You don't have permission to view that screen.",
        [{ text: strings.ok || 'OK' }]
      );
      try {
        navigationRef.navigate('AdminRoot');
      } catch (_e) {}
      return true;
    }

    if (
      isSuperAdmin &&
      !superAdminOnlyScreens.includes(targetScreen) &&
      targetScreen !== 'Profile'
    ) {
      try {
        navigationRef.navigate('MainAdminRoot');
      } catch (_e) {}
      return true;
    }

    // 4. Record existence check (handling deleted/404 records gracefully without crashing):
    if (targetScreen === 'AssetDetail' && targetParams.id) {
      try {
        await apiClient.get(`/assets/${targetParams.id}`);
      } catch (err) {
        if (err?.response?.status === 404) {
          Alert.alert(
            'Asset Not Found',
            'This asset record no longer exists or has been removed.',
            [{ text: strings.ok || 'OK' }]
          );
          try {
            navigationRef.navigate(isSuperAdmin ? 'MainAdminRoot' : isGpAdmin ? 'AdminRoot' : 'WorkerRoot');
          } catch (_e) {}
          return true;
        }
      }
    } else if (targetScreen === 'StockTransaction' && (targetParams.itemId || targetParams.id)) {
      const itId = targetParams.itemId || targetParams.id;
      try {
        await apiClient.get(`/inventory/${itId}`);
      } catch (err) {
        if (err?.response?.status === 404) {
          Alert.alert(
            'Item Not Found',
            'This inventory item no longer exists or has been removed.',
            [{ text: strings.ok || 'OK' }]
          );
          try {
            navigationRef.navigate(isSuperAdmin ? 'MainAdminRoot' : isGpAdmin ? 'AdminRoot' : 'WorkerRoot');
          } catch (_e) {}
          return true;
        }
      }
    }

    // 5. Navigate to target screen (route via parent tab so lazy-mounted stacks work on cold start):
    const tabForScreen = {
      AssetDetail: strings.assets,
      AssetForm: strings.assets,
      AddNote: strings.assets,
      AssetMap: strings.assets,
      InventoryDetail: strings.inventory,
      StockTransaction: strings.inventory,
      InventoryForm: strings.inventory,
      StockIn: strings.inventory,
      StockOut: strings.inventory,
      LedgerEntryDetail: strings.finance,
      FinanceEntryForm: strings.finance,
      CashBook: strings.finance,
      ConsumerDetail: strings.consumers,
      ConsumerForm: strings.consumers,
    }[targetScreen];

    try {
      if (tabForScreen) {
        navigationRef.navigate(tabForScreen, {
          screen: targetScreen,
          params: targetParams,
        });
      } else {
        navigationRef.navigate(targetScreen, targetParams);
      }
    } catch (err) {
      console.warn('[NotificationService] Deep-link navigation fallback:', err?.message);
      try {
        navigationRef.navigate(isSuperAdmin ? 'MainAdminRoot' : isGpAdmin ? 'AdminRoot' : 'WorkerRoot');
      } catch (_fallbackErr) {}
    }
    return true;
  };

  if (!(await performRouting())) {
    let attempts = 0;
    const interval = setInterval(async () => {
      attempts += 1;
      const done = await performRouting();
      if (done || attempts > 20) {
        clearInterval(interval);
      }
    }, 100);
  }
}

/**
 * Handle notification tap response with deduplication.
 */
export async function routeNotificationResponse(response, navigationRef) {
  if (!response) return;

  const identifier = response.notification?.request?.identifier;
  if (identifier && handledNotificationIds.has(identifier)) {
    return;
  }
  if (identifier) {
    handledNotificationIds.add(identifier);
  }

  const data = response.notification?.request?.content?.data;
  if (!data?.screen) return;

  await routeNotificationData(data, navigationRef);
}

/**
 * Handle cold-start notification tap when the app is launched from a closed state.
 */
export async function handleColdStartNotification(navigationRef) {
  try {
    const response = await Notifications.getLastNotificationResponseAsync();
    if (!response) return;

    const identifier = response.notification?.request?.identifier;
    if (identifier && handledNotificationIds.has(identifier)) {
      return;
    }

    if (typeof Notifications.clearLastNotificationResponseAsync === 'function') {
      try {
        await Notifications.clearLastNotificationResponseAsync();
      } catch (_e) {}
    }

    await routeNotificationResponse(response, navigationRef);
  } catch (err) {
    console.warn('[NotificationService] Cold-start notification handling error:', err?.message);
  }
}

/**
 * Registers deep-link response listener for foreground and background notification taps.
 */
export function registerNotificationNavigation(navigationRef) {
  try {
    const subscription = Notifications.addNotificationResponseReceivedListener?.((response) => {
      routeNotificationResponse(response, navigationRef);
    });

    return () => {
      try {
        subscription?.remove?.();
      } catch (_e) {}
    };
  } catch (err) {
    console.warn('[NotificationService] registerNotificationNavigation setup error:', err?.message);
    return () => {};
  }
}

// ================= Backend Alert Polling Service ================= //

let pollingTimer = null;
let appStateSubscription = null;
const knownFaultyAssetIds = new Set();
const knownLowStockItemIds = new Set();
let isFirstPoll = true;
let activePollingUserId = null;

/**
 * Resets all alert polling state and tracking caches between logins or account switches.
 */
export function resetAlertPollingState() {
  knownFaultyAssetIds.clear();
  knownLowStockItemIds.clear();
  isFirstPoll = true;
  activePollingUserId = null;
}

/**
 * Polls /api/alerts once to detect newly reported faults or low-stock items.
 */
export async function pollAlerts() {
  try {
    const currentUser = useAuthStore.getState().user;
    if (!currentUser) return;

    const role = (currentUser.role || '').toUpperCase();
    const isAdmin = role === 'ADMIN' || role === 'SUPER_ADMIN' || currentUser.isSuperAdmin;
    if (!isAdmin) return;

    const res = await apiClient.get('/alerts');
    const alerts = res.data?.alerts;
    if (!alerts) return;

    const faultyAssets = alerts.faultyAssets || [];
    const lowStockItems = alerts.lowStockItems || [];

    // Dynamic cache cleanup: remove items that have been resolved/repaired/restocked
    // so that if they re-break or re-deplete in the future, a new alert will fire!
    const currentFaultyIds = new Set(faultyAssets.map((a) => a.id));
    for (const knownId of Array.from(knownFaultyAssetIds)) {
      if (!currentFaultyIds.has(knownId)) {
        knownFaultyAssetIds.delete(knownId);
      }
    }

    const currentLowStockIds = new Set(lowStockItems.map((i) => i.id));
    for (const knownId of Array.from(knownLowStockItemIds)) {
      if (!currentLowStockIds.has(knownId)) {
        knownLowStockItemIds.delete(knownId);
      }
    }

    if (isFirstPoll) {
      // Seed initial known sets without notifying for pre-existing state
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
    console.warn('Alert polling failed:', err?.message || err);
  }
}

/**
 * Periodically polls /api/alerts to detect newly reported faults or low-stock items.
 * Intended for GP Admins and Super Admins to receive real-time notifications when
 * field workers report issues from other devices.
 * Resumes immediately whenever the app returns from background to foreground.
 */
export function startAlertPolling(intervalMs = 30000) {
  const user = useAuthStore.getState().user;
  if (!user) return;

  // If user changed since last poll session, clear cache and re-initialize
  if (activePollingUserId && activePollingUserId !== user.id) {
    resetAlertPollingState();
  }
  activePollingUserId = user.id;

  if (pollingTimer) return;

  // Immediate initial poll
  pollAlerts();
  pollingTimer = setInterval(pollAlerts, intervalMs);

  // Resume and poll immediately whenever app transitions to foreground active
  if (!appStateSubscription) {
    appStateSubscription = AppState.addEventListener('change', (nextAppState) => {
      if (nextAppState === 'active') {
        pollAlerts();
      }
    });
  }
}

export function stopAlertPolling() {
  if (pollingTimer) {
    clearInterval(pollingTimer);
    pollingTimer = null;
  }
  if (appStateSubscription) {
    appStateSubscription.remove?.();
    appStateSubscription = null;
  }
  resetAlertPollingState();
}
