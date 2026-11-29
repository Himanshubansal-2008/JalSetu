import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  ActivityIndicator,
  StatusBar,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import FormField from '../components/FormField';
import PrimaryButton from '../components/PrimaryButton';
import { useAuthStore } from '../store/authStore';
import apiClient, { getErrorMessage } from '../api/apiClient';
import { strings } from '../strings';
import { colors, tones, radius, spacing } from '../theme';

export default function LoginScreen({ navigation }) {
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [phoneError, setPhoneError] = useState('');
  const [passwordError, setPasswordError] = useState('');
  const [apiError, setApiError] = useState('');
  const [loading, setLoading] = useState(false);
  // Default to false until explicitly confirmed by backend /auth/demo-status
  const [demoModeEnabled, setDemoModeEnabled] = useState(false);

  useEffect(() => {
    let isMounted = true;
    apiClient
      .get('/auth/demo-status')
      .then((res) => {
        if (isMounted && res.data?.demoModeEnabled !== undefined) {
          setDemoModeEnabled(Boolean(res.data.demoModeEnabled));
        }
      })
      .catch(() => {
        if (isMounted) {
          setDemoModeEnabled(false);
        }
      });
    return () => {
      isMounted = false;
    };
  }, []);

  // Demo Login states (GP Admin and Field Worker only)
  const [demoRoleLoading, setDemoRoleLoading] = useState(null); // 'admin' | 'worker' | null

  const login = useAuthStore((state) => state.login);
  const demoLogin = useAuthStore((state) => state.demoLogin);
  const sessionExpiredNotice = useAuthStore((state) => state.sessionExpiredNotice);
  const clearSessionExpiredNotice = useAuthStore((state) => state.clearSessionExpiredNotice);

  const isAnyLoading = loading || Boolean(demoRoleLoading);

  const handleLogin = async () => {
    let isValid = true;
    setPhoneError('');
    setPasswordError('');
    setApiError('');

    // Client-side phone validation: exactly 10 digits
    if (!/^\d{10}$/.test(phone)) {
      setPhoneError(strings.phoneRequired);
      isValid = false;
    }

    // Client-side password validation: minimum 6 characters
    if (!password || password.length < 6) {
      setPasswordError(strings.passwordRequired);
      isValid = false;
    }

    if (!isValid) return;

    try {
      setLoading(true);
      await login(phone, password);
      // Navigation switches automatically via zustand user state change in RootNavigator
    } catch (err) {
      setApiError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  const handleDemoLogin = async (role) => {
    if (isAnyLoading) return;
    setApiError('');
    setPhoneError('');
    setPasswordError('');
    setDemoRoleLoading(role);

    try {
      await demoLogin({ role });
      // Navigation switches automatically via zustand user state change in RootNavigator
    } catch (err) {
      setApiError(getErrorMessage(err));
    } finally {
      setDemoRoleLoading(null);
    }
  };

  const insets = useSafeAreaInsets();
  const topInset = Math.max(
    insets.top,
    Platform.OS === 'android' ? (StatusBar.currentHeight || 0) : 0
  );

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <StatusBar barStyle="dark-content" backgroundColor={colors.white} />
      <ScrollView
        contentContainerStyle={[
          styles.scrollContent,
          { paddingTop: Math.max(topInset + 16, 32), paddingBottom: Math.max(insets.bottom + 16, 24) },
        ]}
        keyboardShouldPersistTaps="handled"
      >
        <Text style={styles.title}>{strings.appName}</Text>
        <Text style={styles.subtitle}>{strings.login}</Text>

        {sessionExpiredNotice ? (
          <View style={styles.sessionExpiredBanner}>
            <Ionicons
              name="alert-circle-outline"
              size={20}
              color={tones.warning.fg}
              style={{ marginRight: 8 }}
            />
            <Text style={styles.sessionExpiredText}>{sessionExpiredNotice}</Text>
            <TouchableOpacity
              onPress={clearSessionExpiredNotice}
              style={styles.sessionExpiredClose}
              accessibilityRole="button"
              accessibilityLabel="Dismiss session alert"
            >
              <Ionicons name="close" size={16} color={tones.warning.fg} />
            </TouchableOpacity>
          </View>
        ) : null}

        {apiError ? <Text style={styles.apiError}>{apiError}</Text> : null}

        <FormField
          label={strings.phoneLabel}
          placeholder={strings.phonePlaceholder}
          value={phone}
          onChangeText={(text) => {
            setPhone(text);
            if (phoneError) setPhoneError('');
          }}
          keyboardType="numeric"
          maxLength={10}
          error={phoneError}
          editable={!isAnyLoading}
        />

        <FormField
          label={strings.passwordLabel}
          placeholder={strings.passwordPlaceholder}
          value={password}
          onChangeText={(text) => {
            setPassword(text);
            if (passwordError) setPasswordError('');
          }}
          secureTextEntry
          error={passwordError}
          editable={!isAnyLoading}
        />

        <PrimaryButton
          title={strings.login}
          onPress={handleLogin}
          loading={loading}
          disabled={isAnyLoading}
        />

        {/* Demo Access Section - Gated by Backend DEMO_MODE */}
        {demoModeEnabled ? (
          <View style={styles.demoSection}>
            <View style={styles.dividerRow}>
              <View style={styles.dividerLine} />
              <Text style={styles.dividerText}>QUICK DEMO ACCESS</Text>
              <View style={styles.dividerLine} />
            </View>

            {demoRoleLoading ? (
              <View style={styles.demoLoadingContainer}>
                <ActivityIndicator size="small" color={colors.primary} />
                <Text style={styles.demoLoadingText}>Logging in...</Text>
              </View>
            ) : null}

            {/* 1. Demo GP Admin Button */}
            <TouchableOpacity
              style={[
                styles.demoButton,
                styles.demoGpAdminButton,
                isAnyLoading && styles.disabledButton,
              ]}
              onPress={() => handleDemoLogin('admin')}
              disabled={isAnyLoading}
              activeOpacity={0.8}
              accessibilityRole="button"
              accessibilityLabel="Demo GP Admin"
            >
              <Ionicons name="shield-checkmark" size={18} color="#FFFFFF" style={{ marginRight: 8 }} />
              <Text style={styles.demoGpAdminButtonText}>
                {demoRoleLoading === 'admin' ? 'Logging in GP Admin...' : (strings.demoGpAdminLogin || 'Demo GP Admin')}
              </Text>
            </TouchableOpacity>

            {/* 2. Demo Worker Button */}
            <TouchableOpacity
              style={[
                styles.demoButton,
                styles.demoWorkerButton,
                isAnyLoading && styles.disabledButton,
              ]}
              onPress={() => handleDemoLogin('worker')}
              disabled={isAnyLoading}
              activeOpacity={0.8}
              accessibilityRole="button"
              accessibilityLabel="Demo Worker"
            >
              <Ionicons name="construct-outline" size={18} color={colors.primary} style={{ marginRight: 8 }} />
              <Text style={styles.demoWorkerButtonText}>
                {demoRoleLoading === 'worker' ? 'Logging in Worker...' : (strings.demoWorkerLogin || 'Demo Worker')}
              </Text>
            </TouchableOpacity>
          </View>
        ) : null}

        <TouchableOpacity
          style={styles.switchButton}
          onPress={() => navigation.navigate('Signup')}
          disabled={isAnyLoading}
        >
          <Text style={styles.switchText}>{strings.dontHaveAccount}</Text>
        </TouchableOpacity>

        <View style={styles.workerHelpBox}>
          <Ionicons
            name="help-circle-outline"
            size={15}
            color={colors.muted}
            style={{ marginRight: 6, marginTop: 1 }}
          />
          <Text style={styles.workerHelpText}>
            New field worker? Ask your Gram Panchayat to give you your login password.
          </Text>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: 24,
  },
  title: {
    fontSize: 32,
    fontWeight: 'bold',
    color: colors.primary,
    textAlign: 'center',
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 20,
    fontWeight: '600',
    color: colors.text,
    textAlign: 'center',
    marginBottom: 24,
  },
  sessionExpiredBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: tones.warning.bg,
    borderRadius: radius.md,
    padding: spacing.md,
    marginBottom: spacing.lg,
    borderWidth: 1,
    borderColor: '#FDE0B2',
  },
  sessionExpiredText: {
    flex: 1,
    fontSize: 13,
    fontWeight: '600',
    color: tones.warning.fg,
    lineHeight: 18,
  },
  sessionExpiredClose: {
    padding: spacing.xs,
    marginLeft: spacing.xs,
  },
  apiError: {
    color: colors.danger,
    fontSize: 14,
    textAlign: 'center',
    marginBottom: 16,
  },
  demoSection: {
    marginTop: 24,
    paddingTop: 8,
  },
  dividerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
  },
  dividerLine: {
    flex: 1,
    height: 1,
    backgroundColor: colors.border || '#E5E7EB',
  },
  dividerText: {
    fontSize: 11,
    fontWeight: '700',
    color: colors.textSecondary || '#6B7280',
    paddingHorizontal: 12,
    letterSpacing: 0.8,
  },
  demoLoadingContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: tones.info.bg || '#EFF6FF',
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: radius.sm,
    marginBottom: 12,
  },
  demoLoadingText: {
    fontSize: 12,
    color: colors.primary,
    fontWeight: '600',
    marginLeft: 8,
  },
  demoButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.md,
    paddingVertical: 12,
    paddingHorizontal: 16,
    marginBottom: 10,
  },
  demoGpAdminButton: {
    backgroundColor: colors.primary,
  },
  demoGpAdminButtonText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
  demoWorkerButton: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: colors.primary,
  },
  demoWorkerButtonText: {
    color: colors.primary,
    fontSize: 15,
    fontWeight: '700',
  },
  disabledButton: {
    opacity: 0.5,
  },
  switchButton: {
    marginTop: 18,
    alignItems: 'center',
  },
  switchText: {
    color: colors.primary,
    fontSize: 15,
  },
  workerHelpBox: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F3F4F6',
    borderRadius: radius.md,
    paddingVertical: 10,
    paddingHorizontal: 14,
    marginTop: 14,
  },
  workerHelpText: {
    flex: 1,
    fontSize: 12,
    color: colors.muted,
    lineHeight: 16,
  },
});
