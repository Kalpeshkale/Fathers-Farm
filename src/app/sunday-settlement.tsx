import React, { useMemo, useState } from 'react';
import { Alert, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { confirmDelete, DateField, RecordActions, resolveIsoDate, SectionLabel } from '../components/FormControls';
import { ScreenShell } from '../components/ScreenShell';
import { COLORS, RADII } from '../constants/theme';
import { getTodayIso, useFarm } from '../context/FarmContext';

export default function SundaySettlementScreen() {
  const { lang, workers, cottonEntries, wageEntries, advances, addAdvance, deleteWageEntry } =
    useFarm();
  const isMr = lang === 'mr';
  const [paidIds, setPaidIds] = useState<Record<string, boolean>>({});
  const [dateText, setDateText] = useState(() => getTodayIso());

  const rows = useMemo(() => {
    return workers.map((w) => {
      const kg = cottonEntries
        .filter((c) => c.worker_id === w.id)
        .reduce((s, c) => s + Number(c.weight_kg || 0), 0);
      const cottonEarned = cottonEntries
        .filter((c) => c.worker_id === w.id)
        .reduce((s, c) => s + Number(c.net_payable || 0), 0);
      const wageEarned = wageEntries
        .filter((wg) => wg.worker_id === w.id)
        .reduce((s, wg) => s + Math.max(0, Number(wg.wage_amount || 0) - Number(wg.paid_today || 0)), 0);
      const earned = cottonEarned + wageEarned;
      const advance = advances
        .filter((a) => a.worker_id === w.id)
        .reduce(
          (s, a) => s + (a.entry_type === 'advance' ? Number(a.amount || 0) : -Number(a.amount || 0)),
          0
        );
      return {
        workerId: w.id,
        name: w.name,
        kg,
        earned,
        advance: Math.max(0, advance),
        paid: Boolean(paidIds[w.id]),
      };
    });
  }, [advances, cottonEntries, paidIds, wageEntries, workers]);

  const totalDue = rows.reduce(
    (s, r) => s + (r.paid ? 0 : Math.max(0, r.earned - r.advance)),
    0
  );

  const handlePay = async (workerId: string, name: string, payable: number) => {
    if (payable <= 0) return;
    const resolvedDate = resolveIsoDate(dateText, getTodayIso(), isMr);
    if (!resolvedDate) return;
    await addAdvance({
      worker_id: workerId,
      entry_date: resolvedDate,
      entry_type: 'settlement',
      amount: payable,
      notes: 'रविवार हिशेब',
    });
    setPaidIds((prev) => ({ ...prev, [workerId]: true }));
    Alert.alert(
      isMr ? 'पैसे दिले' : 'Paid',
      isMr
        ? `${name} यांना ₹ ${payable.toLocaleString('en-IN')} दिले.`
        : `Paid ₹ ${payable.toLocaleString('en-IN')} to ${name}.`
    );
  };

  return (
    <ScreenShell
      title={isMr ? 'रविवारचा हिशेब' : 'Sunday Settlement'}
      subtitle={getTodayIso()}
      footerSummary={
        <View style={styles.footerRow}>
          <Text style={styles.footerLeft}>{isMr ? 'सर्व बाकी' : 'Total Balance'}</Text>
          <Text style={styles.footerRight}>₹ {totalDue.toLocaleString('en-IN')}</Text>
        </View>
      }
    >
      <View style={{ marginTop: 10 }}>
        <View style={{ marginBottom: 12 }}>
          <DateField
            label={isMr ? 'हिशेब तारीख' : 'Settlement Date'}
            value={dateText}
            onChangeText={setDateText}
            todayIso={getTodayIso()}
            isMr={isMr}
          />
        </View>
        {rows.length === 0 ? (
          <View style={styles.card}>
            <Text style={styles.lineLabel}>
              {isMr ? 'अद्याप कोणतीही मजूर नोंद नाही.' : 'No worker entries recorded yet.'}
            </Text>
          </View>
        ) : (
          rows.map((r) => {
            const payable = Math.max(0, r.earned - r.advance);
            const man = (r.kg / 20).toFixed(1).replace(/\.0$/, '');
            return (
              <View key={r.workerId} style={styles.card}>
                <Text style={styles.name}>{r.name}</Text>

                <View style={styles.line}>
                  <Text style={styles.lineLabel}>{isMr ? 'या आठवड्यात कापूस' : 'Cotton this week'}</Text>
                  <Text style={styles.lineVal}>{r.kg} kg ({man} {isMr ? 'मण' : 'man'})</Text>
                </View>

                <View style={styles.line}>
                  <Text style={styles.lineLabel}>{isMr ? 'मिळकत' : 'Earned'}</Text>
                  <Text style={styles.lineVal}>₹ {r.earned.toLocaleString('en-IN')}</Text>
                </View>

                <View style={styles.line}>
                  <Text style={styles.lineLabel}>{isMr ? 'उचल (आधी घेतले)' : 'Advance taken'}</Text>
                  <Text style={[styles.lineVal, { color: COLORS.red }]}>
                    - ₹ {r.advance.toLocaleString('en-IN')}
                  </Text>
                </View>

                <View style={styles.divider} />

                <View style={styles.bottomRow}>
                  <View>
                    <Text style={styles.dueLabel}>{isMr ? 'द्यायचे' : 'To Pay'}</Text>
                    <Text
                      style={[
                        styles.dueAmt,
                        { color: r.paid || payable === 0 ? COLORS.green : COLORS.red },
                      ]}
                    >
                      ₹ {r.paid ? 0 : payable.toLocaleString('en-IN')}
                    </Text>
                  </View>

                  <TouchableOpacity
                    style={[styles.payBtn, (r.paid || payable === 0) && styles.payBtnDone]}
                    activeOpacity={0.8}
                    disabled={r.paid || payable === 0}
                    onPress={() => handlePay(r.workerId, r.name, payable)}
                  >
                    <Text style={styles.payBtnText}>
                      {r.paid || payable === 0 ? (isMr ? 'दिले ✓' : 'Paid ✓') : isMr ? 'आता द्या' : 'Pay Now'}
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>
            );
          })
        )}
      </View>

      <SectionLabel>
        {isMr ? `रोजंदारी नोंदी (${wageEntries.length})` : `Wage Entries (${wageEntries.length})`}
      </SectionLabel>
      {wageEntries.slice(0, 20).map((entry) => {
        const worker = workers.find((w) => w.id === entry.worker_id);
        return (
          <View key={entry.id} style={styles.card}>
            <Text style={styles.name}>
              {worker?.name ?? (isMr ? 'मजूर' : 'Worker')} • ₹{' '}
              {Number(entry.wage_amount || 0).toLocaleString('en-IN')}
            </Text>
            <Text style={styles.lineLabel}>
              {entry.work_date}  •  {entry.operation_label || entry.operation_code}
              {Number(entry.paid_today) > 0
                ? `  •  ${isMr ? 'दिले' : 'Paid'} ₹ ${Number(entry.paid_today).toLocaleString('en-IN')}`
                : ''}
            </Text>
            <RecordActions
              isMr={isMr}
              onDelete={() =>
                confirmDelete(
                  isMr,
                  `${worker?.name ?? ''} ${entry.operation_label || entry.operation_code}`,
                  () => deleteWageEntry(entry.id)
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
  card: {
    backgroundColor: COLORS.surface,
    borderWidth: 1.5,
    borderColor: COLORS.border,
    borderRadius: RADII.card,
    paddingVertical: 14,
    paddingHorizontal: 16,
    marginBottom: 10,
  },
  name: {
    fontSize: 20,
    fontWeight: '700',
    color: COLORS.text,
    marginBottom: 4,
  },
  line: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
    paddingVertical: 3,
  },
  lineLabel: {
    fontSize: 17,
    color: COLORS.textSecondary,
  },
  lineVal: {
    fontSize: 17,
    color: COLORS.text,
  },
  divider: {
    borderTopWidth: 1.5,
    borderTopColor: COLORS.border,
    marginTop: 6,
    marginBottom: 8,
  },
  bottomRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  dueLabel: {
    fontSize: 14,
    color: COLORS.textSecondary,
  },
  dueAmt: {
    fontSize: 26,
    fontWeight: '700',
  },
  payBtn: {
    height: 48,
    paddingHorizontal: 24,
    borderRadius: 12,
    backgroundColor: COLORS.green,
    alignItems: 'center',
    justifyContent: 'center',
  },
  payBtnDone: {
    backgroundColor: COLORS.textSecondary,
  },
  payBtnText: {
    fontSize: 18,
    fontWeight: '700',
    color: COLORS.white,
  },
  footerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingBottom: 14,
  },
  footerLeft: {
    fontSize: 19,
    color: COLORS.text,
  },
  footerRight: {
    fontSize: 19,
    fontWeight: '700',
    color: COLORS.red,
  },
});
