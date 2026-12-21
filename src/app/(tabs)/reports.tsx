import { router } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { Share, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { PillGroup, SectionLabel } from '../../components/FormControls';
import { ScreenShell } from '../../components/ScreenShell';
import { COLORS, RADII } from '../../constants/theme';
import { financialYearLabel } from '../../constants/operations';
import { useFarm } from '../../context/FarmContext';

export default function ReportsScreen() {
  const {
    lang,
    farms,
    cropSales,
    wageEntries,
    cottonEntries,
    inputPurchases,
    landPrepEntries,
    loans,
  } = useFarm();
  const isMr = lang === 'mr';

  const [filter, setFilter] = useState<'all' | 'soybean' | 'cotton'>('all');

  const stats = useMemo(() => {
    const filteredSales =
      filter === 'all'
        ? cropSales
        : cropSales.filter((s) =>
            filter === 'soybean' ? s.crop_name === 'सोयाबीन' : s.crop_name === 'कापूस'
          );

    const income = filteredSales.reduce((sum, s) => sum + Number(s.net_amount || 0), 0);
    const rent = farms.reduce((sum, f) => sum + Number(f.yearly_rent_amount || 0), 0);
    const labour =
      wageEntries.reduce((sum, w) => sum + Number(w.wage_amount || 0), 0) +
      cottonEntries.reduce((sum, c) => sum + Number(c.net_payable || 0), 0);
    const inputs = inputPurchases.reduce((sum, i) => sum + Number(i.total_amount || 0), 0);
    const tractor = landPrepEntries
      .filter((l) => !l.work_type.startsWith('कापणी'))
      .reduce((sum, l) => sum + Number(l.total_amount || 0), 0);
    const harvest = landPrepEntries
      .filter((l) => l.work_type.startsWith('कापणी'))
      .reduce((sum, l) => sum + Number(l.total_amount || 0), 0);
    const interest = loans.reduce((sum, l) => sum + Number(l.accrued_interest || 0), 0);

    const expense = rent + labour + inputs + tractor + harvest + interest;
    const profit = income - expense;
    const totalAcres = farms.reduce((sum, f) => sum + Number(f.area_acres || 0), 0);
    const perAcre = totalAcres > 0 ? Math.round(profit / totalAcres) : 0;
    const maxCat = Math.max(1, rent, labour, inputs, tractor, harvest, interest);

    return {
      income,
      expense,
      profit,
      perAcre,
      totalAcres,
      bars: [
        { label: isMr ? 'शेत भाडे' : 'Farm Rent', amount: rent, pct: Math.round((rent / maxCat) * 100), color: COLORS.green },
        { label: isMr ? 'मजुरी' : 'Labour', amount: labour, pct: Math.round((labour / maxCat) * 100), color: COLORS.amber },
        { label: isMr ? 'खत व बियाणे' : 'Inputs', amount: inputs, pct: Math.round((inputs / maxCat) * 100), color: COLORS.blue },
        { label: isMr ? 'ट्रॅक्टर' : 'Tractor', amount: tractor, pct: Math.round((tractor / maxCat) * 100), color: COLORS.purple },
        { label: isMr ? 'कापणी / मळणी' : 'Harvest / Thresher', amount: harvest, pct: Math.round((harvest / maxCat) * 100), color: COLORS.red },
        { label: isMr ? 'व्याज' : 'Interest', amount: interest, pct: Math.round((interest / maxCat) * 100), color: COLORS.textSecondary },
      ],
    };
  }, [cottonEntries, cropSales, farms, filter, inputPurchases, isMr, landPrepEntries, loans, wageEntries]);

  const handleShare = async () => {
    await Share.share({
      message:
        `नफा - तोटा अहवाल (${financialYearLabel()})\n` +
        `एकूण नफा: ₹ ${stats.profit.toLocaleString('en-IN')}\n` +
        `उत्पन्न: ₹ ${stats.income.toLocaleString('en-IN')}\n` +
        `खर्च: ₹ ${stats.expense.toLocaleString('en-IN')}`,
    });
  };

  return (
    <ScreenShell
      showBack={false}
      title={isMr ? 'नफा - तोटा अहवाल' : 'Profit & Loss Report'}
      subtitle={isMr ? `वर्ष ${financialYearLabel()}` : `Year ${financialYearLabel()}`}
      headerRight={
        <View style={{ flexDirection: 'row', gap: 6 }}>
          <TouchableOpacity style={styles.headerChip} onPress={() => router.push('/stock')}>
            <Text style={styles.headerChipText}>{isMr ? 'साठा' : 'Stock'}</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.headerChip} onPress={() => router.push('/receivables')}>
            <Text style={styles.headerChipText}>{isMr ? 'देणे-येणे' : 'Ledger'}</Text>
          </TouchableOpacity>
        </View>
      }
      ctaLabel={isMr ? 'PDF / WhatsApp वर पाठवा' : 'Share PDF / WhatsApp'}
      onCtaPress={handleShare}
    >
      <View style={{ marginTop: 12, marginBottom: 4 }}>
        <PillGroup
          options={[
            { value: 'all', label: isMr ? 'सर्व शेत' : 'All Farms' },
            { value: 'soybean', label: isMr ? 'सोयाबीन' : 'Soybean' },
            { value: 'cotton', label: isMr ? 'कापूस' : 'Cotton' },
          ]}
          selected={filter}
          onSelect={setFilter}
        />
      </View>

      <View style={[styles.card, { marginTop: 10 }]}>
        <Text style={styles.mutedLabel}>{isMr ? 'एकूण नफा' : 'Net Profit'}</Text>
        <Text
          style={[
            styles.profitValue,
            { color: stats.profit >= 0 ? COLORS.green : COLORS.red },
          ]}
        >
          ₹ {stats.profit.toLocaleString('en-IN')}
        </Text>
        <Text style={styles.mutedLabel}>
          {isMr
            ? `प्रति एकर ₹ ${stats.perAcre.toLocaleString('en-IN')} (${stats.totalAcres} एकर)`
            : `Per acre ₹ ${stats.perAcre.toLocaleString('en-IN')} (${stats.totalAcres} acres)`}
        </Text>
      </View>

      <View style={styles.splitRow}>
        <View style={[styles.card, { flex: 1 }]}>
          <Text style={styles.smallLabel}>{isMr ? 'उत्पन्न' : 'Income'}</Text>
          <Text style={[styles.splitVal, { color: COLORS.green }]}>
            ₹ {stats.income.toLocaleString('en-IN')}
          </Text>
        </View>
        <View style={[styles.card, { flex: 1 }]}>
          <Text style={styles.smallLabel}>{isMr ? 'खर्च' : 'Expense'}</Text>
          <Text style={[styles.splitVal, { color: COLORS.red }]}>
            ₹ {stats.expense.toLocaleString('en-IN')}
          </Text>
        </View>
      </View>

      <SectionLabel>{isMr ? 'खर्च कुठे गेला' : 'Where Expense Went'}</SectionLabel>
      {stats.bars.map((b) => (
        <View key={b.label} style={styles.barItem}>
          <View style={styles.barTop}>
            <Text style={styles.barLabel}>{b.label}</Text>
            <Text style={styles.barAmt}>₹ {b.amount.toLocaleString('en-IN')}</Text>
          </View>
          <View style={styles.barTrack}>
            <View style={[styles.barFill, { width: `${b.pct}%`, backgroundColor: b.color }]} />
          </View>
        </View>
      ))}
    </ScreenShell>
  );
}

