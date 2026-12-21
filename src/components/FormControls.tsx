import { Ionicons } from '@expo/vector-icons';
import React, { useId, useState } from 'react';
import {
  ExpoSpeechRecognitionModule,
  useSpeechRecognitionEvent,
} from 'expo-speech-recognition';
import {
  Alert,
  KeyboardTypeOptions,
  Modal,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { AREA_CROPS, currentSeason, seasonLabel, seasonYear } from '../constants/operations';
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
  autoCapitalize?: 'none' | 'sentences' | 'words' | 'characters';
  autoCorrect?: boolean;
  maxLength?: number;
  /** Show a mic button: farmer speaks in Marathi, text fills the field. */
  voice?: boolean;
}

// Only one field listens at a time; speech events are global, so the
// active field id decides which InputBox receives the transcript.
let activeMicId: string | null = null;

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

const MONTHS_MR = [
  'जानेवारी', 'फेब्रुवारी', 'मार्च', 'एप्रिल', 'मे', 'जून',
  'जुलै', 'ऑगस्ट', 'सप्टेंबर', 'ऑक्टोबर', 'नोव्हेंबर', 'डिसेंबर',
];
const MONTHS_EN = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];
const WEEKDAYS_MR = ['रवि', 'सोम', 'मंगळ', 'बुध', 'गुरु', 'शुक्र', 'शनि'];
const WEEKDAYS_EN = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function parseIsoDate(value: string, fallback: string): { y: number; m: number; d: number } {
  const base = /^\d{4}-\d{2}-\d{2}$/.test(value.trim()) ? value.trim() : fallback;
  const [y, m, d] = base.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  if (dt.getFullYear() !== y || dt.getMonth() !== m - 1 || dt.getDate() !== d) {
    const [fy, fm, fd] = fallback.split('-').map(Number);
    return { y: fy, m: fm - 1, d: fd };
  }
  return { y, m: m - 1, d };
}

