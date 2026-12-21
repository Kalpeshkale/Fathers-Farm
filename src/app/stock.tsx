import { router } from 'expo-router';
import React, { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { ScreenShell } from '../components/ScreenShell';
import { COLORS, RADII } from '../constants/theme';
import { financialYearLabel } from '../constants/operations';
import { useFarm } from '../context/FarmContext';

export default function StockScreen() {
  const { lang, cropCycles, cropSales } = useFarm();
  const isMr = lang === 'mr';

  const items = useMemo(() => {
    const map = new Map<string, { crop: string; harvested: number; sold: number }>();

    for (const cycle of cropCycles) {
      const existing = map.get(cycle.crop_name) ?? {
        crop: cycle.crop_name,
        harvested: 0,
        sold: 0,
      };
      existing.harvested += Number(cycle.harvested_qty_quintals || 0);
      existing.sold += Number(cycle.sold_qty_quintals || 0);
      map.set(cycle.crop_name, existing);
    }

    for (const sale of cropSales) {
      const existing = map.get(sale.crop_name) ?? {
        crop: sale.crop_name,
        harvested: 0,
        sold: 0,
      };
      existing.sold += Number(sale.quantity_quintals || 0);
      map.set(sale.crop_name, existing);
    }

    return Array.from(map.values()).map((it) => ({
      ...it,
      balance: Math.max(0, it.harvested - it.sold),
    }));
  }, [cropCycles, cropSales]);

  return (
    <ScreenShell
      title={isMr ? 'पीक साठा' : 'Crop Stock'}
      subtitle={financialYearLabel()}
      ctaLabel={isMr ? 'विक्री करा' : 'Sell Crop'}
      onCtaPress={() => router.push('/sell')}
    >
      <View style={{ marginTop: 12 }}>
        {items.length === 0 ? (
          <View style={styles.card}>
            <Text style={styles.label}>
              {cropCycles.length === 0
                ? isMr
                  ? 'अद्याप पीक हंगाम तयार केलेला नाही. आधी पीक हंगाम तयार करा.'
                  : 'No crop cycle created yet. Create a crop cycle first.'
                : isMr
                  ? 'अद्याप कोणताही पीक साठा नोंदवलेला नाही.'
                  : 'No crop stock recorded yet.'}
            </Text>
          </View>
        ) : (
          items.map((item) => (
            <View key={item.crop} style={styles.card}>
              <Text style={styles.cropTitle}>{item.crop}</Text>
              <View style={styles.row}>
                <Text style={styles.label}>{isMr ? 'निघाले' : 'Harvested'}</Text>
                <Text style={styles.val}>
                  {item.harvested} {isMr ? 'क्विंटल' : 'Qtl'}
                </Text>
              </View>
              <View style={styles.row}>
                <Text style={styles.label}>{isMr ? 'विकले' : 'Sold'}</Text>
                <Text style={styles.val}>
                  {item.sold > 0 ? `${item.sold} ${isMr ? 'क्विंटल' : 'Qtl'}` : '0'}
                </Text>
              </View>
              <View style={styles.row}>
                <Text style={styles.label}>{isMr ? 'शिल्लक' : 'Balance'}</Text>
                <Text style={[styles.val, { fontWeight: '700', color: COLORS.green }]}>
                  {item.balance} {isMr ? 'क्विंटल' : 'Qtl'}
                </Text>
              </View>
            </View>
          ))
        )}
      </View>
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
  cropTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: COLORS.text,
    marginBottom: 4,
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
    paddingVertical: 3,
  },
  label: {
    fontSize: 17,
    color: COLORS.textSecondary,
  },
  val: {
    fontSize: 17,
    color: COLORS.text,
  },
});
