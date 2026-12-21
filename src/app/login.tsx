import { router } from 'expo-router';
import React, { useState } from 'react';
import { ActivityIndicator, Alert, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { InputBox, SectionLabel } from '../components/FormControls';
import { ScreenShell } from '../components/ScreenShell';
import { COLORS, RADII } from '../constants/theme';
import { useFarm } from '../context/FarmContext';
import { isSupabaseConfigured, supabase } from '../lib/supabase';

type AuthMode = 'signin' | 'signup';

export default function LoginScreen() {
  const { lang } = useFarm();
  const isMr = lang === 'mr';

  const [mode, setMode] = useState<AuthMode>('signin');
  const [fullName, setFullName] = useState('');
  const [village, setVillage] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);

  const showError = (titleMr: string, titleEn: string, message: string) => {
    Alert.alert(isMr ? titleMr : titleEn, message);
  };

  const handleAuth = async () => {
    if (!supabase || !isSupabaseConfigured) {
      showError(
        'सेटअप अपूर्ण',
        'Setup incomplete',
        isMr
          ? 'Supabase सेटअप (.env) पूर्ण नाही. कृपया अॅप सेटअप तपासा.'
          : 'Supabase setup (.env) is incomplete. Please check the app setup.'
      );
      return;
    }

    const cleanEmail = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      showError(
        'माहिती अपूर्ण',
        'Missing info',
        isMr ? 'योग्य ईमेल टाका.' : 'Please enter a valid email.'
      );
      return;
    }
    if (password.length < 6) {
      showError(
        'माहिती अपूर्ण',
        'Missing info',
        isMr
          ? 'पासवर्ड किमान ६ अक्षरांचा हवा.'
          : 'Password must be at least 6 characters.'
      );
      return;
    }
    if (mode === 'signup' && !fullName.trim()) {
      showError(
        'माहिती अपूर्ण',
        'Missing info',
        isMr ? 'शेतकऱ्याचे नाव टाका.' : "Please enter the farmer's name."
      );
      return;
    }

    setLoading(true);
    try {
      if (mode === 'signin') {
        const { error } = await supabase.auth.signInWithPassword({
          email: cleanEmail,
          password,
        });
        if (error) {
          showError('लॉगिन अयशस्वी', 'Sign In Failed', error.message);
        } else {
          router.replace('/(tabs)');
        }
        return;
      }

      const { data, error } = await supabase.auth.signUp({
        email: cleanEmail,
        password,
        options: {
          data: {
            full_name: fullName.trim(),
            village: village.trim(),
            preferred_lang: lang,
          },
        },
      });
      if (error) {
        showError('नोंदणी अयशस्वी', 'Sign Up Failed', error.message);
        return;
      }

      // Supabase returns a user with no identities when the email is
      // already registered (to avoid leaking account existence).
      if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
        showError(
          'खाते आधीच आहे',
          'Account already exists',
          isMr
            ? 'हा ईमेल आधीच नोंदणीकृत आहे. कृपया लॉगिन करा.'
            : 'This email is already registered. Please sign in.'
        );
        setMode('signin');
        return;
      }

      if (data.session && data.user) {
        // Create the farmer profile row right away. FarmContext also
        // ensures it on every login, and migration_v4 adds a DB trigger.
        const { error: profileError } = await supabase.from('profiles').upsert(
          {
            id: data.user.id,
            full_name: fullName.trim(),
            village: village.trim(),
            preferred_lang: lang,
          },
          { onConflict: 'id', ignoreDuplicates: true }
        );
        if (profileError) {
          console.warn('Profile create failed:', profileError.message);
        }
        router.replace('/(tabs)');
      } else {
        Alert.alert(
          isMr ? 'खाते तयार झाले' : 'Account Created',
          isMr
            ? 'ईमेलवर आलेली लिंक उघडून खाते निश्चित करा, मग लॉगिन करा.'
            : 'Open the link sent to your email to confirm your account, then sign in.'
        );
        setMode('signin');
      }
    } finally {
      setLoading(false);
    }
  };

  const isSignup = mode === 'signup';

  return (
    <ScreenShell
      title={isMr ? 'शेतकरी लॉगिन' : 'Farmer Login'}
      subtitle={isMr ? 'तुमचा डेटा सुरक्षित ठेवण्यासाठी' : 'Keep your farm records safe'}
      showBack={false}
    >
      <View style={styles.card}>
        {!isSupabaseConfigured ? (
          <View style={styles.warningBox}>
            <Text style={styles.warningText}>
              {isMr
                ? 'Supabase सेटअप (.env) पूर्ण नाही, त्यामुळे लॉगिन चालणार नाही.'
                : 'Supabase setup (.env) is incomplete, so login will not work.'}
            </Text>
          </View>
        ) : null}

        <View style={styles.modeRow}>
          <TouchableOpacity
            style={[styles.modeBtn, !isSignup && styles.modeBtnActive]}
            activeOpacity={0.85}
            onPress={() => setMode('signin')}
          >
            <Text style={[styles.modeBtnText, !isSignup && styles.modeBtnTextActive]}>
              {isMr ? 'लॉगिन' : 'Sign In'}
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.modeBtn, isSignup && styles.modeBtnActive]}
            activeOpacity={0.85}
            onPress={() => setMode('signup')}
          >
            <Text style={[styles.modeBtnText, isSignup && styles.modeBtnTextActive]}>
              {isMr ? 'नवीन शेतकरी' : 'New Farmer'}
            </Text>
          </TouchableOpacity>
        </View>

        {isSignup ? (
          <>
            <SectionLabel>{isMr ? 'शेतकऱ्याचे नाव' : "Farmer's Name"}</SectionLabel>
            <InputBox
              value={fullName}
              onChangeText={setFullName}
              placeholder={isMr ? 'उदा. राम पाटील' : 'e.g. Ram Patil'}
              autoCapitalize="words"
            />
            <SectionLabel>{isMr ? 'गाव (ऐच्छिक)' : 'Village (optional)'}</SectionLabel>
            <InputBox
              value={village}
              onChangeText={setVillage}
              placeholder={isMr ? 'गावाचे नाव' : 'Village name'}
              autoCapitalize="words"
            />
          </>
        ) : null}

        <SectionLabel>{isMr ? 'ईमेल' : 'Email'}</SectionLabel>
        <InputBox
          value={email}
          onChangeText={setEmail}
          placeholder="farmer@example.com"
          keyboardType="email-address"
          autoCapitalize="none"
          autoCorrect={false}
        />

        <SectionLabel>{isMr ? 'पासवर्ड' : 'Password'}</SectionLabel>
        <InputBox
          value={password}
          onChangeText={setPassword}
          placeholder="••••••••"
          secureTextEntry
          autoCapitalize="none"
          autoCorrect={false}
        />

        <TouchableOpacity
          style={styles.primaryBtn}
          activeOpacity={0.85}
          disabled={loading}
          onPress={handleAuth}
        >
          {loading ? (
            <ActivityIndicator color={COLORS.white} />
          ) : (
            <Text style={styles.primaryBtnText}>
              {isSignup
                ? isMr
                  ? 'नवीन खाते तयार करा'
                  : 'Create New Account'
                : isMr
                  ? 'लॉगिन करा'
                  : 'Sign In'}
            </Text>
          )}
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
  warningBox: {
    borderWidth: 1.5,
    borderColor: COLORS.amberBannerBorder,
    backgroundColor: COLORS.amberBannerBg,
    borderRadius: RADII.input,
    padding: 12,
    marginBottom: 14,
  },
  warningText: {
    fontSize: 15,
    color: COLORS.text,
    lineHeight: 21,
  },
  modeRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 6,
  },
  modeBtn: {
    flex: 1,
    minHeight: 52,
    borderRadius: RADII.input,
    borderWidth: 1.5,
    borderColor: COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 8,
  },
  modeBtnActive: {
    backgroundColor: COLORS.green,
    borderColor: COLORS.green,
  },
  modeBtnText: {
    fontSize: 17,
    fontWeight: '700',
    color: COLORS.text,
  },
  modeBtnTextActive: {
    color: COLORS.white,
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
});