function toIsoDate(y: number, m: number, d: number): string {
  return `${y}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

function displayDate(value: string, fallback: string, isMr: boolean): string {
  const { y, m, d } = parseIsoDate(value, fallback);
  const month = isMr ? MONTHS_MR[m] : MONTHS_EN[m];
  return `${d} ${month} ${y}`;
}

/**
 * Date field with a tap-to-open calendar.
 * The stored value stays YYYY-MM-DD; the calendar is pure React Native
 * (no native module), so it works in Expo Go and on web too.
 */
export function DateField({
  label,
  value,
  onChangeText,
  todayIso,
  isMr,
}: DateFieldProps) {
  const [calendarOpen, setCalendarOpen] = useState(false);
  const selected = parseIsoDate(value, todayIso);
  const today = parseIsoDate(todayIso, todayIso);
  const [viewYear, setViewYear] = useState(selected.y);
  const [viewMonth, setViewMonth] = useState(selected.m);

  const openCalendar = () => {
    const current = parseIsoDate(value, todayIso);
    setViewYear(current.y);
    setViewMonth(current.m);
    setCalendarOpen(true);
  };

  const moveMonth = (delta: number) => {
    const dt = new Date(viewYear, viewMonth + delta, 1);
    setViewYear(dt.getFullYear());
    setViewMonth(dt.getMonth());
  };

  const firstWeekday = new Date(viewYear, viewMonth, 1).getDay();
  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
  const cells: (number | null)[] = [
    ...Array.from({ length: firstWeekday }, () => null),
    ...Array.from({ length: daysInMonth }, (_, i) => i + 1),
  ];
  const monthLabel = `${isMr ? MONTHS_MR[viewMonth] : MONTHS_EN[viewMonth]} ${viewYear}`;
  const weekdays = isMr ? WEEKDAYS_MR : WEEKDAYS_EN;

  return (
    <View>
      {label ? <SectionLabel>{label}</SectionLabel> : null}
      <TouchableOpacity
        style={styles.dateFieldBox}
        activeOpacity={0.8}
        onPress={openCalendar}
        accessibilityRole="button"
        accessibilityLabel={isMr ? 'कॅलेंडर उघडा' : 'Open calendar'}
      >
        <Ionicons name="calendar-outline" size={24} color={COLORS.green} />
        <Text style={styles.dateFieldText}>{displayDate(value, todayIso, isMr)}</Text>
        <Ionicons name="chevron-down" size={20} color={COLORS.textSecondary} />
      </TouchableOpacity>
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

      <Modal
        visible={calendarOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setCalendarOpen(false)}
      >
        <View style={styles.calendarOverlay}>
          <View style={styles.calendarCard}>
            <View style={styles.calendarHeader}>
              <TouchableOpacity
                style={styles.calendarNavBtn}
                activeOpacity={0.8}
                onPress={() => moveMonth(-1)}
                accessibilityLabel={isMr ? 'मागील महिना' : 'Previous month'}
              >
                <Ionicons name="chevron-back" size={26} color={COLORS.green} />
              </TouchableOpacity>
              <Text style={styles.calendarTitle}>{monthLabel}</Text>
              <TouchableOpacity
                style={styles.calendarNavBtn}
                activeOpacity={0.8}
                onPress={() => moveMonth(1)}
                accessibilityLabel={isMr ? 'पुढील महिना' : 'Next month'}
              >
                <Ionicons name="chevron-forward" size={26} color={COLORS.green} />
              </TouchableOpacity>
            </View>

            <View style={styles.calendarWeekRow}>
              {weekdays.map((day) => (
                <Text key={day} style={styles.calendarWeekday}>
                  {day}
                </Text>
              ))}
            </View>

            <View style={styles.calendarGrid}>
              {cells.map((day, index) => {
                if (day === null) {
                  return <View key={`empty-${index}`} style={styles.calendarCell} />;
                }
                const iso = toIsoDate(viewYear, viewMonth, day);
                const isSelected =
                  selected.y === viewYear && selected.m === viewMonth && selected.d === day;
                const isToday =
                  today.y === viewYear && today.m === viewMonth && today.d === day;
                return (
                  <TouchableOpacity
                    key={iso}
                    style={[
                      styles.calendarCell,
                      styles.calendarDay,
                      isToday && styles.calendarDayToday,
                      isSelected && styles.calendarDaySelected,
                    ]}
                    activeOpacity={0.8}
                    onPress={() => {
                      onChangeText(iso);
                      setCalendarOpen(false);
                    }}
                  >
                    <Text
                      style={[
                        styles.calendarDayText,
                        isSelected && styles.calendarDayTextSelected,
                      ]}
                    >
                      {day}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <View style={styles.calendarFooter}>
              <TouchableOpacity
                style={styles.calendarFooterBtn}
                activeOpacity={0.8}
                onPress={() => setCalendarOpen(false)}
              >
                <Text style={styles.calendarCancelText}>{isMr ? 'रद्द' : 'Cancel'}</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.calendarFooterBtn, styles.calendarTodayBtn]}
                activeOpacity={0.85}
                onPress={() => {
                  onChangeText(todayIso);
                  setCalendarOpen(false);
                }}
              >
                <Text style={styles.calendarTodayText}>{isMr ? 'आज' : 'Today'}</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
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
  autoCapitalize,
  autoCorrect,
  maxLength,
  voice = false,
}: InputBoxProps) {
  const micId = useId();
  const [listening, setListening] = useState(false);

  useSpeechRecognitionEvent('result', (event) => {
    if (!voice || activeMicId !== micId) return;
    const transcript = event.results[0]?.transcript?.trim();
    if (transcript) onChangeText(transcript);
    if (event.isFinal) {
      activeMicId = null;
      setListening(false);
    }
  });
  useSpeechRecognitionEvent('error', (event) => {
    if (!voice || activeMicId !== micId) return;
    activeMicId = null;
    setListening(false);
    if (event.error !== 'aborted' && event.error !== 'no-speech') {
      Alert.alert(
        'आवाज ओळखता आला नाही',
        'पुन्हा माईक दाबून मराठीत स्पष्ट बोला.'
      );
    }
  });
  useSpeechRecognitionEvent('end', () => {
    if (activeMicId === micId) {
      activeMicId = null;
      setListening(false);
    }
  });

  const toggleMic = async () => {
    if (listening) {
      try {
        ExpoSpeechRecognitionModule.stop();
      } catch {
        // already stopped
      }
      activeMicId = null;
      setListening(false);
      return;
    }
    try {
      const permission = await ExpoSpeechRecognitionModule.requestPermissionsAsync();
      if (!permission.granted) {
        Alert.alert(
          'माईक परवानगी हवी',
          'फोनच्या Settings मध्ये या अॅपला माईक परवानगी द्या.'
        );
        return;
      }
      activeMicId = micId;
      setListening(true);
      ExpoSpeechRecognitionModule.start({
        lang: 'mr-IN',
        interimResults: true,
        continuous: false,
        maxAlternatives: 1,
      });
    } catch {
      activeMicId = null;
      setListening(false);
      Alert.alert(
        'माईक उपलब्ध नाही',
        'आवाजासाठी अॅपची नवीन build (development/APK) लागेल. Expo Go मध्ये माईक चालत नाही.'
      );
    }
  };

  return (
    <View style={[styles.inputBox, listening && styles.inputBoxListening]}>
      {prefix ? <Text style={styles.inputPrefix}>{prefix}</Text> : null}
      <TextInput
        style={styles.inputField}
        value={value}
        onChangeText={onChangeText}
        placeholder={listening ? 'बोला… ऐकत आहे' : placeholder}
        placeholderTextColor={listening ? COLORS.green : COLORS.textSecondary}
        keyboardType={keyboardType}
        secureTextEntry={secureTextEntry}
        autoCapitalize={autoCapitalize}
        autoCorrect={autoCorrect}
        maxLength={maxLength}
      />
      {suffix ? <Text style={styles.inputSuffix}>{suffix}</Text> : null}
      {voice ? (
        <TouchableOpacity
          style={[styles.micBtn, listening && styles.micBtnActive]}
          activeOpacity={0.8}
          onPress={toggleMic}
          accessibilityLabel={listening ? 'थांबवा' : 'मराठीत बोला'}
        >
          <Ionicons
            name={listening ? 'stop-circle' : 'mic'}
            size={22}
            color={listening ? COLORS.white : COLORS.green}
          />
        </TouchableOpacity>
      ) : null}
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

/** Default entry cycle: first farm's current-season active crop. */
export function defaultCycleId(cropCycles: CropCycle[], farms: FarmPlot[]): string {
  const farmId = farms[0]?.id;
  const cycles = cropCycles.filter((c) => c.farm_id === farmId && c.status === 'active');
  const current = cycles.filter(
    (c) => c.season === currentSeason() && c.year === seasonYear(currentSeason())
  );
  return (current.length > 0 ? current : cycles)[0]?.id ?? '';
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
  // Farmer flow: 1) farm  2) crop growing on that farm.
  // Never dump every farm/season cycle in one long pill list.
  const selectedCycle = cropCycles.find((c) => c.id === selectedId);
  const [farmId, setFarmId] = useState('');
  const activeFarmId =
    farmId || selectedCycle?.farm_id || farms[0]?.id || '';
  const farmCycles = cropCycles.filter(
    (c) => c.farm_id === activeFarmId && c.status === 'active'
  );
  const seasonCycles = farmCycles.filter(
    (c) => c.season === currentSeason() && c.year === seasonYear(currentSeason())
  );
  const visibleCycles = seasonCycles.length > 0 ? seasonCycles : farmCycles;
  const cropLabel = (name: string) =>
    isMr ? name : (AREA_CROPS.find((c) => c.mr === name)?.en ?? name);

  return (
    <>
      <SectionLabel>{isMr ? '१. शेत निवडा' : '1. Select Farm'}</SectionLabel>
      {farms.length === 0 ? (
        <Text style={styles.noCycleText}>
          {isMr ? 'आधी शेत जोडा.' : 'Add a farm first.'}
        </Text>
      ) : (
        <PillGroup
          options={farms.map((f) => ({
            value: f.id,
            label: `${f.name} (${f.area_acres} ${isMr ? 'एकर' : 'ac'})`,
          }))}
          selected={activeFarmId}
          onSelect={(id) => {
            setFarmId(id);
            const cycles = cropCycles.filter(
              (c) => c.farm_id === id && c.status === 'active'
            );
            const current = cycles.filter(
              (c) =>
                c.season === currentSeason() &&
                c.year === seasonYear(currentSeason())
            );
            const first = (current.length > 0 ? current : cycles)[0];
            onSelect(first?.id ?? '');
          }}
        />
      )}

      <SectionLabel>
        {isMr
          ? `२. पीक निवडा (${seasonLabel(currentSeason(), true)})`
          : `2. Select Crop (${seasonLabel(currentSeason(), false)})`}
      </SectionLabel>
      {visibleCycles.length === 0 ? (
        <View style={styles.noCycleBox}>
          <Text style={styles.noCycleText}>
            {isMr
              ? 'या शेतात पीक जोडलेले नाही. आधी पीक हंगाम मध्ये पीक जोडा, मग ही नोंद सेव्ह होईल.'
              : 'No crop on this farm yet. Add the crop in Crop Cycle first, then this entry can be saved.'}
          </Text>
          {onCreateCycle ? (
            <TouchableOpacity
              style={styles.createCycleBtn}
              activeOpacity={0.85}
              onPress={onCreateCycle}
            >
              <Text style={styles.createCycleBtnText}>
                {isMr ? '+ पीक जोडा' : '+ Add Crop'}
              </Text>
            </TouchableOpacity>
          ) : null}
        </View>
      ) : (
        <PillGroup
          options={visibleCycles.map((c) => ({
            value: c.id,
            label: `${cropLabel(c.crop_name)}${c.area_acres ? ` (${c.area_acres} ${isMr ? 'एकर' : 'ac'})` : ''}`,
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
  inputBoxListening: {
    borderColor: COLORS.green,
    borderWidth: 2,
  },
  micBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.greenTint,
    marginLeft: 8,
  },
  micBtnActive: {
    backgroundColor: COLORS.red,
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
  dateFieldBox: {
    minHeight: 56,
    borderWidth: 1.5,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surface,
    borderRadius: RADII.input,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 14,
  },
  dateFieldText: {
    flex: 1,
    fontSize: 19,
    fontWeight: '600',
    color: COLORS.text,
  },
  calendarOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 18,
  },
  calendarCard: {
    ...CARD_SHADOW,
    width: '100%',
    maxWidth: 420,
    backgroundColor: COLORS.surface,
    borderRadius: RADII.card,
    padding: 16,
  },
  calendarHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  calendarNavBtn: {
    width: 48,
    height: 48,
    borderRadius: RADII.input,
    borderWidth: 1.5,
    borderColor: COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  calendarTitle: {
    flex: 1,
    textAlign: 'center',
    fontSize: 20,
    fontWeight: '700',
    color: COLORS.text,
  },
  calendarWeekRow: {
    flexDirection: 'row',
  },
  calendarWeekday: {
    width: '14.2857%',
    textAlign: 'center',
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.textSecondary,
    paddingVertical: 6,
  },
  calendarGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  calendarCell: {
    width: '14.2857%',
    aspectRatio: 1,
  },
  calendarDay: {
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: RADII.pill,
  },
  calendarDayToday: {
    borderWidth: 1.5,
    borderColor: COLORS.green,
  },
  calendarDaySelected: {
    backgroundColor: COLORS.green,
  },
  calendarDayText: {
    fontSize: 17,
    fontWeight: '600',
    color: COLORS.text,
  },
  calendarDayTextSelected: {
    color: COLORS.white,
    fontWeight: '700',
  },
  calendarFooter: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 14,
  },
  calendarFooterBtn: {
    flex: 1,
    minHeight: 52,
    borderRadius: RADII.input,
    borderWidth: 1.5,
    borderColor: COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  calendarCancelText: {
    fontSize: 17,
    fontWeight: '700',
    color: COLORS.textSecondary,
  },
  calendarTodayBtn: {
    backgroundColor: COLORS.green,
    borderColor: COLORS.green,
  },
  calendarTodayText: {
    fontSize: 17,
    fontWeight: '700',
    color: COLORS.white,
  },
});
