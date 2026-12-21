import { router } from 'expo-router';
import React, { useState } from 'react';
import { Alert, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import {
  confirmDelete,
  DateField,
  InputBox,
  PillGroup,
  RecordActions,
  resolveIsoDate,
  SectionLabel,
  showValidation,
  SummaryCard,
  SummaryRow,
  ToggleCard,
} from '../../components/FormControls';
import { ScreenShell } from '../../components/ScreenShell';
import { COLORS, RADII } from '../../constants/theme';
import { getTodayIso, useFarm } from '../../context/FarmContext';
import { LandPrepEntry, RateType } from '../../types/farm';

const WORK_TYPES = [
  { value: 'नांगरणी', label: 'नांगरणी' },
  { value: 'VF फास', label: 'VF फास' },
  { value: 'पांजी', label: 'पांजी' },
  { value: 'रोटावेटर', label: 'रोटावेटर' },
  { value: 'पेरणी', label: 'पेरणी' },
  { value: 'JCB', label: 'JCB' },
];

export default function PrepScreen() {
  const { lang, farms, landPrepEntries, addLandPrepEntry, updateLandPrepEntry, deleteLandPrepEntry } =
    useFarm();
  const isMr = lang === 'mr';

  const [workType, setWorkType] = useState('रोटावेटर');
  const [ownerName, setOwnerName] = useState('');
  const [rateType, setRateType] = useState<RateType>('per_acre');
  const [qtyText, setQtyText] = useState('');
  const [rateText, setRateText] = useState('');
  const [paidText, setPaidText] = useState('');
  const [farmId, setFarmId] = useState('');
  const [dateText, setDateText] = useState(() => getTodayIso());
  const [editingId, setEditingId] = useState<string | null>(null);
  const selectedFarmId = farmId || farms[0]?.id || '';

  const qty = parseFloat(qtyText) || 0;
  const rate = parseFloat(rateText.replace(/[^0-9.]/g, '')) || 0;
  const total = Math.round(qty * rate);
  const paid = parseFloat(paidText.replace(/[^0-9.]/g, '')) || 0;
  const due = Math.max(0, total - paid);

  const resetForm = () => {
    setEditingId(null);
    setOwnerName('');
    setQtyText('');
    setRateText('');
    setPaidText('');
    setDateText(getTodayIso());
  };

  const startEdit = (entry: LandPrepEntry) => {
    setEditingId(entry.id);
    setWorkType(entry.work_type);
    setOwnerName(entry.tractor_owner_name ?? '');
    setRateType(entry.rate_type);
    setQtyText(String(entry.quantity ?? ''));
    setRateText(String(entry.rate ?? ''));
    setPaidText(String(entry.paid_amount ?? ''));
    setFarmId(entry.farm_id ?? '');
    setDateText(entry.date || getTodayIso());
  };

  const handleSave = async () => {
    if (!selectedFarmId) {
      showValidation(isMr, 'आधी शेत जोडा.', 'Add a farm first.');
      return;
    }
    if (!ownerName.trim()) {
      showValidation(isMr, 'ट्रॅक्टर मालकाचे नाव टाका.', 'Enter the tractor owner name.');
      return;
    }
    if (qty <= 0) {
      showValidation(
        isMr,
        rateType === 'per_acre' ? 'क्षेत्र 0 पेक्षा जास्त टाका.' : 'तास 0 पेक्षा जास्त टाका.',
        rateType === 'per_acre' ? 'Area must be more than 0.' : 'Hours must be more than 0.'
      );
      return;
    }
    if (rate <= 0) {
      showValidation(isMr, 'दर 0 पेक्षा जास्त टाका.', 'Rate must be more than 0.');
      return;
    }
    if (paid > total) {
      showValidation(
        isMr,
        'दिलेले पैसे एकूण रकमेपेक्षा जास्त आहेत.',
        'Paid amount is more than the total amount.'
      );
      return;
    }
    const resolvedDate = resolveIsoDate(dateText, getTodayIso(), isMr);
    if (!resolvedDate) return;
    const data = {
      date: resolvedDate,
      farm_id: selectedFarmId,
      work_type: workType,
      tractor_owner_name: ownerName.trim(),
      rate_type: rateType,
      rate,
      quantity: qty,
      total_amount: total,
      paid_amount: paid,
      balance_due: due,
    };
    if (editingId) {
      await updateLandPrepEntry(editingId, data);
      resetForm();
      Alert.alert(
        isMr ? 'सेव्ह झाले' : 'Saved',
        isMr ? `${workType} नोंद बदलली.` : `${workType} entry updated.`
      );
      return;
    }
    await addLandPrepEntry(data);
    Alert.alert(
      isMr ? 'सेव्ह झाले' : 'Saved',
      isMr ? `${workType} नोंद सेव्ह झाली.` : `${workType} entry saved.`,
      [{ text: 'OK', onPress: () => router.back() }]
    );
  };

  return (
    <ScreenShell
      title={isMr ? 'ट्रॅक्टर / यंत्र काम' : 'Tractor / Machine Work'}
      subtitle={isMr ? 'उन्हाळा - मशागत' : 'Summer - Land Prep'}
      ctaLabel={
        editingId
          ? isMr ? 'बदल सेव्ह करा' : 'Save Changes'
          : isMr ? 'सेव्ह करा' : 'Save'
      }
      onCtaPress={handleSave}
    >
      <SectionLabel>{isMr ? 'शेत निवडा' : 'Select Farm'}</SectionLabel>
      {farms.length === 0 ? (
        <Text style={styles.hintText}>{isMr ? 'आधी शेत जोडा.' : 'Add a farm first.'}</Text>
      ) : (
        <PillGroup
          options={farms.map((f) => ({
            value: f.id,
            label: `${f.name} (${f.area_acres} ${isMr ? 'एकर' : 'ac'})`,
          }))}
          selected={selectedFarmId}
          onSelect={(id) => {
            setFarmId(id);
            const farm = farms.find((f) => f.id === id);
            // Tractor work is usually on the whole farm - prefill area.
            if (farm && rateType === 'per_acre' && !editingId) {
              setQtyText(String(farm.area_acres ?? ''));
            }
          }}
        />
      )}

      <SectionLabel>{isMr ? 'काम' : 'Work'}</SectionLabel>
      <PillGroup options={WORK_TYPES} selected={workType} onSelect={setWorkType} />

      <SectionLabel>{isMr ? 'ट्रॅक्टर मालक' : 'Tractor Owner'}</SectionLabel>
      <InputBox
        value={ownerName}
        onChangeText={setOwnerName}
        placeholder={isMr ? 'मालकाचे नाव' : 'Owner name'}
        voice
      />

      <DateField
        label={isMr ? 'तारीख' : 'Date'}
        value={dateText}
        onChangeText={setDateText}
        todayIso={getTodayIso()}
        isMr={isMr}
      />

      <SectionLabel>{isMr ? 'भाडे कसे?' : 'Billing Rate?'}</SectionLabel>
      <View style={styles.rowGap}>
        <ToggleCard
          title={isMr ? 'तासाप्रमाणे' : 'Hourly'}
          subtitle="Hourly"
          selected={rateType === 'hourly'}
          onPress={() => setRateType('hourly')}
        />
        <ToggleCard
          title={isMr ? 'एकरप्रमाणे' : 'Per Acre'}
          subtitle="Per area"
          selected={rateType === 'per_acre'}
          onPress={() => setRateType('per_acre')}
        />
      </View>

      <View style={styles.rowGap}>
        <View style={{ flex: 1 }}>
          <SectionLabel>
            {rateType === 'per_acre'
              ? isMr ? 'क्षेत्र (एकर)' : 'Area (Acres)'
              : isMr ? 'तास' : 'Hours'}
          </SectionLabel>
          <InputBox value={qtyText} onChangeText={setQtyText} keyboardType="decimal-pad" />
        </View>
        <View style={{ flex: 1 }}>
          <SectionLabel>{isMr ? 'दर' : 'Rate'}</SectionLabel>
          <InputBox
            value={rateText}
            onChangeText={setRateText}
            prefix="₹ "
            keyboardType="numeric"
          />
        </View>
      </View>

      <SectionLabel>{isMr ? 'दिलेले' : 'Paid'}</SectionLabel>
      <InputBox
        value={paidText}
        onChangeText={setPaidText}
        prefix="₹ "
        keyboardType="numeric"
      />

      <SummaryCard>
        <SummaryRow label={isMr ? 'एकूण' : 'Total'} value={`₹ ${total.toLocaleString('en-IN')}`} />
        <SummaryRow
          label={isMr ? 'दिलेले' : 'Paid'}
          value={`₹ ${paid.toLocaleString('en-IN')}`}
          valueColor={COLORS.green}
        />
        <SummaryRow
          label={isMr ? 'बाकी' : 'Balance'}
          value={`₹ ${due.toLocaleString('en-IN')}`}
          valueColor={due > 0 ? COLORS.red : COLORS.green}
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
        {isMr ? `आधीच्या नोंदी (${landPrepEntries.length})` : `Previous Entries (${landPrepEntries.length})`}
      </SectionLabel>
      {landPrepEntries.slice(0, 20).map((entry) => (
        <View key={entry.id} style={styles.listCard}>
          <Text style={styles.listTitle}>
            {entry.work_type} • ₹ {Number(entry.total_amount || 0).toLocaleString('en-IN')}
          </Text>
          <Text style={styles.listSub}>
            {entry.date}
            {entry.tractor_owner_name ? `  •  ${entry.tractor_owner_name}` : ''}
            {Number(entry.balance_due) > 0
              ? `  •  ${isMr ? 'बाकी' : 'Due'} ₹ ${Number(entry.balance_due).toLocaleString('en-IN')}`
              : ''}
          </Text>
          <RecordActions
            isMr={isMr}
            onEdit={() => startEdit(entry)}
            onDelete={() =>
              confirmDelete(isMr, entry.work_type, () => deleteLandPrepEntry(entry.id))
            }
          />
        </View>
      ))}
    </ScreenShell>
  );
}

const styles = StyleSheet.create({
  rowGap: {
    flexDirection: 'row',
    gap: 10,
  },
  hintText: {
    fontSize: 15,
    color: COLORS.textSecondary,
    lineHeight: 21,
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
