import { Ionicons } from '@expo/vector-icons';
import React, { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AppHeader } from '../../components/AppHeader';
import { useFarm } from '../../context/FarmContext';
import { t } from '../../i18n/translations';
import {
  isValidMobile,
  isValidPin,
  mobileToAuthEmail,
  normalizeMobile,
  pinToAuthPassword,
  sessionMobileLabel,
} from '../../lib/phoneAuth';
import { isSupabaseConfigured, supabase } from '../../lib/supabase';

export default function SyncScreen() {
  const { lang, syncQueue, lastSyncAt, syncErrors, session, syncNow } = useFarm();
  const [mobile, setMobile] = useState('');
  const [pin, setPin] = useState('');
  const [authLoading, setAuthLoading] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [lastSyncMessage, setLastSyncMessage] = useState<string | null>(null);

  const localEntriesCount = syncQueue.length;
  const isMr = lang === 'mr';
  const lastSyncText = lastSyncAt
    ? new Date(lastSyncAt).toLocaleString(isMr ? 'mr-IN' : 'en-IN', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        hour: 'numeric',
        minute: '2-digit',
      })
    : isMr
      ? 'अद्याप सिंक झालेले नाही'
      : 'Not synced yet';

  const handleSyncNow = async () => {
    setIsSyncing(true);
    try {
      const res = await syncNow();
      setLastSyncMessage(
        res.error
          ? res.error
          : `Synced ${res.synced} record(s) with Supabase!`
      );
    } finally {
      setIsSyncing(false);
    }
  };

  const handleAuth = async (mode: 'signin' | 'signup') => {
    if (!supabase) return;
    const cleanMobile = normalizeMobile(mobile);
    if (!isValidMobile(cleanMobile) || !isValidPin(pin)) {
      Alert.alert('Error', 'Please enter a valid 10-digit mobile number and 6-digit PIN.');
      return;
    }
    const authEmail = mobileToAuthEmail(cleanMobile);
    const authPassword = pinToAuthPassword(cleanMobile, pin);
    setAuthLoading(true);
    try {
      if (mode === 'signin') {
        const { error } = await supabase.auth.signInWithPassword({
          email: authEmail,
          password: authPassword,
        });
        if (error) {
          Alert.alert('Sign In Failed', error.message);
        }
      } else {
        const { data, error } = await supabase.auth.signUp({
          email: authEmail,
          password: authPassword,
          options: { data: { phone: cleanMobile } },
        });
        if (error) {
          Alert.alert('Registration Failed', error.message);
        } else if (data.user && !data.session) {
          Alert.alert(
            'Account Created!',
            'Turn OFF "Confirm email" in Supabase, then sign in with mobile number and PIN.'
          );
        }
      }
    } finally {
      setAuthLoading(false);
    }
  };

  const handleSignOut = async () => {
    if (!supabase) return;
    await supabase.auth.signOut();
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <AppHeader title={t(lang, 'syncHeaderTitle')} iconName="cloud-upload-outline" />
      <ScrollView contentContainerStyle={styles.container} showsVerticalScrollIndicator={false}>
        {/* Hero Card */}
        <View style={styles.heroCard}>
          <View style={styles.heroBadge}>
            <Ionicons name="cloud-upload" size={36} color="#C26D07" />
          </View>
          <Text style={styles.heroTitle}>{t(lang, 'keepDataSafe')}</Text>
          <Text style={styles.heroDesc}>{t(lang, 'syncDescText')}</Text>
        </View>

        {/* Status List Card */}
        <View style={styles.statusCard}>
          {/* Local Entries */}
          <View style={styles.statusRow}>
            <View style={styles.statusLeft}>
              <Ionicons name="checkmark-circle-outline" size={22} color="#1F3822" />
              <Text style={styles.statusLabel}>{t(lang, 'localEntriesOfflineLabel')}</Text>
            </View>
            <Text style={styles.statusValBold}>{localEntriesCount}</Text>
          </View>

          <View style={styles.divider} />

          {/* Last Sync */}
          <View style={styles.statusRow}>
            <View style={styles.statusLeft}>
              <Ionicons name="cloud-outline" size={22} color="#8A7A66" />
              <Text style={styles.statusLabel}>{t(lang, 'lastSyncLabel')}</Text>
            </View>
            <Text style={styles.statusValText}>{lastSyncText}</Text>
          </View>

          <View style={styles.divider} />

          {/* Sync Status */}
          <View style={styles.statusRow}>
            <View style={styles.statusLeft}>
              <Ionicons name="wifi-outline" size={22} color="#1F3822" />
              <Text style={styles.statusLabel}>{t(lang, 'syncStatusLabel')}</Text>
            </View>
            <Text style={styles.statusValGreen}>
              {syncErrors.length > 0
                ? isMr
                  ? `${syncErrors.length} टेबलमध्ये अडचण`
                  : `${syncErrors.length} table(s) failed`
                : localEntriesCount > 0
                  ? isMr
                    ? `${localEntriesCount} नोंदी बाकी`
                    : `${localEntriesCount} pending`
                  : t(lang, 'upToDateText')}
            </Text>
          </View>
        </View>

        {/* Auth Section if Supabase is configured */}
        {isSupabaseConfigured && !session && (
          <View style={styles.authCard}>
            <Text style={styles.authTitle}>Supabase Cloud Sign In</Text>
            <Text style={styles.label}>{isMr ? 'मोबाईल नंबर' : 'Mobile Number'}</Text>
            <TextInput
              style={styles.input}
              keyboardType="phone-pad"
              maxLength={10}
              value={mobile}
              onChangeText={(v) => setMobile(v.replace(/\D/g, '').slice(0, 10))}
              placeholder="9876543210"
            />
            <Text style={styles.label}>{isMr ? '६ अंकी PIN' : '6-digit PIN'}</Text>
            <TextInput
              style={styles.input}
              secureTextEntry
              keyboardType="number-pad"
              maxLength={6}
              value={pin}
              onChangeText={(v) => setPin(v.replace(/\D/g, '').slice(0, 6))}
              placeholder="••••••"
            />
            <View style={styles.btnRow}>
              <TouchableOpacity
                style={[styles.authBtn, { backgroundColor: '#1F3822' }]}
                onPress={() => handleAuth('signin')}
                disabled={authLoading}
              >
                <Text style={styles.authBtnText}>{t(lang, 'signIn')}</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.authBtn, { backgroundColor: '#C26D07' }]}
                onPress={() => handleAuth('signup')}
                disabled={authLoading}
              >
                <Text style={styles.authBtnText}>{t(lang, 'signUp')}</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}

        {session && (
          <View style={styles.authCard}>
            <Text style={styles.loggedText}>Account: {sessionMobileLabel(session)}</Text>
            <TouchableOpacity style={styles.signOutBtn} onPress={handleSignOut}>
              <Text style={styles.signOutText}>{t(lang, 'signOut')}</Text>
            </TouchableOpacity>
          </View>
        )}

        {syncErrors.length > 0 ? (
          <View style={styles.msgBox}>
            <Text style={styles.msgText}>
              {isMr ? 'सिंक अडचणी:' : 'Sync problems:'}
              {'\n'}
              {syncErrors.map((e) => `${e.table}: ${e.message}`).join('\n')}
            </Text>
          </View>
        ) : null}

        {lastSyncMessage ? (
          <View style={styles.msgBox}>
            <Text style={styles.msgText}>{lastSyncMessage}</Text>
          </View>
        ) : null}

        {/* Sync Now Primary Button */}
        <TouchableOpacity
          style={styles.syncBtn}
          onPress={handleSyncNow}
          disabled={isSyncing}
          activeOpacity={0.85}
        >
          {isSyncing ? (
            <ActivityIndicator color="#FFFFFF" />
          ) : (
            <>
              <Ionicons name="sync" size={22} color="#FFFFFF" />
              <Text style={styles.syncBtnText}>{t(lang, 'syncNowBtn')}</Text>
            </>
          )}
        </TouchableOpacity>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#FFF9EE' },
  container: { padding: 18, paddingBottom: 90 },

  heroCard: {
    backgroundColor: '#FFF5E5',
    borderRadius: 24,
    padding: 24,
    alignItems: 'center',
    marginBottom: 18,
    borderWidth: 1,
    borderColor: '#F3E5D8',
  },
  heroBadge: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#F0E0CE',
  },
  heroTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: '#1F3822',
    textAlign: 'center',
    marginBottom: 8,
  },
  heroDesc: {
    fontSize: 14,
    color: '#8A7A66',
    textAlign: 'center',
    lineHeight: 20,
    paddingHorizontal: 10,
  },

  statusCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 18,
    marginBottom: 20,
    borderWidth: 1,
    borderColor: '#F0E0CE',
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 10,
  },
  statusLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  statusLabel: {
    fontSize: 15,
    fontWeight: '600',
    color: '#1F3822',
  },
  statusValBold: {
    fontSize: 17,
    fontWeight: '800',
    color: '#1F3822',
  },
  statusValText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#8A7A66',
  },
  statusValGreen: {
    fontSize: 14,
    fontWeight: '800',
    color: '#1F3822',
  },
  divider: {
    height: 1,
    backgroundColor: '#F7F0E6',
    marginVertical: 4,
  },

  syncBtn: {
    backgroundColor: '#1F3822',
    borderRadius: 18,
    height: 54,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    marginTop: 4,
  },
  syncBtnText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
  },

  authCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 16,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#F0E0CE',
  },
  authTitle: { fontSize: 16, fontWeight: '800', color: '#1F3822', marginBottom: 10 },
  label: { fontSize: 13, fontWeight: '700', color: '#1F3822', marginTop: 8, marginBottom: 4 },
  input: {
    borderWidth: 1,
    borderColor: '#F0E0CE',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
  },
  btnRow: { flexDirection: 'row', gap: 10, marginTop: 14 },
  authBtn: { flex: 1, borderRadius: 12, paddingVertical: 12, alignItems: 'center' },
  authBtnText: { color: '#FFFFFF', fontWeight: '700', fontSize: 14 },
  loggedText: { fontSize: 14, fontWeight: '700', color: '#1F3822', marginBottom: 8 },
  signOutBtn: { alignItems: 'center', paddingVertical: 8 },
  signOutText: { color: '#DC2626', fontWeight: '700' },

  msgBox: {
    backgroundColor: '#FFF5E5',
    borderRadius: 12,
    padding: 12,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: '#F3E5D8',
  },
  msgText: { color: '#C26D07', fontWeight: '600', textAlign: 'center', fontSize: 13 },
});
