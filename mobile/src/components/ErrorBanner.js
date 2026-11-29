/**
 * ErrorBanner.js
 * Standardized error notification banner with optional title and retry action button.
 *
 * Props:
 * - title (string, optional): Heading text
 * - error (string): Error message to display
 * - onRetry (function, optional): Callback when retry is pressed
 * - retryLabel (string, optional, default: 'Retry')
 * - containerStyle (object, optional)
 */

import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, radius, spacing } from '../theme';

export default function ErrorBanner({
  title,
  error,
  onRetry,
  retryLabel = 'Retry',
  containerStyle,
}) {
  if (!error) return null;

  return (
    <View style={[styles.container, containerStyle]}>
      <Ionicons
        name="alert-circle-outline"
        size={title ? 22 : 18}
        color={colors.danger}
        style={styles.icon}
      />
      <View style={styles.textContainer}>
        {title ? <Text style={styles.titleText}>{title}</Text> : null}
        <Text style={styles.errorText} numberOfLines={title ? 3 : 2}>
          {error}
        </Text>
      </View>
      {onRetry ? (
        <TouchableOpacity
          style={styles.retryButton}
          onPress={onRetry}
          activeOpacity={0.8}
          accessibilityRole="button"
          accessibilityLabel={retryLabel}
        >
          <Text style={styles.retryButtonText}>{retryLabel}</Text>
        </TouchableOpacity>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FCA5A5',
    borderRadius: radius.md,
    paddingVertical: spacing.sm + 2,
    paddingHorizontal: spacing.md,
    marginBottom: spacing.md,
  },
  icon: {
    marginRight: spacing.sm,
  },
  textContainer: {
    flex: 1,
  },
  titleText: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.danger,
    marginBottom: 2,
  },
  errorText: {
    fontSize: 13,
    color: colors.danger,
    lineHeight: 18,
    fontWeight: '500',
  },
  retryButton: {
    backgroundColor: colors.white,
    paddingVertical: 5,
    paddingHorizontal: 12,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.danger,
    marginLeft: spacing.sm,
  },
  retryButtonText: {
    color: colors.danger,
    fontSize: 12,
    fontWeight: '700',
  },
});
