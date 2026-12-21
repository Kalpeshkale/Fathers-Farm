import { router } from 'expo-router';
import React, { useState } from 'react';
import { Alert, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import {
  confirmDelete,
  CropCyclePicker,
  defaultCycleId,
  DateField,
  InputBox,
  PillGroup,
  RecordActions,
  resolveIsoDate,
  SectionLabel,
  showValidation,
  SummaryCard,
  SummaryRow,
} from '../../components/FormControls';
import { ScreenShell } from '../../components/ScreenShell';
import { COLORS, RADII } from '../../constants/theme';
import { getTodayIso, useFarm } from '../../context/FarmContext';
import { InputCategory, InputPurchase, InputUnit } from '../../types/farm';

const ITEMS_BY_CATEGORY: Record<InputCategory, { value: string; label: string }[]> = {
  seed: [
    { value: 'कापूस बियाणे', label: 'कापूस' },
    { value: 'सोयाबीन बियाणे', label: 'सोयाबीन' },
    { value: 'तूर बियाणे', label: 'तूर' },
    { value: 'गहू बियाणे', label: 'गहू' },
    { value: 'हरभरा बियाणे', label: 'हरभरा' },
    { value: '__new__', label: '+ नवीन' },
  ],
  fertilizer: [
    { value: 'DAP', label: 'DAP' },
    { value: 'युरिया', label: 'युरिया' },
    { value: '18:18:10', label: '18:18:10' },
    { value: '__new__', label: '+ नवीन' },
  ],
  spray: [
    { value: 'कीटकनाशक', label: 'कीटकनाशक' },
    { value: 'तणनाशक', label: 'तणनाशक' },
    { value: 'टॉनिक', label: 'टॉनिक' },
    { value: '__new__', label: '+ नवीन' },
  ],
};

export default function InputsScreen() {
  const {
    lang,
    farms,
    cropCycles,
    inputPurchases,
    addInputPurchase,
    updateInputPurchase,
    deleteInputPurchase,
  } = useFarm();
  const isMr = lang === 'mr';

  const [category, setCategory] = useState<InputCategory>('fertilizer');
  const [item, setItem] = useState('DAP');
  const [customItem, setCustomItem] = useState('');
  const [shopName, setShopName] = useState('');
  const [qtyText, setQtyText] = useState('');
  const [rateText, setRateText] = useState('');
  const [paidText, setPaidText] = useState('');
  const [cycleId, setCycleId] = useState('');
  const [dateText, setDateText] = useState(() => getTodayIso());
  const [editingId, setEditingId] = useState<string | null>(null);
  const [unit, setUnit] = useState<InputUnit>('bag');

  const qty = parseFloat(qtyText) || 0;
  const rate = parseFloat(rateText.replace(/[^0-9.]/g, '')) || 0;
  const total = Math.round(qty * rate);
  const paid = parseFloat(paidText.replace(/[^0-9.]/g, '')) || 0;
  const due = Math.max(0, total - paid);

  const handleCategoryChange = (cat: InputCategory) => {
    setCategory(cat);
    setUnit(cat === 'spray' ? 'litre' : 'bag');
    if (cat === 'seed') {
      // Seed of the selected crop first - farmer buys that seed.
      const cycle = cropCycles.find((c) => c.id === selectedCycleId);
      const seedItem = cycle ? `${cycle.crop_name} बियाणे` : '';
      setItem(
        ITEMS_BY_CATEGORY.seed.some((i) => i.value === seedItem)
          ? seedItem
          : ITEMS_BY_CATEGORY.seed[0].value
      );
    } else {
      setItem(ITEMS_BY_CATEGORY[cat][0].value);
    }
  };

  const selectedCycleId = cycleId || defaultCycleId(cropCycles, farms);

  const resetForm = () => {
    setEditingId(null);
    setCustomItem('');
    setShopName('');
    setQtyText('');
    setRateText('');
    setPaidText('');
    setDateText(getTodayIso());
  };

  const startEdit = (entry: InputPurchase) => {
    setEditingId(entry.id);
    setCategory(entry.category);
    const known = ITEMS_BY_CATEGORY[entry.category].some((i) => i.value === entry.item_name);
    setItem(known ? entry.item_name : '__new__');
    setCustomItem(known ? '' : entry.item_name);
    setShopName(entry.shop_name ?? '');
    setQtyText(String(entry.quantity ?? ''));
    setRateText(String(entry.rate ?? ''));
    setPaidText(String(entry.paid_amount ?? ''));
    setCycleId(entry.crop_cycle_id ?? '');
    setUnit(entry.unit ?? 'bag');
    setDateText(entry.date || getTodayIso());
  };

  const handleSave = async () => {
    if (!selectedCycleId) {
      showValidation(
        isMr,
        'आधी पीक हंगाम तयार करा, मग ही नोंद सेव्ह होईल.',
        'Create a crop cycle first, then this entry can be saved.'
      );
      return;
    }
    const finalItem = item === '__new__' ? customItem.trim() : item;
    if (!finalItem) {
      showValidation(isMr, 'मालाचे नाव टाका.', 'Enter the item name.');
      return;
    }
    if (qty <= 0) {
      showValidation(isMr, 'प्रमाण 0 पेक्षा जास्त टाका.', 'Quantity must be more than 0.');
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
      shop_name: shopName.trim(),
      category,
      item_name: finalItem,
      quantity: qty,
      unit,
      rate,
      total_amount: total,
      paid_amount: paid,
      balance_due: due,
      crop_cycle_id: selectedCycleId,
    };
    if (editingId) {
      await updateInputPurchase(editingId, data);
      resetForm();
      Alert.alert(
        isMr ? 'सेव्ह झाले' : 'Saved',
        isMr ? `${finalItem} नोंद बदलली.` : `${finalItem} purchase updated.`
      );
      return;
    }
    await addInputPurchase(data);
    Alert.alert(
      isMr ? 'सेव्ह झाले' : 'Saved',
      isMr ? `${finalItem} नोंद सेव्ह झाली.` : `${finalItem} purchase saved.`,
      [{ text: 'OK', onPress: () => router.back() }]
    );
  };

  return (
    <ScreenShell
      title={isMr ? 'बियाणे - खत - फवारणी' : 'Seeds - Fertilizer - Spray'}
      subtitle={isMr ? 'कृषी सेवा केंद्र' : 'Krushi Seva Kendra'}
      ctaLabel={
        editingId
          ? isMr ? 'बदल सेव्ह करा' : 'Save Changes'
          : isMr ? 'सेव्ह करा' : 'Save'
      }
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

      <SectionLabel>{isMr ? 'प्रकार' : 'Category'}</SectionLabel>
      <PillGroup
        options={[
          { value: 'seed', label: isMr ? 'बियाणे' : 'Seeds' },
          { value: 'fertilizer', label: isMr ? 'खत' : 'Fertilizer' },
          { value: 'spray', label: isMr ? 'फवारणी' : 'Spray' },
        ]}
        selected={category}
        onSelect={handleCategoryChange}
      />

      <SectionLabel>{isMr ? 'माल' : 'Item'}</SectionLabel>
      <PillGroup options={ITEMS_BY_CATEGORY[category]} selected={item} onSelect={setItem} />
      {item === '__new__' ? (
        <View style={{ marginTop: 10 }}>
          <InputBox
            value={customItem}
            onChangeText={setCustomItem}
            placeholder={isMr ? 'नवीन मालाचे नाव' : 'Enter item name'}
        voice
          />
        </View>
      ) : null}

      <SectionLabel>{isMr ? 'दुकान' : 'Shop'}</SectionLabel>
      <InputBox
        value={shopName}
        onChangeText={setShopName}
        placeholder={isMr ? 'कृषी सेवा केंद्र नाव' : 'Shop name'}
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
          <SectionLabel>{isMr ? 'प्रमाण' : 'Quantity'}</SectionLabel>
          <InputBox value={qtyText} onChangeText={setQtyText} keyboardType="decimal-pad" />
        </View>
        <View style={{ flex: 1 }}>
          <SectionLabel>{isMr ? 'दर' : 'Rate'}</SectionLabel>
          <InputBox value={rateText} onChangeText={setRateText} prefix="₹ " keyboardType="numeric" />
        </View>
      </View>

      <SectionLabel>{isMr ? 'एकक' : 'Unit'}</SectionLabel>
      <PillGroup
        options={[
          { value: 'bag', label: isMr ? 'बॅग / पॅकेट' : 'Bag / Packet' },
          { value: 'kg', label: isMr ? 'किलो' : 'Kg' },
          { value: 'litre', label: isMr ? 'लिटर' : 'Litre' },
        ]}
        selected={unit}
        onSelect={setUnit}
      />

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
        {isMr ? `आधीच्या नोंदी (${inputPurchases.length})` : `Previous Entries (${inputPurchases.length})`}
      </SectionLabel>
      {inputPurchases.slice(0, 20).map((entry) => (
        <View key={entry.id} style={styles.listCard}>
          <Text style={styles.listTitle}>
            {entry.item_name} • ₹ {Number(entry.total_amount || 0).toLocaleString('en-IN')}
          </Text>
          <Text style={styles.listSub}>
            {entry.date}
            {entry.shop_name ? `  •  ${entry.shop_name}` : ''}
            {Number(entry.balance_due) > 0
              ? `  •  ${isMr ? 'बाकी' : 'Due'} ₹ ${Number(entry.balance_due).toLocaleString('en-IN')}`
              : ''}
          </Text>
          <RecordActions
            isMr={isMr}
            onEdit={() => startEdit(entry)}
            onDelete={() =>
              confirmDelete(isMr, entry.item_name, () => deleteInputPurchase(entry.id))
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
