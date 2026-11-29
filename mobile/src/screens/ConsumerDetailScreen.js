/**
 * ConsumerDetailScreen.js
 * Screen displaying full details of a single consumer, profile metadata,
 * prominent total dues / all clear summary card, and chronological billing history.
 */

import React, { useState, useLayoutEffect, useCallback, useRef } from 'react';
import {
  View,
  Text,
  FlatList,
  RefreshControl,
  ActivityIndicator,
  TouchableOpacity,
  Linking,
  Alert,
  StyleSheet,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import apiClient, { getErrorMessage } from '../api/apiClient';
import { useAuthStore } from '../store/authStore';
import { formatPaiseToRupees } from '../utils/currency';
import { formatDisplay, isoToDateString } from '../utils/dateUtil';
import { strings } from '../strings';
import { colors, tones, spacing, radius } from '../theme';
import StatusBadge from '../components/StatusBadge';
import PayBillModal from '../components/PayBillModal';
import BillActionModal from '../components/BillActionModal';
import { generateAndShareBillPdf } from '../utils/billPdf';

// Formats YYYY-MM to readable string e.g. "November 2026"
function formatMonthName(monthStr) {
  if (!monthStr || typeof monthStr !== 'string') return '';
  const parts = monthStr.split('-');
  if (parts.length < 2) return monthStr;
  const year = parseInt(parts[0], 10);
  const month = parseInt(parts[1], 10);
  if (isNaN(year) || isNaN(month)) return monthStr;
  const d = new Date(Date.UTC(year, month - 1, 1));
  return d.toLocaleDateString('en-IN', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  });
}

// Formats payment timestamp to display date
function formatPaymentDate(dateVal) {
  if (!dateVal) return '';
  const iso = typeof dateVal === 'string' ? dateVal : dateVal.toISOString?.() || '';
  const dateOnly = isoToDateString(iso);
  return formatDisplay(dateOnly) || dateOnly;
}

