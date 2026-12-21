import { router } from 'expo-router';
import React, { useState } from 'react';
import {
  Alert,
  Modal,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import {
  confirmDelete,
  DashedAddButton,
  DateField,
  InputBox,
  PillGroup,
  RecordActions,
  resolveIsoDate,
  SectionLabel,
  showValidation,
} from '../../components/FormControls';
import { ScreenShell } from '../../components/ScreenShell';
import { AREA_CROPS, currentSeason, seasonLabel, seasonYear } from '../../constants/operations';
import { COLORS, RADII } from '../../constants/theme';
import { getTodayIso, useFarm } from '../../context/FarmContext';
import { Worker, WorkerCategory } from '../../types/farm';

type WageMode = 'daily' | 'kg' | 'days';

export default function WorkersScreen() {
  const {
    lang,
    farms,
    cropCycles,
    workers,
    advances,
    cottonEntries,
    wageEntries,
    addWorker,
    updateWorker,
    deleteWorker,
    addAdvance,
    deleteAdvance,
    addWageEntry,
  } = useFarm();
  const isMr = lang === 'mr';

  const [wageMode, setWageMode] = useState<WageMode>('daily');
  // Farmer flow: 1) farm  2) crop on that farm  3) work category
  const [selectedFarmId, setSelectedFarmId] = useState('');
  const [selectedCycleId, setSelectedCycleId] = useState('');
  const selectedFarm = farms.find((f) => f.id === selectedFarmId) ?? farms[0];
  const farmCycles = cropCycles.filter(
    (c) => c.farm_id === selectedFarm?.id && c.status === 'active'
  );
  const seasonCycles = farmCycles.filter(
    (c) => c.season === currentSeason() && c.year === seasonYear(currentSeason())
  );
  const visibleCycles = seasonCycles.length > 0 ? seasonCycles : farmCycles;
  const selectedCycle =
    visibleCycles.find((c) => c.id === selectedCycleId) ?? visibleCycles[0];
  const cropLabel = (name: string) =>
    isMr ? name : (AREA_CROPS.find((c) => c.mr === name)?.en ?? name);
  // Work entry form (for the selected farm + crop + category)
  const [workWorkerId, setWorkWorkerId] = useState('');
  const [workQty, setWorkQty] = useState('');
  const [workRate, setWorkRate] = useState('');
  const [workPaid, setWorkPaid] = useState('');
  const [workDate, setWorkDate] = useState(() => getTodayIso());
  const [showAddModal, setShowAddModal] = useState(false);
  const [showAdvanceModal, setShowAdvanceModal] = useState(false);

  // Add / Edit Worker form
  const [editingWorkerId, setEditingWorkerId] = useState<string | null>(null);
  const [newName, setNewName] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [newCategory, setNewCategory] = useState<WorkerCategory>('male');
  const [newRate, setNewRate] = useState('');

  // Advance form
  const [advWorkerId, setAdvWorkerId] = useState(workers[0]?.id ?? '');
  const [advAmount, setAdvAmount] = useState('');
  const [advDate, setAdvDate] = useState(() => getTodayIso());

  const getWorkerStats = (workerId: string) => {
    const workerAdv = advances
      .filter((a) => a.worker_id === workerId)
      .reduce(
        (s, a) => s + (a.entry_type === 'advance' ? Number(a.amount) : -Number(a.amount)),
        0
      );
    const cottonDue = cottonEntries
      .filter((c) => c.worker_id === workerId)
      .reduce((s, c) => s + Number(c.net_payable || 0), 0);
    const wageDue = wageEntries
      .filter((w) => w.worker_id === workerId)
      .reduce((s, w) => s + Math.max(0, Number(w.wage_amount) - Number(w.paid_today)), 0);

    const adv = Math.max(0, workerAdv);
    const due = Math.max(0, cottonDue + wageDue - workerAdv);
    return { adv, due };
  };

  const resetWorkerForm = () => {
    setEditingWorkerId(null);
    setNewName('');
    setNewPhone('');
    setNewCategory('male');
    setNewRate('');
  };

  const startEditWorker = (worker: Worker) => {
    setEditingWorkerId(worker.id);
    setNewName(worker.name);
    setNewPhone(worker.phone ?? '');
    setNewCategory(worker.category);
    setNewRate(worker.default_daily_rate ? String(worker.default_daily_rate) : '');
    setShowAddModal(true);
  };

  const handleAddWorker = async () => {
    if (!newName.trim()) {
      showValidation(isMr, 'मजुराचे नाव टाका.', 'Enter the worker name.');
      return;
    }
    const rate = parseFloat(newRate) || 0;
    if (rate <= 0) {
      showValidation(isMr, 'रोजंदारी दर 0 पेक्षा जास्त टाका.', 'Daily rate must be more than 0.');
      return;
    }
    const data = {
      name: newName.trim(),
      phone: newPhone.trim(),
      category: newCategory,
      default_daily_rate: rate,
    };
    if (editingWorkerId) {
      await updateWorker(editingWorkerId, data);
    } else {
      await addWorker(data);
    }
    resetWorkerForm();
    setShowAddModal(false);
  };

  const handleAddAdvance = async () => {
    const targetId = advWorkerId || workers[0]?.id;
    const amt = parseFloat(advAmount) || 0;
    if (!targetId) {
      showValidation(isMr, 'आधी मजूर जोडा.', 'Add a worker first.');
      return;
    }
    if (amt <= 0) {
      showValidation(isMr, 'रक्कम 0 पेक्षा जास्त टाका.', 'Amount must be more than 0.');
      return;
    }
    const resolvedAdvDate = resolveIsoDate(advDate, getTodayIso(), isMr);
    if (!resolvedAdvDate) return;
    await addAdvance({
      worker_id: targetId,
      entry_date: resolvedAdvDate,
      entry_type: 'advance',
      amount: amt,
      notes: selectedFarm && selectedCycle ? `उचल नोंद • ${selectedFarm.name} • ${selectedCycle.crop_name}` : 'उचल नोंद',
    });
    setAdvAmount('');
    setAdvDate(getTodayIso());
    setShowAdvanceModal(false);
    Alert.alert(
      isMr ? 'उचल नोंदवली' : 'Advance Recorded',
      `₹ ${amt.toLocaleString('en-IN')}`
    );
  };

  const categoryLabel =
    wageMode === 'daily'
      ? isMr ? 'रोजंदारी' : 'Daily'
      : wageMode === 'kg'
        ? isMr ? 'किलोवर' : 'Per Kg'
        : isMr ? 'दिवसांवर' : 'Per Days';
  const workQtyNum = parseFloat(workQty) || (wageMode === 'daily' ? 1 : 0);
  const workRateNum = parseFloat(workRate) || 0;
  const workTotal = Math.round(workQtyNum * workRateNum);

  const handleSaveWork = async () => {
    if (!selectedFarm || !selectedCycle) {
      showValidation(
        isMr,
        'आधी शेत आणि पीक निवडा. पीक नसेल तर पीक हंगाम मध्ये पीक जोडा.',
        'Select farm and crop first. Add the crop in Crop Cycle if missing.'
      );
      return;
    }
    const workerId = workWorkerId || workers[0]?.id;
    if (!workerId) {
      showValidation(isMr, 'आधी मजूर जोडा.', 'Add a worker first.');
      return;
    }
    if (workQtyNum <= 0 || workRateNum <= 0) {
      showValidation(
        isMr,
        wageMode === 'kg' ? 'किलो आणि दर टाका.' : 'दिवस आणि दर टाका.',
        wageMode === 'kg' ? 'Enter kg and rate.' : 'Enter days and rate.'
      );
      return;
    }
    const paid = parseFloat(workPaid) || 0;
    if (paid > workTotal) {
      showValidation(isMr, 'दिलेले पैसे एकूणपेक्षा जास्त आहेत.', 'Paid is more than total.');
      return;
    }
    const resolvedDate = resolveIsoDate(workDate, getTodayIso(), isMr);
    if (!resolvedDate) return;
    const unit =
      wageMode === 'kg' ? (isMr ? 'किलो' : 'kg') : isMr ? 'दिवस' : 'days';
    await addWageEntry({
      work_date: resolvedDate,
      worker_id: workerId,
      plot_id: selectedFarm.id,
      operation_code: wageMode,
      operation_label: `${selectedCycle.crop_name} • ${categoryLabel} • ${workQtyNum} ${unit}`,
      daily_rate: workRateNum,
      wage_amount: workTotal,
      paid_today: paid,
      notes: `${selectedFarm.name} • ${selectedCycle.crop_name}`,
    });
    setWorkQty('');
    setWorkPaid('');
    Alert.alert(
      isMr ? 'काम नोंदवले' : 'Work Recorded',
      `${selectedCycle.crop_name} • ${categoryLabel} • ₹ ${workTotal.toLocaleString('en-IN')}`
    );
  };

  const headerRight = (
    <View style={{ flexDirection: 'row', gap: 6 }}>
      <TouchableOpacity
        style={styles.headerChip}
        onPress={() => router.push('/cotton')}
      >
        <Text style={styles.headerChipText}>{isMr ? 'कापूस' : 'Cotton'}</Text>
      </TouchableOpacity>
      <TouchableOpacity
        style={styles.headerChip}
        onPress={() => router.push('/sunday-settlement')}
      >
        <Text style={styles.headerChipText}>{isMr ? 'हिशेब' : 'Sunday'}</Text>
      </TouchableOpacity>
    </View>
  );

  return (
    <ScreenShell
      title={isMr ? 'मजूर' : 'Workers'}
      subtitle={isMr ? 'उचल व शिल्लक' : 'Advance & Balance'}
      headerRight={headerRight}
      ctaLabel={isMr ? 'उचल नोंदवा' : 'Record Advance'}
      ctaColor={COLORS.amber}
      onCtaPress={() => {
        setAdvWorkerId(workers[0]?.id ?? '');
        setShowAdvanceModal(true);
      }}
    >
      {/* १. शेत निवडा */}
      <SectionLabel>{isMr ? '१. शेत निवडा' : '1. Select Farm'}</SectionLabel>
      {farms.length === 0 ? (
        <Text style={styles.emptyText}>
          {isMr ? 'आधी शेत जोडा.' : 'Add a farm first.'}
        </Text>
      ) : (
        <PillGroup
          options={farms.map((f) => ({
            value: f.id,
            label: `${f.name} (${f.area_acres} ${isMr ? 'एकर' : 'ac'})`,
          }))}
          selected={selectedFarm?.id ?? ''}
          onSelect={(id) => {
            setSelectedFarmId(id);
            setSelectedCycleId('');
          }}
        />
      )}

      {/* २. त्या शेतातील पीक */}
      {selectedFarm ? (
        <>
          <SectionLabel>
            {isMr
              ? `२. पीक निवडा (${seasonLabel(currentSeason(), true)})`
              : `2. Select Crop (${seasonLabel(currentSeason(), false)})`}
          </SectionLabel>
          {visibleCycles.length === 0 ? (
            <>
              <Text style={styles.emptyText}>
                {isMr
                  ? 'या शेतात पीक जोडलेले नाही. आधी पीक हंगाम मध्ये पीक जोडा.'
                  : 'No crop on this farm yet. Add it in Crop Cycle first.'}
              </Text>
              <DashedAddButton
                label={isMr ? '+ पीक जोडा' : '+ Add Crop'}
                onPress={() => router.push('/crops')}
              />
            </>
          ) : (
            <PillGroup
              options={visibleCycles.map((c) => ({
                value: c.id,
                label: `${cropLabel(c.crop_name)}${c.area_acres ? ` (${c.area_acres} ${isMr ? 'एकर' : 'ac'})` : ''}`,
              }))}
              selected={selectedCycle?.id ?? ''}
              onSelect={setSelectedCycleId}
            />
          )}
        </>
      ) : null}

      {/* ३. कामाचा प्रकार */}
      {selectedCycle ? (
        <>
          <SectionLabel>{isMr ? '३. कामाचा प्रकार' : '3. Work Category'}</SectionLabel>
          <PillGroup
            options={[
              { value: 'daily', label: isMr ? 'रोजंदारी' : 'Daily' },
              { value: 'kg', label: isMr ? 'किलोवर' : 'Kg' },
              { value: 'days', label: isMr ? 'दिवसांवर' : 'Days' },
            ]}
            selected={wageMode}
            onSelect={(mode) => {
              setWageMode(mode);
              setWorkQty(mode === 'daily' ? '1' : '');
            }}
          />
          <Text style={styles.hintText}>
            {wageMode === 'daily'
              ? isMr
                ? 'एका दिवसाचे काम — निंदणी, फवारणी, पाणी देणे.'
                : 'One day work — weeding, spraying, watering.'
              : wageMode === 'kg'
                ? isMr
                  ? 'किलोवर काम — कापूस वेचणी, तोडणी.'
                  : 'Per-kg work — cotton picking, harvesting.'
                : isMr
                  ? 'ठराविक दिवसांचे काम — उदा. ५ दिवस कंत्राटी.'
                  : 'Fixed days work — e.g. 5 days contract.'}
          </Text>

          {/* काम नोंद */}
          <SectionLabel>{isMr ? 'मजूर निवडा' : 'Select Worker'}</SectionLabel>
          {workers.length === 0 ? (
            <Text style={styles.emptyText}>
              {isMr ? 'अद्याप मजूर जोडलेला नाही.' : 'No worker added yet.'}
            </Text>
          ) : (
            <PillGroup
              options={workers.map((w) => ({ value: w.id, label: w.name }))}
              selected={workWorkerId || (workers[0]?.id ?? '')}
              onSelect={(id) => {
                setWorkWorkerId(id);
                const worker = workers.find((w) => w.id === id);
                if (worker && wageMode !== 'kg' && !workRate) {
                  setWorkRate(String(worker.default_daily_rate || ''));
                }
              }}
            />
          )}
          <View style={styles.rowGap}>
            <View style={{ flex: 1 }}>
              <SectionLabel>
                {wageMode === 'kg'
                  ? isMr ? 'किलो' : 'Kg'
                  : isMr ? 'दिवस' : 'Days'}
              </SectionLabel>
              <InputBox
                value={workQty}
                onChangeText={setWorkQty}
                placeholder={wageMode === 'daily' ? '1' : '0'}
                keyboardType="decimal-pad"
              />
            </View>
            <View style={{ flex: 1 }}>
              <SectionLabel>
                {wageMode === 'kg'
                  ? isMr ? 'दर (₹/किलो)' : 'Rate (₹/kg)'
                  : isMr ? 'दर (₹/दिवस)' : 'Rate (₹/day)'}
              </SectionLabel>
              <InputBox
                value={workRate}
                onChangeText={setWorkRate}
                placeholder="0"
                prefix="₹ "
                keyboardType="numeric"
              />
            </View>
          </View>
          <View style={styles.rowGap}>
            <View style={{ flex: 1 }}>
              <SectionLabel>{isMr ? 'आज दिले' : 'Paid Today'}</SectionLabel>
              <InputBox
                value={workPaid}
                onChangeText={setWorkPaid}
                placeholder="0"
                prefix="₹ "
                keyboardType="numeric"
              />
            </View>
            <View style={{ flex: 1 }}>
              <DateField
                label={isMr ? 'तारीख' : 'Date'}
                value={workDate}
                onChangeText={setWorkDate}
                todayIso={getTodayIso()}
                isMr={isMr}
              />
            </View>
          </View>
          <Text style={styles.totalText}>
            {isMr ? 'एकूण मजुरी' : 'Total Wage'}: ₹ {workTotal.toLocaleString('en-IN')}
            {workPaid
              ? `  •  ${isMr ? 'बाकी' : 'Balance'} ₹ ${Math.max(0, workTotal - (parseFloat(workPaid) || 0)).toLocaleString('en-IN')}`
              : ''}
          </Text>
          <TouchableOpacity style={styles.saveWorkBtn} onPress={handleSaveWork}>
            <Text style={styles.saveWorkText}>
              {isMr ? 'काम सेव्ह करा' : 'Save Work'}
            </Text>
          </TouchableOpacity>
        </>
      ) : null}

      <SectionLabel>{isMr ? 'मजूर यादी व शिल्लक' : 'Workers & Balance'}</SectionLabel>

      {workers.map((w) => {
        const { adv, due } = getWorkerStats(w.id);
        return (
          <View key={w.id} style={styles.workerCard}>
            <TouchableOpacity
              activeOpacity={0.85}
              onPress={() => router.push('/sunday-settlement')}
            >
              <View style={styles.workerRow}>
                <View>
                  <Text style={styles.workerName}>{w.name}</Text>
                  <Text style={styles.workerAdv}>
                    {isMr
                      ? `रोज ₹ ${Number(w.default_daily_rate || 0).toLocaleString('en-IN')}  •  उचल ₹ ${adv.toLocaleString('en-IN')}`
                      : `Daily ₹ ${Number(w.default_daily_rate || 0).toLocaleString('en-IN')}  •  Advance ₹ ${adv.toLocaleString('en-IN')}`}
                  </Text>
                </View>
                <Text style={styles.workerDue}>₹ {due.toLocaleString('en-IN')}</Text>
              </View>
            </TouchableOpacity>
            <RecordActions
              isMr={isMr}
              onEdit={() => startEditWorker(w)}
              onDelete={() => confirmDelete(isMr, w.name, () => deleteWorker(w.id))}
            />
          </View>
        );
      })}

      {workers.length === 0 ? (
        <Text style={styles.emptyText}>
          {isMr ? 'अद्याप मजूर जोडलेला नाही.' : 'No worker added yet.'}
        </Text>
      ) : null}

      <DashedAddButton
        label={isMr ? '+ नवीन मजूर' : '+ New Worker'}
        onPress={() => {
          resetWorkerForm();
          setShowAddModal(true);
        }}
      />

      <SectionLabel>
        {isMr ? `उचल नोंदी (${advances.length})` : `Advance Entries (${advances.length})`}
      </SectionLabel>
      {advances.slice(0, 20).map((entry) => {
        const worker = workers.find((w) => w.id === entry.worker_id);
        return (
          <View key={entry.id} style={styles.workerCard}>
            <Text style={styles.workerName}>
              {worker?.name ?? (isMr ? 'मजूर' : 'Worker')} • ₹{' '}
              {Number(entry.amount || 0).toLocaleString('en-IN')}
            </Text>
            <Text style={styles.workerAdv}>
              {entry.entry_date}  •{' '}
              {entry.entry_type === 'advance'
                ? isMr ? 'उचल' : 'Advance'
                : isMr ? 'हिशेब जमा' : 'Settlement'}
            </Text>
            <RecordActions
              isMr={isMr}
              onDelete={() =>
                confirmDelete(
                  isMr,
                  `${worker?.name ?? ''} ₹ ${Number(entry.amount || 0).toLocaleString('en-IN')}`,
                  () => deleteAdvance(entry.id)
                )
              }
            />
          </View>
        );
      })}

      {/* Add Worker Modal */}
      <Modal visible={showAddModal} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>
              {editingWorkerId
                ? isMr ? 'मजूर बदला' : 'Edit Worker'
                : isMr ? 'नवीन मजूर जोडा' : 'Add New Worker'}
            </Text>
            <SectionLabel>{isMr ? 'मजुराचे नाव' : 'Worker Name'}</SectionLabel>
            <InputBox
              value={newName}
              onChangeText={setNewName}
              placeholder={isMr ? 'उदा. रमेश' : 'e.g. Ramesh'}
              voice
            />
            <SectionLabel>{isMr ? 'मोबाईल नंबर' : 'Mobile Number'}</SectionLabel>
            <InputBox
              value={newPhone}
              onChangeText={setNewPhone}
              placeholder="98XXXXXXXX"
              keyboardType="phone-pad"
            />
            <SectionLabel>{isMr ? 'प्रकार' : 'Category'}</SectionLabel>
            <PillGroup
              options={[
                { value: 'male', label: isMr ? 'पुरुष' : 'Male' },
                { value: 'female', label: isMr ? 'महिला' : 'Female' },
                { value: 'contract', label: isMr ? 'कंत्राटी' : 'Contract' },
              ]}
              selected={newCategory}
              onSelect={setNewCategory}
            />
            <SectionLabel>{isMr ? 'रोजंदारी दर' : 'Daily Rate'}</SectionLabel>
            <InputBox value={newRate} onChangeText={setNewRate} prefix="₹ " keyboardType="numeric" />
            <View style={styles.modalActions}>
              <TouchableOpacity
                style={styles.modalCancel}
                onPress={() => {
                  resetWorkerForm();
                  setShowAddModal(false);
                }}
              >
                <Text style={styles.modalCancelText}>{isMr ? 'रद्द' : 'Cancel'}</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.modalConfirm} onPress={handleAddWorker}>
                <Text style={styles.modalConfirmText}>
                  {editingWorkerId ? (isMr ? 'सेव्ह करा' : 'Save') : isMr ? 'जोडा' : 'Add'}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Advance Modal */}
      <Modal visible={showAdvanceModal} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>{isMr ? 'उचल नोंदवा' : 'Record Advance'}</Text>
            <SectionLabel>{isMr ? 'मजूर निवडा' : 'Select Worker'}</SectionLabel>
            <PillGroup
              options={workers.map((w) => ({ value: w.id, label: w.name }))}
              selected={advWorkerId || (workers[0]?.id ?? '')}
              onSelect={setAdvWorkerId}
            />
            <SectionLabel>{isMr ? 'रक्कम' : 'Amount'}</SectionLabel>
            <InputBox value={advAmount} onChangeText={setAdvAmount} prefix="₹ " keyboardType="numeric" />
            <DateField
              label={isMr ? 'तारीख' : 'Date'}
              value={advDate}
              onChangeText={setAdvDate}
              todayIso={getTodayIso()}
              isMr={isMr}
            />
            <View style={styles.modalActions}>
              <TouchableOpacity
                style={styles.modalCancel}
                onPress={() => setShowAdvanceModal(false)}
              >
                <Text style={styles.modalCancelText}>{isMr ? 'रद्द' : 'Cancel'}</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.modalConfirm, { backgroundColor: COLORS.amber }]}
                onPress={handleAddAdvance}
              >
                <Text style={styles.modalConfirmText}>{isMr ? 'सेव्ह करा' : 'Save'}</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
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
  workerCard: {
    backgroundColor: COLORS.surface,
    borderWidth: 1.5,
    borderColor: COLORS.border,
    borderRadius: RADII.card,
    paddingVertical: 14,
    paddingHorizontal: 16,
    marginBottom: 10,
  },
  workerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  workerName: {
    fontSize: 19,
    fontWeight: '700',
    color: COLORS.text,
  },
  workerAdv: {
    fontSize: 14,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  workerDue: {
    fontSize: 21,
    fontWeight: '700',
    color: COLORS.red,
  },
  rowGap: {
    flexDirection: 'row',
    gap: 10,
  },
  hintText: {
    fontSize: 14,
    color: COLORS.textSecondary,
    marginTop: 6,
  },
  totalText: {
    fontSize: 17,
    fontWeight: '700',
    color: COLORS.text,
    marginTop: 12,
  },
  saveWorkBtn: {
    height: 52,
    borderRadius: 14,
    backgroundColor: COLORS.green,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 10,
    marginBottom: 6,
  },
  saveWorkText: {
    fontSize: 17,
    fontWeight: '700',
    color: COLORS.white,
  },
  emptyText: {
    fontSize: 15,
    color: COLORS.textSecondary,
    marginBottom: 10,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'center',
    padding: 20,
  },
  modalCard: {
    backgroundColor: COLORS.bg,
    borderRadius: RADII.card,
    padding: 20,
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: COLORS.text,
    marginBottom: 6,
  },
  modalActions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 18,
  },
  modalCancel: {
    flex: 1,
    height: 48,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalCancelText: {
    fontSize: 16,
    fontWeight: '700',
    color: COLORS.text,
  },
  modalConfirm: {
    flex: 1,
    height: 48,
    borderRadius: 12,
    backgroundColor: COLORS.green,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalConfirmText: {
    fontSize: 16,
    fontWeight: '700',
    color: COLORS.white,
  },
});
