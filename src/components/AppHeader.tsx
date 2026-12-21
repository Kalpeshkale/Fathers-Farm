import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useFarm } from '../context/FarmContext';

interface AppHeaderProps {
  title?: string;
  subtitle?: string;
  iconName?: keyof typeof Ionicons.glyphMap;
  rightAction?: React.ReactNode;
  showBack?: boolean;
  onBack?: () => void;
}

export function AppHeader({
  title,
  subtitle,
  iconName,
  rightAction,
  showBack,
  onBack,
}: AppHeaderProps) {
  const { lang, toggleLang, farmerName } = useFarm();

  const isDashboard = !title && !showBack;

  return (
    <View style={styles.header}>
      {showBack ? (
        <TouchableOpacity style={styles.backBtn} onPress={onBack}>
          <Ionicons name="arrow-back" size={24} color="#1F3822" />
        </TouchableOpacity>
      ) : null}

      {isDashboard ? (
        <View style={styles.brandWrap}>
          <Text style={styles.greetingText}>
            {lang === 'mr' ? 'नमस्कार, ' : 'Hello, '}
            <Text style={styles.greetingName}>
              {farmerName || (lang === 'mr' ? 'शेतकरी' : 'Farmer')}
            </Text>
          </Text>
          <View style={styles.locationRow}>
            <Ionicons name="leaf" size={13} color="#C26D07" />
            <Text style={styles.locationText}>
              {lang === 'mr' ? "Father's Farm • शेती व हिशोब" : "Father's Farm • Farm & Accounts"}
            </Text>
          </View>
        </View>
      ) : (
        <View style={styles.screenTitleWrap}>
          {iconName && (
            <View style={styles.screenIconBadge}>
              <Ionicons name={iconName} size={20} color="#C26D07" />
            </View>
          )}
          <View>
            <Text style={styles.screenTitle}>{title}</Text>
            {subtitle ? <Text style={styles.screenSubtitle}>{subtitle}</Text> : null}
          </View>
        </View>
      )}

      {rightAction ? (
        rightAction
      ) : (
        <View style={styles.rightHeaderRow}>
          <TouchableOpacity
            style={styles.langPill}
            onPress={toggleLang}
            accessibilityLabel="Toggle language"
          >
            <Text style={styles.langPillText}>{lang === 'mr' ? 'English' : 'मराठी'}</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.bellBtn}>
            <Ionicons name="notifications-outline" size={20} color="#1F3822" />
            <View style={styles.bellDot} />
          </TouchableOpacity>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    backgroundColor: '#FFF9EE',
    paddingHorizontal: 20,
    paddingTop: 14,
    paddingBottom: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  backBtn: {
    paddingRight: 12,
    paddingVertical: 4,
  },
  brandWrap: {
    justifyContent: 'center',
  },
  greetingText: {
    color: '#655745',
    fontSize: 22,
    fontWeight: '500',
  },
  greetingName: {
    color: '#1F3822',
    fontWeight: '800',
  },
  locationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 2,
  },
  locationText: {
    color: '#8A7A66',
    fontSize: 12,
    fontWeight: '600',
  },
  screenTitleWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  screenIconBadge: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: '#FDE8C9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  screenTitle: {
    color: '#1F3822',
    fontSize: 22,
    fontWeight: '800',
  },
  screenSubtitle: {
    color: '#8A7A66',
    fontSize: 12,
    marginTop: 1,
  },
  rightHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  langPill: {
    backgroundColor: '#FDE8C9',
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#F3D2A2',
  },
  langPillText: {
    color: '#C26D07',
    fontWeight: '700',
    fontSize: 12,
  },
  bellBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#F0E0CE',
  },
  bellDot: {
    position: 'absolute',
    top: 9,
    right: 10,
    width: 7,
    height: 7,
    borderRadius: 3.5,
    backgroundColor: '#D97706',
  },
});
