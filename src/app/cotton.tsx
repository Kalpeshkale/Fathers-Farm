import { router } from 'expo-router';
import React, { useState } from 'react';
import { Alert, StyleSheet, Text, TextInput, View } from 'react-native';
import {
  confirmDelete,
  InputBox,
  CropCyclePicker,
  defaultCycleId,
  DateField,
  RecordActions,
  resolveIsoDate,
  SectionLabel,
  showValidation,
} from '../components/FormControls';
import { ScreenShell } from '../components/ScreenShell';
import { COLORS, RADII } from '../constants/theme';
import { getTodayIso, useFarm } from '../context/FarmContext';

interface CottonRow {
  workerId: string;
  name: string;
  kgText: string;
}

const DEFAULT_RATE_PER_MAN = 200; // ₹ / मण (20 kg), farmer can change

export default function CottonWeightScreen() {
  const { lang, farms, workers, cropCycles, cottonEntries, addCottonEntry, deleteCottonEntry } =
    useFarm();
  const isMr = lang === 'mr';

  const [cycleId, setCycleId] = useState('');
  const [rateText, setRateText] = useState(String(DEFAULT_RATE_PER_MAN));
  const RATE_PER_MAN = parseFloat(rateText) || DEFAULT_RATE_PER_MAN;
  const [dateText, setDateText] = useState(() => getTodayIso());
  const selectedCycleId = cycleId || defaultCycleId(cropCycles, farms);
  // One row per real worker, derived from context so workers that load
  // after first render appear automatically; typed kg is kept per worker.
  const [kgByWorkerId, setKgByWorkerId] = useState<Record<string, string>>({});
  const rows: CottonRow[] = workers.map((w) => ({
    workerId: w.id,
    name: w.name,
    kgText: kgByWorkerId[w.id] ?? '',
  }));

  const updateKg = (workerId: string, val: string) => {
    setKgByWorkerId((prev) => ({ ...prev, [workerId]: val }));
  };

  const totalKg = rows.reduce((s, r) => s + (parseFloat(r.kgText) || 0), 0);
  const totalAmount = Math.round((totalKg / 20) * RATE_PER_MAN);

  const handleSave = async () => {
    if (!selectedCycleId) {
      showValidation(
        isMr,
        'आधी पीक हंगाम तयार करा, मग ही नोंद सेव्ह होईल.',
        'Create a crop cycle first, then this entry can be saved.'
      );
      return;
    }
    if (workers.length === 0) {
      showValidation(
        isMr,
        'आधी मजूर जोडा, मग कापूस वजन नोंद करा.',
        'Add a worker first, then record cotton weight.'
      );
      return;
    }
    if (totalKg <= 0) {
      showValidation(
        isMr,
        'किमान एका मजुराचे वजन (kg) टाका.',
        'Enter cotton weight (kg) for at least one worker.'
      );
      return;
    }
    const resolvedDate = resolveIsoDate(dateText, getTodayIso(), isMr);
    if (!resolvedDate) return;
    for (const r of rows) {
      const kg = parseFloat(r.kgText) || 0;
      if (kg <= 0) continue;
      const man = Number((kg / 20).toFixed(2));
      const amt = Math.round(man * RATE_PER_MAN);
      await addCottonEntry({
        date: resolvedDate,
        crop_cycle_id: selectedCycleId,
        worker_id: r.workerId,
        weight_kg: kg,
        man_count: man,
        rate_per_man: RATE_PER_MAN,
        total_amount: amt,
        advance_deduction: 0,
        net_payable: amt,
      });
    }
    Alert.alert(
      isMr ? 'सेव्ह झाले' : 'Saved',
      isMr
        ? `एकूण ${totalKg} kg (₹ ${totalAmount.toLocaleString('en-IN')}) सेव्ह केले.`
        : `Saved ${totalKg} kg (₹ ${totalAmount.toLocaleString('en-IN')}).`,
      [{ text: 'OK', onPress: () => router.back() }]
    );
  };

  return (
    <ScreenShell
      title={isMr ? 'कापूस वजन - आज' : 'Cotton Weight - Today'}
      subtitle={isMr ? `दर: ₹ ${RATE_PER_MAN} / मण (20 kg)` : `Rate: ₹ ${RATE_PER_MAN} / Man (20 kg)`}
      footerSummary={
        <View style={styles.footerRow}>
          <Text style={styles.footerLeft}>
            {isMr ? `आजचे एकूण: ${totalKg} kg` : `Today's Total: ${totalKg} kg`}
          </Text>
          <Text style={styles.footerRight}>₹ {totalAmount.toLocaleString('en-IN')}</Text>
        </View>
      }
      ctaLabel={isMr ? 'सेव्ह करा' : 'Save'}
      onCtaPress={handleSave}
    >
      <CropCyclePicker
        isMr={isMr}
        cropCycles={cropCycles}
        farms={farms}
        selectedId={selectedCycleId}
        onSelect={setCycleId}
        onCreateCycle={() =>
          router.push({ pathname: '/(tabs)/crops', params: { mode: 'cycle' } } as never)
        }
      />
      <SectionLabel>{isMr ? 'दर (₹ / मण 20 kg)' : 'Rate (₹ / Man 20 kg)'}</SectionLabel>
      <InputBox value={rateText} onChangeText={setRateText} prefix="₹ " keyboardType="numeric" />
      <DateField
        label={isMr ? 'तारीख' : 'Date'}
        value={dateText}
        onChangeText={setDateText}
        todayIso={getTodayIso()}
        isMr={isMr}
      />
      <View style={{ height: 12 }} />
      {workers.length === 0 ? (
        <Text style={styles.hintText}>
          {isMr
            ? 'अद्याप मजूर जोडलेला नाही. आधी मजूर मध्ये मजूर जोडा.'
            : 'No worker added yet. Add a worker in Workers first.'}
        </Text>
      ) : null}

      {rows.map((row, idx) => {
        const kg = parseFloat(row.kgText) || 0;
        const man = (kg / 20).toFixed(1);
        const amt = Math.round((kg / 20) * RATE_PER_MAN);
        return (
          <View key={row.workerId + idx} style={styles.card}>
            <View style={styles.cardTop}>
              <Text style={styles.workerName}>{row.name}</Text>
              <View style={styles.kgBox}>
                <TextInput
                  style={styles.kgInput}
                  value={row.kgText}
                  onChangeText={(v) => updateKg(row.workerId, v)}
                  keyboardType="decimal-pad"
                />
                <Text style={styles.kgUnit}>kg</Text>
              </View>
            </View>
            <View style={styles.cardBottom}>
              <Text style={styles.manText}>
                {man} {isMr ? 'मण' : 'man'}
              </Text>
              <Text style={styles.amtText}>₹ {amt.toLocaleString('en-IN')}</Text>
            </View>
          </View>
        );
      })}

      <SectionLabel>
        {isMr ? `आधीच्या नोंदी (${cottonEntries.length})` : `Previous Entries (${cottonEntries.length})`}
      </SectionLabel>
      {cottonEntries.slice(0, 20).map((entry) => {
        const worker = workers.find((w) => w.id === entry.worker_id);
        return (
          <View key={entry.id} style={styles.card}>
            <Text style={styles.workerName}>
              {worker?.name ?? (isMr ? 'मजूर' : 'Worker')} • {entry.weight_kg} kg
            </Text>
            <Text style={styles.manText}>
              {entry.date}  •  ₹ {Number(entry.net_payable || 0).toLocaleString('en-IN')}
            </Text>
            <RecordActions
              isMr={isMr}
              onDelete={() =>
                confirmDelete(
                  isMr,
                  `${worker?.name ?? ''} ${entry.weight_kg} kg`,
                  () => deleteCottonEntry(entry.id)
                )
              }
            />
          </View>
        );
      })}
    </ScreenShell>
  );
}

