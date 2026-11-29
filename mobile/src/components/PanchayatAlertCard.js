/**
 * PanchayatAlertCard.js
 * Summary card for Gram Panchayat oversight showing location, verification status,
 * active operational alert badges (faulty assets, low stock, total connections),
 * administrator contact, and tap-to-inspect trigger.
 */

import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import StatusBadge from './StatusBadge';
import { colors, tones, spacing, radius } from '../theme';

export default function PanchayatAlertCard({
  gp,
  onInspect,
  style,
}) {
  if (!gp) return null;

  const isApproved = Boolean(gp.isApproved);
  const stats = gp.stats || {};
  const hasAlerts = (stats.faultyAssets || 0) > 0 || (stats.lowStockItems || 0) > 0;

  const badgeLabel = !isApproved ? 'PENDING' : hasAlerts ? 'ALERT' : 'APPROVED';
  const badgeTone = !isApproved ? 'danger' : hasAlerts ? 'warning' : 'success';

  return (
    <TouchableOpacity
      style={[styles.gpAlertCard, style]}
      onPress={() => onInspect?.(gp)}
      activeOpacity={0.75}
      accessibilityRole="button"
      accessibilityLabel={`Inspect Gram Panchayat ${gp.name}`}
    >
      <View style={styles.gpAlertHeader}>
        <View style={styles.locationContainer}>
          <Text style={styles.gpAlertName} numberOfLines={1}>
            {gp.name}
          </Text>
          <Text style={styles.gpAlertLocation} numberOfLines={1}>
            {gp.village}, {gp.district} ({gp.state})
          </Text>
        </View>
        <StatusBadge label={badgeLabel} tone={badgeTone} />
      </View>

      {/* Status & alert tags */}
      <View style={styles.alertPillsRow}>
        {!isApproved ? (
          <View style={[styles.badgeTag, { backgroundColor: tones.warning.bg }]}>
            <Ionicons name="time" size={12} color={tones.warning.fg} style={{ marginRight: 4 }} />
            <Text style={[styles.badgeTagText, { color: tones.warning.fg }]}>
              Registration Pending
            </Text>
          </View>
        ) : null}

        {(stats.faultyAssets || 0) > 0 ? (
          <View style={[styles.badgeTag, { backgroundColor: tones.danger.bg }]}>
            <Ionicons name="warning" size={12} color={tones.danger.fg} style={{ marginRight: 4 }} />
            <Text style={[styles.badgeTagText, { color: tones.danger.fg }]}>
              {stats.faultyAssets} Faulty Asset{stats.faultyAssets > 1 ? 's' : ''}
            </Text>
          </View>
        ) : null}

        {(stats.lowStockItems || 0) > 0 ? (
          <View style={[styles.badgeTag, { backgroundColor: tones.warning.bg }]}>
            <Ionicons name="alert-circle" size={12} color={tones.warning.fg} style={{ marginRight: 4 }} />
            <Text style={[styles.badgeTagText, { color: tones.warning.fg }]}>
              {stats.lowStockItems} Low Stock
            </Text>
          </View>
        ) : null}

        <View style={[styles.badgeTag, { backgroundColor: '#F1F5F9' }]}>
          <Ionicons name="water" size={12} color={colors.text} style={{ marginRight: 4 }} />
          <Text style={[styles.badgeTagText, { color: colors.text }]}>
            {stats.totalAssets || 0} Assets
          </Text>
        </View>

        <View style={[styles.badgeTag, { backgroundColor: '#F1F5F9' }]}>
          <Ionicons name="people" size={12} color={colors.text} style={{ marginRight: 4 }} />
          <Text style={[styles.badgeTagText, { color: colors.text }]}>
            {stats.totalConsumers || 0} Homes
          </Text>
        </View>
      </View>

      {gp.admin ? (
        <Text style={styles.gpAdminContact} numberOfLines={1}>
          Admin: {gp.admin.name} • {gp.admin.phone}
        </Text>
      ) : null}

      <View style={styles.inspectHintRow}>
        <Text style={styles.inspectHintText}>Tap to view full panchayat data & operations</Text>
        <Ionicons name="chevron-forward" size={14} color={colors.primary} />
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  gpAlertCard: {
    backgroundColor: colors.white,
    borderRadius: radius.md,
    padding: spacing.md,
    marginBottom: spacing.sm,
    borderWidth: 1,
    borderColor: colors.border,
    shadowColor: colors.shadow,
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.03,
    shadowRadius: 2,
    elevation: 1,
  },
  gpAlertHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
  },
  locationContainer: {
    flex: 1,
    marginRight: spacing.sm,
  },
  gpAlertName: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.text,
  },
  gpAlertLocation: {
    fontSize: 12,
    color: colors.muted,
    marginTop: 1,
  },
  alertPillsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: spacing.sm,
    marginBottom: spacing.xs,
  },
  badgeTag: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: radius.pill,
  },
  badgeTagText: {
    fontSize: 11,
    fontWeight: '700',
  },
  gpAdminContact: {
    fontSize: 11,
    color: colors.muted,
    marginTop: 4,
  },
  inspectHintRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: spacing.sm,
    paddingTop: spacing.xs + 2,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
  },
  inspectHintText: {
    fontSize: 11,
    fontWeight: '600',
    color: colors.primary,
  },
});
