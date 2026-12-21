import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import React from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { CARD_SHADOW, COLORS, RADII } from '../constants/theme';

interface ScreenShellProps {
  title: string;
  subtitle?: string;
  showBack?: boolean;
  onBack?: () => void;
  headerRight?: React.ReactNode;
  children: React.ReactNode;
  footerSummary?: React.ReactNode;
  ctaLabel?: string;
  ctaColor?: string;
  onCtaPress?: () => void;
  scroll?: boolean;
}

/**
 * Shared screen container matching the Marathi farm app design:
 * Forest green header, warm ivory scrollable body, optional sticky summary & CTA.
 */
export function ScreenShell({
  title,
  subtitle,
  showBack = true,
  onBack,
  headerRight,
  children,
  footerSummary,
  ctaLabel,
  ctaColor = COLORS.green,
  onCtaPress,
  scroll = true,
}: ScreenShellProps) {
  const handleBack = () => {
    if (onBack) {
      onBack();
    } else if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/(tabs)');
    }
  };

  return (
    <View style={styles.root}>
      <StatusBar style="light" />
      <SafeAreaView edges={['top']} style={styles.safeTop}>
        <View style={styles.header}>
          <View style={styles.headerRow}>
            {showBack && (
              <TouchableOpacity
                onPress={handleBack}
                activeOpacity={0.7}
                style={styles.backBtn}
                accessibilityLabel="Back"
              >
                <Ionicons name="chevron-back" size={24} color={COLORS.white} />
              </TouchableOpacity>
            )}
            <View style={styles.headerTextWrap}>
              <Text style={styles.headerTitle} numberOfLines={1}>
                {title}
              </Text>
              {subtitle ? (
                <Text style={styles.headerSubtitle} numberOfLines={1}>
                  {subtitle}
                </Text>
              ) : null}
            </View>
            {headerRight ? <View style={styles.headerRight}>{headerRight}</View> : null}
          </View>
        </View>
      </SafeAreaView>

      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        {scroll ? (
          <ScrollView
            style={styles.flex}
            contentContainerStyle={styles.scrollContent}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
          >
            {children}
          </ScrollView>
        ) : (
          <View style={[styles.flex, styles.scrollContent]}>{children}</View>
        )}

        {footerSummary ? <View style={styles.footerSummary}>{footerSummary}</View> : null}

        {ctaLabel ? (
          <SafeAreaView edges={['bottom']} style={styles.ctaSafe}>
            <View style={styles.ctaWrap}>
              <TouchableOpacity
                style={[styles.ctaBtn, { backgroundColor: ctaColor }]}
                activeOpacity={0.85}
                onPress={onCtaPress}
              >
                <Text style={styles.ctaText}>{ctaLabel}</Text>
              </TouchableOpacity>
            </View>
          </SafeAreaView>
        ) : (
          <SafeAreaView edges={['bottom']} style={styles.ctaSafe} />
        )}
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: COLORS.bg,
  },
  flex: {
    flex: 1,
  },
  safeTop: {
    backgroundColor: COLORS.green,
  },
  header: {
    backgroundColor: COLORS.green,
    paddingHorizontal: 20,
    paddingTop: 14,
    paddingBottom: 16,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  backBtn: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.16)',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  headerTextWrap: {
    flex: 1,
  },
  headerTitle: {
    fontSize: 25,
    fontWeight: '700',
    color: COLORS.white,
    lineHeight: 32,
  },
  headerSubtitle: {
    fontSize: 14,
    color: COLORS.greenSubtext,
    marginTop: 2,
  },
  headerRight: {
    marginLeft: 10,
  },
  scrollContent: {
    paddingHorizontal: 18,
    paddingTop: 6,
    paddingBottom: 28,
  },
  footerSummary: {
    backgroundColor: COLORS.surface,
    borderTopWidth: 1.5,
    borderTopColor: COLORS.border,
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 4,
  },
  ctaSafe: {
    backgroundColor: COLORS.bg,
  },
  ctaWrap: {
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 16,
    backgroundColor: COLORS.bg,
  },
  ctaBtn: {
    width: '100%',
    height: 62,
    borderRadius: RADII.card,
    alignItems: 'center',
    justifyContent: 'center',
    ...CARD_SHADOW,
  },
  ctaText: {
    fontSize: 20,
    fontWeight: '700',
    color: COLORS.white,
  },
});