const styles = StyleSheet.create({
  hintText: {
    fontSize: 15,
    color: COLORS.textSecondary,
    lineHeight: 21,
    marginBottom: 10,
  },
  card: {
    backgroundColor: COLORS.surface,
    borderWidth: 1.5,
    borderColor: COLORS.border,
    borderRadius: RADII.card,
    paddingVertical: 14,
    paddingHorizontal: 16,
    marginBottom: 10,
  },
  cardTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  workerName: {
    fontSize: 20,
    fontWeight: '700',
    color: COLORS.text,
  },
  kgBox: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: COLORS.border,
    borderRadius: 10,
    paddingVertical: 4,
    paddingHorizontal: 14,
    backgroundColor: COLORS.bg,
    gap: 6,
  },
  kgInput: {
    fontSize: 22,
    fontWeight: '700',
    color: COLORS.text,
    minWidth: 36,
    textAlign: 'right',
    paddingVertical: 0,
  },
  kgUnit: {
    fontSize: 14,
    color: COLORS.textSecondary,
  },
  cardBottom: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 6,
  },
  manText: {
    fontSize: 15,
    color: COLORS.textSecondary,
  },
  amtText: {
    fontSize: 19,
    fontWeight: '700',
    color: COLORS.green,
  },
  footerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingBottom: 6,
  },
  footerLeft: {
    fontSize: 18,
    color: COLORS.text,
  },
  footerRight: {
    fontSize: 18,
    fontWeight: '700',
    color: COLORS.green,
  },
});
