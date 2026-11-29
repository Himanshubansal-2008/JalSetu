/**
 * MainAdminProfileScreen.js
 * Profile, platform governance, and system settings panel for Main Administrator.
 */

import React from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  Alert,
  StyleSheet,
  StatusBar,
  Platform,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useAuthStore } from '../store/authStore';
import { colors, tones, spacing, radius } from '../theme';

export default function MainAdminProfileScreen({ navigation }) {
  const user = useAuthStore((state) => state.user);
  const logout = useAuthStore((state) => state.logout);

  // Logout action with native confirmation
  const handleLogout = () => {
    Alert.alert(
      'Log Out',
      'Log out of Main Administrator mode on this device?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Log Out',
          style: 'destructive',
          onPress: async () => {
            try {
              await logout();
            } catch (_) {}
          },
        },
      ]
    );
  };

  const insets = useSafeAreaInsets();
  const topInset = Math.max(
    insets.top,
    Platform.OS === 'android' ? (StatusBar.currentHeight || 0) : 0
  );

  return (
    <View style={[styles.safeArea, { paddingTop: topInset }]}>
      <StatusBar barStyle="dark-content" backgroundColor={colors.white} />

      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>System & Profile Settings</Text>
        <Text style={styles.headerSubtitle}>
          Platform Super Administrator Governance
        </Text>
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent}>
        {/* Profile Identity Card */}
        <View style={styles.identityCard}>
          <View style={styles.avatarCircle}>
            <Ionicons name="shield" size={32} color="#FFFFFF" />
          </View>

          <View style={styles.identityDetails}>
            <Text style={styles.userName}>{user?.name || 'Main Administrator'}</Text>
            <View style={styles.phoneRow}>
              <Ionicons name="call-outline" size={14} color={colors.muted} style={{ marginRight: 4 }} />
              <Text style={styles.phoneText}>{user?.phone || ''}</Text>
            </View>
            <View style={styles.roleBadge}>
              <Ionicons name="shield-checkmark" size={12} color={colors.primary} style={{ marginRight: 4 }} />
              <Text style={styles.roleBadgeText}>PLATFORM SUPER ADMIN</Text>
            </View>
          </View>
        </View>

        {/* Administration Privileges Card */}
        <View style={styles.card}>
          <View style={styles.cardTitleRow}>
            <Ionicons name="key-outline" size={18} color={colors.primary} style={{ marginRight: 8 }} />
            <Text style={styles.cardTitle}>Super Admin Privileges</Text>
          </View>
          <Text style={styles.cardSubtitle}>
            Your account has state-level administrative authority across JalSetu:
          </Text>

          <View style={styles.privilegeItem}>
            <Ionicons name="checkmark-circle" size={18} color={tones.success.fg} style={{ marginRight: 8 }} />
            <Text style={styles.privilegeText}>Sole authority to approve or decline incoming Gram Panchayat signups</Text>
          </View>

          <View style={styles.privilegeItem}>
            <Ionicons name="checkmark-circle" size={18} color={tones.success.fg} style={{ marginRight: 8 }} />
            <Text style={styles.privilegeText}>State-wide real-time operational monitor across all Gram Panchayats</Text>
          </View>

          <View style={styles.privilegeItem}>
            <Ionicons name="checkmark-circle" size={18} color={tones.success.fg} style={{ marginRight: 8 }} />
            <Text style={styles.privilegeText}>Audit logs & water security compliance monitoring (Jal Jeevan Mission)</Text>
          </View>
        </View>

        {/* Quick Management Shortcuts */}
        <View style={styles.card}>
          <View style={styles.cardTitleRow}>
            <Ionicons name="navigate-outline" size={18} color={colors.primary} style={{ marginRight: 8 }} />
            <Text style={styles.cardTitle}>Command Shortcuts</Text>
          </View>

          <TouchableOpacity
            style={styles.shortcutRow}
            onPress={() => navigation.navigate('ApprovalsTab')}
            activeOpacity={0.7}
          >
            <View style={[styles.shortcutIconBox, { backgroundColor: tones.warning.bg }]}>
              <Ionicons name="time" size={18} color={tones.warning.fg} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.shortcutTitle}>Pending Approvals Queue</Text>
              <Text style={styles.shortcutDesc}>Review and verify incoming Gram Panchayats</Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={colors.muted} />
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.shortcutRow, { borderBottomWidth: 0 }]}
            onPress={() => navigation.navigate('PanchayatsTab')}
            activeOpacity={0.7}
          >
            <View style={[styles.shortcutIconBox, { backgroundColor: tones.info.bg }]}>
              <Ionicons name="business" size={18} color={colors.primary} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.shortcutTitle}>Panchayat Directory</Text>
              <Text style={styles.shortcutDesc}>Inspect operations, staff, and tax revenue</Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={colors.muted} />
          </TouchableOpacity>
        </View>

        {/* Logout Action */}
        <TouchableOpacity
          style={styles.logoutButton}
          onPress={handleLogout}
          activeOpacity={0.8}
        >
          <Ionicons name="log-out-outline" size={20} color="#FFFFFF" style={{ marginRight: 8 }} />
          <Text style={styles.logoutButtonText}>Log Out</Text>
        </TouchableOpacity>

        <View style={{ height: spacing.xl * 2 }} />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.background,
  },
  header: {
    backgroundColor: colors.white,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    paddingBottom: spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: colors.text,
  },
  headerSubtitle: {
    fontSize: 13,
    color: colors.muted,
    marginTop: 2,
  },
  scrollContent: {
    padding: spacing.lg,
  },
  identityCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.white,
    borderRadius: radius.md,
    padding: spacing.lg,
    marginBottom: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
    shadowColor: '#000',
    shadowOpacity: 0.05,
    shadowOffset: { width: 0, height: 1 },
    shadowRadius: 2,
    elevation: 1,
  },
  avatarCircle: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: colors.primary, // signature JalSetu blue, matching Admin/Worker
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: spacing.md,
  },
  identityDetails: {
    flex: 1,
  },
  userName: {
    fontSize: 18,
    fontWeight: '800',
    color: colors.text,
  },
  phoneRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 2,
    marginBottom: 6,
  },
  phoneText: {
    fontSize: 13,
    color: colors.muted,
  },
  roleBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: tones.info.bg,
    alignSelf: 'flex-start',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: 'rgba(11, 107, 203, 0.2)',
  },
  roleBadgeText: {
    fontSize: 10,
    fontWeight: '800',
    color: colors.primary,
  },
  card: {
    backgroundColor: colors.white,
    borderRadius: radius.md,
    padding: spacing.lg,
    marginBottom: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
  },
  cardTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: spacing.xs,
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.text,
  },
  cardSubtitle: {
    fontSize: 13,
    color: colors.muted,
    marginBottom: spacing.md,
  },
  privilegeItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: spacing.sm + 2,
  },
  privilegeText: {
    flex: 1,
    fontSize: 13,
    color: colors.text,
    lineHeight: 18,
  },
  shortcutRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  shortcutIconBox: {
    width: 36,
    height: 36,
    borderRadius: 18,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: spacing.md,
  },
  shortcutTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.text,
  },
  shortcutDesc: {
    fontSize: 12,
    color: colors.muted,
    marginTop: 1,
  },
  logoutButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.danger,
    borderRadius: radius.md,
    paddingVertical: 14,
    marginTop: spacing.sm,
  },
  logoutButtonText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
});
