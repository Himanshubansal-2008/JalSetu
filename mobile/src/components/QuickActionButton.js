/**
 * QuickActionButton.js
 * Standardized quick action list button for JalSetu dashboards.
 * Displays left-aligned rounded icon box, workflow title, explanatory subtitle,
 * and navigation chevron.
 */

import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, tones, spacing, radius } from '../theme';

export default function QuickActionButton({
  icon = 'flash-outline',
  iconTone = 'info',
  iconColor,
  iconBg,
  title,
  subtitle,
  onPress,
  accessibilityLabel,
  style,
}) {
  const resolvedTone = tones[iconTone] || tones.info;
  const resolvedIconColor = iconColor || resolvedTone.fg;
  const resolvedIconBg = iconBg || resolvedTone.bg;

  return (
    <TouchableOpacity
      style={[styles.actionButton, style]}
      activeOpacity={0.8}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel || title}
    >
      <View style={[styles.actionIconBox, { backgroundColor: resolvedIconBg }]}>
        <Ionicons name={icon} size={24} color={resolvedIconColor} />
      </View>
      <View style={styles.actionTextBox}>
        <Text style={styles.actionTitle}>{title}</Text>
        {subtitle ? (
          <Text style={styles.actionSubtitle}>{subtitle}</Text>
        ) : null}
      </View>
      <Ionicons name="chevron-forward" size={18} color={colors.muted} />
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  actionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.white,
    padding: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: spacing.sm,
    shadowColor: colors.shadow,
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 2,
    elevation: 1,
  },
  actionIconBox: {
    width: 44,
    height: 44,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: spacing.md,
  },
  actionTextBox: {
    flex: 1,
  },
  actionTitle: {
    fontSize: 15,
    fontWeight: '600',
    color: colors.text,
  },
  actionSubtitle: {
    fontSize: 12,
    color: colors.muted,
    marginTop: 2,
  },
});
