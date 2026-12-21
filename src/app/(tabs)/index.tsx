import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { ScreenShell } from '../../components/ScreenShell';
import { CARD_SHADOW, COLORS, RADII } from '../../constants/theme';
import { currentSeasonLabel } from '../../constants/operations';
import { useFarm } from '../../context/FarmContext';

interface GridModule {
  id: string;
  titleMr: string;
  titleEn: string;
  subtitleEn: string;
  icon: keyof typeof Ionicons.glyphMap;
  tintBg: string;
  iconColor: string;
  route: string;
}

const MODULES: GridModule[] = [
  {
    id: 'farms',
    titleMr: 'शेती',
    titleEn: 'Farms',
    subtitleEn: 'Farms',
    icon: 'map-outline',
    tintBg: COLORS.greenTint,
    iconColor: COLORS.green,
    route: '/(tabs)/farms',
  },
  {
    id: 'tractor',
    titleMr: 'ट्रॅक्टर कामे',
    titleEn: 'Tractor',
    subtitleEn: 'Tractor',
    icon: 'construct-outline',
    tintBg: COLORS.brownTint,
    iconColor: COLORS.brown,
    route: '/(tabs)/prep',
  },
  {
    id: 'inputs',
    titleMr: 'बियाणे व खत',
    titleEn: 'Inputs',
    subtitleEn: 'Inputs',
    icon: 'flask-outline',
    tintBg: COLORS.tealTint,
    iconColor: COLORS.teal,
    route: '/(tabs)/inputs',
  },
  {
    id: 'sowing',
    titleMr: 'पेरणी व निगा',
    titleEn: 'Sowing',
    subtitleEn: 'Sowing',
    icon: 'leaf-outline',
    tintBg: COLORS.greenTint,
    iconColor: COLORS.green,
    route: '/(tabs)/crops',
  },
  {
    id: 'labour',
    titleMr: 'मजूर / कापूस',
    titleEn: 'Labour',
    subtitleEn: 'Labour',
    icon: 'people-outline',
    tintBg: COLORS.amberTint,
    iconColor: COLORS.amber,
    route: '/(tabs)/workers',
  },
  {
    id: 'harvest',
    titleMr: 'कापणी',
    titleEn: 'Harvest',
    subtitleEn: 'Harvest',
    icon: 'basket-outline',
    tintBg: COLORS.purpleTint,
    iconColor: COLORS.purple,
    route: '/(tabs)/harvest',
  },
  {
    id: 'sell',
    titleMr: 'पीक विक्री',
    titleEn: 'Sell',
    subtitleEn: 'Sell',
    icon: 'storefront-outline',
    tintBg: COLORS.blueTint,
    iconColor: COLORS.blue,
    route: '/sell',
  },
  {
    id: 'loans',
    titleMr: 'उधारी',
    titleEn: 'Loans',
    subtitleEn: 'Loans',
    icon: 'wallet-outline',
    tintBg: COLORS.redTint,
    iconColor: COLORS.red,
    route: '/loans',
  },
  {
    id: 'reports',
    titleMr: 'अहवाल',
    titleEn: 'Reports',
    subtitleEn: 'Reports',
    icon: 'stats-chart-outline',
    tintBg: COLORS.indigoTint,
    iconColor: COLORS.indigo,
    route: '/reports',
  },
];

