/**
 * BillPreviewModal.js
 * In-app interactive Bill / Receipt preview modal.
 * Allows viewing the complete formatted bill details on screen and sharing
 * as PDF or WhatsApp text summary, or recording payment.
 */

import React, { useState } from 'react';
import {
  Modal,
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  StyleSheet,
  Alert,
  Share,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { formatPaiseToRupees } from '../utils/currency';
import {
  formatMonthName,
  formatPaymentDate,
  generateAndShareBillPdf,
  shareBillText,
} from '../utils/billPdf';
import StatusBadge from './StatusBadge';
import { colors, tones, spacing, radius } from '../theme';

export default function BillPreviewModal({
  visible,
  bill,
  consumer,
  gp,
  onClose,
  onPay,
}) {
  const [sharing, setSharing] = useState(false);
  const [copiedUpi, setCopiedUpi] = useState(false);

  if (!visible || !bill) return null;

  const resolvedConsumer = consumer || bill.consumer || {};
  const resolvedGp = gp || bill.gp || {};

  const isPaid = bill.status === 'PAID';
  const isPending = bill.status === 'PENDING';
  const isCancelled = bill.status === 'CANCELLED';
  const isWaived = bill.status === 'WAIVED';

  const billIdShort = bill.id ? bill.id.slice(0, 8).toUpperCase() : '00000000';
  const billNumber = bill.billNumber || `BILL-${billIdShort}`;
  const billingMonth = formatMonthName(bill.month);
  const amountFormatted = formatPaiseToRupees(bill.amountPaise || 0);

  const handleShare = async () => {
    if (sharing) return;
    try {
      setSharing(true);
      await shareBillText({
        bill,
        consumer: resolvedConsumer,
        gp: resolvedGp,
      });
    } catch {
      try {
        await generateAndShareBillPdf({
          bill,
          consumer: resolvedConsumer,
          gp: resolvedGp,
        });
      } catch {
        // Handled inside utility
      }
    } finally {
      setSharing(false);
    }
  };

  const handleCopyUpi = async (upiId) => {
    if (!upiId) return;
    try {
      setCopiedUpi(true);
      setTimeout(() => setCopiedUpi(false), 2500);
      await Share.share({
        message: upiId,
        title: 'Water Tax UPI ID',
      });
    } catch (_) {
      Alert.alert('Water Tax UPI ID', upiId);
    }
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <View style={styles.backdrop}>
        <View style={styles.sheetContainer}>
          {/* Header */}
          <View style={styles.modalHeader}>
            <View style={{ flex: 1 }}>
              <Text style={styles.sheetTitle}>
                {isPaid ? 'Payment Receipt' : 'Water Supply Bill'}
              </Text>
              <Text style={styles.sheetSubtitle} numberOfLines={1}>
                {billNumber} • {billingMonth}
              </Text>
            </View>
            <TouchableOpacity
              onPress={onClose}
              style={styles.closeBtn}
              accessibilityLabel="Close bill preview"
            >
              <Ionicons name="close-circle" size={26} color={colors.muted} />
            </TouchableOpacity>
          </View>

          <ScrollView
            contentContainerStyle={styles.scrollContent}
            showsVerticalScrollIndicator={false}
          >
            {/* Paper Bill Card */}
            <View style={styles.billPaper}>
              {/* Top Watermark & GP Banner */}
              <View style={styles.gpBanner}>
                <View style={styles.waterIconCircle}>
                  <Ionicons name="water" size={22} color={colors.primary} />
                </View>
                <Text style={styles.gpNameText} numberOfLines={1}>
                  {resolvedGp.name || 'Gram Panchayat Water Board'}
                </Text>
                {resolvedGp.village ? (
                  <Text style={styles.gpLocationText}>
                    {resolvedGp.village}
                    {resolvedGp.district ? `, ${resolvedGp.district}` : ''}
                    {resolvedGp.state ? ` (${resolvedGp.state})` : ''}
                  </Text>
                ) : null}
              </View>

              {/* Status Badge */}
              <View style={styles.statusBadgeWrap}>
                <StatusBadge
                  label={
                    isPaid
                      ? 'PAID & VERIFIED'
                      : isCancelled
                      ? 'CANCELLED'
                      : isWaived
                      ? 'WAIVED'
                      : 'PAYMENT DUE'
                  }
                  tone={
                    isPaid
                      ? 'success'
                      : isCancelled
                      ? 'neutral'
                      : 'danger'
                  }
                />
              </View>

              {/* Divider */}
              <View style={styles.dashedDivider} />

              {/* Consumer & Bill Metadata */}
              <View style={styles.sectionBlock}>
                <View style={styles.metaRow}>
                  <Text style={styles.metaLabel}>Consumer Name</Text>
                  <Text style={styles.metaValue}>{resolvedConsumer.name || 'Consumer'}</Text>
                </View>
                {resolvedConsumer.houseNumber ? (
                  <View style={styles.metaRow}>
                    <Text style={styles.metaLabel}>House Number</Text>
                    <Text style={styles.metaValue}>{resolvedConsumer.houseNumber}</Text>
                  </View>
                ) : null}
                {resolvedConsumer.phone ? (
                  <View style={styles.metaRow}>
                    <Text style={styles.metaLabel}>Phone</Text>
                    <Text style={styles.metaValue}>{resolvedConsumer.phone}</Text>
                  </View>
                ) : null}
                <View style={styles.metaRow}>
                  <Text style={styles.metaLabel}>Billing Month</Text>
                  <Text style={styles.metaValue}>{billingMonth}</Text>
                </View>
                {bill.createdAt ? (
                  <View style={styles.metaRow}>
                    <Text style={styles.metaLabel}>Bill Date</Text>
                    <Text style={styles.metaValue}>{formatPaymentDate(bill.createdAt)}</Text>
                  </View>
                ) : null}
              </View>

              {/* Divider */}
              <View style={styles.dashedDivider} />

              {/* Charges Summary */}
              <View style={styles.sectionBlock}>
                <View style={styles.chargeRow}>
                  <Text style={styles.chargeLabel}>Monthly Water Supply Tariff</Text>
                  <Text style={styles.chargeAmount}>{amountFormatted}</Text>
                </View>

                <View style={[styles.chargeRow, styles.totalRow]}>
                  <Text style={styles.totalLabel}>Total Payable</Text>
                  <Text style={styles.totalAmount}>{amountFormatted}</Text>
                </View>
              </View>

              {/* Payment Details if Paid */}
              {isPaid ? (
                <View style={styles.paidDetailsBox}>
                  <View style={styles.paidDetailsHeader}>
                    <Ionicons name="checkmark-circle" size={16} color={tones.success.fg} style={{ marginRight: 6 }} />
                    <Text style={styles.paidDetailsTitle}>Payment Receipt Details</Text>
                  </View>
                  <View style={styles.metaRow}>
                    <Text style={styles.metaLabel}>Paid On</Text>
                    <Text style={styles.metaValue}>{formatPaymentDate(bill.paidAt)}</Text>
                  </View>
                  <View style={styles.metaRow}>
                    <Text style={styles.metaLabel}>Payment Mode</Text>
                    <Text style={styles.metaValue}>{bill.mode || 'Cash'}</Text>
                  </View>
                  {bill.reference ? (
                    <View style={styles.metaRow}>
                      <Text style={styles.metaLabel}>Reference / UTR</Text>
                      <Text style={styles.metaValue}>{bill.reference}</Text>
                    </View>
                  ) : null}
                </View>
              ) : null}

              {/* UPI ID if Pending */}
              {isPending && resolvedGp.upiId ? (
                <View style={styles.upiBox}>
                  <Text style={styles.upiLabel}>Official Water Tax UPI ID</Text>
                  <TouchableOpacity
                    style={styles.upiCopyRow}
                    onPress={() => handleCopyUpi(resolvedGp.upiId)}
                    activeOpacity={0.7}
                  >
                    <Text style={styles.upiValue}>{resolvedGp.upiId}</Text>
                    <View style={styles.copyPill}>
                      <Ionicons
                        name={copiedUpi ? 'checkmark' : 'copy-outline'}
                        size={12}
                        color={copiedUpi ? tones.success.fg : colors.primary}
                        style={{ marginRight: 3 }}
                      />
                      <Text
                        style={[
                          styles.copyPillText,
                          copiedUpi && { color: tones.success.fg },
                        ]}
                      >
                        {copiedUpi ? 'Copied' : 'Copy'}
                      </Text>
                    </View>
                  </TouchableOpacity>
                </View>
              ) : null}
            </View>

            {/* Single Unified Share Button */}
            <View style={styles.actionButtonGroup}>
              <TouchableOpacity
                style={styles.shareBtn}
                onPress={handleShare}
                disabled={sharing}
                activeOpacity={0.8}
                accessibilityRole="button"
                accessibilityLabel={isPaid ? 'Share Receipt' : 'Share Bill'}
              >
                {sharing ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <>
                    <Ionicons name="share-social" size={18} color="#FFFFFF" style={{ marginRight: 8 }} />
                    <Text style={styles.shareBtnText}>
                      Share {isPaid ? 'Receipt' : 'Bill'}
                    </Text>
                  </>
                )}
              </TouchableOpacity>
            </View>

            {/* Record Payment Button (for Admin if Pending) */}
            {isPending && onPay ? (
              <TouchableOpacity
                style={styles.recordPayBtn}
                onPress={() => {
                  onClose();
                  onPay(bill);
                }}
                activeOpacity={0.8}
              >
                <Ionicons name="wallet-outline" size={18} color="#FFFFFF" style={{ marginRight: 6 }} />
                <Text style={styles.recordPayBtnText}>Record Payment</Text>
              </TouchableOpacity>
            ) : null}

            <View style={{ height: spacing.lg }} />
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.55)',
    justifyContent: 'flex-end',
  },
  sheetContainer: {
    backgroundColor: colors.background,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    maxHeight: '92%',
    minHeight: '65%',
    shadowColor: '#000',
    shadowOpacity: 0.15,
    shadowOffset: { width: 0, height: -4 },
    shadowRadius: 10,
    elevation: 10,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: colors.white,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.lg,
    paddingBottom: spacing.md,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  sheetTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: colors.text,
  },
  sheetSubtitle: {
    fontSize: 12,
    color: colors.muted,
    marginTop: 2,
  },
  closeBtn: {
    padding: 4,
  },
  scrollContent: {
    padding: spacing.lg,
  },
  billPaper: {
    backgroundColor: colors.white,
    borderRadius: radius.md,
    padding: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
    shadowColor: '#000',
    shadowOpacity: 0.05,
    shadowOffset: { width: 0, height: 2 },
    shadowRadius: 4,
    elevation: 2,
    marginBottom: spacing.md,
  },
  gpBanner: {
    alignItems: 'center',
    marginBottom: spacing.sm,
  },
  waterIconCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: tones.info.bg,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: spacing.xs,
  },
  gpNameText: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.text,
    textAlign: 'center',
  },
  gpLocationText: {
    fontSize: 12,
    color: colors.muted,
    marginTop: 1,
    textAlign: 'center',
  },
  statusBadgeWrap: {
    alignItems: 'center',
    marginVertical: spacing.xs,
  },
  dashedDivider: {
    height: 1,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderStyle: 'dashed',
    marginVertical: spacing.md,
  },
  sectionBlock: {
    gap: 6,
  },
  metaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 2,
  },
  metaLabel: {
    fontSize: 13,
    color: colors.muted,
  },
  metaValue: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.text,
  },
  chargeRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 2,
  },
  chargeLabel: {
    fontSize: 13,
    color: colors.text,
  },
  chargeAmount: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.text,
  },
  totalRow: {
    marginTop: spacing.xs,
    paddingTop: spacing.xs,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
  },
  totalLabel: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.text,
  },
  totalAmount: {
    fontSize: 18,
    fontWeight: '800',
    color: colors.primary,
  },
  paidDetailsBox: {
    backgroundColor: tones.success.bg,
    borderRadius: radius.sm,
    padding: spacing.sm + 2,
    marginTop: spacing.md,
    borderWidth: 1,
    borderColor: '#BBF7D0',
  },
  paidDetailsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: spacing.xs,
  },
  paidDetailsTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: tones.success.fg,
  },
  upiBox: {
    backgroundColor: '#F8FAFC',
    borderRadius: radius.sm,
    padding: spacing.sm + 2,
    marginTop: spacing.md,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  upiLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: colors.muted,
    textTransform: 'uppercase',
  },
  upiCopyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 4,
  },
  upiValue: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.primary,
  },
  copyPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: tones.info.bg,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: radius.pill,
  },
  copyPillText: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.primary,
  },
  actionButtonGroup: {
    marginBottom: spacing.xs,
  },
  shareBtn: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#16A34A',
    paddingVertical: 13,
    borderRadius: radius.md,
    shadowColor: '#16A34A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 3,
    elevation: 2,
  },
  shareBtnText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
  recordPayBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.success || '#16A34A',
    paddingVertical: 13,
    borderRadius: radius.md,
    marginTop: spacing.xs,
  },
  recordPayBtnText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
});
