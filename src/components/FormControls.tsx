import React from 'react';
import {
  Alert,
  KeyboardTypeOptions,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { seasonLabel } from '../constants/operations';
import { CARD_SHADOW, COLORS, RADII } from '../constants/theme';
import { CropCycle, FarmPlot } from '../types/farm';

export function SectionLabel({ children }: { children: React.ReactNode }) {
  return <Text style={styles.sectionLabel}>{children}</Text>;
}

export interface PillOption<T extends string = string> {
  value: T;
  label: string;
}

interface PillGroupProps<T extends string> {
  options: PillOption<T>[];
  selected: T;
  onSelect: (value: T) => void;
  wrap?: boolean;
}

export function PillGroup<T extends string>({
  options,
  selected,
  onSelect,
  wrap = true,
}: PillGroupProps<T>) {
  return (
    <View style={[styles.pillRow, wrap && styles.pillWrap]}>
      {options.map((opt) => {
        const active = opt.value === selected;
        return (
          <TouchableOpacity
            key={opt.value}
            style={[styles.pill, active && styles.pillActive]}
            activeOpacity={0.8}
            onPress={() => onSelect(opt.value)}
          >
            <Text style={[styles.pillText, active && styles.pillTextActive]}>
              {opt.label}
            </Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

interface InputBoxProps {
  value: string;
  onChangeText: (text: string) => void;
  placeholder?: string;
  suffix?: string;
  prefix?: string;
  keyboardType?: KeyboardTypeOptions;
  secureTextEntry?: boolean;
}

export function resolveIsoDate(
  value: string,
  fallback: string,
  isMr: boolean
): string | null {
  const trimmed = value.trim() || fallback;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    showValidation(isMr, 'तारीख YYYY-MM-DD अशी टाका.', 'Enter date as YYYY-MM-DD.');
    return null;
  }
  const [y, m, d] = trimmed.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  if (dt.getFullYear() !== y || dt.getMonth() !== m - 1 || dt.getDate() !== d) {
    showValidation(isMr, 'योग्य तारीख टाका (YYYY-MM-DD).', 'Enter a valid date (YYYY-MM-DD).');
    return null;
  }
  return trimmed;
}

function shiftIsoDate(value: string, deltaDays: number, fallback: string): string {
  const base = /^\d{4}-\d{2}-\d{2}$/.test(value.trim()) ? value.trim() : fallback;
  const [y, m, d] = base.split('-').map(Number);
  const dt = new Date(y, m - 1, d + deltaDays);
  const yy = dt.getFullYear();
  const mm = String(dt.getMonth() + 1).padStart(2, '0');
  const dd = String(dt.getDate()).padStart(2, '0');
  return `${yy}-${mm}-${dd}`;
}

interface DateFieldProps {
  label?: string;
  value: string;
  onChangeText: (text: string) => void;
  todayIso: string;
  isMr: boolean;
}

export function DateField({
  label,
  value,
  onChangeText,
  todayIso,
  isMr,
}: DateFieldProps) {
  return (
    <View>
      {label ? <SectionLabel>{label}</SectionLabel> : null}
      <InputBox
        value={value}
        onChangeText={onChangeText}
        placeholder={todayIso}
      />
      <View style={styles.dateQuickRow}>
        <TouchableOpacity
          style={styles.dateQuickBtn}
          activeOpacity={0.8}
          onPress={() => onChangeText(shiftIsoDate(value, -1, todayIso))}
        >
          <Text style={styles.dateQuickText}>{isMr ? '-1 दिवस' : '-1 Day'}</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.dateQuickBtn}
          activeOpacity={0.8}
          onPress={() => onChangeText(todayIso)}
        >
          <Text style={styles.dateQuickText}>{isMr ? 'आज' : 'Today'}</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

export function InputBox({
  value,
  onChangeText,
  placeholder,
  suffix,
  prefix,
  keyboardType = 'default',
  secureTextEntry = false,
}: InputBoxProps) {
  return (
    <View style={styles.inputBox}>
      {prefix ? <Text style={styles.inputPrefix}>{prefix}</Text> : null}
      <TextInput
        style={styles.inputField}
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={COLORS.textSecondary}
        keyboardType={keyboardType}
        secureTextEntry={secureTextEntry}
      />
      {suffix ? <Text style={styles.inputSuffix}>{suffix}</Text> : null}
    </View>
  );
}

interface ToggleCardProps {
  title: string;
  subtitle?: string;
  selected: boolean;
  onPress: () => void;
}

export function ToggleCard({ title, subtitle, selected, onPress }: ToggleCardProps) {
  return (
    <TouchableOpacity
      style={[styles.toggleCard, selected && styles.toggleCardActive]}
      activeOpacity={0.8}
      onPress={onPress}
    >
      <Text style={styles.toggleTitle}>{title}</Text>
      {subtitle ? <Text style={styles.toggleSubtitle}>{subtitle}</Text> : null}
    </TouchableOpacity>
  );
}

interface SummaryRowProps {
  label: string;
  value: string;
  valueColor?: string;
  boldValue?: boolean;
}

export function SummaryRow({
  label,
  value,
  valueColor = COLORS.text,
  boldValue = false,
}: SummaryRowProps) {
  return (
    <View style={styles.summaryRow}>
      <Text style={styles.summaryLabel}>{label}</Text>
      <Text
        style={[
          styles.summaryValue,
          { color: valueColor, fontWeight: boldValue ? '700' : '400' },
        ]}
      >
        {value}
      </Text>
    </View>
  );
}

export function SummaryCard({
  children,
  marginTop = 16,
}: {
  children: React.ReactNode;
  marginTop?: number;
}) {
  return <View style={[styles.summaryCard, { marginTop }]}>{children}</View>;
}

export function DashedAddButton({
  label,
  onPress,
}: {
  label: string;
  onPress: () => void;
}) {
  return (
    <TouchableOpacity style={styles.dashedBtn} activeOpacity={0.8} onPress={onPress}>
      <Text style={styles.dashedBtnText}>{label}</Text>
    </TouchableOpacity>
  );
}

/** Bilingual validation / info alert used by forms before saving. */
export function showValidation(isMr: boolean, messageMr: string, messageEn: string) {
  Alert.alert(isMr ? 'माहिती अपूर्ण' : 'Missing info', isMr ? messageMr : messageEn);
}

/** Bilingual delete confirmation. Calls onConfirm only if the user confirms. */
export function confirmDelete(isMr: boolean, label: string, onConfirm: () => void) {
  Alert.alert(
    isMr ? 'नोंद हटवायची?' : 'Delete this record?',
    isMr
      ? `"${label}" ही नोंद कायमची हटवली जाईल.`
      : `"${label}" will be permanently deleted.`,
    [
      { text: isMr ? 'रद्द' : 'Cancel', style: 'cancel' },
      {
        text: isMr ? 'हटवा' : 'Delete',
        style: 'destructive',
        onPress: onConfirm,
      },
    ]
  );
}

interface RecordActionsProps {
  isMr: boolean;
  onEdit?: () => void;
  onDelete: () => void;
}

/** Small Edit / Delete buttons shown under a saved record in list screens. */
export function RecordActions({ isMr, onEdit, onDelete }: RecordActionsProps) {
  return (
    <View style={styles.recordActions}>
      {onEdit ? (
        <TouchableOpacity style={styles.editBtn} activeOpacity={0.8} onPress={onEdit}>
          <Text style={styles.editBtnText}>{isMr ? '✎ बदला' : '✎ Edit'}</Text>
        </TouchableOpacity>
      ) : null}
      <TouchableOpacity style={styles.deleteBtn} activeOpacity={0.8} onPress={onDelete}>
        <Text style={styles.deleteBtnText}>{isMr ? 'हटवा' : 'Delete'}</Text>
      </TouchableOpacity>
    </View>
  );
}

export function cropCycleLabel(
  cycle: CropCycle,
  farms: FarmPlot[],
  isMr: boolean
): string {
  const farm = farms.find((f) => f.id === cycle.farm_id);
  const base = `${cycle.crop_name} • ${seasonLabel(cycle.season, isMr)} ${cycle.year}`;
  return farm ? `${base} • ${farm.name}` : base;
}

interface CropCyclePickerProps {
  isMr: boolean;
  cropCycles: CropCycle[];
  farms: FarmPlot[];
  selectedId: string;
  onSelect: (id: string) => void;
  /** Called when there is no crop cycle yet and the user taps "create". */
  onCreateCycle?: () => void;
}

/**
 * Lets the user pick which crop cycle an entry belongs to.
 * When no cycle exists it shows a clear message instead of silently
 * attaching the entry to the first (or a fake) cycle.
 */
export function CropCyclePicker({
  isMr,
  cropCycles,
  farms,
  selectedId,
  onSelect,
  onCreateCycle,
}: CropCyclePickerProps) {
  return (
    <>
      <SectionLabel>{isMr ? 'पीक हंगाम निवडा' : 'Select Crop Cycle'}</SectionLabel>
      {cropCycles.length === 0 ? (
        <View style={styles.noCycleBox}>
          <Text style={styles.noCycleText}>
            {isMr
              ? 'अद्याप पीक हंगाम तयार केलेला नाही. आधी पीक हंगाम तयार करा, मग ही नोंद सेव्ह होईल.'
              : 'No crop cycle created yet. Create a crop cycle first, then this entry can be saved.'}
          </Text>
          {onCreateCycle ? (
            <TouchableOpacity
              style={styles.createCycleBtn}
              activeOpacity={0.85}
              onPress={onCreateCycle}
            >
              <Text style={styles.createCycleBtnText}>
                {isMr ? '+ पीक हंगाम तयार करा' : '+ Create Crop Cycle'}
              </Text>
            </TouchableOpacity>
          ) : null}
        </View>
      ) : (
        <PillGroup
          options={cropCycles.map((c) => ({
            value: c.id,
            label: cropCycleLabel(c, farms, isMr),
          }))}
          selected={selectedId}
          onSelect={onSelect}
        />
      )}
    </>
  );
}


const styles = StyleSheet.create({
  sectionLabel: {
    fontSize: 16,
    fontWeight: '600',
    color: COLORS.textSecondary,
    marginTop: 14,
    marginBottom: 6,
  },
  pillRow: {
    flexDirection: 'row',
    gap: 8,
  },
  pillWrap: {
    flexWrap: 'wrap',
  },
  pill: {
    minHeight: 48,
    justifyContent: 'center',
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: RADII.pill,
    backgroundColor: COLORS.surface,
    borderWidth: 1.5,
    borderColor: COLORS.border,
  },
  pillActive: {
    backgroundColor: COLORS.green,
    borderColor: COLORS.green,
  },
  pillText: {
    fontSize: 17,
    fontWeight: '600',
    color: COLORS.text,
  },
  pillTextActive: {
    color: COLORS.white,
  },
  inputBox: {
    height: 56,
    borderWidth: 1.5,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surface,
    borderRadius: RADII.input,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
  },
  inputPrefix: {
    fontSize: 19,
    fontWeight: '600',
    color: COLORS.text,
    marginRight: 4,
  },
  inputField: {
    flex: 1,
    fontSize: 19,
    fontWeight: '600',
    color: COLORS.text,
    paddingVertical: 0,
  },
  inputSuffix: {
    fontSize: 14,
    color: COLORS.textSecondary,
    marginLeft: 6,
  },
  toggleCard: {
    flex: 1,
    minHeight: 72,
    justifyContent: 'center',
    backgroundColor: COLORS.surface,
    borderWidth: 1.5,
    borderColor: COLORS.border,
    borderRadius: RADII.card,
    paddingVertical: 14,
    paddingHorizontal: 8,
    alignItems: 'center',
  },
  toggleCardActive: {
    backgroundColor: COLORS.greenActiveTint,
    borderWidth: 2.5,
    borderColor: COLORS.green,
  },
  toggleTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: COLORS.text,
  },
  toggleSubtitle: {
    fontSize: 13,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  summaryCard: {
    ...CARD_SHADOW,
    backgroundColor: COLORS.surface,
    borderWidth: 1.5,
    borderColor: COLORS.border,
    borderRadius: RADII.card,
    paddingVertical: 14,
    paddingHorizontal: 16,
  },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
    paddingVertical: 3,
  },
  summaryLabel: {
    fontSize: 17,
    color: COLORS.textSecondary,
  },
  summaryValue: {
    fontSize: 17,
  },
  dashedBtn: {
    minHeight: 58,
    borderWidth: 2,
    borderStyle: 'dashed',
    borderColor: COLORS.green,
    borderRadius: RADII.card,
    padding: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dashedBtnText: {
    fontSize: 18,
    fontWeight: '700',
    color: COLORS.green,
  },
  recordActions: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 10,
  },
  editBtn: {
    minHeight: 44,
    justifyContent: 'center',
    paddingVertical: 7,
    paddingHorizontal: 14,
    borderRadius: RADII.pill,
    borderWidth: 1.5,
    borderColor: COLORS.green,
    backgroundColor: COLORS.greenTint,
  },
  editBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.green,
  },
  deleteBtn: {
    minHeight: 44,
    justifyContent: 'center',
    paddingVertical: 7,
    paddingHorizontal: 14,
    borderRadius: RADII.pill,
    borderWidth: 1.5,
    borderColor: COLORS.red,
    backgroundColor: COLORS.redTint,
  },
  deleteBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: COLORS.red,
  },
  noCycleBox: {
    borderWidth: 1.5,
    borderColor: COLORS.amberBannerBorder,
    backgroundColor: COLORS.amberBannerBg,
    borderRadius: RADII.card,
    padding: 14,
  },
  noCycleText: {
    fontSize: 15,
    color: COLORS.text,
    lineHeight: 21,
  },
  createCycleBtn: {
    marginTop: 10,
    backgroundColor: COLORS.green,
    borderRadius: RADII.input,
    paddingVertical: 11,
    alignItems: 'center',
  },
  createCycleBtnText: {
    fontSize: 16,
    fontWeight: '700',
    color: COLORS.white,
  },
  dateQuickRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 6,
  },
  dateQuickBtn: {
    paddingVertical: 5,
    paddingHorizontal: 10,
    borderRadius: RADII.pill,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.white,
  },
  dateQuickText: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.green,
  },
});
