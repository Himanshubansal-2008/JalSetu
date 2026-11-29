/**
 * MainAdminOverviewScreen.js
 * Executive state-level oversight dashboard for Main Administrator (Super Admin).
 * Reuses modular JalSetu components (DashboardHeader, DashboardCard, QuickActionButton,
 * SectionHeader, ErrorBanner, PanchayatAlertCard) for a unified, maintainable UI.
 */

import React, { useState, useCallback, useRef } from 'react';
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
import DashboardHeader from '../components/DashboardHeader';
import DashboardCard from '../components/DashboardCard';
import QuickActionButton from '../components/QuickActionButton';
import SectionHeader from '../components/SectionHeader';
import ErrorBanner from '../components/ErrorBanner';
import PanchayatAlertCard from '../components/PanchayatAlertCard';
import GpInspectionModal from '../components/GpInspectionModal';
import { colors, tones, spacing, radius } from '../theme';

export default function MainAdminOverviewScreen({ navigation }) {
  const user = useAuthStore((state) => state.user);
  const logout = useAuthStore((state) => state.logout);

  const [overviewData, setOverviewData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  const hasDataRef = useRef(false);
  const requestIdRef = useRef(0);

  // Active view tab for Panchayat Oversight: 'ATTENTION' | 'ALL'
  const [activeGpView, setActiveGpView] = useState('ATTENTION');

  // GP Deep-Dive Inspection Modal state
  const [selectedGpForInspect, setSelectedGpForInspect] = useState(null);
  const [inspectModalVisible, setInspectModalVisible] = useState(false);

  // Fetch overview metrics from GET /gps/overview
  const fetchOverview = useCallback(async ({ isRefresh = false } = {}) => {
    const currentReqId = ++requestIdRef.current;

    if (isRefresh) {
      setRefreshing(true);
    } else if (!hasDataRef.current) {
      setLoading(true);
    }
    setError('');

    try {
      const res = await apiClient.get('/gps/overview');
      if (currentReqId === requestIdRef.current) {
        setOverviewData(res.data);
        hasDataRef.current = true;
        setLoading(false);
        setRefreshing(false);
      }
    } catch (err) {
      if (currentReqId === requestIdRef.current) {
        setError(getErrorMessage(err, 'Failed to fetch platform overview'));
        setLoading(false);
        setRefreshing(false);
      }
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      fetchOverview();
    }, [fetchOverview])
  );

  const handleRefresh = useCallback(() => {
    fetchOverview({ isRefresh: true });
  }, [fetchOverview]);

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

  const handleInspectGp = (gpItem) => {
    setSelectedGpForInspect(gpItem);
    setInspectModalVisible(true);
  };

  const summary = overviewData?.summary || {
    totalGps: 0,
    approvedGps: 0,
    pendingGps: 0,
    totalAssets: 0,
    faultyAssets: 0,
    underRepairAssets: 0,
    totalWorkers: 0,
    totalConsumers: 0,
    totalCollectedPaise: 0,
    totalLowStockItems: 0,
  };

  const gps = overviewData?.gps || [];
  // Gram Panchayats needing critical attention (pending approval, faulty assets, low stock)
  const alertGps = gps.filter(
    (g) => !g.isApproved || (g.stats?.faultyAssets || 0) > 0 || (g.stats?.lowStockItems || 0) > 0
  );

  const displayedGps = activeGpView === 'ATTENTION' ? alertGps : gps;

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
        locationTitle="Jal Jeevan Mission (JJM)"
        locationSubtitle="State Level Oversight • All Gram Panchayats"
        user={user}
        roleLabel="Super Admin"
        roleIcon="shield-checkmark"
        roleTone="info"
        onPressProfile={() => navigation.navigate('ProfileTab')}
        onLogout={handleLogout}
        rightActions={
          <TouchableOpacity
            onPress={() => navigation.navigate('PanchayatsTab')}
            style={styles.iconButton}
            activeOpacity={0.7}
            accessibilityRole="button"
            accessibilityLabel="Panchayat Directory"
          >
            <Ionicons name="business-outline" size={20} color={colors.primary} />
          </TouchableOpacity>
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
        {loading && !overviewData ? (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="large" color={colors.primary} />
            <Text style={styles.loadingText}>Loading dashboard metrics...</Text>
          </View>
        ) : null}

        {/* Error Banner with Retry */}
        <ErrorBanner
          title="Could not load dashboard"
          error={error}
          onRetry={() => fetchOverview()}
          retryLabel="Retry"
        />

        {overviewData ? (
          <View style={styles.viewSection}>
            {/* Pending Registrations Callout Card */}
            {summary.pendingGps > 0 ? (
              <TouchableOpacity
                style={styles.pendingCalloutCard}
                onPress={() => navigation.navigate('ApprovalsTab')}
                activeOpacity={0.85}
                accessibilityRole="button"
                accessibilityLabel={`${summary.pendingGps} Gram Panchayats awaiting approval`}
              >
                <View style={styles.calloutIconCircle}>
                  <Ionicons name="time" size={24} color="#B45309" />
                </View>
                <View style={styles.calloutTextBox}>
                  <Text style={styles.calloutTitle}>
                    {summary.pendingGps} Gram Panchayat{summary.pendingGps > 1 ? 's' : ''} Awaiting Approval
                  </Text>
                  <Text style={styles.calloutSubtitle}>
                    Tap to review registrations and grant login access
                  </Text>
                </View>
                <View style={styles.calloutActionBtn}>
                  <Text style={styles.calloutActionBtnText}>Review</Text>
                  <Ionicons name="arrow-forward" size={14} color="#FFFFFF" style={{ marginLeft: 4 }} />
                </View>
              </TouchableOpacity>
            ) : null}

            {/* SECTION 1: Operational Metrics (Water Supply Operations) */}
            <SectionHeader
              title="Water Supply Operations"
              subtitle="State-wide assets & consumable inventory status"
            />

            <View style={styles.grid2x2}>
              <DashboardCard
                icon="cube-outline"
                tone="info"
                value={summary.totalAssets}
                label="Total Assets"
                subText="Pumps, borewells & lines"
                onPress={() => navigation.navigate('PanchayatsTab')}
                accessibilityLabel={`Total assets: ${summary.totalAssets}`}
              />

              <DashboardCard
                icon="alert-circle"
                tone={summary.faultyAssets > 0 ? 'danger' : 'neutral'}
                value={summary.faultyAssets}
                valueColor={summary.faultyAssets > 0 ? tones.danger.fg : undefined}
                label="Faulty Assets"
                subText={summary.faultyAssets > 0 ? 'Requires attention' : 'All operational'}
                subTextColor={summary.faultyAssets > 0 ? tones.danger.fg : undefined}
                highlight={summary.faultyAssets > 0 ? 'danger' : 'none'}
                onPress={() => setActiveGpView('ATTENTION')}
                accessibilityLabel={`Faulty assets: ${summary.faultyAssets}`}
              />

              <DashboardCard
                icon="construct-outline"
                tone={summary.underRepairAssets > 0 ? 'warning' : 'neutral'}
                value={summary.underRepairAssets}
                valueColor={summary.underRepairAssets > 0 ? tones.warning.fg : undefined}
                label="Under Repair"
                subText={summary.underRepairAssets > 0 ? 'Active servicing' : 'None under repair'}
                highlight={summary.underRepairAssets > 0 ? 'warning' : 'none'}
                onPress={() => navigation.navigate('PanchayatsTab')}
                accessibilityLabel={`Under repair assets: ${summary.underRepairAssets}`}
              />

              <DashboardCard
                icon="file-tray-stacked-outline"
                tone={summary.totalLowStockItems > 0 ? 'warning' : 'neutral'}
                value={summary.totalLowStockItems}
                valueColor={summary.totalLowStockItems > 0 ? tones.warning.fg : undefined}
                label="Low-Stock Items"
                subText={summary.totalLowStockItems > 0 ? 'Below reorder level' : 'Stock levels healthy'}
                subTextColor={summary.totalLowStockItems > 0 ? tones.warning.fg : undefined}
                highlight={summary.totalLowStockItems > 0 ? 'warning' : 'none'}
                onPress={() => setActiveGpView('ATTENTION')}
                accessibilityLabel={`Low stock items: ${summary.totalLowStockItems}`}
              />
            </View>

            {/* SECTION 2: Platform Financial & Coverage Overview */}
            <SectionHeader
              title="Finance & Coverage Overview"
              subtitle="State-wide revenue & consumer network coverage"
              style={{ marginTop: spacing.xl }}
            />

            <View style={styles.grid2x2}>
              <DashboardCard
                icon="arrow-down-circle"
                tone="success"
                isCurrency
                value={formatPaiseToRupees(summary.totalCollectedPaise)}
                valueColor={tones.success.fg}
                label="Total Tax Collected"
                subText="Water tariff revenue"
                onPress={() => navigation.navigate('PanchayatsTab')}
                accessibilityLabel={`Total water tax collected: ${formatPaiseToRupees(
                  summary.totalCollectedPaise
                )}`}
              />

              <DashboardCard
                icon="business-outline"
                tone="info"
                value={summary.totalGps}
                label="Gram Panchayats"
                subText={`${summary.approvedGps} active • ${summary.pendingGps} pending`}
                highlight={summary.pendingGps > 0 ? 'warning' : 'none'}
                onPress={() => navigation.navigate('PanchayatsTab')}
                accessibilityLabel={`Total Gram Panchayats: ${summary.totalGps}`}
              />

              <DashboardCard
                icon="people-outline"
                tone="info"
                value={summary.totalConsumers}
                label="Total Consumers"
                subText="Connected households"
                onPress={() => navigation.navigate('PanchayatsTab')}
                accessibilityLabel={`Total households: ${summary.totalConsumers}`}
              />

              <DashboardCard
                icon="construct"
                tone="neutral"
                value={summary.totalWorkers}
                label="Field Workers"
                subText="Operators & linemen"
                onPress={() => navigation.navigate('PanchayatsTab')}
                accessibilityLabel={`Field workers: ${summary.totalWorkers}`}
              />
            </View>

            {/* SECTION 3: Executive Quick Actions */}
            <SectionHeader
              title="Quick Actions"
              subtitle="Frequent executive oversight workflows"
              style={{ marginTop: spacing.xl }}
            />

            <View style={styles.quickActionsList}>
              <QuickActionButton
                icon="checkbox-outline"
                iconTone="warning"
                title="Review Approvals"
                subtitle={
                  summary.pendingGps > 0
                    ? `${summary.pendingGps} Gram Panchayats awaiting verification`
                    : 'Verify incoming Gram Panchayat registrations'
                }
                onPress={() => navigation.navigate('ApprovalsTab')}
                accessibilityLabel="Review pending Gram Panchayat approvals"
              />

              <QuickActionButton
                icon="business"
                iconTone="info"
                title="Inspect Panchayats"
                subtitle="Browse directory, live metrics & village status"
                onPress={() => navigation.navigate('PanchayatsTab')}
                accessibilityLabel="Inspect Gram Panchayats"
              />

              <QuickActionButton
                icon="shield-checkmark"
                iconTone="neutral"
                title="Governance & Audit Logs"
                subtitle="Super Admin credentials, platform security & system controls"
                onPress={() => navigation.navigate('ProfileTab')}
                accessibilityLabel="System Governance and Audit Logs"
              />
            </View>

            {/* SECTION 4: Panchayat Oversight & Attention */}
            <SectionHeader
              title="Panchayat Oversight"
              subtitle="Live health & field alerts across all Panchayats"
              style={{ marginTop: spacing.xl }}
              rightElement={
                <TouchableOpacity
                  onPress={() => navigation.navigate('PanchayatsTab')}
                  accessibilityRole="button"
                  accessibilityLabel="View full directory"
                >
                  <Text style={styles.viewAllLink}>Directory ({gps.length})</Text>
                </TouchableOpacity>
              }
            />

            {/* View Switcher Chips */}
            <View style={styles.segmentContainer}>
              <TouchableOpacity
                style={[
                  styles.segmentBtn,
                  activeGpView === 'ATTENTION' && styles.segmentBtnActive,
                ]}
                onPress={() => setActiveGpView('ATTENTION')}
                activeOpacity={0.75}
              >
                <Ionicons
                  name="alert-circle"
                  size={14}
                  color={activeGpView === 'ATTENTION' ? colors.primary : colors.muted}
                  style={{ marginRight: 4 }}
                />
                <Text
                  style={[
                    styles.segmentBtnText,
                    activeGpView === 'ATTENTION' && styles.segmentBtnTextActive,
                  ]}
                >
                  Needs Attention ({alertGps.length})
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.segmentBtn,
                  activeGpView === 'ALL' && styles.segmentBtnActive,
                ]}
                onPress={() => setActiveGpView('ALL')}
                activeOpacity={0.75}
              >
                <Ionicons
                  name="business"
                  size={14}
                  color={activeGpView === 'ALL' ? colors.primary : colors.muted}
                  style={{ marginRight: 4 }}
                />
                <Text
                  style={[
                    styles.segmentBtnText,
                    activeGpView === 'ALL' && styles.segmentBtnTextActive,
                  ]}
                >
                  All Panchayats ({gps.length})
                </Text>
              </TouchableOpacity>
            </View>

            {/* Panchayat Cards List */}
            {displayedGps.length === 0 ? (
              <View style={styles.allClearCard}>
                <Ionicons name="checkmark-circle" size={28} color={tones.success.fg} />
                <Text style={styles.allClearTitle}>All Systems Operational</Text>
                <Text style={styles.allClearSubtitle}>
                  {activeGpView === 'ATTENTION'
                    ? 'No critical asset breakdowns or pending approvals at this time.'
                    : 'No Gram Panchayats found.'}
                </Text>
              </View>
            ) : (
              displayedGps.map((g) => (
                <PanchayatAlertCard
                  key={String(g.id)}
                  gp={g}
                  onInspect={handleInspectGp}
                />
              ))
            )}
          </View>
        ) : null}

        <View style={styles.bottomSpacer} />
      </ScrollView>

      {/* GP Deep-Dive Inspection Modal */}
      <GpInspectionModal
        visible={inspectModalVisible}
        gp={selectedGpForInspect}
        onClose={() => setInspectModalVisible(false)}
        onApproveSuccess={() => fetchOverview({ isRefresh: true })}
        navigation={navigation}
      />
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
  pendingCalloutCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FEF3C7',
    borderWidth: 1.5,
    borderColor: '#FDE68A',
    borderRadius: radius.md,
    padding: spacing.md,
    marginBottom: spacing.lg,
    shadowColor: colors.shadow,
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 1,
  },
  calloutIconCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#FDE68A',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: spacing.md,
  },
  calloutTextBox: {
    flex: 1,
  },
  calloutTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#92400E',
  },
  calloutSubtitle: {
    fontSize: 12,
    color: '#B45309',
    marginTop: 2,
  },
  calloutActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.primary,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: radius.sm,
    marginLeft: spacing.sm,
  },
  calloutActionBtnText: {
    color: colors.white,
    fontSize: 12,
    fontWeight: '700',
  },
  grid2x2: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  quickActionsList: {
    gap: spacing.sm,
  },
  viewAllLink: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.primary,
  },
  segmentContainer: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginBottom: spacing.md,
  },
  segmentBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: radius.pill,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.border,
  },
  segmentBtnActive: {
    backgroundColor: tones.info.bg,
    borderColor: colors.primary,
  },
  segmentBtnText: {
    fontSize: 12,
    fontWeight: '600',
    color: colors.muted,
  },
  segmentBtnTextActive: {
    color: colors.primary,
    fontWeight: '700',
  },
  allClearCard: {
    backgroundColor: colors.white,
    borderRadius: radius.md,
    padding: spacing.lg,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: spacing.md,
  },
  allClearTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: tones.success.fg,
    marginTop: spacing.xs,
  },
  allClearSubtitle: {
    fontSize: 13,
    color: colors.muted,
    textAlign: 'center',
    marginTop: 2,
  },
  bottomSpacer: {
    height: spacing.xl,
  },
});
