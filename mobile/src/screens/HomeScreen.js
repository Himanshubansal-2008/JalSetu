/**
 * HomeScreen.js
 * Role-aware Home Dashboard for the JalSetu mobile app powered by GET /api/dashboard.
 *
 * Scoped strictly to the logged-in user's Gram Panchayat.
 * - Admin view: System operational metrics (Assets, Low-Stock items),
 *   Financial & Billing metrics (Income, Expense, Net Balance, Pending Dues),
 *   and Admin Quick Actions (Add Asset, Record Expense, Generate Bills, Manage Workers).
 * - Worker view: Clean field-operations view with zero financial/rupee leakage,
 *   tappable field status cards (Faulty Assets, Low-Stock Consumables, Under Repair),
 *   and Field Quick Actions (Add Asset, Add Note / Report Fault, Use Stock).
 *
 * Utilizes reusable modular JalSetu components:
 * - DashboardHeader, DashboardCard, QuickActionButton, SectionHeader, ErrorBanner
 */

import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
  ActivityIndicator,
  Alert,
  StyleSheet,
  StatusBar,
  Platform,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import apiClient, { getErrorMessage } from '../api/apiClient';
import { useAuthStore } from '../store/authStore';
import { formatPaiseToRupees } from '../utils/currency';
import { strings } from '../strings';
import { colors, tones, spacing } from '../theme';
import DashboardHeader from '../components/DashboardHeader';
import DashboardCard from '../components/DashboardCard';
import QuickActionButton from '../components/QuickActionButton';
import SectionHeader from '../components/SectionHeader';
import ErrorBanner from '../components/ErrorBanner';
import {
  setActiveScreen,
  clearActiveScreen,
  requestNotificationPermissionsContextual,
} from '../services/notificationService';
import { useNetworkStatus } from '../hooks/useNetworkStatus';

