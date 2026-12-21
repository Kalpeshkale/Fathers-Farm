import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { ScreenShell } from '../../components/ScreenShell';
import { COLORS, RADII } from '../../constants/theme';
import { useFarm } from '../../context/FarmContext';

export default function QuickEntryScreen() {
  const { lang } = useFarm();
  const isMr = lang === 'mr';

  const items = [
    {
      id: 'cotton',
      title: isMr ? 'कापूस वजन' : 'Cotton Weight',
      subtitle: isMr ? 'आजचे वजन' : "Today's weight",
      icon: 'scale-outline' as keyof typeof Ionicons.glyphMap,
      tintBg: COLORS.greenTint,
      iconColor: COLORS.green,
      route: '/cotton',
    },
    {
      id: 'expense',
      title: isMr ? 'खर्च' : 'Expense',
      subtitle: isMr ? 'बियाणे, खत, मजुरी' : 'Seeds, fertilizer, labour',
      icon: 'cash-outline' as keyof typeof Ionicons.glyphMap,
      tintBg: COLORS.redTint,
      iconColor: COLORS.red,
      route: '/(tabs)/inputs',
    },
    {
      id: 'paid',
      title: isMr ? 'पैसे दिले' : 'Payment Made',
      subtitle: isMr ? 'मजूर, मालक, दुकान' : 'Worker, owner, shop',
      icon: 'arrow-forward-outline' as keyof typeof Ionicons.glyphMap,
      tintBg: COLORS.amberTint,
      iconColor: COLORS.amber,
      route: '/sunday-settlement',
    },
  ];

  return (
    <ScreenShell
      title={isMr ? 'पटकन नोंद' : 'Quick Entry'}
      subtitle={isMr ? 'काय नोंदवायचे?' : 'What do you want to record?'}
    >
      <View style={styles.list}>
        {items.map((item) => (
          <TouchableOpacity
            key={item.id}
            style={styles.card}
            activeOpacity={0.85}
            onPress={() => router.push(item.route as never)}
          >
            <View style={[styles.iconBox, { backgroundColor: item.tintBg }]}>
              <Ionicons name={item.icon} size={26} color={item.iconColor} />
            </View>
            <View style={styles.textWrap}>
              <Text style={styles.title}>{item.title}</Text>
              <Text style={styles.subtitle}>{item.subtitle}</Text>
            </View>
          </TouchableOpacity>
        ))}
      </View>
    </ScreenShell>
  );
}

const styles = StyleSheet.create({
  list: {
    gap: 14,
    marginTop: 16,
  },
  card: {
    backgroundColor: COLORS.surface,
    borderWidth: 1.5,
    borderColor: COLORS.border,
    borderRadius: RADII.quickCard,
    paddingVertical: 22,
    paddingHorizontal: 18,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
  },
  iconBox: {
    width: 48,
    height: 48,
    borderRadius: RADII.iconBox,
    alignItems: 'center',
    justifyContent: 'center',
  },
  textWrap: {
    flex: 1,
  },
  title: {
    fontSize: 22,
    fontWeight: '700',
    color: COLORS.text,
  },
  subtitle: {
    fontSize: 14,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
});
