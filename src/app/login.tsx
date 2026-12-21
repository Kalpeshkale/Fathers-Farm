import { router } from 'expo-router';
import React, { useState } from 'react';
import { ActivityIndicator, Alert, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { InputBox, SectionLabel } from '../components/FormControls';
import { ScreenShell } from '../components/ScreenShell';
import { COLORS, RADII } from '../constants/theme';
import { useFarm } from '../context/FarmContext';
import { supabase } from '../lib/supabase';

export default function LoginScreen() {
  const { lang } = useFarm();
  const isMr = lang === 'mr';

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);

  const handleAuth = async (mode: 'signin' | 'signup') => {
    if (!supabase) return;
    if (!email.trim() || !password) {
      Alert.alert(
        isMr ? 'माहिती अपूर्ण' : 'Missing info',
        isMr ? 'ईमेल आणि पासवर्ड टाका' : 'Please enter both email and password.'
      );
      return;
    }
    setLoading(true);
    try {
      if (mode === 'signin') {
        const { error } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (error) {
          Alert.alert(isMr ? 'लॉगिन अयशस्वी' : 'Sign In Failed', error.message);
        } else {
          router.replace('/(tabs)');
        }
      } else {
        const { data, error } = await supabase.auth.signUp({
          email: email.trim(),
          password,
        });
        if (error) {
          Alert.alert(isMr ? 'नोंदणी अयशस्वी' : 'Sign Up Failed', error.message);
        } else if (data.session) {
          router.replace('/(tabs)');
        } else {
          Alert.alert(
            isMr ? 'खाते तयार झाले' : 'Account Created',
            isMr
              ? 'कृपया ईमेल तपासून लॉगिन करा.'
              : 'Please check your email inbox to verify your account.'
          );
        }
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <ScreenShell
      title={isMr ? 'शेतकरी लॉगिन' : 'Farmer Login'}
      subtitle={isMr ? 'तुमचा डेटा सुरक्षित ठेवण्यासाठी' : 'Keep your farm records safe'}
      showBack={false}
    >
      <View style={styles.card}>
        <SectionLabel>{isMr ? 'ईमेल' : 'Email'}</SectionLabel>
        <InputBox
          value={email}
          onChangeText={setEmail}
          placeholder="farmer@example.com"
          keyboardType="email-address"
        />

        <SectionLabel>{isMr ? 'पासवर्ड' : 'Password'}</SectionLabel>
        <InputBox
          value={password}
          onChangeText={setPassword}
          placeholder="••••••••"
          secureTextEntry
        />

        <TouchableOpacity
          style={styles.primaryBtn}
          activeOpacity={0.85}
          disabled={loading}
          onPress={() => handleAuth('signin')}
        >
          {loading ? (
            <ActivityIndicator color={COLORS.white} />
          ) : (
            <Text style={styles.primaryBtnText}>
              {isMr ? 'लॉगिन करा' : 'Sign In'}
            </Text>
          )}
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.secondaryBtn}
          activeOpacity={0.85}
          disabled={loading}
          onPress={() => handleAuth('signup')}
        >
          <Text style={styles.secondaryBtnText}>
            {isMr ? 'नवीन खाते तयार करा' : 'Create New Account'}
          </Text>
        </TouchableOpacity>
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
    padding: 18,
    marginTop: 20,
  },
  primaryBtn: {
    height: 56,
    borderRadius: RADII.card,
    backgroundColor: COLORS.green,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 20,
  },
  primaryBtnText: {
    fontSize: 19,
    fontWeight: '700',
    color: COLORS.white,
  },
  secondaryBtn: {
    height: 52,
    borderRadius: RADII.card,
    borderWidth: 1.5,
    borderColor: COLORS.green,
    backgroundColor: COLORS.surface,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 12,
  },
  secondaryBtnText: {
    fontSize: 17,
    fontWeight: '700',
    color: COLORS.green,
  },
});