// Formats "YYYY-MM" to readable "November 2026"
function formatMonthName(monthStr) {
  if (!monthStr || typeof monthStr !== 'string') return '';
  const [yStr, mStr] = monthStr.split('-');
  const year = parseInt(yStr, 10);
  const month = parseInt(mStr, 10);
  if (isNaN(year) || isNaN(month)) return monthStr;
  const d = new Date(Date.UTC(year, month - 1, 1));
  return d.toLocaleDateString('en-IN', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

export default function HomeScreen({ navigation }) {
  const user = useAuthStore((state) => state.user);
  const authGp = useAuthStore((state) => state.gp);
  const logout = useAuthStore((state) => state.logout);

  const role = (user?.role || '').toUpperCase();
  const isMainAdmin = role === 'SUPER_ADMIN' || Boolean(user?.isSuperAdmin || user?.isMainAdmin);
  const isAdmin = role === 'ADMIN' || isMainAdmin;

  // Dashboard data and UI states
  const [dashboard, setDashboard] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  const hasDataRef = useRef(false);
  const requestIdRef = useRef(0);
  const { isOnline } = useNetworkStatus();
  const wasOnlineRef = useRef(isOnline);
  const isFocusedRef = useRef(false);
  const hasPromptedNotifRef = useRef(false);

  // Contextual notification permission prompt once user reaches Home dashboard
  useEffect(() => {
    if (user && !hasPromptedNotifRef.current) {
      hasPromptedNotifRef.current = true;
      requestNotificationPermissionsContextual();
    }
  }, [user]);

  // Fetch dashboard data from GET /dashboard
  const fetchDashboard = useCallback(
    async ({ isRefresh = false } = {}) => {
      const currentReqId = ++requestIdRef.current;

      if (isRefresh) {
        setRefreshing(true);
      } else if (!hasDataRef.current) {
        setLoading(true);
      }
      setError('');

      try {
        const response = await apiClient.get('/dashboard');
        if (currentReqId === requestIdRef.current) {
          setDashboard(response.data);
          hasDataRef.current = true;
          setLoading(false);
          setRefreshing(false);
        }
      } catch (err) {
        if (currentReqId === requestIdRef.current) {
          const errMsg = getErrorMessage(err, 'Failed to load dashboard metrics');
          setError(errMsg);
          setLoading(false);
          setRefreshing(false);
        }
      }
    },
    []
  );

  // Re-fetch data on screen focus & track active screen
  useFocusEffect(
    useCallback(() => {
      isFocusedRef.current = true;
      setActiveScreen('Home');
      fetchDashboard();
      return () => {
        isFocusedRef.current = false;
        clearActiveScreen();
      };
    }, [fetchDashboard])
  );

  // Refetch when transitioning from offline to online while focused
  useEffect(() => {
    if (isOnline && !wasOnlineRef.current && isFocusedRef.current) {
      fetchDashboard();
    }
    wasOnlineRef.current = isOnline;
  }, [isOnline, fetchDashboard]);

  const handleRefresh = useCallback(() => {
    fetchDashboard({ isRefresh: true });
  }, [fetchDashboard]);

  // Safe navigation helper that handles nested stack transitions
  const navigateTo = useCallback(
    (tabName, screenName, params) => {
      try {
        navigation.navigate(tabName, {
          screen: screenName,
          params,
        });
      } catch (e) {
        navigation.navigate(screenName, params);
      }
    },
    [navigation]
  );

  // Confirm logout
  const handleLogout = useCallback(() => {
    Alert.alert(
      strings.logout || 'Log Out',
      'Are you sure you want to log out of JalSetu?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: strings.logout || 'Log Out',
          style: 'destructive',
          onPress: () => logout(),
        },
      ]
    );
  }, [logout]);

  // Metadata resolution
  const gpName =
    dashboard?.gp?.name ||
    authGp?.name ||
    user?.gp?.name ||
    user?.gpName ||
    'Gram Panchayat';

  const gpLocation =
    dashboard?.gp?.village ||
    authGp?.village ||
    dashboard?.gp?.district ||
    authGp?.district ||
    '';

  const monthLabel = formatMonthName(dashboard?.month);

  const insets = useSafeAreaInsets();
  const topInset = Math.max(
    insets.top,
    Platform.OS === 'android' ? (StatusBar.currentHeight || 0) : 0
  );

  return (
    <View style={[styles.safeArea, { paddingTop: topInset }]}>
      <StatusBar barStyle="dark-content" backgroundColor={colors.white} />

      {/* Standardized Dashboard Header */}
      <DashboardHeader
        locationTitle={gpName}
        locationSubtitle={gpLocation}
        user={user}
        roleLabel={isAdmin ? 'Admin' : 'Field Worker'}
        roleIcon={isAdmin ? 'shield-checkmark' : 'construct'}
        roleTone={isAdmin ? 'info' : 'success'}
        onPressProfile={() => navigation.navigate('Profile')}
        onLogout={handleLogout}
        rightActions={
          isAdmin ? (
            <TouchableOpacity
              onPress={() => navigation.navigate('ManageWorkers')}
              style={styles.iconButton}
              activeOpacity={0.7}
              accessibilityRole="button"
              accessibilityLabel="Manage field workers"
            >
              <Ionicons name="people-outline" size={20} color={colors.primary} />
            </TouchableOpacity>
          ) : null
        }
      />

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={handleRefresh}
            colors={[colors.primary]}
            tintColor={colors.primary}
          />
        }
      >
        {/* Loading State */}
        {loading && !dashboard ? (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="large" color={colors.primary} />
            <Text style={styles.loadingText}>Loading dashboard metrics...</Text>
          </View>
        ) : null}

        {/* Error Banner with Retry */}
        <ErrorBanner
          title="Could not load dashboard"
          error={error}
          onRetry={() => fetchDashboard()}
          retryLabel="Retry"
        />

        {dashboard ? (
          isAdmin ? (
            /* ============================================================== */
            /* ==================== ADMIN DASHBOARD VIEW ==================== */
            /* ============================================================== */
            <View style={styles.viewSection}>
              {/* SECTION 1: Operational Metrics (Assets & Inventory) */}
              <SectionHeader
                title="Water Supply Operations"
                subtitle="Assets & consumable inventory status"
              />

              <View style={styles.grid2x2}>
                <DashboardCard
                  icon="cube-outline"
                  tone="info"
                  value={dashboard.assets?.total ?? 0}
                  label="Total Assets"
                  subText="Pumps, sources & lines"
                  onPress={() => navigateTo(strings.assets, 'AssetList')}
                  accessibilityLabel={`Total assets: ${dashboard.assets?.total || 0}`}
                />

                <DashboardCard
                  icon="alert-circle"
                  tone={(dashboard.assets?.faulty || 0) > 0 ? 'danger' : 'neutral'}
                  value={dashboard.assets?.faulty ?? 0}
                  valueColor={(dashboard.assets?.faulty || 0) > 0 ? tones.danger.fg : undefined}
                  label="Faulty Assets"
                  subText={
                    (dashboard.assets?.faulty || 0) > 0
                      ? 'Requires attention'
                      : 'All operational'
                  }
                  subTextColor={(dashboard.assets?.faulty || 0) > 0 ? tones.danger.fg : undefined}
                  highlight={(dashboard.assets?.faulty || 0) > 0 ? 'danger' : 'none'}
                  onPress={() =>
                    navigateTo(strings.assets, 'AssetList', {
                      initialStatus: 'FAULTY',
                      status: 'FAULTY',
                    })
                  }
                  accessibilityLabel={`Faulty assets: ${dashboard.assets?.faulty || 0}`}
                />

                <DashboardCard
                  icon="construct-outline"
                  tone={(dashboard.assets?.underRepair || 0) > 0 ? 'warning' : 'neutral'}
                  value={dashboard.assets?.underRepair ?? 0}
                  valueColor={(dashboard.assets?.underRepair || 0) > 0 ? tones.warning.fg : undefined}
                  label="Under Repair"
                  subText={
                    (dashboard.assets?.underRepair || 0) > 0
                      ? 'Active servicing'
                      : 'None under repair'
                  }
                  highlight={(dashboard.assets?.underRepair || 0) > 0 ? 'warning' : 'none'}
                  onPress={() =>
                    navigateTo(strings.assets, 'AssetList', {
                      initialStatus: 'UNDER_REPAIR',
                      status: 'UNDER_REPAIR',
                    })
                  }
                  accessibilityLabel={`Under repair assets: ${dashboard.assets?.underRepair || 0}`}
                />

                <DashboardCard
                  icon="file-tray-stacked-outline"
                  tone={(dashboard.lowStockCount || 0) > 0 ? 'warning' : 'neutral'}
                  value={dashboard.lowStockCount ?? 0}
                  valueColor={(dashboard.lowStockCount || 0) > 0 ? tones.warning.fg : undefined}
                  label="Low-Stock Items"
                  subText={
                    (dashboard.lowStockCount || 0) > 0
                      ? 'Below reorder level'
                      : 'Stock levels healthy'
                  }
                  subTextColor={(dashboard.lowStockCount || 0) > 0 ? tones.warning.fg : undefined}
                  highlight={(dashboard.lowStockCount || 0) > 0 ? 'warning' : 'none'}
                  onPress={() =>
                    navigateTo(strings.inventory, 'InventoryList', {
                      lowStockOnly: true,
                    })
                  }
                  accessibilityLabel={`Low stock items: ${dashboard.lowStockCount || 0}`}
                />
              </View>

              {/* SECTION 2: Finance & Billing Overview (Admin Only) */}
              <SectionHeader
                title="Finance & Billing Overview"
                subtitle={monthLabel ? `Monthly figures for ${monthLabel}` : 'Monthly figures'}
                style={{ marginTop: spacing.xl }}
              />

              <View style={styles.grid2x2}>
                <DashboardCard
                  icon="arrow-down-circle"
                  tone="success"
                  isCurrency
                  value={formatPaiseToRupees(dashboard.finance?.incomePaise)}
                  valueColor={tones.success.fg}
                  label="This Month's Income"
                  subText="Water taxes & grants"
                  onPress={() => navigateTo(strings.finance, 'MonthlySummary')}
                  accessibilityLabel={`This month's income: ${formatPaiseToRupees(
                    dashboard.finance?.incomePaise
                  )}`}
                />

                <DashboardCard
                  icon="arrow-up-circle"
                  tone="danger"
                  isCurrency
                  value={formatPaiseToRupees(dashboard.finance?.expensePaise)}
                  valueColor={tones.danger.fg}
                  label="This Month's Expense"
                  subText="Repairs, power & wages"
                  onPress={() => navigateTo(strings.finance, 'CashBook')}
                  accessibilityLabel={`This month's expense: ${formatPaiseToRupees(
                    dashboard.finance?.expensePaise
                  )}`}
                />

                <DashboardCard
                  icon="wallet-outline"
                  tone={(dashboard.finance?.balancePaise || 0) >= 0 ? 'info' : 'danger'}
                  isCurrency
                  value={formatPaiseToRupees(dashboard.finance?.balancePaise)}
                  valueColor={
                    (dashboard.finance?.balancePaise || 0) >= 0
                      ? colors.text
                      : tones.danger.fg
                  }
                  label="Net Month Balance"
                  subText="Cash book net flow"
                  onPress={() => navigateTo(strings.finance, 'CashBook')}
                  accessibilityLabel={`Net balance: ${formatPaiseToRupees(
                    dashboard.finance?.balancePaise
                  )}`}
                />

                <DashboardCard
                  icon="receipt-outline"
                  tone={(dashboard.pendingDues?.unpaidCount || 0) > 0 ? 'warning' : 'neutral'}
                  isCurrency
                  value={formatPaiseToRupees(dashboard.pendingDues?.amountPaise)}
                  valueColor={
                    (dashboard.pendingDues?.unpaidCount || 0) > 0
                      ? tones.warning.fg
                      : undefined
                  }
                  label="Pending Dues"
                  subText={
                    dashboard.pendingDues?.unpaidCount
                      ? `${dashboard.pendingDues.unpaidCount} unpaid bills`
                      : 'No unpaid bills'
                  }
                  subTextColor={
                    (dashboard.pendingDues?.unpaidCount || 0) > 0
                      ? tones.warning.fg
                      : undefined
                  }
                  highlight={
                    (dashboard.pendingDues?.unpaidCount || 0) > 0
                      ? 'warning'
                      : 'none'
                  }
                  onPress={() =>
                    navigateTo(strings.consumers, 'BillsList', {
                      initialStatus: 'PENDING',
                      status: 'PENDING',
                    })
                  }
                  accessibilityLabel={`Pending dues: ${formatPaiseToRupees(
                    dashboard.pendingDues?.amountPaise
                  )}, ${dashboard.pendingDues?.unpaidCount || 0} unpaid bills`}
                />
              </View>

              {/* SECTION 3: Admin Quick Actions */}
              <SectionHeader
                title="Quick Actions"
                subtitle="Frequent administration workflows"
                style={{ marginTop: spacing.xl }}
              />

              <View style={styles.quickActionsList}>
                <QuickActionButton
                  icon="add-circle"
                  iconTone="info"
                  title="Add Asset"
                  subtitle="Register new water pump, borewell, or pipeline"
                  onPress={() => navigateTo(strings.assets, 'AssetForm')}
                  accessibilityLabel="Add new asset"
                />

                <QuickActionButton
                  icon="remove-circle"
                  iconTone="danger"
                  title="Record Expense"
                  subtitle="Log pipeline repair, electricity bill, or material purchase"
                  onPress={() =>
                    navigateTo(strings.finance, 'FinanceEntryForm', {
                      initialType: 'EXPENSE',
                      mode: 'EXPENSE',
                    })
                  }
                  accessibilityLabel="Record expense"
                />

                <QuickActionButton
                  icon="receipt"
                  iconTone="warning"
                  title="Generate Bills"
                  subtitle="Run monthly water tariff generation for active consumers"
                  onPress={() => navigateTo(strings.consumers, 'BillsList')}
                  accessibilityLabel="Generate monthly bills"
                />

                <QuickActionButton
                  icon="people"
                  iconTone="neutral"
                  title="Manage Workers"
                  subtitle="Add, activate, or deactivate field worker logins"
                  onPress={() => navigation.navigate('ManageWorkers')}
                  accessibilityLabel="Manage field workers"
                />
              </View>
            </View>
          ) : (
            /* ============================================================== */
            /* =================== WORKER DASHBOARD VIEW ==================== */
            /* ============================================================== */
            <View style={styles.viewSection}>
              {/* SECTION 1: Field Operations Status */}
              <SectionHeader
                title="Field Operations Status"
                subtitle="Water supply network & consumable stock"
              />

              <View style={styles.grid2x2}>
                <DashboardCard
                  icon="alert-circle"
                  tone={(dashboard.assets?.faulty || 0) > 0 ? 'danger' : 'neutral'}
                  value={dashboard.assets?.faulty ?? 0}
                  valueColor={(dashboard.assets?.faulty || 0) > 0 ? tones.danger.fg : undefined}
                  label="Faulty Assets"
                  subText={
                    (dashboard.assets?.faulty || 0) > 0
                      ? 'Requires inspection'
                      : 'All systems normal'
                  }
                  subTextColor={(dashboard.assets?.faulty || 0) > 0 ? tones.danger.fg : undefined}
                  highlight={(dashboard.assets?.faulty || 0) > 0 ? 'danger' : 'none'}
                  onPress={() =>
                    navigateTo(strings.assets, 'AssetList', {
                      initialStatus: 'FAULTY',
                      status: 'FAULTY',
                    })
                  }
                  accessibilityLabel={`Faulty assets: ${dashboard.assets?.faulty || 0}`}
                />

                <DashboardCard
                  icon="file-tray-stacked-outline"
                  tone={(dashboard.lowStockCount || 0) > 0 ? 'warning' : 'neutral'}
                  value={dashboard.lowStockCount ?? 0}
                  valueColor={(dashboard.lowStockCount || 0) > 0 ? tones.warning.fg : undefined}
                  label="Low-Stock Items"
                  subText={
                    (dashboard.lowStockCount || 0) > 0
                      ? 'Below reorder level'
                      : 'Adequate stock'
                  }
                  subTextColor={(dashboard.lowStockCount || 0) > 0 ? tones.warning.fg : undefined}
                  highlight={(dashboard.lowStockCount || 0) > 0 ? 'warning' : 'none'}
                  onPress={() =>
                    navigateTo(strings.inventory, 'InventoryList', {
                      lowStockOnly: true,
                    })
                  }
                  accessibilityLabel={`Low stock items: ${dashboard.lowStockCount || 0}`}
                />

                <DashboardCard
                  icon="construct-outline"
                  tone={(dashboard.assets?.underRepair || 0) > 0 ? 'warning' : 'neutral'}
                  value={dashboard.assets?.underRepair ?? 0}
                  valueColor={(dashboard.assets?.underRepair || 0) > 0 ? tones.warning.fg : undefined}
                  label="Under Repair"
                  subText={
                    (dashboard.assets?.underRepair || 0) > 0
                      ? 'Ongoing repairs'
                      : 'No active repairs'
                  }
                  highlight={(dashboard.assets?.underRepair || 0) > 0 ? 'warning' : 'none'}
                  onPress={() =>
                    navigateTo(strings.assets, 'AssetList', {
                      initialStatus: 'UNDER_REPAIR',
                      status: 'UNDER_REPAIR',
                    })
                  }
                  accessibilityLabel={`Under repair: ${dashboard.assets?.underRepair || 0}`}
                />

                <DashboardCard
                  icon="cube-outline"
                  tone="info"
                  value={dashboard.assets?.total ?? 0}
                  label="Total Assets"
                  subText="Borewells & tanks"
                  onPress={() => navigateTo(strings.assets, 'AssetList')}
                  accessibilityLabel={`Total assets: ${dashboard.assets?.total || 0}`}
                />
              </View>

              {/* SECTION 2: Worker Quick Actions */}
              <SectionHeader
                title="Field Quick Actions"
                subtitle="Tasks and maintenance operations"
                style={{ marginTop: spacing.xl }}
              />

              <View style={styles.quickActionsList}>
                <QuickActionButton
                  icon="add-circle"
                  iconTone="info"
                  title="Add Asset"
                  subtitle="Register newly installed tap post, valve, or pump"
                  onPress={() => navigateTo(strings.assets, 'AssetForm')}
                  accessibilityLabel="Add new asset"
                />

                <QuickActionButton
                  icon="document-text-outline"
                  iconTone="warning"
                  title="Add Note / Report Fault"
                  subtitle="Select asset from list to log inspection note or issue"
                  onPress={() => navigateTo(strings.assets, 'AssetList')}
                  accessibilityLabel="Add note or report fault"
                />

                <QuickActionButton
                  icon="arrow-up-circle-outline"
                  iconTone="success"
                  title="Use Stock"
                  subtitle="Record consumption of joints, seals, or bleaching powder"
                  onPress={() => navigateTo(strings.inventory, 'InventoryList')}
                  accessibilityLabel="Use stock consumables"
                />
              </View>
            </View>
          )
        ) : null}

        <View style={styles.bottomSpacer} />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.white,
  },
  iconButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.background,
    justifyContent: 'center',
    alignItems: 'center',
    marginLeft: spacing.xs,
  },
  scrollContent: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.lg,
    paddingBottom: spacing.xl,
  },
  loadingContainer: {
    paddingVertical: spacing.xl * 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  loadingText: {
    marginTop: spacing.md,
    fontSize: 14,
    color: colors.muted,
  },
  viewSection: {
    width: '100%',
  },
  grid2x2: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  quickActionsList: {
    gap: spacing.sm,
  },
  bottomSpacer: {
    height: spacing.xl,
  },
});
