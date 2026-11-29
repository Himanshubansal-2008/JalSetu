/**
 * ConsumersScreen.js
 * Admin-only Consumers list screen in the JalSetu mobile app.
 *
 * Features:
 * - Admin route guard protecting /api/consumers
 * - Live search filtering by consumer name or house number with clear × button
 * - Quick jump button to Monthly Bills screen
 * - Pull-to-refresh and useFocusEffect re-fetching
 * - Card displaying Name, House Number, Phone, Monthly Tariff, Pending Dues / No Dues pill, Inactive badge
 * - Tapping navigates to Consumer Detail; + Add button navigates to ConsumerFormScreen
 */

import React, { useState, useCallback, useRef } from 'react';
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  RefreshControl,
  ActivityIndicator,
  Alert,
  StyleSheet,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import apiClient, { getErrorMessage } from '../api/apiClient';
import { useAuthStore } from '../store/authStore';
import { formatPaiseToRupees } from '../utils/currency';
import EmptyState from '../components/EmptyState';
import SearchBar from '../components/SearchBar';
import ErrorBanner from '../components/ErrorBanner';
import BillPreviewModal from '../components/BillPreviewModal';
import PayBillModal from '../components/PayBillModal';
import { strings } from '../strings';
import { colors, tones, spacing, radius } from '../theme';

