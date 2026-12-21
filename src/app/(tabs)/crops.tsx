import { router, useLocalSearchParams } from 'expo-router';
import React, { useState } from 'react';
import { Alert, Modal, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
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
import { cropsForSeason, currentSeason, seasonLabel, seasonYear } from '../../constants/operations';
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

  // ---- Crop cycle form (compact: farm -> season -> crops with area) ----
  const [editingCycleId, setEditingCycleId] = useState<string | null>(null);
  const [cycleFarmId, setCycleFarmId] = useState('');
  const [cycleSeason, setCycleSeason] = useState<SeasonType>(currentSeason());
  const [cycleYearText, setCycleYearText] = useState(
    String(seasonYear(currentSeason()))
  );
  const [sowingDate, setSowingDate] = useState(getTodayIso());
  const [cycleStatus, setCycleStatus] = useState<'active' | 'completed'>('active');
  // Selected crops for this farm/season: crop name (mr) -> area text.
  // One farm can have 2+ crops in a season, each with its own area.
  const [selectedCrops, setSelectedCrops] = useState<Record<string, string>>({});
  const [dropdown, setDropdown] = useState<'farm' | 'season' | null>(null);

  const selectedFarm = farms.find((f) => f.id === cycleFarmId) ?? farms[0];
  const farmArea = Number(selectedFarm?.area_acres) || 0;
  const cycleYear = parseInt(cycleYearText, 10) || 0;
  const seasonCrops = cropsForSeason(cycleSeason);
  // Area already used on this farm in this season/year by saved cycles
  // (excluding the one being edited).
  const usedArea = cropCycles
    .filter(
      (c) =>
        c.farm_id === selectedFarm?.id &&
        c.season === cycleSeason &&
        c.year === cycleYear &&
        c.id !== editingCycleId
    )
    .reduce((sum, c) => sum + (Number(c.area_acres) || 0), 0);
  const remainingArea = Math.max(0, farmArea - usedArea);
  const selectedTotal = Object.values(selectedCrops).reduce(
    (sum, v) => sum + (parseFloat(v) || 0),
    0
  );

  const resetCycleForm = () => {
    setEditingCycleId(null);
    setSelectedCrops({});
    setCycleSeason(currentSeason());
    setCycleYearText(String(seasonYear(currentSeason())));
    setSowingDate(getTodayIso());
    setCycleStatus('active');
  };

  const startEditCycle = (cycle: CropCycle) => {
    setMode('cycle');
    setEditingCycleId(cycle.id);
    setCycleFarmId(cycle.farm_id);
    setCycleSeason(cycle.season);
    setCycleYearText(String(cycle.year));
    setSowingDate(cycle.sowing_date ?? '');
    setCycleStatus(cycle.status);
    setSelectedCrops({
      [cycle.crop_name]: cycle.area_acres ? String(cycle.area_acres) : '',
    });
  };

  const changeSeason = (season: SeasonType) => {
    setCycleSeason(season);
    setCycleYearText(String(seasonYear(season)));
    // Keep only crops that belong to the new season.
    const allowed = new Set(cropsForSeason(season).map((c) => c.mr));
    setSelectedCrops((prev) =>
      Object.fromEntries(Object.entries(prev).filter(([name]) => allowed.has(name)))
    );
  };

  const toggleCrop = (cropMr: string) => {
    setSelectedCrops((prev) => {
      const next = { ...prev };
      if (cropMr in next) delete next[cropMr];
      else next[cropMr] = '';
      return next;
    });
  };

  const handleSaveCycle = async () => {
    if (!selectedFarm) {
      showValidation(
        isMr,
        'आधी शेत जोडा, मग पीक हंगाम तयार करा.',
        'Add a farm first, then create a crop cycle.'
      );
      return;
    }
    const entries = Object.entries(selectedCrops);
    if (entries.length === 0) {
      showValidation(isMr, 'किमान एक पीक निवडा.', 'Select at least one crop.');
      return;
    }
    if (cycleYear < 2000 || cycleYear > 2100) {
      showValidation(isMr, 'बरोबर वर्ष टाका. उदा. 2026', 'Enter a valid year, e.g. 2026.');
      return;
    }
    for (const [cropName, areaText] of entries) {
      if (!(parseFloat(areaText) > 0)) {
        showValidation(
          isMr,
          `${cropName} साठी क्षेत्र (एकर) टाका.`,
          `Enter area (acres) for ${cropName}.`
        );
        return;
      }
    }
    if (farmArea > 0 && selectedTotal > remainingArea + 0.001) {
      showValidation(
        isMr,
        `शिल्लक क्षेत्र फक्त ${remainingArea} एकर आहे. निवडलेले एकूण ${selectedTotal} एकर झाले.`,
        `Only ${remainingArea} acres remaining on this farm. Selected total is ${selectedTotal} acres.`
      );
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

    if (editingCycleId) {
      const [cropName, areaText] = entries[0];
      await updateCropCycle(editingCycleId, {
        farm_id: selectedFarm.id,
        crop_name: cropName,
        season: cycleSeason,
        year: cycleYear,
        sowing_date: sowingDate.trim() || undefined,
        area_acres: parseFloat(areaText),
        status: cycleStatus,
      });
    } else {
      // One crop cycle per selected crop on this farm.
      for (const [cropName, areaText] of entries) {
        await addCropCycle({
          farm_id: selectedFarm.id,
          crop_name: cropName,
          season: cycleSeason,
          year: cycleYear,
          sowing_date: sowingDate.trim() || undefined,
          area_acres: parseFloat(areaText),
          status: 'active',
        });
      }
    }
    resetCycleForm();
    Alert.alert(
      isMr ? 'सेव्ह झाले' : 'Saved',
      isMr
        ? `${selectedFarm.name} मध्ये ${entries.map(([n]) => n).join(', ')} सेव्ह झाले.`
        : `${entries.map(([n]) => n).join(', ')} saved for ${selectedFarm.name}.`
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
          {/* Step 1: farm (dropdown only when more than one farm) */}
          <SectionLabel>{isMr ? '१. शेत' : '1. Farm'}</SectionLabel>
          {farms.length === 0 ? (
            <Text style={styles.hintText}>
              {isMr
                ? 'अद्याप शेत जोडलेले नाही. आधी शेती मध्ये शेत जोडा.'
                : 'No farm added yet. Add a farm in Farms first.'}
            </Text>
          ) : (
            <>
              <TouchableOpacity
                style={styles.dropdownField}
                activeOpacity={0.8}
                disabled={farms.length === 1}
                onPress={() => setDropdown('farm')}
              >
                <Text style={styles.dropdownText}>
                  {selectedFarm?.name}
                  {farmArea > 0 ? `  •  ${farmArea} ${isMr ? 'एकर' : 'acres'}` : ''}
                </Text>
                {farms.length > 1 ? (
                  <Ionicons name="chevron-down" size={20} color={COLORS.textSecondary} />
                ) : null}
              </TouchableOpacity>
              {farmArea > 0 ? (
                <Text style={styles.areaLine}>
                  {isMr
                    ? `वापरले ${usedArea} एकर  •  शिल्लक ${remainingArea} एकर`
                    : `Used ${usedArea} acres  •  Remaining ${remainingArea} acres`}
                </Text>
              ) : null}
            </>
          )}

          {/* Step 2: season (current by default, dropdown to change) + year */}
          <SectionLabel>{isMr ? '२. हंगाम' : '2. Season'}</SectionLabel>
          <View style={styles.rowGap}>
            <TouchableOpacity
              style={[styles.dropdownField, { flex: 2 }]}
              activeOpacity={0.8}
              onPress={() => setDropdown('season')}
            >
              <Text style={styles.dropdownText}>{seasonLabel(cycleSeason, isMr)}</Text>
              <Ionicons name="chevron-down" size={20} color={COLORS.textSecondary} />
            </TouchableOpacity>
            <View style={{ flex: 1 }}>
              <InputBox
                value={cycleYearText}
                onChangeText={setCycleYearText}
                keyboardType="numeric"
                placeholder={isMr ? 'वर्ष' : 'Year'}
              />
            </View>
          </View>

          {/* Step 3: crops of this season, tick + area each (2+ allowed) */}
          <SectionLabel>
            {isMr ? '३. पिके निवडा व क्षेत्र टाका' : '3. Select crops & area'}
          </SectionLabel>
          {seasonCrops.map((crop) => {
            const selected = crop.mr in selectedCrops;
            return (
              <View key={crop.code} style={[styles.cropRow, selected && styles.cropRowActive]}>
                <TouchableOpacity
                  style={styles.cropCheckWrap}
                  activeOpacity={0.8}
                  onPress={() => toggleCrop(crop.mr)}
                >
                  <View style={[styles.checkBox, selected && styles.checkBoxActive]}>
                    {selected ? (
                      <Ionicons name="checkmark" size={16} color={COLORS.white} />
                    ) : null}
                  </View>
                  <Text style={styles.cropName}>{isMr ? crop.mr : crop.en}</Text>
                </TouchableOpacity>
                {selected ? (
                  <View style={styles.cropAreaBox}>
                    <InputBox
                      value={selectedCrops[crop.mr]}
                      onChangeText={(v) =>
                        setSelectedCrops((prev) => ({ ...prev, [crop.mr]: v }))
                      }
                      placeholder="0"
                      suffix={isMr ? 'एकर' : 'acres'}
                      keyboardType="decimal-pad"
                    />
                  </View>
                ) : null}
              </View>
            );
          })}
          {Object.keys(selectedCrops).length > 0 ? (
            <Text style={styles.areaLine}>
              {isMr
                ? `निवडलेले एकूण: ${selectedTotal} एकर`
                : `Selected total: ${selectedTotal} acres`}
              {farmArea > 0 && selectedTotal > remainingArea
                ? isMr
                  ? '  •  शिल्लक क्षेत्रापेक्षा जास्त!'
                  : '  •  More than remaining area!'
                : ''}
            </Text>
          ) : null}

          <DateField
            label={isMr ? 'पेरणी तारीख' : 'Sowing Date'}
            value={sowingDate}
            onChangeText={setSowingDate}
            todayIso={getTodayIso()}
            isMr={isMr}
          />

          {editingCycleId ? (
            <>
              <SectionLabel>{isMr ? 'स्थिती' : 'Status'}</SectionLabel>
              <PillGroup
                options={[
                  { value: 'active', label: isMr ? 'चालू' : 'Active' },
                  { value: 'completed', label: isMr ? 'पूर्ण' : 'Completed' },
                ]}
                selected={cycleStatus}
                onSelect={setCycleStatus}
              />
              <TouchableOpacity style={styles.cancelEditBtn} onPress={resetCycleForm}>
                <Text style={styles.cancelEditText}>
                  {isMr ? 'बदल रद्द करा' : 'Cancel editing'}
                </Text>
              </TouchableOpacity>
            </>
          ) : null}

          {/* Saved cycles for this farm + season + year only */}
          <SectionLabel>
            {isMr
              ? `${selectedFarm?.name ?? ''} • ${seasonLabel(cycleSeason, true)} ${cycleYear} पिके`
              : `${selectedFarm?.name ?? ''} • ${seasonLabel(cycleSeason, false)} ${cycleYear} crops`}
          </SectionLabel>
          {cropCycles.filter(
            (c) =>
              c.farm_id === selectedFarm?.id &&
              c.season === cycleSeason &&
              c.year === cycleYear
          ).length === 0 ? (
            <Text style={styles.hintText}>
              {isMr
                ? 'या हंगामात अद्याप पीक नाही. वरून निवडून सेव्ह करा.'
                : 'No crops in this season yet. Select above and save.'}
            </Text>
          ) : (
            cropCycles
              .filter(
                (c) =>
                  c.farm_id === selectedFarm?.id &&
                  c.season === cycleSeason &&
                  c.year === cycleYear
              )
              .map((cycle) => (
                <View key={cycle.id} style={styles.listCard}>
                  <Text style={styles.listTitle}>{cropCycleLabel(cycle, farms, isMr)}</Text>
                  <Text style={styles.listSub}>
                    {cycle.area_acres ? `${cycle.area_acres} ${isMr ? 'एकर' : 'acres'}  •  ` : ''}
                    {cycle.sowing_date
                      ? `${isMr ? 'पेरणी' : 'Sown'}: ${cycle.sowing_date}  •  `
                      : ''}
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

          {/* Farm / season dropdown */}
          <Modal
            visible={dropdown !== null}
            transparent
            animationType="fade"
            onRequestClose={() => setDropdown(null)}
          >
            <TouchableOpacity
              style={styles.modalBackdrop}
              activeOpacity={1}
              onPress={() => setDropdown(null)}
            >
              <View style={styles.modalCard}>
                <Text style={styles.modalTitle}>
                  {dropdown === 'farm'
                    ? isMr ? 'शेत निवडा' : 'Select Farm'
                    : isMr ? 'हंगाम निवडा' : 'Select Season'}
                </Text>
                {(dropdown === 'farm'
                  ? farms.map((f) => ({
                      value: f.id,
                      label: `${f.name}${Number(f.area_acres) ? `  •  ${f.area_acres} ${isMr ? 'एकर' : 'acres'}` : ''}`,
                    }))
                  : (['kharif', 'rabi', 'summer'] as SeasonType[]).map((s) => ({
                      value: s,
                      label: seasonLabel(s, isMr),
                    }))
                ).map((opt) => {
                  const active =
                    dropdown === 'farm'
                      ? opt.value === selectedFarm?.id
                      : opt.value === cycleSeason;
                  return (
                    <TouchableOpacity
                      key={opt.value}
                      style={[styles.modalOption, active && styles.modalOptionActive]}
                      activeOpacity={0.8}
                      onPress={() => {
                        if (dropdown === 'farm') setCycleFarmId(opt.value);
                        else changeSeason(opt.value as SeasonType);
                        setDropdown(null);
                      }}
                    >
                      <Text style={[styles.modalOptionText, active && styles.modalOptionTextActive]}>
                        {opt.label}
                      </Text>
                      {active ? (
                        <Ionicons name="checkmark" size={20} color={COLORS.green} />
                      ) : null}
                    </TouchableOpacity>
                  );
                })}
              </View>
            </TouchableOpacity>
          </Modal>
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
        voice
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
  dropdownField: {
    minHeight: 52,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: COLORS.surface,
    borderWidth: 1.5,
    borderColor: COLORS.border,
    borderRadius: RADII.input,
    paddingHorizontal: 14,
  },
  dropdownText: {
    fontSize: 17,
    fontWeight: '700',
    color: COLORS.text,
  },
  areaLine: {
    marginTop: 6,
    fontSize: 14,
    color: COLORS.textSecondary,
  },
  cropRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: COLORS.surface,
    borderWidth: 1.5,
    borderColor: COLORS.border,
    borderRadius: RADII.input,
    paddingVertical: 8,
    paddingHorizontal: 12,
    marginBottom: 8,
    minHeight: 56,
  },
  cropRowActive: {
    borderColor: COLORS.green,
    backgroundColor: COLORS.greenTint,
  },
  cropCheckWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
    paddingVertical: 6,
  },
  checkBox: {
    width: 26,
    height: 26,
    borderRadius: 7,
    borderWidth: 2,
    borderColor: COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.surface,
  },
  checkBoxActive: {
    backgroundColor: COLORS.green,
    borderColor: COLORS.green,
  },
  cropName: {
    fontSize: 18,
    fontWeight: '700',
    color: COLORS.text,
  },
  cropAreaBox: {
    width: 130,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  modalCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADII.card,
    padding: 16,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: COLORS.text,
    marginBottom: 10,
  },
  modalOption: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 52,
    borderRadius: RADII.input,
    paddingHorizontal: 14,
    marginBottom: 6,
  },
  modalOptionActive: {
    backgroundColor: COLORS.greenTint,
  },
  modalOptionText: {
    fontSize: 17,
    color: COLORS.text,
  },
  modalOptionTextActive: {
    fontWeight: '800',
    color: COLORS.green,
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
