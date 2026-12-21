import { router } from 'expo-router';
import React, { useState } from 'react';
import { Alert, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import {
  confirmDelete,
  CropCyclePicker,
  defaultCycleId,
  DateField,
  InputBox,
  RecordActions,
  resolveIsoDate,
  SectionLabel,
  showValidation,
  SummaryCard,
  SummaryRow,
} from '../components/FormControls';
import { ScreenShell } from '../components/ScreenShell';
import { COLORS, RADII } from '../constants/theme';
import { getTodayIso, useFarm } from '../context/FarmContext';
import { CropSale } from '../types/farm';

const CROPS = [
  { value: 'सोयाबीन', label: 'सोयाबीन' },
  { value: 'कापूस', label: 'कापूस' },
  { value: 'तूर', label: 'तूर' },
  { value: 'हरभरा', label: 'हरभरा' },
  { value: 'गहू', label: 'गहू' },
];

export default function SellScreen() {
  const { lang, farms, cropCycles, cropSales, addCropSale, updateCropSale, deleteCropSale } =
    useFarm();
  const isMr = lang === 'mr';

  const [crop, setCrop] = useState('सोयाबीन');
  const [broker, setBroker] = useState('');
  const [quintalText, setQuintalText] = useState('');
  const [rateText, setRateText] = useState('');
  const [receivedText, setReceivedText] = useState('');
  const [cycleId, setCycleId] = useState('');
  const [dateText, setDateText] = useState(() => getTodayIso());
  const [editingId, setEditingId] = useState<string | null>(null);
  const selectedCycleId = cycleId || defaultCycleId(cropCycles, farms);

  const selectedCycle = cropCycles.find((c) => c.id === selectedCycleId);
  const activeCrop = selectedCycle?.crop_name || crop;
  const qtl = parseFloat(quintalText) || 0;
  const rate = parseFloat(rateText.replace(/[^0-9.]/g, '')) || 0;
  const gross = Math.round(qtl * rate);
  const [deductionText, setDeductionText] = useState('');
  const autoDeductions = Math.round(gross * 0.024167); // ~2.4% commission & hamali
  const deductions =
    deductionText.trim() === ''
      ? autoDeductions
      : Math.round(parseFloat(deductionText.replace(/[^0-9.]/g, '')) || 0);
  const net = Math.max(0, gross - deductions);
  const received = parseFloat(receivedText.replace(/[^0-9.]/g, '')) || 0;
  const pending = Math.max(0, net - received);

  const resetForm = () => {
    setEditingId(null);
    setBroker('');
    setQuintalText('');
    setRateText('');
    setReceivedText('');
    setDeductionText('');
    setDateText(getTodayIso());
  };

  const startEdit = (sale: CropSale) => {
    setEditingId(sale.id);
    setCrop(sale.crop_name);
    setBroker(sale.broker_name ?? '');
    setQuintalText(String(sale.quantity_quintals ?? ''));
    setRateText(String(sale.rate_per_quintal ?? ''));
    setReceivedText(String(sale.received_amount ?? ''));
    setDeductionText(String(sale.deductions ?? ''));
    setCycleId(sale.crop_cycle_id ?? '');
    setDateText(sale.date || getTodayIso());
  };

  const handleSave = async () => {
    if (!selectedCycleId) {
      showValidation(
        isMr,
        'आधी पीक हंगाम तयार करा, मग विक्री सेव्ह होईल.',
        'Create a crop cycle first, then the sale can be saved.'
      );
      return;
    }
    if (!broker.trim()) {
      showValidation(isMr, 'दलाल / व्यापारी नाव टाका.', 'Enter the broker name.');
      return;
    }
    if (qtl <= 0) {
      showValidation(isMr, 'क्विंटल 0 पेक्षा जास्त टाका.', 'Quintals must be more than 0.');
      return;
    }
    if (rate <= 0) {
      showValidation(isMr, 'दर 0 पेक्षा जास्त टाका.', 'Rate must be more than 0.');
      return;
    }
    if (received > net) {
      showValidation(
        isMr,
        'मिळालेले पैसे निव्वळ रकमेपेक्षा जास्त आहेत.',
        'Received amount is more than the net amount.'
      );
      return;
    }
    const resolvedDate = resolveIsoDate(dateText, getTodayIso(), isMr);
    if (!resolvedDate) return;
    const data = {
      date: resolvedDate,
      crop_cycle_id: selectedCycleId,
      crop_name: activeCrop,
      quantity_quintals: qtl,
      rate_per_quintal: rate,
      broker_name: broker.trim(),
      gross_amount: gross,
      deductions,
      net_amount: net,
      received_amount: received,
      pending_amount: pending,
    };
    if (editingId) {
      await updateCropSale(editingId, data);
      resetForm();
      Alert.alert(
        isMr ? 'विक्री सेव्ह झाली' : 'Sale Saved',
        isMr ? `${activeCrop} विक्री नोंद बदलली.` : `${activeCrop} sale updated.`
      );
      return;
    }
    await addCropSale(data);
    Alert.alert(
      isMr ? 'विक्री सेव्ह झाली' : 'Sale Saved',
      isMr
        ? `${activeCrop} ${qtl} क्विंटल विक्री सेव्ह झाली.`
        : `Saved ${qtl} qtl ${activeCrop} sale.`,
      [{ text: 'OK', onPress: () => router.back() }]
    );
  };

  return (
    <ScreenShell
      title={isMr ? 'पीक विक्री' : 'Crop Sale'}
      subtitle={isMr ? 'बाजार समिती - दलालामार्फत' : 'APMC Mandi - Via Broker'}
      headerRight={
        <TouchableOpacity
          style={styles.headerChip}
          onPress={() => router.push('/stock')}
        >
          <Text style={styles.headerChipText}>{isMr ? 'साठा' : 'Stock'}</Text>
        </TouchableOpacity>
      }
      ctaLabel={
        editingId
          ? isMr ? 'बदल सेव्ह करा' : 'Save Changes'
          : isMr ? 'विक्री सेव्ह करा' : 'Save Sale'
      }
      onCtaPress={handleSave}
    >
      <CropCyclePicker
        isMr={isMr}
        cropCycles={cropCycles}
        farms={farms}
        selectedId={selectedCycleId}
        onSelect={(id) => {
          setCycleId(id);
          const cycle = cropCycles.find((c) => c.id === id);
          if (cycle && CROPS.some((c) => c.value === cycle.crop_name)) {
            setCrop(cycle.crop_name);
          }
        }}
        onCreateCycle={() =>
          router.push({ pathname: '/(tabs)/crops', params: { mode: 'cycle' } } as never)
        }
      />

      <DateField
        label={isMr ? 'विक्री तारीख' : 'Sale Date'}
        value={dateText}
        onChangeText={setDateText}
        todayIso={getTodayIso()}
        isMr={isMr}
      />

      <Text style={styles.hintText}>
        {isMr
          ? `विक्री पीक: ${activeCrop} (वर निवडलेल्या शेतातील पीक)`
          : `Selling: ${activeCrop} (crop selected above)`}
      </Text>

      <SectionLabel>{isMr ? 'दलाल' : 'Broker'}</SectionLabel>
      <InputBox
        value={broker}
        onChangeText={setBroker}
        placeholder={isMr ? 'दलाल / व्यापारी नाव' : 'Broker name'}
        voice
      />

      <View style={styles.rowGap}>
        <View style={{ flex: 1 }}>
          <SectionLabel>{isMr ? 'क्विंटल' : 'Quintals'}</SectionLabel>
          <InputBox value={quintalText} onChangeText={setQuintalText} keyboardType="decimal-pad" />
        </View>
        <View style={{ flex: 1 }}>
          <SectionLabel>{isMr ? 'दर / क्विंटल' : 'Rate / Quintal'}</SectionLabel>
          <InputBox value={rateText} onChangeText={setRateText} prefix="₹ " keyboardType="numeric" />
        </View>
      </View>

      <SectionLabel>
        {isMr ? 'कमिशन, हमाली कपात (₹)' : 'Commission & Hamali Deduction (₹)'}
      </SectionLabel>
      <InputBox
        value={deductionText}
        onChangeText={setDeductionText}
        placeholder={String(autoDeductions)}
        prefix="₹ "
        keyboardType="numeric"
      />

      <SectionLabel>{isMr ? 'मिळालेले' : 'Received'}</SectionLabel>
      <InputBox value={receivedText} onChangeText={setReceivedText} prefix="₹ " keyboardType="numeric" />

      <SummaryCard>
        <SummaryRow label={isMr ? 'एकूण रक्कम' : 'Gross Amount'} value={`₹ ${gross.toLocaleString('en-IN')}`} />
        <SummaryRow
          label={isMr ? 'कमिशन, हमाली' : 'Commission & Hamali'}
          value={`- ₹ ${deductions.toLocaleString('en-IN')}`}
          valueColor={COLORS.red}
        />
        <SummaryRow
          label={isMr ? 'मिळालेले' : 'Received'}
          value={`₹ ${received.toLocaleString('en-IN')}`}
          valueColor={COLORS.green}
          boldValue
        />
        <SummaryRow
          label={isMr ? 'येणे बाकी' : 'Pending'}
          value={`₹ ${pending.toLocaleString('en-IN')}`}
          valueColor={COLORS.amber}
          boldValue
        />
      </SummaryCard>

      {editingId ? (
        <TouchableOpacity style={styles.cancelEditBtn} onPress={resetForm}>
          <Text style={styles.cancelEditText}>
            {isMr ? 'बदल रद्द करा' : 'Cancel editing'}
          </Text>
        </TouchableOpacity>
      ) : null}

      <SectionLabel>
        {isMr ? `आधीच्या विक्री नोंदी (${cropSales.length})` : `Previous Sales (${cropSales.length})`}
      </SectionLabel>
      {cropSales.slice(0, 20).map((sale) => (
        <View key={sale.id} style={styles.listCard}>
          <Text style={styles.listTitle}>
            {sale.crop_name} • {sale.quantity_quintals} {isMr ? 'क्विंटल' : 'qtl'} • ₹{' '}
            {Number(sale.net_amount || 0).toLocaleString('en-IN')}
          </Text>
          <Text style={styles.listSub}>
            {sale.date}
            {sale.broker_name ? `  •  ${sale.broker_name}` : ''}
            {Number(sale.pending_amount) > 0
              ? `  •  ${isMr ? 'येणे बाकी' : 'Pending'} ₹ ${Number(sale.pending_amount).toLocaleString('en-IN')}`
              : ''}
          </Text>
          <RecordActions
            isMr={isMr}
            onEdit={() => startEdit(sale)}
            onDelete={() =>
              confirmDelete(isMr, `${sale.crop_name} ${sale.quantity_quintals}`, () =>
                deleteCropSale(sale.id)
              )
            }
          />
        </View>
      ))}
    </ScreenShell>
  );
}

const styles = StyleSheet.create({
  hintText: {
    fontSize: 15,
    fontWeight: '700',
    color: COLORS.green,
    marginTop: 10,
  },
  rowGap: {
    flexDirection: 'row',
    gap: 10,
  },
  headerChip: {
    backgroundColor: 'rgba(255,255,255,0.18)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
  },
  headerChipText: {
    color: COLORS.white,
    fontSize: 13,
    fontWeight: '700',
  },
  listCard: {
    backgroundColor: COLORS.surface,
    borderWidth: 1.5,
    borderColor: COLORS.border,
    borderRadius: RADII.card,
    paddingVertical: 14,
    paddingHorizontal: 16,
    marginBottom: 10,
  },
  listTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: COLORS.text,
  },
  listSub: {
    fontSize: 14,
    color: COLORS.textSecondary,
    marginTop: 4,
  },
  cancelEditBtn: {
    marginTop: 14,
    alignItems: 'center',
    paddingVertical: 10,
  },
  cancelEditText: {
    fontSize: 15,
    fontWeight: '700',
    color: COLORS.red,
  },
});