export default function ConsumersScreen({ navigation }) {
  const user = useAuthStore((state) => state.user);
  const role = (user?.role || '').toUpperCase();
  const isSuperAdmin = role === 'SUPER_ADMIN' || Boolean(user?.isSuperAdmin || user?.isMainAdmin);
  const isAdmin = role === 'ADMIN' || isSuperAdmin;

  // Data state
  const [consumers, setConsumers] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [initialLoading, setInitialLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  // Bill preview & pay modal states
  const [previewBill, setPreviewBill] = useState(null);
  const [previewConsumer, setPreviewConsumer] = useState(null);
  const [previewModalVisible, setPreviewModalVisible] = useState(false);
  const [loadingBillConsumerId, setLoadingBillConsumerId] = useState(null);
  const [selectedBillForPay, setSelectedBillForPay] = useState(null);
  const [payModalVisible, setPayModalVisible] = useState(false);

  const hasDataRef = useRef(false);
  const requestIdRef = useRef(0);

  const handleSeeBill = async (consumerItem) => {
    try {
      setLoadingBillConsumerId(consumerItem.id);
      const res = await apiClient.get(`/consumers/${consumerItem.id}`);
      const fullConsumer = res.data?.consumer;
      const bills = fullConsumer?.bills || [];
      if (bills.length > 0) {
        const targetBill = bills.find((b) => b.status === 'PENDING') || bills[0];
        setPreviewBill({ ...targetBill, consumer: fullConsumer, gp: fullConsumer?.gp });
        setPreviewConsumer(fullConsumer);
        setPreviewModalVisible(true);
      } else {
        Alert.alert(
          'No Bills Found',
          `No water bills have been generated for ${consumerItem.name} yet.\n\nWould you like to open Monthly Bills to generate bills for your Gram Panchayat?`,
          [
            { text: 'Cancel', style: 'cancel' },
            {
              text: 'Go to Bills',
              onPress: () => navigation.navigate('BillsList'),
            },
          ]
        );
      }
    } catch (err) {
      Alert.alert('Unable to Load Bill', getErrorMessage(err));
    } finally {
      setLoadingBillConsumerId(null);
    }
  };

  const handlePayFromPreview = (billToPay) => {
    setSelectedBillForPay(billToPay);
    setPayModalVisible(true);
  };

  // Fetch consumers from backend
  const fetchConsumers = useCallback(
    async ({ isRefresh = false, search = searchQuery } = {}) => {
      if (!isAdmin) return;

      const currentReqId = ++requestIdRef.current;
      if (isRefresh) {
        setRefreshing(true);
      } else if (!hasDataRef.current) {
        setInitialLoading(true);
      }
      setError('');

      try {
        const params = {
          page: 1,
          limit: 100,
        };
        if (search && search.trim()) {
          params.search = search.trim();
        }

        const response = await apiClient.get('/consumers', { params });
        if (currentReqId !== requestIdRef.current) return;

        const data = Array.isArray(response.data)
          ? response.data
          : (response.data?.consumers || response.data?.items || []);
        setConsumers(data);
        hasDataRef.current = true;
      } catch (err) {
        if (currentReqId !== requestIdRef.current) return;
        setError(getErrorMessage(err));
      } finally {
        if (currentReqId === requestIdRef.current) {
          setInitialLoading(false);
          setRefreshing(false);
        }
      }
    },
    [isAdmin, searchQuery]
  );

  // Re-fetch on focus
  useFocusEffect(
    useCallback(() => {
      if (isAdmin) {
        fetchConsumers();
      }
    }, [isAdmin, fetchConsumers])
  );

  // Pull-to-refresh handler
  const handleRefresh = useCallback(() => {
    fetchConsumers({ isRefresh: true });
  }, [fetchConsumers]);

  // Search input change handler
  const handleSearchChange = (text) => {
    setSearchQuery(text);
    fetchConsumers({ search: text });
  };

  const handleClearSearch = () => {
    setSearchQuery('');
    fetchConsumers({ search: '' });
  };

  // Admin route guard
  if (!isAdmin) {
    return (
      <View style={styles.guardContainer}>
        <Ionicons name="shield-outline" size={56} color={colors.muted} />
        <Text style={styles.guardTitle}>{strings.adminAccessOnly}</Text>
        <Text style={styles.guardMessage}>{strings.adminAccessOnlyMessage}</Text>
      </View>
    );
  }

  // Render Consumer Card
  const renderConsumerCard = ({ item }) => {
    const isInactive = !item.isActive;
    const hasDues = (item.pendingDuesPaise || 0) > 0;

    return (
      <TouchableOpacity
        style={[styles.card, isInactive && styles.cardInactive]}
        onPress={() =>
          navigation.navigate('ConsumerDetail', {
            consumerId: item.id,
            id: item.id,
            consumer: item,
          })
        }
        activeOpacity={0.7}
        accessibilityRole="button"
        accessibilityLabel={`${item.name}, House ${item.houseNumber}`}
      >
        {/* Top Row: Name, House Badge, and Inactive Status */}
        <View style={styles.cardHeaderRow}>
          <View style={styles.nameAndHouseContainer}>
            <Text style={styles.consumerName} numberOfLines={1}>
              {item.name}
            </Text>
            <View style={styles.houseBadge}>
              <Text style={styles.houseBadgeText}>{item.houseNumber}</Text>
            </View>
          </View>

          {isInactive ? (
            <View style={styles.inactiveBadge}>
              <Text style={styles.inactiveBadgeText}>
                {strings.inactiveStatus}
              </Text>
            </View>
          ) : (
            <Ionicons name="chevron-forward" size={16} color={colors.muted} />
          )}
        </View>

        {/* Middle Row: Phone number */}
        {item.phone ? (
          <View style={styles.phoneRow}>
            <Ionicons
              name="call-outline"
              size={13}
              color={colors.muted}
              style={{ marginRight: 4 }}
            />
            <Text style={styles.phoneText}>{item.phone}</Text>
          </View>
        ) : null}

        {/* Bottom Row: Monthly Tariff, Dues Indicator & See Bill Button */}
        <View style={styles.cardFooterRow}>
          <View style={styles.tariffContainer}>
            <Text style={styles.tariffAmount}>
              {formatPaiseToRupees(item.monthlyChargePaise)}
              <Text style={styles.tariffSuffix}>{strings.monthlyRateSuffix}</Text>
            </Text>
          </View>

          <View style={styles.footerRightActions}>
            {hasDues ? (
              <View style={styles.dueBadge}>
                <Text style={styles.dueBadgeText}>
                  {strings.duePrefix}
                  {formatPaiseToRupees(item.pendingDuesPaise)}
                </Text>
              </View>
            ) : (
              <View style={styles.noDuesBadge}>
                <Text style={styles.noDuesBadgeText}>{strings.noDues}</Text>
              </View>
            )}

            <TouchableOpacity
              style={styles.seeBillButton}
              onPress={() => handleSeeBill(item)}
              disabled={loadingBillConsumerId === item.id}
              activeOpacity={0.75}
              accessibilityRole="button"
              accessibilityLabel={`See bill for ${item.name}`}
            >
              {loadingBillConsumerId === item.id ? (
                <ActivityIndicator size="small" color={colors.primary} />
              ) : (
                <>
                  <Ionicons name="receipt-outline" size={13} color={colors.primary} style={{ marginRight: 3 }} />
                  <Text style={styles.seeBillButtonText}>See Bill</Text>
                </>
              )}
            </TouchableOpacity>
          </View>
        </View>
      </TouchableOpacity>
    );
  };

  return (
    <View style={styles.container}>
      {/* Search Bar & Quick Action Row */}
      <View style={styles.topControlSection}>
        <SearchBar
          value={searchQuery}
          onChangeText={handleSearchChange}
          onClear={handleClearSearch}
          placeholder={strings.searchConsumersPlaceholder}
          containerStyle={{ marginBottom: spacing.xs }}
        />

        {/* Quick Jump to Bills & Add Consumer Action Bar */}
        <View style={styles.actionsBar}>
          <TouchableOpacity
            style={styles.billsJumpButton}
            onPress={() => navigation.navigate('BillsList')}
            activeOpacity={0.8}
            accessibilityRole="button"
            accessibilityLabel={strings.monthlyBills}
          >
            <Ionicons
              name="receipt-outline"
              size={15}
              color={colors.primary}
              style={{ marginRight: 5 }}
            />
            <Text style={styles.billsJumpButtonText}>{strings.monthlyBills}</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.addConsumerButton}
            onPress={() => navigation.navigate('ConsumerForm')}
            activeOpacity={0.8}
            accessibilityRole="button"
            accessibilityLabel={strings.addConsumer}
          >
            <Ionicons
              name="add"
              size={18}
              color={colors.white}
              style={{ marginRight: 2 }}
            />
            <Text style={styles.addConsumerButtonText}>
              {strings.addConsumer}
            </Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Error Message Banner */}
      <ErrorBanner
        error={error}
        onRetry={() => fetchConsumers()}
        retryLabel={strings.retry || 'Retry'}
      />

      {/* Loading Indicator */}
      {initialLoading ? (
        <View style={styles.centered}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      ) : (
        <FlatList
          data={consumers}
          keyExtractor={(item) => item.id}
          renderItem={renderConsumerCard}
          contentContainerStyle={styles.listContent}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={handleRefresh}
              colors={[colors.primary]}
            />
          }
          ListEmptyComponent={
            <EmptyState
              title={
                searchQuery
                  ? strings.noConsumersMatchSearch
                  : strings.noConsumersFound
              }
              actionLabel={searchQuery ? undefined : strings.addConsumer}
              onAction={
                searchQuery
                  ? undefined
                  : () => navigation.navigate('ConsumerForm')
              }
            />
          }
        />
      )}

      {/* Interactive Bill / Receipt Preview Modal */}
      <BillPreviewModal
        visible={previewModalVisible}
        bill={previewBill}
        consumer={previewConsumer}
        gp={previewConsumer?.gp}
        onClose={() => setPreviewModalVisible(false)}
        onPay={handlePayFromPreview}
      />

      {/* Record Payment Modal */}
      <PayBillModal
        visible={payModalVisible}
        bill={selectedBillForPay}
        onClose={() => {
          setPayModalVisible(false);
          setSelectedBillForPay(null);
        }}
        onSuccess={() => {
          setPayModalVisible(false);
          setSelectedBillForPay(null);
          setPreviewModalVisible(false);
          fetchConsumers({ isRefresh: true });
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  centered: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  guardContainer: {
    flex: 1,
    backgroundColor: colors.background,
    justifyContent: 'center',
    alignItems: 'center',
    padding: spacing.xl,
  },
  guardTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: colors.text,
    marginTop: spacing.md,
    marginBottom: spacing.xs,
  },
  guardMessage: {
    fontSize: 14,
    color: colors.muted,
    textAlign: 'center',
    maxWidth: 300,
  },
  topControlSection: {
    backgroundColor: colors.white,
    paddingHorizontal: spacing.md,
    paddingTop: spacing.sm,
    paddingBottom: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  actionsBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: spacing.sm,
    gap: spacing.sm,
  },
  billsJumpButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: tones.info.bg,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs + 3,
    borderRadius: radius.sm + 2,
    borderWidth: 1,
    borderColor: colors.primary,
  },
  billsJumpButtonText: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.primary,
  },
  addConsumerButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.primary,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs + 3,
    borderRadius: radius.sm + 2,
  },
  addConsumerButtonText: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.white,
  },
  listContent: {
    padding: spacing.md,
    paddingBottom: spacing.xl * 2,
  },
  card: {
    backgroundColor: colors.white,
    borderRadius: radius.md,
    padding: spacing.md,
    marginBottom: spacing.sm + 2,
    borderWidth: 1,
    borderColor: colors.border,
    shadowColor: colors.shadow,
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 1,
  },
  cardInactive: {
    opacity: 0.65,
    backgroundColor: '#F8FAFC',
  },
  cardHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  nameAndHouseContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    marginRight: spacing.xs,
  },
  consumerName: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.text,
    marginRight: spacing.xs,
  },
  houseBadge: {
    backgroundColor: '#F1F5F9',
    paddingHorizontal: spacing.xs + 2,
    paddingVertical: 1,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: '#CBD5E1',
  },
  houseBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.muted,
  },
  inactiveBadge: {
    backgroundColor: '#E2E8F0',
    paddingHorizontal: spacing.xs + 2,
    paddingVertical: 1,
    borderRadius: radius.sm,
  },
  inactiveBadgeText: {
    fontSize: 10,
    fontWeight: '700',
    color: colors.muted,
    textTransform: 'uppercase',
  },
  phoneRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: spacing.xs + 2,
  },
  phoneText: {
    fontSize: 13,
    color: colors.muted,
  },
  cardFooterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: spacing.xs,
    paddingTop: spacing.xs + 2,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  tariffContainer: {
    flexDirection: 'row',
    alignItems: 'baseline',
  },
  tariffAmount: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.text,
  },
  tariffSuffix: {
    fontSize: 12,
    fontWeight: '400',
    color: colors.muted,
  },
  dueBadge: {
    backgroundColor: tones.danger.bg,
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: tones.danger.fg,
  },
  dueBadgeText: {
    fontSize: 12,
    fontWeight: '700',
    color: tones.danger.fg,
  },
  noDuesBadge: {
    backgroundColor: tones.success.bg,
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    borderRadius: radius.pill,
  },
  noDuesBadgeText: {
    fontSize: 12,
    fontWeight: '600',
    color: tones.success.fg,
  },
  footerRightActions: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
  },
  seeBillButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: tones.info.bg,
    borderWidth: 1,
    borderColor: colors.primary,
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: radius.pill,
  },
  seeBillButtonText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.primary,
  },
});
