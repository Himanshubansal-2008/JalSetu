import React from 'react';
import { View, Text, ActivityIndicator, TouchableOpacity, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, tones, spacing, radius } from '../theme';
import { strings } from '../strings';

/**
 * Compact status indicator component for actions:
 * - idle: nothing
 * - saving: subtle spinner + "Saving..."
 * - saved: small green check + "Saved"
 * - failed: small warning icon + error message + inline "Retry" button
 */
export default function ActionStatus({
  status,
  errorMessage,
  hasHttpResponse = false,
  onRetry,
  style,
}) {
  if (!status || status === 'idle') {
    return null;
  }

  if (status === 'saving') {
    return (
      <View style={[styles.container, styles.savingContainer, style]}>
        <ActivityIndicator size="small" color={colors.primary} style={styles.iconSpacing} />
        <Text style={styles.savingText}>{strings.saving || 'Saving...'}</Text>
      </View>
    );
  }

  if (status === 'saved') {
    return (
      <View style={[styles.container, styles.savedContainer, style]}>
        <Ionicons name="checkmark-circle" size={16} color={tones.success.fg} style={styles.iconSpacing} />
        <Text style={styles.savedText}>{strings.saved || 'Saved'}</Text>
      </View>
    );
  }

  if (status === 'failed') {
    return (
      <View style={[styles.container, styles.failedContainer, style]}>
        <Ionicons name="alert-circle" size={16} color={tones.danger.fg} style={styles.iconSpacing} />
        <View style={styles.failedTextCol}>
          <Text style={styles.failedText} numberOfLines={2}>
            {errorMessage || strings.actionFailed || 'Action failed'}
          </Text>
          {hasHttpResponse ? (
            <Text style={styles.retryHintText}>{strings.retryHint}</Text>
          ) : null}
        </View>
        {onRetry ? (
          <TouchableOpacity
            style={styles.retryButton}
            onPress={onRetry}
            accessibilityRole="button"
            accessibilityLabel={strings.retry || 'Retry'}
          >
            <Text style={styles.retryButtonText}>{strings.retry || 'Retry'}</Text>
          </TouchableOpacity>
        ) : null}
      </View>
    );
  }

  return null;
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing.xs + 2,
    paddingHorizontal: spacing.sm,
    borderRadius: radius.sm,
    marginVertical: spacing.xs,
  },
  iconSpacing: {
    marginRight: 6,
  },
  savingContainer: {
    backgroundColor: tones.info.bg,
  },
  savingText: {
    fontSize: 13,
    fontWeight: '500',
    color: colors.primary,
  },
  savedContainer: {
    backgroundColor: tones.success.bg,
  },
  savedText: {
    fontSize: 13,
    fontWeight: '600',
    color: tones.success.fg,
  },
  failedContainer: {
    backgroundColor: tones.danger.bg,
    flexWrap: 'wrap',
  },
  failedTextCol: {
    flex: 1,
  },
  failedText: {
    fontSize: 13,
    color: tones.danger.fg,
  },
  retryHintText: {
    fontSize: 11,
    color: tones.danger.fg,
    marginTop: 2,
  },
  retryButton: {
    marginLeft: spacing.sm,
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    backgroundColor: colors.white,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: tones.danger.fg,
  },
  retryButtonText: {
    fontSize: 12,
    fontWeight: '600',
    color: tones.danger.fg,
  },
});
