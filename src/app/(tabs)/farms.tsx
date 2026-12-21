import { router, useFocusEffect } from 'expo-router';
import React, { useCallback, useRef, useState } from 'react';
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
import { financialYearLabel } from '../../constants/operations';
import { COLORS, RADII } from '../../constants/theme';
import { getTodayIso, useFarm } from '../../context/FarmContext';
import { FarmPlot, FarmType } from '../../types/farm';

type AreaUnit = 'acre' | 'guntha' | 'hectare';

export default function FarmsScreen() {
  const { lang, farms, addFarm, updateFarm, deleteFarm } = useFarm();
  const isMr = lang === 'mr';

  const [showList, setShowList] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  // Step 1 fields
  const [farmType, setFarmType] = useState<FarmType>('own');
  const [farmName, setFarmName] = useState('');
  const [areaText, setAreaText] = useState('');
  const [areaUnit, setAreaUnit] = useState<AreaUnit>('acre');

  // Step 2 (Rented) fields
  const [ownerName, setOwnerName] = useState('');
  const [yearlyRentText, setYearlyRentText] = useState('');
  const [agreementDate, setAgreementDate] = useState(() => getTodayIso());
  const [paidRentText, setPaidRentText] = useState('');

  const areaAcres = (() => {
    const val = parseFloat(areaText) || 0;
    if (areaUnit === 'guntha') return Number((val / 40).toFixed(2));
    if (areaUnit === 'hectare') return Number((val * 2.471).toFixed(2));
    return val;
  })();

  const yearlyRent = parseFloat(yearlyRentText.replace(/[^0-9.]/g, '')) || 0;
  const paidRent = parseFloat(paidRentText.replace(/[^0-9.]/g, '')) || 0;
  const dueRent = Math.max(0, yearlyRent - paidRent);

  const unitLabel =
    areaUnit === 'acre'
      ? isMr ? 'एकर' : 'Acre'
      : areaUnit === 'guntha'
        ? isMr ? 'गुंठा' : 'Guntha'
        : isMr ? 'हेक्टर' : 'Hectare';

  const resetForm = () => {
    setEditingId(null);
    setFarmType('own');
    setFarmName('');
    setAreaText('');
    setAreaUnit('acre');
    setOwnerName('');
    setYearlyRentText('');
    setAgreementDate(getTodayIso());
    setPaidRentText('');
  };

  // Clear leftover input when the user comes back to this tab, so an old
  // farm name/area never sits in the form. Skip first mount and editing.
  const firstFocusRef = useRef(true);
  useFocusEffect(
    useCallback(() => {
      if (firstFocusRef.current) {
        firstFocusRef.current = false;
        return;
      }
      if (!editingId) resetForm();
    }, [editingId])
  );

  // Switching Own <-> Rented starts a fresh form (unless editing).
  const changeFarmType = (type: FarmType) => {
    if (type === farmType) return;
    setFarmType(type);
    if (!editingId) {
      setFarmName('');
      setAreaText('');
      setAreaUnit('acre');
      setOwnerName('');
      setYearlyRentText('');
      setAgreementDate(getTodayIso());
      setPaidRentText('');
    }
  };

  const startEdit = (farm: FarmPlot) => {
    setEditingId(farm.id);
    setShowList(false);
    setFarmType(farm.farm_type);
    setFarmName(farm.name);
    setAreaText(String(farm.area_acres ?? ''));
    setAreaUnit('acre');
    setOwnerName(farm.owner_name ?? '');
    setYearlyRentText(farm.yearly_rent_amount ? String(farm.yearly_rent_amount) : '');
    setAgreementDate(farm.agreement_date || getTodayIso());
    setPaidRentText(farm.paid_rent_amount ? String(farm.paid_rent_amount) : '');
  };

  const handleSaveFarm = async () => {
    if (!farmName.trim()) {
      showValidation(isMr, 'शेताचे नाव टाका.', 'Enter farm name.');
      return;
    }
    if (areaAcres <= 0) {
      showValidation(isMr, 'क्षेत्र 0 पेक्षा जास्त टाका.', 'Area must be more than 0.');
      return;
    }
    let agreement = getTodayIso();
    if (farmType === 'rented') {
      if (!ownerName.trim()) {
        showValidation(isMr, 'शेत मालकाचे नाव टाका.', 'Enter the owner name.');
        return;
      }
      if (yearlyRent <= 0) {
        showValidation(
          isMr,
          'वार्षिक भाडे 0 पेक्षा जास्त टाका.',
          'Yearly rent must be more than 0.'
        );
        return;
      }
      if (paidRent > yearlyRent) {
        showValidation(
          isMr,
          'दिलेले भाडे वार्षिक भाड्यापेक्षा जास्त आहे.',
          'Paid rent is more than the yearly rent.'
        );
        return;
      }
      const parsedDate = resolveIsoDate(agreementDate, getTodayIso(), isMr);
      if (!parsedDate) return;
      agreement = parsedDate;
    }
    const data = {
      name: farmName.trim(),
      area_acres: areaAcres,
      farm_type: farmType,
      owner_name: farmType === 'rented' ? ownerName.trim() : undefined,
      yearly_rent_amount: farmType === 'rented' ? yearlyRent : undefined,
      paid_rent_amount: farmType === 'rented' ? paidRent : undefined,
      rent_due_amount: farmType === 'rented' ? dueRent : undefined,
      agreement_date: farmType === 'rented' ? agreement : undefined,
      lease_year:
        farmType === 'rented'
          ? financialYearLabel(new Date(`${agreement}T00:00:00`))
          : undefined,
    };
    if (editingId) {
      await updateFarm(editingId, data);
      resetForm();
      setShowList(true);
      Alert.alert(
        isMr ? 'सेव्ह झाले' : 'Saved',
        isMr ? `${data.name} नोंद बदलली.` : `${data.name} updated.`
      );
      return;
    }
    await addFarm(data);
    resetForm();
    Alert.alert(
      isMr ? 'सेव्ह झाले' : 'Saved',
      isMr ? `${farmName} सेव्ह केले आहे.` : `${farmName} has been saved.`,
      [{ text: 'OK', onPress: () => router.back() }]
    );
  };

  const headerRight = (
    <TouchableOpacity
      style={styles.headerChip}
      activeOpacity={0.8}
      onPress={() => setShowList((v) => !v)}
    >
      <Text style={styles.headerChipText}>
        {showList ? (isMr ? '+ जोडा' : '+ Add') : isMr ? `यादी (${farms.length})` : `List (${farms.length})`}
      </Text>
    </TouchableOpacity>
  );

  if (showList) {
    return (
      <ScreenShell
        title={isMr ? 'माझी शेती' : 'My Farms'}
        subtitle={isMr ? `${farms.length} शेत नोंदी` : `${farms.length} farm plots`}
        headerRight={headerRight}
        ctaLabel={isMr ? '+ नवीन शेत जोडा' : '+ Add New Farm'}
        onCtaPress={() => {
          resetForm();
          setShowList(false);
        }}
      >
        <View style={{ marginTop: 12, gap: 10 }}>
          {farms.length === 0 ? (
            <Text style={styles.hintText}>
              {isMr ? 'अद्याप शेत जोडलेले नाही.' : 'No farm added yet.'}
            </Text>
          ) : null}
          {farms.map((f) => (
            <View key={f.id} style={styles.listCard}>
              <View style={styles.listRow}>
                <Text style={styles.listTitle}>{f.name}</Text>
                <Text style={styles.listBadge}>
                  {f.farm_type === 'own'
                    ? isMr ? 'स्वतःची' : 'Own'
                    : isMr ? 'भाड्याने' : 'Rented'}
                </Text>
              </View>
              <Text style={styles.listSub}>
                {f.area_acres} {isMr ? 'एकर' : 'acres'}
                {f.farm_type === 'rented' && f.rent_due_amount
                  ? `  •  ${isMr ? 'बाकी भाडे' : 'Rent due'} ₹ ${Number(f.rent_due_amount).toLocaleString('en-IN')}`
                  : ''}
              </Text>
              <RecordActions
                isMr={isMr}
                onEdit={() => startEdit(f)}
                onDelete={() => confirmDelete(isMr, f.name, () => deleteFarm(f.id))}
              />
            </View>
          ))}
        </View>
      </ScreenShell>
    );
  }

  return (
    <ScreenShell
      title={
        editingId
          ? isMr ? 'शेत बदला' : 'Edit Farm'
          : farmType === 'rented'
            ? isMr ? 'भाड्याचे शेत' : 'Rented Farm'
            : isMr ? 'नवीन शेत जोडा' : 'Add New Farm'
      }
      headerRight={headerRight}
      ctaLabel={isMr ? 'शेत सेव्ह करा' : 'Save Farm'}
      onCtaPress={handleSaveFarm}
    >
      <SectionLabel>{isMr ? 'शेताचा प्रकार निवडा' : 'Select Farm Type'}</SectionLabel>
      <View style={styles.rowGap}>
        <ToggleCard
          title={isMr ? 'स्वतःची शेत' : 'Own Farm'}
          subtitle="Own"
          selected={farmType === 'own'}
          onPress={() => changeFarmType('own')}
        />
        <ToggleCard
          title={isMr ? 'भाड्याने' : 'Rented'}
          subtitle="Rented"
          selected={farmType === 'rented'}
          onPress={() => changeFarmType('rented')}
        />
      </View>

      <SectionLabel>{isMr ? 'शेताचे नाव' : 'Farm Name'}</SectionLabel>
      <InputBox
        value={farmName}
        onChangeText={setFarmName}
        placeholder={isMr ? 'उदा. गट नं. 112 - नदीकाठ' : 'e.g. Plot 112'}
        voice
      />

      <SectionLabel>{isMr ? 'क्षेत्र' : 'Area'}</SectionLabel>
      <InputBox
        value={areaText}
        onChangeText={setAreaText}
        placeholder="0.0"
        keyboardType="decimal-pad"
        suffix={unitLabel}
      />

      <View style={{ marginTop: 12 }}>
        <PillGroup
          options={[
            { value: 'acre', label: isMr ? 'एकर' : 'Acre' },
            { value: 'guntha', label: isMr ? 'गुंठा' : 'Guntha' },
            { value: 'hectare', label: isMr ? 'हेक्टर' : 'Hectare' },
          ]}
          selected={areaUnit}
          onSelect={setAreaUnit}
        />
      </View>

      {farmType === 'rented' ? (
        <>
          <SectionLabel>{isMr ? 'शेत मालकाचे नाव' : 'Owner Name'}</SectionLabel>
          <InputBox
            value={ownerName}
            onChangeText={setOwnerName}
            placeholder={isMr ? 'मालकाचे नाव' : 'Owner name'}
        voice
          />

          <View style={styles.rowGap}>
            <View style={{ flex: 1 }}>
              <SectionLabel>{isMr ? 'वार्षिक भाडे' : 'Yearly Rent'}</SectionLabel>
              <InputBox
                value={yearlyRentText}
                onChangeText={setYearlyRentText}
                placeholder="0"
                prefix="₹ "
                keyboardType="numeric"
              />
            </View>
            <View style={{ flex: 1 }}>
              <DateField
                label={isMr ? 'तारीख' : 'Date'}
                value={agreementDate}
                onChangeText={setAgreementDate}
                todayIso={getTodayIso()}
                isMr={isMr}
              />
            </View>
          </View>

          <SectionLabel>{isMr ? 'आतापर्यंत दिले' : 'Paid So Far'}</SectionLabel>
          <InputBox
            value={paidRentText}
            onChangeText={setPaidRentText}
            placeholder="0"
            prefix="₹ "
            keyboardType="numeric"
          />

          <SummaryCard>
            <SummaryRow
              label={isMr ? 'बाकी भाडे' : 'Remaining Rent'}
              value={`₹ ${dueRent.toLocaleString('en-IN')}`}
              valueColor={dueRent > 0 ? COLORS.red : COLORS.green}
              boldValue
            />
          </SummaryCard>

          <Text style={styles.hintTextSmall}>
            {isMr
              ? 'नवीन हप्ता दिल्यास तारखेसह नोंद होईल.'
              : 'New installment payments will be recorded with date.'}
          </Text>
        </>
      ) : null}

      {/* Added farms, visible without opening the List view */}
      <SectionLabel>
        {isMr ? `माझी शेती (${farms.length})` : `My Farms (${farms.length})`}
      </SectionLabel>
      {farms.length === 0 ? (
        <Text style={styles.hintText}>
          {isMr ? 'अद्याप शेत जोडलेले नाही.' : 'No farm added yet.'}
        </Text>
      ) : (
        <View style={{ gap: 8 }}>
          {farms.map((f) => (
            <View key={f.id} style={styles.listCard}>
              <View style={styles.listRow}>
                <Text style={styles.listTitle}>{f.name}</Text>
                <Text style={styles.listBadge}>
                  {f.farm_type === 'own'
                    ? isMr ? 'स्वतःची' : 'Own'
                    : isMr ? 'भाड्याने' : 'Rented'}
                </Text>
              </View>
              <Text style={styles.listSub}>
                {f.area_acres} {isMr ? 'एकर' : 'acres'}
                {f.farm_type === 'rented' && f.owner_name
                  ? `  •  ${isMr ? 'मालक' : 'Owner'}: ${f.owner_name}`
                  : ''}
                {f.farm_type === 'rented' && f.rent_due_amount
                  ? `  •  ${isMr ? 'बाकी भाडे' : 'Rent due'} ₹ ${Number(f.rent_due_amount).toLocaleString('en-IN')}`
                  : ''}
              </Text>
              <RecordActions
                isMr={isMr}
                onEdit={() => startEdit(f)}
                onDelete={() => confirmDelete(isMr, f.name, () => deleteFarm(f.id))}
              />
            </View>
          ))}
        </View>
      )}

      {editingId ? (
        <TouchableOpacity
          style={styles.cancelEditBtn}
          onPress={() => {
            resetForm();
            setShowList(true);
          }}
        >
          <Text style={styles.cancelEditText}>
            {isMr ? 'बदल रद्द करा' : 'Cancel editing'}
          </Text>
        </TouchableOpacity>
      ) : null}
    </ScreenShell>
  );
}

const styles = StyleSheet.create({
  rowGap: {
    flexDirection: 'row',
    gap: 10,
  },
  hintText: {
    marginTop: 14,
    fontSize: 14,
    color: COLORS.textSecondary,
    lineHeight: 20,
  },
  hintTextSmall: {
    marginTop: 10,
    fontSize: 14,
    color: COLORS.textSecondary,
  },
  headerChip: {
    backgroundColor: 'rgba(255,255,255,0.18)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 14,
  },
  headerChipText: {
    color: COLORS.white,
    fontSize: 14,
    fontWeight: '700',
  },
  listCard: {
    backgroundColor: COLORS.surface,
    borderWidth: 1.5,
    borderColor: COLORS.border,
    borderRadius: RADII.card,
    paddingVertical: 14,
    paddingHorizontal: 16,
  },
  listRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  listTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: COLORS.text,
  },
  listBadge: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.green,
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
