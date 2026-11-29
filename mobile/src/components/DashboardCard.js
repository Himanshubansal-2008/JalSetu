/**
 * DashboardCard.js
 * Standardized 2x2 grid metric card for JalSetu dashboards.
 * Displays top icon badge, navigation chevron, large count/currency value,
 * semantic label, and contextual subtext with danger/warning highlight support.
 */

import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, tones, spacing, radius } from '../theme';

export default function DashboardCard({
  icon = 'cube-outline',
  tone = 'neutral',
  iconColor,
  iconBg,
  value,
  valueColor,
  isCurrency = false,
  label,
  subText,
  subTextColor,
  highlight = 'none', // 'danger' | 'warning' | 'none'
  onPress,
  accessibilityLabel,
  style,
}) {
  const resolvedTone = tones[tone] || tones.neutral;
  const resolvedIconColor = iconColor || resolvedTone.fg;
  const resolvedIconBg = iconBg || resolvedTone.bg;

  const isDanger = highlight === 'danger';
  const isWarning = highlight === 'warning';

  return (
    <TouchableOpacity
      style={[
        styles.card,
        isDanger && styles.cardDangerHighlight,
        isWarning && styles.cardWarningHighlight,
        style,
      ]}
      activeOpacity={onPress ? 0.75 : 1}
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole={onPress ? 'button' : 'summary'}
      accessibilityLabel={accessibilityLabel || `${label}: ${value}`}
    >
      <View style={styles.cardTopRow}>
        <View style={[styles.cardIconBox, { backgroundColor: resolvedIconBg }]}>
          <Ionicons name={icon} size={20} color={resolvedIconColor} />
        </View>
        {onPress ? (
          <Ionicons name="chevron-forward" size={16} color={colors.muted} />
        ) : null}
      </View>

      <Text
        style={[
          isCurrency ? styles.cardCurrencyValue : styles.cardValue,
          valueColor ? { color: valueColor } : null,
        ]}
        numberOfLines={1}
        adjustsFontSizeToFit
        minimumFontScale={0.75}
      >
        {value ?? 0}
      </Text>

      <Text style={styles.cardLabel} numberOfLines={1}>
        {label}
      </Text>

      {subText ? (
        <Text
          style={[
            styles.cardSubText,
            subTextColor ? { color: subTextColor, fontWeight: '600' } : null,
          ]}
          numberOfLines={1}
        >
          {subText}
        </Text>
      ) : null}
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  card: {
    width: '48.5%',
    backgroundColor: colors.white,
    borderRadius: radius.md,
    padding: spacing.md,
    marginBottom: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    shadowColor: colors.shadow,
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 1,
  },
  cardDangerHighlight: {
    borderColor: '#F8B4B4',
    backgroundColor: '#FFFDFD',
  },
  cardWarningHighlight: {
    borderColor: '#FDE0B2',
    backgroundColor: '#FFFEFA',
  },
  cardTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.sm,
  },
  cardIconBox: {
    width: 34,
    height: 34,
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
  },
  cardValue: {
    fontSize: 24,
    fontWeight: '700',
    color: colors.text,
    marginBottom: 2,
  },
  cardCurrencyValue: {
    fontSize: 17,
    fontWeight: '700',
    color: colors.text,
    marginBottom: 2,
  },
  cardLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: colors.text,
    marginBottom: 2,
  },
  cardSubText: {
    fontSize: 11,
    color: colors.muted,
  },
});
