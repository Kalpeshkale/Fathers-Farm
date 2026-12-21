import { router, useLocalSearchParams } from 'expo-router';
import React, { useState } from 'react';
import { Alert, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import {
  confirmDelete,
  cropCycleLabel,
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
import { currentSeason, MAHARASHTRA_CROPS, seasonLabel } from '../../constants/operations';
import { COLORS, RADII } from '../../constants/theme';
import { getTodayIso, useFarm } from '../../context/FarmContext';
import { CropCycle, SeasonType } from '../../types/farm';

export default function CropsSowingScreen() {
  const {
    lang,
    farms,
    workers,
    cropCycles,
    addCropCycle,
    updateCropCycle,
    deleteCropCycle,
    addWageEntry,
    addLandPrepEntry,
  } = useFarm();
  const isMr = lang === 'mr';
  const params = useLocalSearchParams<{ mode?: string }>();
  const [mode, setMode] = useState<'cycle' | 'sowing'>(
    params.mode === 'cycle' ? 'cycle' : 'sowing'
  );

  // ---- Crop cycle form ----
  const [editingCycleId, setEditingCycleId] = useState<string | null>(null);
  const [cycleFarmId, setCycleFarmId] = useState('');
  const [cycleCrop, setCycleCrop] = useState(MAHARASHTRA_CROPS[0].mr);
  const [customCrop, setCustomCrop] = useState('');
  const [cycleSeason, setCycleSeason] = useState<SeasonType>(currentSeason());
  const [cycleYearText, setCycleYearText] = useState(String(new Date().getFullYear()));
  const [sowingDate, setSowingDate] = useState(getTodayIso());
  const [cycleAreaText, setCycleAreaText] = useState('');
  const [cycleStatus, setCycleStatus] = useState<'active' | 'completed'>('active');

  const resetCycleForm = () => {
    setEditingCycleId(null);
    setCycleFarmId('');
    setCycleCrop(MAHARASHTRA_CROPS[0].mr);
    setCustomCrop('');
    setCycleSeason(currentSeason());
    setCycleYearText(String(new Date().getFullYear()));
    setSowingDate(getTodayIso());
    setCycleAreaText('');
    setCycleStatus('active');
  };

  const startEditCycle = (cycle: CropCycle) => {
    setMode('cycle');
    setEditingCycleId(cycle.id);
    setCycleFarmId(cycle.farm_id);
    const known = MAHARASHTRA_CROPS.some((c) => c.mr === cycle.crop_name);
    setCycleCrop(known ? cycle.crop_name : '__custom__');
    setCustomCrop(known ? '' : cycle.crop_name);
    setCycleSeason(cycle.season);
    setCycleYearText(String(cycle.year));
    setSowingDate(cycle.sowing_date ?? '');
    setCycleAreaText(cycle.area_acres ? String(cycle.area_acres) : '');
    setCycleStatus(cycle.status);
  };

  const handleSaveCycle = async () => {
    const farmId = cycleFarmId || farms[0]?.id || '';
    if (!farmId) {
      showValidation(
        isMr,
        'आधी शेत जोडा, मग पीक हंगाम तयार करा.',
        'Add a farm first, then create a crop cycle.'
      );
      return;
    }
    const cropName = cycleCrop === '__custom__' ? customCrop.trim() : cycleCrop;
    if (!cropName) {
      showValidation(isMr, 'पिकाचे नाव टाका.', 'Enter the crop name.');
      return;
    }
    const year = parseInt(cycleYearText, 10) || 0;
    if (year < 2000 || year > 2100) {
      showValidation(isMr, 'बरोबर वर्ष टाका. उदा. 2026', 'Enter a valid year, e.g. 2026.');
      return;
    }
    if (sowingDate.trim() && !/^\d{4}-\d{2}-\d{2}$/.test(sowingDate.trim())) {
      showValidation(
        isMr,
        'पेरणी तारीख YYYY-MM-DD अशी टाका.',
        'Enter sowing date as YYYY-MM-DD.'
      );
      return;
    }
    const area = parseFloat(cycleAreaText) || 0;
    if (cycleAreaText.trim() && area <= 0) {
      showValidation(isMr, 'क्षेत्र 0 पेक्षा जास्त टाका.', 'Area must be more than 0.');
      return;
    }
    const data = {
      farm_id: farmId,
      crop_name: cropName,
      season: cycleSeason,
      year,
      sowing_date: sowingDate.trim() || undefined,
      area_acres: area > 0 ? area : undefined,
      status: cycleStatus,
    };
    if (editingCycleId) {
      await updateCropCycle(editingCycleId, data);
    } else {
      await addCropCycle(data);
    }
    resetCycleForm();
    Alert.alert(
      isMr ? 'सेव्ह झाले' : 'Saved',
      isMr
        ? `${cropName} पीक हंगाम सेव्ह झाला.`
        : `${cropName} crop cycle saved.`
    );
  };

  // ---- Sowing & crop care form ----
  const [workType, setWorkType] = useState<'पेरणी' | 'फवारणी' | 'तण काढणे'>('पेरणी');
  const [method, setMethod] = useState<'tractor' | 'bullock'>('tractor');
  const [sowingFarmId, setSowingFarmId] = useState('');
  const [sowingWorkerId, setSowingWorkerId] = useState('');
  const [tractorOwner, setTractorOwner] = useState('');
  const [workerCountText, setWorkerCountText] = useState('');
  const [dailyRateText, setDailyRateText] = useState('');
  const [paidText, setPaidText] = useState('');
  const [workDate, setWorkDate] = useState(() => getTodayIso());

  const count = parseInt(workerCountText, 10) || 0;
  const rate = parseFloat(dailyRateText.replace(/[^0-9.]/g, '')) || 0;
  const total = Math.round(count * rate);
  const paid = parseFloat(paidText.replace(/[^0-9.]/g, '')) || 0;
  const due = Math.max(0, total - paid);

  const handleSaveSowing = async () => {
    const farmId = sowingFarmId || farms[0]?.id || '';
    if (!farmId) {
      showValidation(isMr, 'आधी शेत जोडा.', 'Add a farm first.');
      return;
    }
    const hasTractorWork = method === 'tractor' && tractorOwner.trim().length > 0;
    const hasLabour = count > 0;
    if (!hasTractorWork && !hasLabour) {
      showValidation(
        isMr,
        'ट्रॅक्टर मालकाचे नाव किंवा मजूर संख्या टाका.',
        'Enter the tractor owner name or the number of workers.'
      );
      return;
    }
    if (hasLabour && rate <= 0) {
      showValidation(isMr, 'मजुरी दर 0 पेक्षा जास्त टाका.', 'Daily rate must be more than 0.');
      return;
    }
    const workerId = sowingWorkerId || workers[0]?.id || '';
    if (hasLabour && !workerId) {
      showValidation(
        isMr,
        'आधी मजूर जोडा, मग मजुरी नोंद करा.',
        'Add a worker first, then record wages.'
      );
      return;
    }
    if (paid > total) {
      showValidation(
        isMr,
        'दिलेले पैसे एकूण मजुरीपेक्षा जास्त आहेत.',
        'Paid amount is more than the total wages.'
      );
      return;
    }
    const resolvedWorkDate = resolveIsoDate(workDate, getTodayIso(), isMr);
    if (!resolvedWorkDate) return;
    if (hasTractorWork) {
      const farm = farms.find((f) => f.id === farmId);
      await addLandPrepEntry({
        farm_id: farmId,
        date: resolvedWorkDate,
        work_type: workType,
        tractor_owner_name: tractorOwner.trim(),
        rate_type: 'per_acre',
        rate: 0,
        quantity: farm ? Number(farm.area_acres) || 0 : 0,
        total_amount: 0,
        paid_amount: 0,
        balance_due: 0,
      });
    }
    if (hasLabour) {
      await addWageEntry({
        work_date: resolvedWorkDate,
        worker_id: workerId,
        plot_id: farmId,
        operation_code: workType,
        operation_label: `${workType} (${count} जण)`,
        daily_rate: rate,
        wage_amount: total,
        paid_today: paid,
        notes: method === 'tractor' ? tractorOwner.trim() : 'बैल / हाताने',
      });
    }
    Alert.alert(
      isMr ? 'सेव्ह झाले' : 'Saved',
      isMr ? `${workType} नोंद सेव्ह झाली.` : `${workType} saved.`,
      [{ text: 'OK', onPress: () => router.back() }]
    );
  };

  return (
    <ScreenShell
      title={isMr ? 'पीक हंगाम व पेरणी' : 'Crop Cycle & Sowing'}
      subtitle={isMr ? 'पीक, हंगाम व निगा' : 'Crop, season & care'}
      ctaLabel={
        mode === 'cycle'
          ? editingCycleId
            ? isMr ? 'हंगाम बदला' : 'Update Cycle'
            : isMr ? 'हंगाम सेव्ह करा' : 'Save Cycle'
          : isMr ? 'सेव्ह करा' : 'Save'
      }
      onCtaPress={mode === 'cycle' ? handleSaveCycle : handleSaveSowing}
    >
      <View style={{ marginTop: 12 }}>
        <PillGroup
          options={[
            { value: 'cycle', label: isMr ? 'पीक हंगाम' : 'Crop Cycle' },
            { value: 'sowing', label: isMr ? 'पेरणी व निगा' : 'Sowing & Care' },
          ]}
          selected={mode}
          onSelect={setMode}
        />
      </View>

      {mode === 'cycle' ? (
        <>
          <SectionLabel>{isMr ? 'शेत निवडा' : 'Select Farm'}</SectionLabel>
          {farms.length === 0 ? (
            <Text style={styles.hintText}>
              {isMr
                ? 'अद्याप शेत जोडलेले नाही. आधी शेती मध्ये शेत जोडा.'
                : 'No farm added yet. Add a farm in Farms first.'}
            </Text>
          ) : (
            <PillGroup
              options={farms.map((f) => ({ value: f.id, label: f.name }))}
              selected={cycleFarmId || farms[0].id}
              onSelect={setCycleFarmId}
            />
          )}

          <SectionLabel>{isMr ? 'पीक' : 'Crop'}</SectionLabel>
          <PillGroup
            options={[
              ...MAHARASHTRA_CROPS.map((c) => ({
                value: c.mr,
                label: isMr ? c.mr : c.en,
              })),
              { value: '__custom__', label: isMr ? '+ इतर' : '+ Other' },
            ]}
            selected={cycleCrop}
            onSelect={setCycleCrop}
          />
          {cycleCrop === '__custom__' ? (
            <View style={{ marginTop: 10 }}>
              <InputBox
                value={customCrop}
                onChangeText={setCustomCrop}
                placeholder={isMr ? 'पिकाचे नाव' : 'Crop name'}
              />
            </View>
          ) : null}

          <SectionLabel>{isMr ? 'हंगाम' : 'Season'}</SectionLabel>
          <PillGroup
            options={[
              { value: 'kharif', label: seasonLabel('kharif', isMr) },
              { value: 'rabi', label: seasonLabel('rabi', isMr) },
              { value: 'summer', label: seasonLabel('summer', isMr) },
            ]}
            selected={cycleSeason}
            onSelect={setCycleSeason}
          />

          <View style={styles.rowGap}>
            <View style={{ flex: 1 }}>
              <SectionLabel>{isMr ? 'वर्ष' : 'Year'}</SectionLabel>
              <InputBox value={cycleYearText} onChangeText={setCycleYearText} keyboardType="numeric" />
            </View>
            <View style={{ flex: 1 }}>
              <SectionLabel>{isMr ? 'क्षेत्र (एकर)' : 'Area (acres)'}</SectionLabel>
              <InputBox value={cycleAreaText} onChangeText={setCycleAreaText} keyboardType="decimal-pad" />
            </View>
          </View>

          <DateField
            label={isMr ? 'पेरणी तारीख' : 'Sowing Date'}
            value={sowingDate}
            onChangeText={setSowingDate}
            todayIso={getTodayIso()}
            isMr={isMr}
          />

          <SectionLabel>{isMr ? 'स्थिती' : 'Status'}</SectionLabel>
          <PillGroup
            options={[
              { value: 'active', label: isMr ? 'चालू' : 'Active' },
              { value: 'completed', label: isMr ? 'पूर्ण' : 'Completed' },
            ]}
            selected={cycleStatus}
            onSelect={setCycleStatus}
          />

          {editingCycleId ? (
            <TouchableOpacity style={styles.cancelEditBtn} onPress={resetCycleForm}>
              <Text style={styles.cancelEditText}>
                {isMr ? 'बदल रद्द करा' : 'Cancel editing'}
              </Text>
            </TouchableOpacity>
          ) : null}

          <SectionLabel>
            {isMr ? `माझे पीक हंगाम (${cropCycles.length})` : `My Crop Cycles (${cropCycles.length})`}
          </SectionLabel>
          {cropCycles.length === 0 ? (
            <Text style={styles.hintText}>
              {isMr
                ? 'अद्याप पीक हंगाम नाही. वरील माहिती भरून पहिला हंगाम तयार करा.'
                : 'No crop cycles yet. Fill the form above to create the first one.'}
            </Text>
          ) : (
            cropCycles.map((cycle) => (
              <View key={cycle.id} style={styles.listCard}>
                <Text style={styles.listTitle}>{cropCycleLabel(cycle, farms, isMr)}</Text>
                <Text style={styles.listSub}>
                  {cycle.sowing_date
                    ? `${isMr ? 'पेरणी' : 'Sown'}: ${cycle.sowing_date}  •  `
                    : ''}
                  {cycle.area_acres ? `${cycle.area_acres} ${isMr ? 'एकर' : 'acres'}  •  ` : ''}
                  {cycle.status === 'active'
                    ? isMr ? 'चालू' : 'Active'
                    : isMr ? 'पूर्ण' : 'Completed'}
                </Text>
                <RecordActions
                  isMr={isMr}
                  onEdit={() => startEditCycle(cycle)}
                  onDelete={() =>
                    confirmDelete(isMr, cropCycleLabel(cycle, farms, isMr), () =>
                      deleteCropCycle(cycle.id)
                    )
                  }
                />
              </View>
            ))
          )}
        </>
      ) : (
        <>
          <SectionLabel>{isMr ? 'काम' : 'Work'}</SectionLabel>
          <PillGroup
            options={[
              { value: 'पेरणी', label: isMr ? 'पेरणी' : 'Sowing' },
              { value: 'फवारणी', label: isMr ? 'फवारणी' : 'Spraying' },
              { value: 'तण काढणे', label: isMr ? 'तण काढणे' : 'Weeding' },
            ]}
            selected={workType}
            onSelect={setWorkType}
          />

          <SectionLabel>{isMr ? 'शेत निवडा' : 'Select Farm'}</SectionLabel>
          {farms.length === 0 ? (
            <Text style={styles.hintText}>
              {isMr ? 'आधी शेत जोडा.' : 'Add a farm first.'}
            </Text>
          ) : (
            <PillGroup
              options={farms.map((f) => ({ value: f.id, label: f.name }))}
              selected={sowingFarmId || farms[0].id}
              onSelect={setSowingFarmId}
            />
          )}

          <DateField
            label={isMr ? 'तारीख' : 'Date'}
            value={workDate}
            onChangeText={setWorkDate}
            todayIso={getTodayIso()}
            isMr={isMr}
          />

          <SectionLabel>{isMr ? 'कसे करणार?' : 'Method'}</SectionLabel>
          <View style={styles.rowGap}>
            <ToggleCard
              title={isMr ? 'ट्रॅक्टर' : 'Tractor'}
              subtitle={isMr ? 'अवजारासह' : 'With implement'}
              selected={method === 'tractor'}
              onPress={() => setMethod('tractor')}
            />
            <ToggleCard
              title={isMr ? 'बैल' : 'Bullock'}
              subtitle={isMr ? 'हाताने' : 'Manual'}
              selected={method === 'bullock'}
              onPress={() => setMethod('bullock')}
            />
          </View>

          {method === 'tractor' ? (
            <>
              <SectionLabel>{isMr ? 'ट्रॅक्टर मालक' : 'Tractor Owner'}</SectionLabel>
              <InputBox
                value={tractorOwner}
                onChangeText={setTractorOwner}
                placeholder={isMr ? 'ट्रॅक्टर मालक नाव' : 'Owner name'}
              />
            </>
          ) : null}

          <SectionLabel>{isMr ? 'मजूर निवडा' : 'Select Worker'}</SectionLabel>
          {workers.length === 0 ? (
            <Text style={styles.hintText}>
              {isMr ? 'आधी मजूर जोडा.' : 'Add a worker first.'}
            </Text>
          ) : (
            <PillGroup
              options={workers.map((w) => ({ value: w.id, label: w.name }))}
              selected={sowingWorkerId || workers[0].id}
              onSelect={setSowingWorkerId}
            />
          )}

          <SectionLabel>{isMr ? 'मजूर' : 'Labour'}</SectionLabel>
          <View style={styles.rowGap}>
            <View style={{ flex: 1 }}>
              <InputBox
                value={workerCountText}
                onChangeText={setWorkerCountText}
                suffix={isMr ? 'जण' : 'workers'}
                keyboardType="numeric"
              />
            </View>
            <View style={{ flex: 1 }}>
              <InputBox
                value={dailyRateText}
                onChangeText={setDailyRateText}
                prefix="₹ "
                suffix={isMr ? 'रोज' : '/day'}
                keyboardType="numeric"
              />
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
        </>
      )}
    </ScreenShell>
  );
}

const styles = StyleSheet.create({
  rowGap: {
    flexDirection: 'row',
    gap: 10,
  },
  hintText: {
    marginTop: 6,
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
    fontSize: 18,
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
