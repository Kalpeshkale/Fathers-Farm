import React from 'react';
import { Share, StyleSheet, Text, View } from 'react-native';
import { SummaryCard, SummaryRow } from '../components/FormControls';
import { ScreenShell } from '../components/ScreenShell';
import { COLORS, RADII } from '../constants/theme';
import { useFarm } from '../context/FarmContext';

export default function ReceivablesScreen() {
  const {
    lang,
    farms,
    landPrepEntries,
    inputPurchases,
    cottonEntries,
    wageEntries,
    advances,
    loans,
    cropSales,
  } = useFarm();
  const isMr = lang === 'mr';

  const rentDue = farms.reduce((s, f) => s + Number(f.rent_due_amount || 0), 0);
  const tractorDue = landPrepEntries.reduce((s, e) => s + Number(e.balance_due || 0), 0);
  const shopDue = inputPurchases.reduce((s, e) => s + Number(e.balance_due || 0), 0);

  const cottonPayable = cottonEntries.reduce((s, c) => s + Number(c.net_payable || 0), 0);
  const wageDue = wageEntries.reduce(
    (s, w) => s + Math.max(0, Number(w.wage_amount || 0) - Number(w.paid_today || 0)),
    0
  );
  const netAdvances = advances.reduce(
    (s, a) => s + (a.entry_type === 'advance' ? Number(a.amount || 0) : -Number(a.amount || 0)),
    0
  );
  const labourDue = Math.max(0, cottonPayable + wageDue - Math.max(0, netAdvances));

  const loanDue = loans.reduce((s, l) => s + Number(l.balance_due || 0), 0);
  const totalPayable = rentDue + tractorDue + shopDue + labourDue + loanDue;

  const receivableBroker = cropSales.reduce((s, c) => s + Number(c.pending_amount || 0), 0);

  const handleShare = async () => {
    await Share.share({
      message:
        `देणे - येणे (आज पर्यंत)\n` +
        `मला द्यायचे: ₹ ${totalPayable.toLocaleString('en-IN')}\n` +
        `- शेत भाडे: ₹ ${rentDue.toLocaleString('en-IN')}\n` +
        `- ट्रॅक्टर मालक: ₹ ${tractorDue.toLocaleString('en-IN')}\n` +
        `- कृषी केंद्र: ₹ ${shopDue.toLocaleString('en-IN')}\n` +
        `- मजूर: ₹ ${labourDue.toLocaleString('en-IN')}\n` +
        `- कर्ज: ₹ ${loanDue.toLocaleString('en-IN')}\n\n` +
        `मला मिळायचे (दलाल): ₹ ${receivableBroker.toLocaleString('en-IN')}`,
    });
  };

  return (
    <ScreenShell
      title={isMr ? 'देणे - येणे' : 'Payables & Receivables'}
      subtitle={isMr ? 'आज पर्यंत' : 'Up to today'}
      ctaLabel="PDF / WhatsApp"
      onCtaPress={handleShare}
    >
      <View style={[styles.heroCard, { marginTop: 12, marginBottom: 10 }]}>
        <Text style={styles.heroLabel}>{isMr ? 'मला द्यायचे' : 'I Owe (Payable)'}</Text>
        <Text style={[styles.heroValue, { color: COLORS.red }]}>
          ₹ {totalPayable.toLocaleString('en-IN')}
        </Text>
      </View>

      <SummaryCard marginTop={0}>
        <SummaryRow label={isMr ? 'शेत भाडे' : 'Farm Rent'} value={`₹ ${rentDue.toLocaleString('en-IN')}`} />
        <SummaryRow label={isMr ? 'ट्रॅक्टर मालक' : 'Tractor Owner'} value={`₹ ${tractorDue.toLocaleString('en-IN')}`} />
        <SummaryRow label={isMr ? 'कृषी केंद्र' : 'Agri Shop'} value={`₹ ${shopDue.toLocaleString('en-IN')}`} />
        <SummaryRow label={isMr ? 'मजूर' : 'Workers'} value={`₹ ${labourDue.toLocaleString('en-IN')}`} />
        <SummaryRow label={isMr ? 'कर्ज' : 'Loans'} value={`₹ ${loanDue.toLocaleString('en-IN')}`} />
      </SummaryCard>

      <View style={[styles.heroCard, { marginTop: 10 }]}>
        <Text style={styles.heroLabel}>{isMr ? 'मला मिळायचे (दलाल)' : 'To Receive (Broker)'}</Text>
        <Text style={[styles.heroValue, { fontSize: 30, color: COLORS.green }]}>
          ₹ {receivableBroker.toLocaleString('en-IN')}
        </Text>
      </View>
    </ScreenShell>
  );
}

const styles = StyleSheet.create({
  heroCard: {
    backgroundColor: COLORS.surface,
    borderWidth: 1.5,
    borderColor: COLORS.border,
    borderRadius: RADII.card,
    paddingVertical: 14,
    paddingHorizontal: 16,
  },
  heroLabel: {
    fontSize: 15,
    color: COLORS.textSecondary,
  },
  heroValue: {
    fontSize: 34,
    fontWeight: '700',
    marginTop: 2,
  },
});
