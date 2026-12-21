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
} from '../components/FormControls';
import { ScreenShell } from '../components/ScreenShell';
import { COLORS, RADII } from '../constants/theme';
import { getTodayIso, useFarm } from '../context/FarmContext';
import { LenderType, LoanEntry, LoanInterestPeriod } from '../types/farm';

export default function LoansScreen() {
  const { lang, loans, addLoan, updateLoan, deleteLoan } = useFarm();
  const isMr = lang === 'mr';

  const [lenderType, setLenderType] = useState<LenderType>('broker');
  const [lenderName, setLenderName] = useState('');
  const [principalText, setPrincipalText] = useState('');
  const [dateText, setDateText] = useState(() => getTodayIso());
  const [ratePercent, setRatePercent] = useState('3');
  const [period, setPeriod] = useState<LoanInterestPeriod>('monthly');
  const [paidText, setPaidText] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [todayMs] = useState(() => Date.now());

  const principal = parseFloat(principalText.replace(/[^0-9.]/g, '')) || 0;
  const pct = parseFloat(ratePercent) || 0;
  // Interest for the actual time since the loan date, not a fixed guess.
  const loanDate = new Date(`${dateText}T00:00:00`);
  const monthsElapsed = Number.isNaN(loanDate.getTime())
    ? 0
    : Math.max(
        0,
        (todayMs - loanDate.getTime()) / (1000 * 60 * 60 * 24 * 30.44)
      );
  const months = period === 'monthly' ? monthsElapsed : monthsElapsed / 12;
  const interest = Math.round((principal * pct * months) / 100);
  const paid = parseFloat(paidText.replace(/[^0-9.]/g, '')) || 0;
  const balance = Math.max(0, principal + interest - paid);

  const resetForm = () => {
    setEditingId(null);
    setLenderName('');
    setPrincipalText('');
    setDateText(getTodayIso());
    setPaidText('');
  };

  const startEdit = (loan: LoanEntry) => {
    setEditingId(loan.id);
    setLenderType(loan.lender_type);
    setLenderName(loan.lender_name ?? '');
    setPrincipalText(String(loan.principal_amount ?? ''));
    setDateText(loan.date || getTodayIso());
    setRatePercent(String(loan.interest_rate ?? '3'));
    setPeriod(loan.interest_period);
    setPaidText(String(loan.paid_amount ?? ''));
  };

  const handleSave = async () => {
    if (!lenderName.trim()) {
      showValidation(isMr, 'देणाऱ्याचे नाव टाका.', 'Enter the lender name.');
      return;
    }
    if (principal <= 0) {
      showValidation(isMr, 'रक्कम 0 पेक्षा जास्त टाका.', 'Amount must be more than 0.');
      return;
    }
    const resolvedDate = resolveIsoDate(dateText, getTodayIso(), isMr);
    if (!resolvedDate) return;
    if (paid > principal + interest) {
      showValidation(
        isMr,
        'परत दिलेले पैसे मुद्दल + व्याजपेक्षा जास्त आहेत.',
        'Repaid amount is more than principal + interest.'
      );
      return;
    }
    const data = {
      date: resolvedDate,
      lender_type: lenderType,
      lender_name: lenderName.trim(),
      principal_amount: principal,
      interest_rate: pct,
      interest_period: period,
      accrued_interest: interest,
      paid_amount: paid,
      balance_due: balance,
    };
    if (editingId) {
      await updateLoan(editingId, data);
      resetForm();
      Alert.alert(
        isMr ? 'परतफेड नोंदवली' : 'Repayment Saved',
        isMr
          ? `${data.lender_name} - बाकी ₹ ${balance.toLocaleString('en-IN')}`
          : `${data.lender_name} - Balance ₹ ${balance.toLocaleString('en-IN')}`
      );
      return;
    }
    await addLoan(data);
    Alert.alert(
      isMr ? 'परतफेड नोंदवली' : 'Repayment Saved',
      isMr
        ? `${data.lender_name} - बाकी ₹ ${balance.toLocaleString('en-IN')}`
        : `${data.lender_name} - Balance ₹ ${balance.toLocaleString('en-IN')}`,
      [{ text: 'OK', onPress: () => router.back() }]
    );
  };

  return (
    <ScreenShell
      title={isMr ? 'उधारी / उचल' : 'Loans / Credit'}
      subtitle={isMr ? 'पीक विक्रीआधी घेतलेले' : 'Taken before crop sale'}
      headerRight={
        <TouchableOpacity
          style={styles.headerChip}
          onPress={() => router.push('/receivables')}
        >
          <Text style={styles.headerChipText}>{isMr ? 'देणे-येणे' : 'Ledger'}</Text>
        </TouchableOpacity>
      }
      ctaLabel={
        editingId
          ? isMr ? 'बदल सेव्ह करा' : 'Save Changes'
          : isMr ? 'उधारी सेव्ह करा' : 'Save Loan'
      }
      onCtaPress={handleSave}
    >
      <SectionLabel>{isMr ? 'कोणाकडून?' : 'From Whom?'}</SectionLabel>
      <PillGroup
        options={[
          { value: 'broker', label: isMr ? 'दलाल' : 'Broker' },
          { value: 'relative', label: isMr ? 'नातेवाईक' : 'Relative' },
          { value: 'bachat_gat', label: isMr ? 'महिला बचत गट' : 'SHG / Bachat Gat' },
        ]}
        selected={lenderType}
        onSelect={setLenderType}
      />

      <SectionLabel>{isMr ? 'नाव' : 'Name'}</SectionLabel>
      <InputBox
        value={lenderName}
        onChangeText={setLenderName}
        placeholder={isMr ? 'देणाऱ्याचे नाव' : 'Lender name'}
        voice
      />

      <View style={styles.rowGap}>
        <View style={{ flex: 1 }}>
          <SectionLabel>{isMr ? 'रक्कम' : 'Amount'}</SectionLabel>
          <InputBox value={principalText} onChangeText={setPrincipalText} prefix="₹ " keyboardType="numeric" />
        </View>
        <View style={{ flex: 1 }}>
          <DateField
            label={isMr ? 'तारीख' : 'Date'}
            value={dateText}
            onChangeText={setDateText}
            todayIso={getTodayIso()}
            isMr={isMr}
          />
        </View>
      </View>

      <SectionLabel>{isMr ? 'व्याज' : 'Interest'}</SectionLabel>
      <PillGroup
        options={[
          { value: '2', label: '2%' },
          { value: '3', label: '3%' },
          { value: '4', label: '4%' },
          { value: '5', label: '5%' },
        ]}
        selected={ratePercent}
        onSelect={setRatePercent}
      />

      <View style={{ height: 8 }} />
      <PillGroup
        options={[
          { value: 'monthly', label: isMr ? 'दरमहा' : 'Monthly' },
          { value: 'yearly', label: isMr ? 'दरवर्षी' : 'Yearly' },
        ]}
        selected={period}
        onSelect={setPeriod}
      />

      <SectionLabel>{isMr ? 'परत दिले' : 'Repaid'}</SectionLabel>
      <InputBox value={paidText} onChangeText={setPaidText} prefix="₹ " keyboardType="numeric" />

      <SummaryCard marginTop={14}>
        <SummaryRow label={isMr ? 'मुद्दल' : 'Principal'} value={`₹ ${principal.toLocaleString('en-IN')}`} />
        <SummaryRow label={isMr ? 'व्याज' : 'Interest'} value={`₹ ${interest.toLocaleString('en-IN')}`} />
        <SummaryRow
          label={isMr ? 'परत दिले' : 'Repaid'}
          value={`₹ ${paid.toLocaleString('en-IN')}`}
          valueColor={COLORS.green}
        />
        <SummaryRow
          label={isMr ? 'बाकी' : 'Balance'}
          value={`₹ ${balance.toLocaleString('en-IN')}`}
          valueColor={balance > 0 ? COLORS.red : COLORS.green}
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
        {isMr ? `आधीच्या उधारी नोंदी (${loans.length})` : `Previous Loans (${loans.length})`}
      </SectionLabel>
      {loans.slice(0, 20).map((loan) => (
        <View key={loan.id} style={styles.listCard}>
          <Text style={styles.listTitle}>
            {loan.lender_name} • ₹ {Number(loan.principal_amount || 0).toLocaleString('en-IN')}
          </Text>
          <Text style={styles.listSub}>
            {loan.date}  •  {isMr ? 'बाकी' : 'Balance'} ₹{' '}
            {Number(loan.balance_due || 0).toLocaleString('en-IN')}
          </Text>
          <RecordActions
            isMr={isMr}
            onEdit={() => startEdit(loan)}
            onDelete={() =>
              confirmDelete(isMr, loan.lender_name, () => deleteLoan(loan.id))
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
