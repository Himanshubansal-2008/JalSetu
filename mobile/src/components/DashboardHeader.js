/**
 * DashboardHeader.js
 * Standardized top header for JalSetu dashboards (Admin, Field Worker, and Super Admin).
 * Displays jurisdiction / location details, quick header action buttons (Directory, Profile, Logout),
 * and an interactive greeting bar with user avatar, name, and role badge.
 */

import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, tones, spacing, radius } from '../theme';

export default function DashboardHeader({
  locationTitle = 'Gram Panchayat',
  locationSubtitle = '',
  user,
  roleLabel = 'Admin',
  roleIcon = 'shield-checkmark',
  roleTone = 'info',
  rightActions,
  onPressProfile,
  onLogout,
}) {
  const badgeTone = tones[roleTone] || tones.info;
  const initial = (user?.name || 'U').charAt(0).toUpperCase();

  return (
    <View style={styles.header}>
      {/* Top Row: Location Info & Header Icon Actions */}
      <View style={styles.headerTopRow}>
        <View style={styles.locationContainer}>
          <View style={styles.locationBadgeRow}>
            <Ionicons name="location-sharp" size={14} color={colors.primary} />
            <Text style={styles.locationTitle} numberOfLines={1}>
              {locationTitle}
            </Text>
          </View>
          {locationSubtitle ? (
            <Text style={styles.locationSubtitle} numberOfLines={1}>
              {locationSubtitle}
            </Text>
          ) : null}
        </View>

        {/* Action Buttons */}
        <View style={styles.headerActions}>
          {rightActions}

          {onPressProfile ? (
            <TouchableOpacity
              onPress={onPressProfile}
              style={styles.iconButton}
              activeOpacity={0.7}
              accessibilityRole="button"
              accessibilityLabel="Profile and settings"
            >
              <Ionicons name="person-circle-outline" size={22} color={colors.primary} />
            </TouchableOpacity>
          ) : null}

          {onLogout ? (
            <TouchableOpacity
              onPress={onLogout}
              style={[styles.iconButton, styles.logoutIconButton]}
              activeOpacity={0.7}
              accessibilityRole="button"
              accessibilityLabel="Log out"
            >
              <Ionicons name="log-out-outline" size={20} color={colors.danger} />
            </TouchableOpacity>
          ) : null}
        </View>
      </View>

      {/* Greeting Row: Avatar, Name & Role Badge (Tappable to Profile) */}
      <TouchableOpacity
        style={styles.greetingRow}
        activeOpacity={onPressProfile ? 0.75 : 1}
        onPress={onPressProfile}
        disabled={!onPressProfile}
        accessibilityRole={onPressProfile ? 'button' : 'none'}
        accessibilityLabel="Open profile and settings"
      >
        <View style={styles.userAvatar}>
          <Text style={styles.userAvatarText}>{initial}</Text>
        </View>

        <View style={styles.userNameContainer}>
          <Text style={styles.greetingSub}>Namaste,</Text>
          <Text style={styles.userNameText} numberOfLines={1}>
            {user?.name || 'User'}
          </Text>
        </View>

        <View style={[styles.roleBadge, { backgroundColor: badgeTone.bg }]}>
          <Ionicons
            name={roleIcon}
            size={13}
            color={badgeTone.fg}
            style={{ marginRight: 4 }}
          />
          <Text style={[styles.roleBadgeText, { color: badgeTone.fg }]}>
            {roleLabel}
          </Text>
        </View>

        {onPressProfile ? (
          <Ionicons
            name="chevron-forward"
            size={16}
            color={colors.muted}
            style={{ marginLeft: 6 }}
          />
        ) : null}
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    backgroundColor: colors.white,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    paddingBottom: spacing.lg,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  headerTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.md,
  },
  locationContainer: {
    flex: 1,
    marginRight: spacing.sm,
  },
  locationBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  locationTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.text,
    marginLeft: spacing.xs,
  },
  locationSubtitle: {
    fontSize: 12,
    color: colors.muted,
    marginLeft: 18,
    marginTop: 1,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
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
  logoutIconButton: {
    backgroundColor: '#FDECEA',
  },
  greetingRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  userAvatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.primary,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: spacing.md,
  },
  userAvatarText: {
    fontSize: 18,
    fontWeight: '700',
    color: colors.white,
  },
  userNameContainer: {
    flex: 1,
  },
  greetingSub: {
    fontSize: 12,
    color: colors.muted,
  },
  userNameText: {
    fontSize: 18,
    fontWeight: '700',
    color: colors.text,
  },
  roleBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: spacing.xs,
    borderRadius: radius.pill,
  },
  roleBadgeText: {
    fontSize: 12,
    fontWeight: '700',
  },
});
