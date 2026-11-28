/**
 * BillActionModal.js
 * Reusable modal for Admin bill lifecycle operations:
 * - Edit PENDING bill (amountPaise in rupees & notes) -> PATCH /api/bills/:id
 * - Cancel PENDING bill (optional reason) -> POST /api/bills/:id/cancel
 * - Waive PENDING bill (optional reason) -> POST /api/bills/:id/waive
 */

import React, { useState, useEffect } from 'react';
import {
  Modal,
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ActivityIndicator,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import apiClient, { getErrorMessage } from '../api/apiClient';
import { formatPaiseToRupees } from '../utils/currency';
import { strings } from '../strings';
import { colors, tones, spacing, radius } from '../theme';

export default function BillActionModal({
  visible,
  bill,
  mode, // 'EDIT' | 'CANCEL' | 'WAIVE'
  onClose,
  onSuccess,
}) {
  const [amountRupees, setAmountRupees] = useState('');
  const [notes, setNotes] = useState('');
  const [reason, setReason] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (visible && bill) {
      if (mode === 'EDIT') {
        const rupees = bill.amountPaise != null ? (bill.amountPaise / 100).toString() : '0';
        setAmountRupees(rupees);
        setNotes(bill.notes || '');
      } else {
        setReason('');
      }
      setError('');
    }
  }, [visible, bill, mode]);

  if (!visible || !bill) return null;

  const isEdit = mode === 'EDIT';
  const isCancel = mode === 'CANCEL';
  const isWaive = mode === 'WAIVE';

  const modalTitle = isEdit
    ? `Edit Bill #${bill.id}`
    : isCancel
    ? `Cancel Bill #${bill.id}`
    : `Waive Bill #${bill.id}`;

  const handleSubmit = async () => {
    setError('');
    setSubmitting(true);

    try {
      if (isEdit) {
        const num = parseFloat(amountRupees.trim());
        if (isNaN(num) || num <= 0) {
          setError('Please enter a valid bill amount greater than ₹0');
          setSubmitting(false);
          return;
        }
        const amountPaise = Math.round(num * 100);
        await apiClient.patch(`/bills/${bill.id}`, {
          amountPaise,
          notes: notes.trim() || undefined,
        });
      } else if (isCancel) {
        await apiClient.post(`/bills/${bill.id}/cancel`, {
          reason: reason.trim() || undefined,
        });
      } else if (isWaive) {
        await apiClient.post(`/bills/${bill.id}/waive`, {
          reason: reason.trim() || undefined,
        });
      }

      onSuccess?.();
      onClose();
    } catch (err) {
      setError(getErrorMessage(err, `Failed to ${mode.toLowerCase()} bill`));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.modalOverlay}
      >
        <TouchableOpacity
          style={styles.backdrop}
          activeOpacity={1}
          onPress={onClose}
        />

        <View style={styles.modalCard}>
          {/* Header */}
          <View style={styles.modalHeader}>
            <View style={{ flex: 1 }}>
              <Text style={styles.modalTitle}>{modalTitle}</Text>
              <Text style={styles.modalSubtitle} numberOfLines={1}>
                {bill.consumer?.name || 'Consumer'} • Month: {bill.month}
              </Text>
            </View>
            <TouchableOpacity
              onPress={onClose}
              disabled={submitting}
              style={styles.closeBtn}
              accessibilityLabel="Close"
            >
              <Ionicons name="close" size={22} color={colors.muted} />
            </TouchableOpacity>
          </View>

          <ScrollView style={styles.body} keyboardShouldPersistTaps="handled">
            {/* Info / Notice Banner */}
            {isCancel && (
              <View style={[styles.infoBanner, { backgroundColor: tones.danger.bg }]}>
                <Ionicons name="alert-circle-outline" size={16} color={tones.danger.fg} />
                <Text style={[styles.infoBannerText, { color: tones.danger.fg }]}>
                  Cancelling marks this bill as inactive. It will no longer count towards pending dues.
                </Text>
              </View>
            )}

            {isWaive && (
              <View style={[styles.infoBanner, { backgroundColor: tones.warning.bg }]}>
                <Ionicons name="shield-checkmark-outline" size={16} color={tones.warning.fg} />
                <Text style={[styles.infoBannerText, { color: tones.warning.fg }]}>
                  Waiving forgives this bill with Gram Panchayat approval while preserving audit records.
                </Text>
              </View>
            )}

            {isEdit && (
              <>
                <Text style={styles.inputLabel}>
                  Bill Amount (₹) <Text style={styles.requiredAsterisk}>*</Text>
                </Text>
                <View style={styles.inputWrapper}>
                  <Text style={styles.currencyPrefix}>₹</Text>
                  <TextInput
                    style={styles.amountInput}
                    value={amountRupees}
                    onChangeText={(val) => {
                      setAmountRupees(val);
                      setError('');
                    }}
                    keyboardType="decimal-pad"
                    placeholder="0.00"
                    placeholderTextColor={colors.muted}
                    editable={!submitting}
                  />
                </View>

                <Text style={styles.inputLabel}>Notes / Reason (optional)</Text>
                <TextInput
                  style={styles.textArea}
                  value={notes}
                  onChangeText={setNotes}
                  placeholder="e.g. Corrected tariff rate"
                  placeholderTextColor={colors.muted}
                  multiline
                  numberOfLines={2}
                  maxLength={300}
                  editable={!submitting}
                />
              </>
            )}

            {(isCancel || isWaive) && (
              <>
                <Text style={styles.inputLabel}>
                  Reason {isCancel ? 'for Cancellation' : 'for Waiver'} (optional)
                </Text>
                <TextInput
                  style={styles.textArea}
                  value={reason}
                  onChangeText={(val) => {
                    setReason(val);
                    setError('');
                  }}
                  placeholder={
                    isCancel
                      ? 'e.g. Duplicate bill generated or consumer moved'
                      : 'e.g. GP Council Resolution exemption'
                  }
                  placeholderTextColor={colors.muted}
                  multiline
                  numberOfLines={3}
                  maxLength={300}
                  editable={!submitting}
                />
              </>
            )}

            {/* Error Message */}
            {error ? (
              <View style={styles.errorBox}>
                <Ionicons name="alert-circle" size={15} color={tones.danger.fg} />
                <Text style={styles.errorText}>{error}</Text>
              </View>
            ) : null}
          </ScrollView>

          {/* Action Buttons */}
          <View style={styles.modalFooter}>
            <TouchableOpacity
              style={styles.cancelBtn}
              onPress={onClose}
              disabled={submitting}
            >
              <Text style={styles.cancelBtnText}>{strings.cancel || 'Cancel'}</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.confirmBtn,
                isCancel && { backgroundColor: colors.danger },
                isWaive && { backgroundColor: tones.warning.fg },
              ]}
              onPress={handleSubmit}
              disabled={submitting}
            >
              {submitting ? (
                <ActivityIndicator size="small" color={colors.white} />
              ) : (
                <Text style={styles.confirmBtnText}>
                  {isEdit ? 'Save Changes' : isCancel ? 'Cancel Bill' : 'Waive Bill'}
                </Text>
              )}
            </TouchableOpacity>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  modalOverlay: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(0,0,0,0.5)',
    padding: spacing.lg,
  },
  backdrop: {
    ...StyleSheet.absoluteFillObject,
  },
  modalCard: {
    width: '100%',
    maxWidth: 440,
    backgroundColor: colors.white,
    borderRadius: radius.lg,
    overflow: 'hidden',
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.15,
        shadowRadius: 12,
      },
      android: {
        elevation: 6,
      },
    }),
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.lg,
    paddingBottom: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  modalTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: colors.text,
  },
  modalSubtitle: {
    fontSize: 13,
    color: colors.muted,
    marginTop: 2,
  },
  closeBtn: {
    padding: spacing.xs,
  },
  body: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    maxHeight: 380,
  },
  infoBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: spacing.sm,
    borderRadius: radius.sm,
    marginBottom: spacing.md,
    gap: 6,
  },
  infoBannerText: {
    fontSize: 12,
    fontWeight: '500',
    flex: 1,
  },
  inputLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.text,
    marginBottom: 6,
    marginTop: spacing.xs,
  },
  requiredAsterisk: {
    color: colors.danger,
  },
  inputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    backgroundColor: colors.background,
    paddingHorizontal: spacing.md,
    height: 44,
    marginBottom: spacing.md,
  },
  currencyPrefix: {
    fontSize: 16,
    fontWeight: '600',
    color: colors.muted,
    marginRight: 6,
  },
  amountInput: {
    flex: 1,
    fontSize: 16,
    fontWeight: '600',
    color: colors.text,
    paddingVertical: 0,
  },
  textArea: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    backgroundColor: colors.background,
    padding: spacing.md,
    fontSize: 14,
    color: colors.text,
    minHeight: 70,
    textAlignVertical: 'top',
    marginBottom: spacing.md,
  },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: tones.danger.bg,
    padding: spacing.sm,
    borderRadius: radius.sm,
    marginTop: spacing.xs,
    gap: 6,
  },
  errorText: {
    fontSize: 12,
    color: tones.danger.fg,
    fontWeight: '500',
    flex: 1,
  },
  modalFooter: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    gap: spacing.sm,
  },
  cancelBtn: {
    paddingHorizontal: spacing.md,
    paddingVertical: 8,
    borderRadius: radius.md,
  },
  cancelBtnText: {
    fontSize: 14,
    fontWeight: '600',
    color: colors.muted,
  },
  confirmBtn: {
    backgroundColor: colors.primary,
    paddingHorizontal: spacing.lg,
    paddingVertical: 10,
    borderRadius: radius.md,
    minWidth: 100,
    alignItems: 'center',
  },
  confirmBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.white,
  },
});
