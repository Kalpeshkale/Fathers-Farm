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
import { LandPrepEntry } from '../../types/farm';

const CROPS = [
  { value: 'सोयाबीन', label: 'सोयाबीन' },
  { value: 'तूर', label: 'तूर' },
  { value: 'हरभरा', label: 'हरभरा' },
  { value: 'गहू', label: 'गहू' },
  { value: 'कापूस', label: 'कापूस' },
];

export default function HarvestScreen() {
  const { lang, farms, cropCycles, landPrepEntries, addLandPrepEntry, updateLandPrepEntry, deleteLandPrepEntry } =
    useFarm();
  const isMr = lang === 'mr';

  const [crop, setCrop] = useState('सोयाबीन');
  const [method, setMethod] = useState<'harvester' | 'manual'>('harvester');
  const [machineOwner, setMachineOwner] = useState('');
  const [acresText, setAcresText] = useState('');
  const [rateText, setRateText] = useState('');
  const [paidText, setPaidText] = useState('');
  const [farmId, setFarmId] = useState('');
  const [dateText, setDateText] = useState(() => getTodayIso());
  const [editingId, setEditingId] = useState<string | null>(null);
  const selectedFarmId = farmId || farms[0]?.id || '';
  // Only crops actually growing on the selected farm.
  const farmCropCycles = cropCycles.filter(
    (c) => c.farm_id === selectedFarmId && c.status === 'active'
  );
  const cropOptions =
    farmCropCycles.length > 0
      ? farmCropCycles.map((c) => ({
          value: c.crop_name,
          label: `${c.crop_name}${c.area_acres ? ` (${c.area_acres} ${isMr ? 'एकर' : 'ac'})` : ''}`,
        }))
      : CROPS;
  const activeCrop = cropOptions.some((c) => c.value === crop)
    ? crop
    : cropOptions[0].value;
  const harvestEntries = landPrepEntries.filter((e) => e.work_type.startsWith('कापणी'));

  const acres = parseFloat(acresText) || 0;
  const rate = parseFloat(rateText.replace(/[^0-9.]/g, '')) || 0;
  const total = Math.round(acres * rate);
  const paid = parseFloat(paidText.replace(/[^0-9.]/g, '')) || 0;
  const due = Math.max(0, total - paid);

  const resetForm = () => {
    setEditingId(null);
    setMachineOwner('');
    setAcresText('');
    setRateText('');
    setPaidText('');
    setDateText(getTodayIso());
  };

  const startEdit = (entry: LandPrepEntry) => {
    setEditingId(entry.id);
    const match = entry.work_type.match(/\((.+)\)/);
    if (match && CROPS.some((c) => c.value === match[1])) setCrop(match[1]);
    setMachineOwner(entry.tractor_owner_name ?? '');
    setAcresText(String(entry.quantity ?? ''));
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
    if (!machineOwner.trim()) {
      showValidation(isMr, 'मशीन मालकाचे नाव टाका.', 'Enter the machine owner name.');
      return;
    }
    if (acres <= 0) {
      showValidation(isMr, 'एकर 0 पेक्षा जास्त टाका.', 'Acres must be more than 0.');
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
      work_type: `कापणी (${activeCrop})`,
      tractor_owner_name: machineOwner.trim(),
      rate_type: 'per_acre' as const,
      rate,
      quantity: acres,
      total_amount: total,
      paid_amount: paid,
      balance_due: due,
    };
    if (editingId) {
      await updateLandPrepEntry(editingId, data);
      resetForm();
      Alert.alert(
        isMr ? 'सेव्ह झाले' : 'Saved',
        isMr ? `${activeCrop} कापणी नोंद बदलली.` : `${activeCrop} harvest updated.`
      );
      return;
    }
    await addLandPrepEntry(data);
    Alert.alert(
      isMr ? 'सेव्ह झाले' : 'Saved',
      isMr ? `${activeCrop} कापणी नोंद सेव्ह झाली.` : `${activeCrop} harvest saved.`,
      [{ text: 'OK', onPress: () => router.back() }]
    );
  };

  return (
    <ScreenShell
      title={isMr ? 'कापणी' : 'Harvesting'}
      subtitle={isMr ? 'कापणी व मळणी' : 'Harvest & threshing'}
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
            const first = cropCycles.find(
              (c) => c.farm_id === id && c.status === 'active'
            );
            if (first) {
              setCrop(first.crop_name);
              if (!editingId && first.area_acres) {
                setAcresText(String(first.area_acres));
              }
            }
          }}
        />
      )}

      <SectionLabel>{isMr ? 'पीक' : 'Crop'}</SectionLabel>
      <PillGroup
        options={cropOptions}
        selected={activeCrop}
        onSelect={(name) => {
          setCrop(name);
          const cycle = farmCropCycles.find((c) => c.crop_name === name);
          if (!editingId && cycle?.area_acres) {
            setAcresText(String(cycle.area_acres));
          }
        }}
      />

      <SectionLabel>{isMr ? 'कशी करणार?' : 'Method'}</SectionLabel>
      <View style={styles.rowGap}>
        <ToggleCard
          title={isMr ? 'हार्वेस्टर' : 'Harvester'}
          subtitle={isMr ? 'एकराप्रमाणे' : 'Per acre'}
          selected={method === 'harvester'}
          onPress={() => setMethod('harvester')}
        />
        <ToggleCard
          title={isMr ? 'मजूर + मळणी' : 'Labour + Thresher'}
          subtitle={isMr ? 'थ्रेशर' : 'Thresher'}
          selected={method === 'manual'}
          onPress={() => setMethod('manual')}
        />
      </View>

      <Text style={styles.hintText}>
        {isMr
          ? 'तूर व हरभरा: फक्त मजुरांनी कापणी + थ्रेशर.'
          : 'Tur & Chana: Manual harvest + thresher only.'}
      </Text>

      <SectionLabel>{isMr ? 'मशीन मालक' : 'Machine Owner'}</SectionLabel>
      <InputBox
        value={machineOwner}
        onChangeText={setMachineOwner}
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

      <View style={styles.rowGap}>
        <View style={{ flex: 1 }}>
          <SectionLabel>{isMr ? 'एकर' : 'Acres'}</SectionLabel>
          <InputBox value={acresText} onChangeText={setAcresText} keyboardType="decimal-pad" />
        </View>
        <View style={{ flex: 1 }}>
          <SectionLabel>{isMr ? 'दर' : 'Rate'}</SectionLabel>
          <InputBox value={rateText} onChangeText={setRateText} prefix="₹ " keyboardType="numeric" />
        </View>
      </View>

      <SectionLabel>{isMr ? 'दिलेले' : 'Paid'}</SectionLabel>
      <InputBox value={paidText} onChangeText={setPaidText} prefix="₹ " keyboardType="numeric" />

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
        {isMr ? `आधीच्या कापणी नोंदी (${harvestEntries.length})` : `Previous Harvest Entries (${harvestEntries.length})`}
      </SectionLabel>
      {harvestEntries.slice(0, 20).map((entry) => (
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
    fontSize: 14,
    color: COLORS.textSecondary,
    marginTop: 8,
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
