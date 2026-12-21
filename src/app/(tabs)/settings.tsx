import { router } from 'expo-router';
import React, { useState } from 'react';
import { Alert, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { ScreenShell } from '../../components/ScreenShell';
import { COLORS, RADII } from '../../constants/theme';
import { useFarm } from '../../context/FarmContext';
import { sessionMobileLabel } from '../../lib/phoneAuth';
import { supabase } from '../../lib/supabase';

export default function SettingsScreen() {
  const { lang, toggleLang, session } = useFarm();
  const isMr = lang === 'mr';

  const [areaUnit, setAreaUnit] = useState<'एकर' | 'गुंठा' | 'हेक्टर'>('एकर');

  const cycleUnit = () => {
    setAreaUnit((u) => (u === 'एकर' ? 'गुंठा' : u === 'गुंठा' ? 'हेक्टर' : 'एकर'));
  };

  const rows = [
    {
      id: 'lang',
      title: isMr ? 'भाषा' : 'Language',
      value: isMr ? 'मराठी' : 'English',
      onPress: toggleLang,
    },
    {
      id: 'unit',
      title: isMr ? 'क्षेत्र एकक' : 'Area Unit',
      value: areaUnit,
      onPress: cycleUnit,
    },
    {
      id: 'pin',
      title: isMr ? 'PIN बदला' : 'Change PIN',
      value: isMr ? '4 अंकी' : '4 digits',
      onPress: () => Alert.alert(isMr ? 'PIN' : 'PIN', isMr ? '4 अंकी PIN सेटिंग लवकरच उपलब्ध होईल.' : '4-digit PIN lock coming soon.'),
    },
    {
      id: 'account',
      title: isMr ? 'खाते (लॉगिन / लॉगआउट)' : 'Account (Sign Out)',
      value: sessionMobileLabel(session) ?? (isMr ? 'साइन इन करा' : 'Sign In'),
      onPress: () => {
        if (!session) {
          router.push('/login');
          return;
        }
        Alert.alert(
          isMr ? 'लॉगआउट करायचे?' : 'Sign Out?',
          sessionMobileLabel(session) ?? '',
          [
            { text: isMr ? 'रद्द' : 'Cancel', style: 'cancel' },
            {
              text: isMr ? 'लॉगआउट' : 'Sign Out',
              style: 'destructive',
              onPress: async () => {
                await supabase?.auth.signOut();
                router.replace('/login');
              },
            },
          ]
        );
      },
    },
    {
      id: 'season',
      title: isMr ? 'हंगाम तारखा' : 'Season Dates',
      value: isMr
        ? 'खरीप: जून–ऑक्टो • रब्बी: नोव्हें–मार्च • उन्हाळी: एप्रिल–मे'
        : 'Kharif: Jun–Oct • Rabi: Nov–Mar • Summer: Apr–May',
      onPress: () =>
        Alert.alert(
          isMr ? 'महाराष्ट्र शेती हंगाम' : 'Maharashtra Seasons',
          isMr
            ? 'खरीप (पावसाळी): जून - ऑक्टोबर\nरब्बी (हिवाळी): नोव्हेंबर - मार्च\nउन्हाळी: एप्रिल - मे'
            : 'Kharif (Monsoon): Jun - Oct\nRabi (Winter): Nov - Mar\nSummer (Zaid): Apr - May'
        ),
    },
  ];

  return (
    <ScreenShell showBack={false} title={isMr ? 'सेटिंग्ज' : 'Settings'}>
      <View style={{ marginTop: 12 }}>
        {rows.map((item) => (
          <TouchableOpacity
            key={item.id}
            style={styles.card}
            activeOpacity={0.8}
            onPress={item.onPress}
          >
            <View style={styles.row}>
              <View>
                <Text style={styles.title}>{item.title}</Text>
                <Text style={styles.subtitle}>{item.value}</Text>
              </View>
              <Text style={styles.chevron}>›</Text>
            </View>
          </TouchableOpacity>
        ))}
      </View>
    </ScreenShell>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: COLORS.surface,
    borderWidth: 1.5,
    borderColor: COLORS.border,
    borderRadius: RADII.card,
    paddingVertical: 14,
    paddingHorizontal: 16,
    marginBottom: 10,
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  title: {
    fontSize: 19,
    fontWeight: '700',
    color: COLORS.text,
  },
  subtitle: {
    fontSize: 14,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  chevron: {
    fontSize: 24,
    fontWeight: '700',
    color: COLORS.green,
  },
});