export default function ConsumerDetailScreen({ route, navigation }) {
  const user = useAuthStore((state) => state.user);
  const isAdmin =
    user?.role === 'ADMIN' ||
    user?.role === 'admin' ||
    user?.role?.toUpperCase() === 'ADMIN';

  const consumerId =
    route.params?.consumerId ||
    route.params?.id ||
    route.params?.consumer?.id;

  const initialConsumer = route.params?.consumer;

  const [consumer, setConsumer] = useState(initialConsumer || null);
  const [loading, setLoading] = useState(!initialConsumer);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [unpayingBillId, setUnpayingBillId] = useState(null);
  const [reopeningBillId, setReopeningBillId] = useState(null);
  const [selectedBillForPay, setSelectedBillForPay] = useState(null);
  const [payModalVisible, setPayModalVisible] = useState(false);
  const [actionBill, setActionBill] = useState(null);
  const [actionModalMode, setActionModalMode] = useState(null); // 'EDIT' | 'CANCEL' | 'WAIVE'
  const [sharingPdfBillId, setSharingPdfBillId] = useState(null);

  const hasDataRef = useRef(!!initialConsumer);
  const requestIdRef = useRef(0);

  // Set header title and admin edit action
  useLayoutEffect(() => {
    navigation.setOptions({
      title: consumer?.name || strings.consumerDetails,
      headerRight: () =>
        isAdmin && consumer ? (
          <TouchableOpacity
            onPress={() =>
              navigation.navigate('ConsumerForm', { consumer })
            }
            style={styles.headerEditBtn}
            accessibilityRole="button"
            accessibilityLabel={strings.editConsumer}
          >
            <Ionicons
              name="create-outline"
              size={18}
              color={colors.primary}
              style={{ marginRight: 4 }}
            />
            <Text style={styles.headerEditText}>{strings.editEntry || 'Edit'}</Text>
          </TouchableOpacity>
        ) : null,
    });
  }, [navigation, consumer, isAdmin]);

  // Fetch consumer details from backend
  const fetchConsumer = useCallback(
    async ({ isRefresh = false } = {}) => {
      if (!consumerId || !isAdmin) return;

      const currentReqId = ++requestIdRef.current;
      if (isRefresh) {
        setRefreshing(true);
      } else if (!hasDataRef.current) {
        setLoading(true);
      }
      setError('');

      try {
        const res = await apiClient.get(`/consumers/${consumerId}`);
        if (currentReqId !== requestIdRef.current) return;

        const data = res.data?.consumer || null;
        setConsumer(data);
        hasDataRef.current = true;
      } catch (err) {
        if (currentReqId !== requestIdRef.current) return;
        setError(getErrorMessage(err));
      } finally {
        if (currentReqId === requestIdRef.current) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    },
    [consumerId]
  );

  // Re-fetch on focus
  useFocusEffect(
    useCallback(() => {
      fetchConsumer();
    }, [fetchConsumer])
  );

  // Handle Pay Now for a pending bill
  const handlePayNow = (bill) => {
    if (!isAdmin) return;
    const billWithConsumer = {
      ...bill,
      consumer: bill.consumer || {
        name: consumer?.name,
        houseNumber: consumer?.houseNumber,
      },
    };
    setSelectedBillForPay(billWithConsumer);
    setPayModalVisible(true);
  };

  // Share Bill / Receipt PDF
  const handleShareBill = async (bill) => {
    if (sharingPdfBillId) return;
    setSharingPdfBillId(bill.id);
    try {
      await generateAndShareBillPdf({
        bill,
        consumer: bill.consumer || consumer,
      });
    } finally {
      setSharingPdfBillId(null);
    }
  };

  const handleUnpayBill = (bill) => {
    if (!isAdmin) return;
    Alert.alert(
      'Reverse Bill Payment',
      `Are you sure you want to reverse payment for ${bill.month}? This will mark the bill as pending and void the ledger receipt.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Reverse Payment',
          style: 'destructive',
          onPress: async () => {
            setUnpayingBillId(bill.id);
            try {
              await apiClient.post(`/bills/${bill.id}/unpay`);
              await fetchConsumer({ isRefresh: true });
            } catch (err) {
              Alert.alert('Reversal Failed', getErrorMessage(err));
            } finally {
              setUnpayingBillId(null);
            }
          },
        },
      ]
    );
  };

  // Reopen Action for Cancelled or Waived Bill
  const handleReopenBill = (bill) => {
    if (!isAdmin) return;
    Alert.alert(
      'Reopen Bill',
      `Reopen bill #${bill.id} (${bill.month}) for ${consumer?.name || 'this consumer'}? This will restore it to PENDING status so it can be paid or edited.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Reopen Bill',
          onPress: async () => {
            setReopeningBillId(bill.id);
            try {
              await apiClient.post(`/bills/${bill.id}/reopen`);
              await fetchConsumer({ isRefresh: true });
            } catch (err) {
              Alert.alert('Reopen Failed', getErrorMessage(err));
            } finally {
              setReopeningBillId(null);
            }
          },
        },
      ]
    );
  };

  const isInactive = consumer && !consumer.isActive;
  const totalDues = consumer?.totalDuesPaise ?? consumer?.pendingDuesPaise ?? 0;
  const totalPaid = consumer?.totalPaidPaise ?? 0;
  const bills = consumer?.bills || [];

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


  const renderItem = ({ item: bill }) => {
              const isPaid = bill.status === 'PAID';
              const _isPending = bill.status === 'PENDING';
              const isCancelled = bill.status === 'CANCELLED';
              const isWaived = bill.status === 'WAIVED';

              return (
                <View
                  key={bill.id}
                  style={[
                    styles.billRowCard,
                    isPaid
                      ? styles.billRowCardPaid
                      : isCancelled || isWaived
                      ? styles.billRowCardInactive
                      : styles.billRowCardPending,
                  ]}
                >
                  {/* Top Bill Info Row: Month & Amount */}
                  <View style={styles.billTopRow}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.billMonthText}>
                        {formatMonthName(bill.month)}
                      </Text>
                      {bill.reference ? (
                        <Text style={styles.billRefText}>
                          Ref: {bill.reference}
                        </Text>
                      ) : null}
                    </View>

                    <Text
                      style={[
                        styles.billAmountText,
                        (isCancelled || isWaived) && styles.billAmountInactive,
                      ]}
                    >
                      {formatPaiseToRupees(bill.amountPaise)}
                    </Text>
                  </View>

                  {/* Reason notice if cancelled or waived */}
                  {(isCancelled || isWaived) && bill.cancelReason ? (
                    <View style={styles.cancelReasonNotice}>
                      <Ionicons name="information-circle-outline" size={12} color={colors.muted} />
                      <Text style={styles.cancelReasonText} numberOfLines={2}>
                        Reason: {bill.cancelReason}
                      </Text>
                    </View>
                  ) : null}

                  {/* Bottom Bill Info Row: Status Pill & Actions */}
                  <View style={styles.billBottomRow}>
                    {isPaid ? (
                      <View style={styles.paidInfoRow}>
                        <View style={styles.paidStatusWrap}>
                          <StatusBadge
                            label="PAID"
                            tone="success"
                            icon={
                              <Ionicons
                                name="checkmark-circle"
                                size={12}
                                color={tones.success.fg}
                              />
                            }
                          />
                          <Text style={styles.paidMetaText} numberOfLines={1}>
                            Paid on {formatPaymentDate(bill.paidAt)} • {bill.mode || 'Cash'}
                          </Text>
                        </View>

                        <View style={styles.paidButtonsRow}>
                          {isAdmin ? (
                            <TouchableOpacity
                              style={styles.reverseBtn}
                              onPress={() => handleUnpayBill(bill)}
                              disabled={unpayingBillId === bill.id}
                              accessibilityRole="button"
                              accessibilityLabel="Reverse Payment"
                            >
                              {unpayingBillId === bill.id ? (
                                <ActivityIndicator size="small" color={tones.danger.fg} />
                              ) : (
                                <>
                                  <Ionicons
                                    name="arrow-undo-outline"
                                    size={13}
                                    color={tones.danger.fg}
                                    style={{ marginRight: 3 }}
                                  />
                                  <Text style={styles.reverseBtnText}>Reverse</Text>
                                </>
                              )}
                            </TouchableOpacity>
                          ) : null}

                          <TouchableOpacity
                            style={styles.shareBtn}
                            onPress={() => handleShareBill(bill)}
                            disabled={sharingPdfBillId === bill.id}
                            accessibilityRole="button"
                            accessibilityLabel={strings.shareReceiptPdf || 'Share Receipt PDF'}
                          >
                            {sharingPdfBillId === bill.id ? (
                              <ActivityIndicator size="small" color={colors.primary} />
                            ) : (
                              <>
                                <Ionicons
                                  name="share-outline"
                                  size={14}
                                  color={colors.primary}
                                  style={{ marginRight: 4 }}
                                />
                                <Text style={styles.shareBtnText}>
                                  {strings.shareReceiptPdf || 'Share Receipt'}
                                </Text>
                              </>
                            )}
                          </TouchableOpacity>
                        </View>
                      </View>
                    ) : isCancelled || isWaived ? (
                      <View style={styles.inactiveActionRow}>
                        <StatusBadge
                          label={isCancelled ? 'CANCELLED' : 'WAIVED'}
                          tone={isCancelled ? 'neutral' : 'warning'}
                          icon={
                            <Ionicons
                              name={isCancelled ? 'close-circle' : 'shield-checkmark'}
                              size={12}
                              color={isCancelled ? colors.muted : tones.warning.fg}
                            />
                          }
                        />

                        {isAdmin ? (
                          <TouchableOpacity
                            style={styles.reopenBtn}
                            onPress={() => handleReopenBill(bill)}
                            disabled={reopeningBillId === bill.id}
                            accessibilityRole="button"
                            accessibilityLabel="Reopen Bill"
                          >
                            {reopeningBillId === bill.id ? (
                              <ActivityIndicator size="small" color={colors.primary} />
                            ) : (
                              <>
                                <Ionicons
                                  name="refresh-outline"
                                  size={13}
                                  color={colors.primary}
                                  style={{ marginRight: 3 }}
                                />
                                <Text style={styles.reopenBtnText}>Reopen</Text>
                              </>
                            )}
                          </TouchableOpacity>
                        ) : null}
                      </View>
                    ) : (
                      <View style={styles.pendingActionRow}>
                        <StatusBadge
                          label="Pending"
                          tone="danger"
                          icon={
                            <Ionicons
                              name="time-outline"
                              size={12}
                              color={tones.danger.fg}
                            />
                          }
                        />

                        <View style={styles.pendingButtonsRow}>
                          {isAdmin ? (
                            <>
                              <TouchableOpacity
                                style={styles.billMiniActionBtn}
                                onPress={() => {
                                  setActionBill({ ...bill, consumer });
                                  setActionModalMode('EDIT');
                                }}
                                accessibilityRole="button"
                                accessibilityLabel="Edit Bill"
                              >
                                <Ionicons name="pencil-outline" size={13} color={colors.primary} />
                                <Text style={styles.billMiniActionText}>Edit</Text>
                              </TouchableOpacity>

                              <TouchableOpacity
                                style={styles.billMiniActionBtn}
                                onPress={() => {
                                  setActionBill({ ...bill, consumer });
                                  setActionModalMode('WAIVE');
                                }}
                                accessibilityRole="button"
                                accessibilityLabel="Waive Bill"
                              >
                                <Ionicons name="shield-outline" size={13} color={tones.warning.fg} />
                                <Text style={[styles.billMiniActionText, { color: tones.warning.fg }]}>Waive</Text>
                              </TouchableOpacity>

                              <TouchableOpacity
                                style={styles.billMiniActionBtn}
                                onPress={() => {
                                  setActionBill({ ...bill, consumer });
                                  setActionModalMode('CANCEL');
                                }}
                                accessibilityRole="button"
                                accessibilityLabel="Cancel Bill"
                              >
                                <Ionicons name="close-circle-outline" size={13} color={colors.danger} />
                                <Text style={[styles.billMiniActionText, { color: colors.danger }]}>Cancel</Text>
                              </TouchableOpacity>
                            </>
                          ) : null}

                          <TouchableOpacity
                            style={styles.shareBtn}
                            onPress={() => handleShareBill(bill)}
                            disabled={sharingPdfBillId === bill.id}
                            accessibilityRole="button"
                            accessibilityLabel={strings.shareBillPdf || 'Share Bill PDF'}
                          >
                            {sharingPdfBillId === bill.id ? (
                              <ActivityIndicator size="small" color={colors.primary} />
                            ) : (
                              <>
                                <Ionicons
                                  name="share-outline"
                                  size={14}
                                  color={colors.primary}
                                  style={{ marginRight: 4 }}
                                />
                                <Text style={styles.shareBtnText}>
                                  {strings.shareBillPdf || 'Share Bill'}
                                </Text>
                              </>
                            )}
                          </TouchableOpacity>

                          {/* Pay Now Button */}
                          {isAdmin ? (
                            <TouchableOpacity
                              style={styles.payNowBtn}
                              onPress={() => handlePayNow(bill)}
                              activeOpacity={0.8}
                              accessibilityRole="button"
                              accessibilityLabel={`${strings.payNow} for ${bill.month}`}
                            >
                              <Ionicons
                                name="wallet-outline"
                                size={13}
                                color={colors.white}
                                style={{ marginRight: 4 }}
                              />
                              <Text style={styles.payNowBtnText}>
                                {strings.payNow}
                              </Text>
                            </TouchableOpacity>
                          ) : null}
                        </View>
                      </View>
                    )}
                  </View>
                </View>
              );
  };

  const renderEmpty = () => (
    <View style={styles.emptyBillsCard}>
      <Ionicons
        name="document-text-outline"
        size={40}
        color={colors.muted}
        style={{ marginBottom: spacing.xs }}
      />
      <Text style={styles.emptyBillsText}>{strings.noBillsYet}</Text>
    </View>
  );

  const renderHeader = () => (
    <>
      {/* Loading state */}
      {loading && !consumer ? (
        <View style={styles.centered}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      ) : error && !consumer ? (
        <View style={styles.errorContainer}>
          <Ionicons
            name="alert-circle-outline"
            size={40}
            color={colors.danger}
            style={{ marginBottom: spacing.sm }}
          />
          <Text style={styles.errorText}>{error}</Text>
          <TouchableOpacity
            style={styles.retryButton}
            onPress={() => fetchConsumer()}
            activeOpacity={0.8}
            accessibilityRole="button"
            accessibilityLabel="Retry fetching consumer details"
          >
            <Text style={styles.retryButtonText}>{strings.retry || 'Retry'}</Text>
          </TouchableOpacity>
        </View>
      ) : consumer ? (
        <>
          {/* Error Banner when refreshed */}
          {error ? (
            <View style={styles.errorBanner}>
              <Ionicons
                name="alert-circle-outline"
                size={18}
                color={colors.danger}
                style={{ marginRight: spacing.xs }}
              />
              <Text style={styles.errorText}>{error}</Text>
              <TouchableOpacity
                style={styles.retryMiniButton}
                onPress={() => fetchConsumer()}
                activeOpacity={0.8}
              >
                <Text style={styles.retryMiniButtonText}>{strings.retry || 'Retry'}</Text>
              </TouchableOpacity>
            </View>
          ) : null}

          {/* 1. Consumer Profile Card */}
          <View style={[styles.profileCard, isInactive && styles.profileCardInactive]}>
            <View style={styles.profileHeaderRow}>
              <View style={styles.nameContainer}>
                <Text style={styles.consumerName}>{consumer.name}</Text>
                <View style={styles.houseBadge}>
                  <Text style={styles.houseBadgeText}>{consumer.houseNumber}</Text>
                </View>
              </View>

              {isInactive ? (
                <View style={styles.inactiveBadge}>
                  <Text style={styles.inactiveBadgeText}>
                    {strings.inactiveStatus}
                  </Text>
                </View>
              ) : (
                <View style={styles.activeBadge}>
                  <Text style={styles.activeBadgeText}>
                    {strings.activeStatus}
                  </Text>
                </View>
              )}
            </View>

            {/* Phone Number */}
            {consumer.phone ? (
              <TouchableOpacity
                style={styles.phoneRow}
                onPress={() => Linking.openURL(`tel:${consumer.phone}`)}
                activeOpacity={0.7}
              >
                <Ionicons
                  name="call-outline"
                  size={15}
                  color={colors.primary}
                  style={{ marginRight: 6 }}
                />
                <Text style={styles.phoneText}>{consumer.phone}</Text>
                <Ionicons
                  name="open-outline"
                  size={13}
                  color={colors.muted}
                  style={{ marginLeft: 4 }}
                />
              </TouchableOpacity>
            ) : null}

            {/* Monthly Tariff */}
            <View style={styles.tariffRow}>
              <Text style={styles.tariffLabel}>{strings.monthlyTariff}:</Text>
              <Text style={styles.tariffValue}>
                {formatPaiseToRupees(consumer.monthlyChargePaise)}
                <Text style={styles.tariffSuffix}>{strings.monthlyRateSuffix}</Text>
              </Text>
            </View>
          </View>

          {/* 2. Total Pending Dues Summary Card */}
          <View style={styles.duesSummaryCard}>
            {/* Pending Dues Box */}
            <View
              style={[
                styles.duesBox,
                totalDues > 0 ? styles.duesBoxPending : styles.duesBoxCleared,
              ]}
            >
              <View style={styles.duesBoxHeader}>
                <Ionicons
                  name={totalDues > 0 ? 'alert-circle' : 'checkmark-circle'}
                  size={18}
                  color={totalDues > 0 ? tones.danger.fg : tones.success.fg}
                  style={{ marginRight: 6 }}
                />
                <Text style={styles.duesBoxTitle}>
                  {strings.totalPendingDues}
                </Text>
              </View>

              <Text
                style={[
                  styles.duesBoxAmount,
                  { color: totalDues > 0 ? tones.danger.fg : tones.success.fg },
                ]}
              >
                {totalDues > 0
                  ? formatPaiseToRupees(totalDues)
                  : `${formatPaiseToRupees(0)} (${strings.allClear})`}
              </Text>
            </View>

            {/* Paid Summary Row */}
            <View style={styles.paidRow}>
              <Text style={styles.paidLabel}>{strings.totalPaid}:</Text>
              <Text style={styles.paidValue}>
                {formatPaiseToRupees(totalPaid)}
              </Text>
            </View>
          </View>

          {/* 3. Chronological Bills List (Billing History) */}
          <View style={styles.sectionHeaderRow}>
            <View style={styles.sectionTitleWithIcon}>
              <Ionicons
                name="receipt-outline"
                size={18}
                color={colors.primary}
                style={{ marginRight: 6 }}
              />
              <Text style={styles.sectionTitle}>{strings.billingHistory}</Text>
            </View>
            <View style={styles.billsCountBadge}>
              <Text style={styles.billsCountText}>{bills.length}</Text>
            </View>
          </View>

        </>
      ) : null}
    </>
  );

  return (
    <>
      <FlatList
        data={consumer ? bills : []}
        keyExtractor={(bill) => String(bill.id)}
        renderItem={renderItem}
        ListHeaderComponent={renderHeader}
        ListEmptyComponent={consumer ? renderEmpty : null}
        style={styles.container}
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => fetchConsumer({ isRefresh: true })}
            colors={[colors.primary]}
          />
        }
      />
    {/* Pay Bill Modal */}
    <PayBillModal
      visible={payModalVisible}
      bill={selectedBillForPay}
      onClose={() => {
        setPayModalVisible(false);
        setSelectedBillForPay(null);
      }}
      onSuccess={async () => {
        setPayModalVisible(false);
        setSelectedBillForPay(null);
        await fetchConsumer({ isRefresh: true });
      }}
    />

    {/* Edit / Cancel / Waive Bill Modal */}
    <BillActionModal
      visible={Boolean(actionModalMode && actionBill)}
      bill={actionBill}
      mode={actionModalMode}
      onClose={() => {
        setActionModalMode(null);
        setActionBill(null);
      }}
      onSuccess={async () => {
        setActionModalMode(null);
        setActionBill(null);
        await fetchConsumer({ isRefresh: true });
      }}
    />
  </>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  scrollContent: {
    padding: spacing.md,
    paddingBottom: spacing.xl * 2,
  },
  centered: {
    paddingVertical: spacing.xl * 2,
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerEditBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
  },
  headerEditText: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.primary,
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: tones.danger.bg,
    padding: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.danger,
    marginBottom: spacing.md,
  },
  errorText: {
    flex: 1,
    color: tones.danger.fg,
    fontSize: 13,
    fontWeight: '600',
  },
  profileCard: {
    backgroundColor: colors.white,
    borderRadius: radius.md,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: spacing.md,
    shadowColor: colors.shadow,
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.06,
    shadowRadius: 2,
    elevation: 1,
  },
  profileCardInactive: {
    backgroundColor: '#F8FAFC',
    opacity: 0.8,
  },
  profileHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: spacing.xs,
  },
  nameContainer: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: spacing.xs + 2,
  },
  consumerName: {
    fontSize: 20,
    fontWeight: '700',
    color: colors.text,
  },
  houseBadge: {
    backgroundColor: '#F1F5F9',
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: '#CBD5E1',
  },
  houseBadgeText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.muted,
  },
  activeBadge: {
    backgroundColor: tones.success.bg,
    paddingHorizontal: spacing.sm,
    paddingVertical: 3,
    borderRadius: radius.pill,
  },
  activeBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: tones.success.fg,
  },
  inactiveBadge: {
    backgroundColor: '#E2E8F0',
    paddingHorizontal: spacing.sm,
    paddingVertical: 3,
    borderRadius: radius.pill,
  },
  inactiveBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.muted,
    textTransform: 'uppercase',
  },
  phoneRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: spacing.xs,
    alignSelf: 'flex-start',
  },
  phoneText: {
    fontSize: 14,
    color: colors.primary,
    fontWeight: '600',
  },
  tariffRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    marginTop: spacing.md,
    paddingTop: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  tariffLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.muted,
  },
  tariffValue: {
    fontSize: 17,
    fontWeight: '700',
    color: colors.text,
  },
  tariffSuffix: {
    fontSize: 13,
    fontWeight: '400',
    color: colors.muted,
  },
  duesSummaryCard: {
    backgroundColor: colors.white,
    borderRadius: radius.md,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: spacing.lg,
    shadowColor: colors.shadow,
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 1,
  },
  duesBox: {
    borderRadius: radius.sm + 2,
    padding: spacing.md,
    borderWidth: 1,
  },
  duesBoxPending: {
    backgroundColor: tones.danger.bg,
    borderColor: tones.danger.fg,
  },
  duesBoxCleared: {
    backgroundColor: tones.success.bg,
    borderColor: tones.success.fg,
  },
  duesBoxHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 4,
  },
  duesBoxTitle: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.text,
  },
  duesBoxAmount: {
    fontSize: 22,
    fontWeight: '800',
    letterSpacing: 0.3,
  },
  paidRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: spacing.sm,
    paddingTop: spacing.xs + 2,
  },
  paidLabel: {
    fontSize: 13,
    color: colors.muted,
    fontWeight: '500',
  },
  paidValue: {
    fontSize: 15,
    fontWeight: '700',
    color: tones.success.fg,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.sm,
  },
  sectionTitleWithIcon: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.text,
  },
  billsCountBadge: {
    backgroundColor: tones.info.bg,
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    borderRadius: radius.pill,
  },
  billsCountText: {
    fontSize: 12,
    fontWeight: '700',
    color: tones.info.fg,
  },
  emptyBillsCard: {
    backgroundColor: colors.white,
    borderRadius: radius.md,
    padding: spacing.xl,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.border,
  },
  emptyBillsText: {
    fontSize: 13,
    color: colors.muted,
    fontStyle: 'italic',
  },
  billRowCard: {
    backgroundColor: colors.white,
    borderRadius: radius.md,
    padding: spacing.md,
    marginBottom: spacing.sm,
    borderWidth: 1,
    borderColor: colors.border,
    shadowColor: colors.shadow,
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 2,
    elevation: 1,
  },
  billRowCardPaid: {
    borderLeftWidth: 4,
    borderLeftColor: tones.success.fg,
  },
  billRowCardPending: {
    borderLeftWidth: 4,
    borderLeftColor: tones.danger.fg,
  },
  billTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: spacing.xs,
  },
  billMonthText: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.text,
  },
  billRefText: {
    fontSize: 11,
    color: colors.muted,
    marginTop: 2,
  },
  billAmountText: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.text,
  },
  billBottomRow: {
    marginTop: spacing.xs,
    paddingTop: spacing.xs,
    borderTopWidth: 1,
    borderTopColor: '#F8FAFC',
  },
  paidInfoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: spacing.xs,
  },
  paidStatusWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    flexWrap: 'wrap',
    gap: spacing.xs,
  },
  shareBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.sm,
    paddingVertical: 5,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.primary,
    backgroundColor: tones.info.bg,
  },
  shareBtnText: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.primary,
  },
  pendingButtonsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  guardContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: spacing.xl,
    backgroundColor: colors.background,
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
    lineHeight: 20,
  },
  paidMetaText: {
    fontSize: 12,
    color: colors.muted,
    flex: 1,
  },
  pendingActionRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  payNowBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.primary,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs + 2,
    borderRadius: radius.sm + 2,
    minHeight: 32,
  },
  payNowBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.white,
  },
  paidButtonsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  reverseBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: tones.danger.bg,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: 'rgba(239, 68, 68, 0.2)',
  },
  reverseBtnText: {
    fontSize: 11,
    fontWeight: '600',
    color: tones.danger.fg,
  },
  errorContainer: {
    backgroundColor: tones.danger.bg,
    borderRadius: radius.md,
    padding: spacing.xl,
    alignItems: 'center',
    justifyContent: 'center',
    margin: spacing.lg,
    borderWidth: 1,
    borderColor: '#F8B4B4',
  },
  retryButton: {
    backgroundColor: colors.white,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: tones.danger.fg,
    marginTop: spacing.md,
  },
  retryButtonText: {
    fontSize: 14,
    fontWeight: '700',
    color: tones.danger.fg,
  },
  retryMiniButton: {
    backgroundColor: colors.white,
    paddingHorizontal: spacing.sm + 4,
    paddingVertical: 2,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: tones.danger.fg,
    marginLeft: spacing.sm,
  },
  retryMiniButtonText: {
    fontSize: 12,
    fontWeight: '700',
    color: tones.danger.fg,
  },
  billRowCardInactive: {
    borderLeftWidth: 4,
    borderLeftColor: colors.muted,
    backgroundColor: '#FAFAFA',
  },
  billAmountInactive: {
    color: colors.muted,
    textDecorationLine: 'line-through',
  },
  cancelReasonNotice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#F3F4F6',
    paddingHorizontal: spacing.sm,
    paddingVertical: 3,
    borderRadius: 4,
    marginTop: spacing.xs,
  },
  cancelReasonText: {
    fontSize: 11,
    color: colors.muted,
    flex: 1,
    fontStyle: 'italic',
  },
  inactiveActionRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  reopenBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: tones.info.bg,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: 'rgba(59, 130, 246, 0.2)',
  },
  reopenBtnText: {
    fontSize: 11,
    fontWeight: '600',
    color: colors.primary,
  },
  billMiniActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.background,
    paddingHorizontal: 7,
    paddingVertical: 5,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.border,
    gap: 3,
  },
  billMiniActionText: {
    fontSize: 11,
    fontWeight: '600',
    color: colors.primary,
  },
});