const styles = StyleSheet.create({
  headerChip: {
    backgroundColor: 'rgba(255,255,255,0.18)',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 12,
  },
  headerChipText: {
    color: COLORS.white,
    fontSize: 13,
    fontWeight: '700',
  },
  card: {
    backgroundColor: COLORS.surface,
    borderWidth: 1.5,
    borderColor: COLORS.border,
    borderRadius: RADII.card,
    paddingVertical: 14,
    paddingHorizontal: 16,
  },
  mutedLabel: {
    fontSize: 15,
    color: COLORS.textSecondary,
  },
  profitValue: {
    fontSize: 38,
    fontWeight: '700',
    lineHeight: 46,
  },
  splitRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 10,
  },
  smallLabel: {
    fontSize: 14,
    color: COLORS.textSecondary,
  },
  splitVal: {
    fontSize: 21,
    fontWeight: '700',
    marginTop: 2,
  },
  barItem: {
    marginBottom: 10,
  },
  barTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  barLabel: {
    fontSize: 15,
    color: COLORS.text,
  },
  barAmt: {
    fontSize: 15,
    fontWeight: '700',
    color: COLORS.text,
  },
  barTrack: {
    height: 12,
    backgroundColor: COLORS.barTrack,
    borderRadius: 6,
    marginTop: 3,
    overflow: 'hidden',
  },
  barFill: {
    height: 12,
    borderRadius: 6,
  },
});