export default function HomeScreen() {
  const {
    lang,
    farms,
    workers,
    cottonEntries,
    wageEntries,
    advances,
    cropSales,
    inputPurchases,
    landPrepEntries,
    loans,
    farmerName,
  } = useFarm();

  // Compute pending labour dues for the weekly banner
  const totalCottonPayable = cottonEntries.reduce((s, e) => s + Number(e.net_payable || 0), 0);
  const totalWageDue = wageEntries.reduce(
    (s, e) => s + Math.max(0, Number(e.wage_amount || 0) - Number(e.paid_today || 0)),
    0
  );
  const totalAdvances = advances.reduce(
    (s, a) => s + (a.entry_type === 'advance' ? Number(a.amount || 0) : -Number(a.amount || 0)),
    0
  );
  const computedPending = Math.max(0, totalCottonPayable + totalWageDue - Math.max(0, totalAdvances));
  const pendingDisplay = computedPending;
  const workerCountDisplay = workers.length;

  // Dashboard summary (same definitions as Reports / Receivables screens):
  // income = crop-sale net amount; expense = rent + labour + inputs +
  // tractor/harvest machine work + loan interest.
  const totalIncome = cropSales.reduce((sum, x) => sum + Number(x.net_amount || 0), 0);
  const totalExpense =
    farms.reduce((sum, f) => sum + Number(f.yearly_rent_amount || 0), 0) +
    wageEntries.reduce((sum, w) => sum + Number(w.wage_amount || 0), 0) +
    totalCottonPayable +
    inputPurchases.reduce((sum, i) => sum + Number(i.total_amount || 0), 0) +
    landPrepEntries.reduce((sum, l) => sum + Number(l.total_amount || 0), 0) +
    loans.reduce((sum, l) => sum + Number(l.accrued_interest || 0), 0);
  // Money still to receive from brokers, and money still to pay overall.
  const toReceive = cropSales.reduce((sum, x) => sum + Number(x.pending_amount || 0), 0);
  const toPay =
    farms.reduce((sum, f) => sum + Number(f.rent_due_amount || 0), 0) +
    landPrepEntries.reduce((sum, l) => sum + Number(l.balance_due || 0), 0) +
    inputPurchases.reduce((sum, i) => sum + Number(i.balance_due || 0), 0) +
    computedPending +
    loans.reduce((sum, l) => sum + Number(l.balance_due || 0), 0);

  const summaryCards = [
    {
      id: 'income',
      labelMr: 'उत्पन्न',
      labelEn: 'Income',
      value: totalIncome,
      icon: 'trending-up-outline' as keyof typeof Ionicons.glyphMap,
      color: COLORS.green,
      tintBg: COLORS.greenTint,
      route: '/reports',
    },
    {
      id: 'expense',
      labelMr: 'एकूण खर्च',
      labelEn: 'Total Expense',
      value: totalExpense,
      icon: 'receipt-outline' as keyof typeof Ionicons.glyphMap,
      color: COLORS.red,
      tintBg: COLORS.redTint,
      route: '/reports',
    },
    {
      id: 'receive',
      labelMr: 'येणे बाकी',
      labelEn: 'To Receive',
      value: toReceive,
      icon: 'cash-outline' as keyof typeof Ionicons.glyphMap,
      color: COLORS.blue,
      tintBg: COLORS.blueTint,
      route: '/receivables',
    },
    {
      id: 'pay',
      labelMr: 'देणे बाकी',
      labelEn: 'To Pay',
      value: toPay,
      icon: 'wallet-outline' as keyof typeof Ionicons.glyphMap,
      color: COLORS.amber,
      tintBg: COLORS.amberTint,
      route: '/receivables',
    },
  ];

  const isMr = lang === 'mr';

  return (
    <ScreenShell
      title={`${isMr ? 'नमस्कार' : 'Hello'}, ${farmerName || (isMr ? 'शेतकरी' : 'Farmer')}`}
      subtitle={currentSeasonLabel(isMr)}
      showBack={false}
      headerRight={
        <TouchableOpacity
          onPress={() => router.push('/settings')}
          activeOpacity={0.7}
          style={styles.settingsBtn}
          accessibilityLabel="Settings"
        >
          <Ionicons name="settings-outline" size={22} color={COLORS.white} />
        </TouchableOpacity>
      }
      ctaLabel={isMr ? '+  पटकन नोंद' : '+  Quick Entry'}
      onCtaPress={() => router.push('/(tabs)/entry')}
    >
      {/* Summary cards. Pump / CCTV cards can be added below the module
          grid later without changing this layout. */}
      <View style={styles.summaryGrid}>
        {summaryCards.map((card) => (
          <TouchableOpacity
            key={card.id}
            style={styles.summaryCard}
            activeOpacity={0.85}
            onPress={() => router.push(card.route as never)}
          >
            <View style={[styles.summaryIconBox, { backgroundColor: card.tintBg }]}>
              <Ionicons name={card.icon} size={24} color={card.color} />
            </View>
            <Text style={styles.summaryLabel}>{isMr ? card.labelMr : card.labelEn}</Text>
            <Text style={[styles.summaryValue, { color: card.color }]}>
              ₹ {Math.round(card.value).toLocaleString('en-IN')}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {farms.length === 0 ? (
        <Text style={styles.emptyHint}>
          {isMr
            ? 'सुरुवात करण्यासाठी आधी खाली "शेती" मध्ये तुमचे शेत जोडा.'
            : 'To get started, first add your farm under "Farms" below.'}
        </Text>
      ) : null}

      {/* Weekly Sunday Settlement Banner */}
      <TouchableOpacity
        style={styles.alertBanner}
        activeOpacity={0.85}
        onPress={() => router.push('/sunday-settlement')}
      >
        <Text style={styles.alertTag}>
          {isMr ? 'या आठवड्यात' : 'This Week'}
        </Text>
        <Text style={styles.alertTitle}>
          {isMr
            ? `रविवारी मजुरी द्यायची: ${workerCountDisplay} मजूर`
            : `Sunday Wages Due: ${workerCountDisplay} Workers`}
        </Text>
        <Text style={styles.alertSub}>
          {isMr
            ? `एकूण बाकी ₹ ${pendingDisplay.toLocaleString('en-IN')}`
            : `Total Pending ₹ ${pendingDisplay.toLocaleString('en-IN')}`}
        </Text>
      </TouchableOpacity>

      {/* 3x3 Module Grid */}
      <View style={styles.grid}>
        {MODULES.map((mod) => (
          <TouchableOpacity
            key={mod.id}
            style={styles.gridCard}
            activeOpacity={0.8}
            onPress={() => router.push(mod.route as never)}
          >
            <View style={[styles.iconBox, { backgroundColor: mod.tintBg }]}>
              <Ionicons name={mod.icon} size={26} color={mod.iconColor} />
            </View>
            <Text style={styles.cardTitle} numberOfLines={2}>
              {isMr ? mod.titleMr : mod.titleEn}
            </Text>
            <Text style={styles.cardSub} numberOfLines={1}>
              {isMr ? mod.subtitleEn : mod.titleMr}
            </Text>
          </TouchableOpacity>
        ))}
      </View>
    </ScreenShell>
  );
}

const styles = StyleSheet.create({
  settingsBtn: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.16)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  alertBanner: {
    ...CARD_SHADOW,
    backgroundColor: COLORS.amberBannerBg,
    borderWidth: 1.5,
    borderColor: COLORS.amberBannerBorder,
    borderRadius: RADII.card,
    paddingVertical: 14,
    paddingHorizontal: 16,
    marginTop: 14,
    marginBottom: 14,
  },
  alertTag: {
    fontSize: 14,
    color: COLORS.amber,
    fontWeight: '700',
  },
  alertTitle: {
    fontSize: 19,
    fontWeight: '700',
    color: COLORS.text,
    marginTop: 2,
  },
  alertSub: {
    fontSize: 15,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: 10,
  },
  gridCard: {
    ...CARD_SHADOW,
    width: '31.3%',
    minHeight: 118,
    backgroundColor: COLORS.surface,
    borderWidth: 1.5,
    borderColor: COLORS.border,
    borderRadius: RADII.card,
    paddingVertical: 14,
    paddingHorizontal: 10,
    alignItems: 'flex-start',
    gap: 8,
  },
  iconBox: {
    width: 48,
    height: 48,
    borderRadius: RADII.iconBox,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: '700',
    lineHeight: 20,
    color: COLORS.text,
  },
  cardSub: {
    fontSize: 12,
    color: COLORS.textSecondary,
    marginTop: -4,
  },
  summaryGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: 10,
    marginTop: 14,
  },
  summaryCard: {
    ...CARD_SHADOW,
    width: '48.5%',
    backgroundColor: COLORS.surface,
    borderWidth: 1.5,
    borderColor: COLORS.border,
    borderRadius: RADII.card,
    paddingVertical: 14,
    paddingHorizontal: 14,
  },
  summaryIconBox: {
    width: 42,
    height: 42,
    borderRadius: RADII.iconBox,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  summaryLabel: {
    fontSize: 15,
    fontWeight: '600',
    color: COLORS.textSecondary,
  },
  summaryValue: {
    fontSize: 22,
    fontWeight: '800',
    marginTop: 2,
  },
  emptyHint: {
    fontSize: 16,
    color: COLORS.textSecondary,
    lineHeight: 23,
    marginTop: 12,
  },
});
