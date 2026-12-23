import React, { useMemo } from 'react';
import { Modal, StyleSheet, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { WebView } from '@/components/map-view';
import { transit } from '@/components/transit';
import { buildIntercityRouteMapHTML } from '@/utils/intercity';
import { LocalizedText as Text } from '@/utils/i18n';

type Props = {
  visible: boolean;
  onClose: () => void;
  fromCity: string;
  toCity: string;
  operatorName: string;
  busRegNo: string;
  arrivalTime?: string;
  duration?: string;
};

export function IntercityTrackingModal({
  visible,
  onClose,
  fromCity,
  toCity,
  operatorName,
  busRegNo,
  arrivalTime,
  duration,
}: Props) {
  const html = useMemo(
    () => buildIntercityRouteMapHTML(fromCity, toCity, operatorName, busRegNo),
    [fromCity, toCity, operatorName, busRegNo]
  );

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <SafeAreaView style={styles.container}>
        <View style={styles.header}>
          <TouchableOpacity style={styles.closeBtn} onPress={onClose}>
            <Ionicons name="arrow-back" size={22} color="#fff" />
          </TouchableOpacity>
          <View style={styles.headerText}>
            <Text style={styles.title}>Highway Live Tracking</Text>
            <Text style={styles.subtitle}>
              {fromCity} → {toCity} · {busRegNo}
            </Text>
          </View>
          <View style={styles.livePill}>
            <View style={styles.liveDot} />
            <Text style={styles.liveText}>LIVE</Text>
          </View>
        </View>

        <View style={styles.mapWrap}>
          <WebView
            source={{ html }}
            style={styles.map}
            originWhitelist={['*']}
            javaScriptEnabled
            domStorageEnabled
          />
        </View>

        <View style={styles.footer}>
          <View style={styles.operatorRow}>
            <View style={styles.iconCircle}>
              <MaterialCommunityIcons name="bus-clock" size={22} color={transit.blue} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.operatorName}>{operatorName}</Text>
              <Text style={styles.etaMeta}>
                {duration ? `${duration} · ` : ''}
                {arrivalTime ? `ETA ${arrivalTime}` : 'En route on NH corridor'}
              </Text>
            </View>
          </View>
        </View>
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: transit.night },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: transit.night,
  },
  closeBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.14)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerText: { flex: 1 },
  title: { color: '#fff', fontSize: 16, fontWeight: '800' },
  subtitle: { color: '#BDD5D9', fontSize: 12, marginTop: 2 },
  livePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(189,250,120,0.18)',
    borderWidth: 1,
    borderColor: transit.mint,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 12,
  },
  liveDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: transit.mint },
  liveText: { color: transit.mint, fontSize: 11, fontWeight: '800' },
  mapWrap: { flex: 1, backgroundColor: transit.night },
  map: { flex: 1 },
  footer: {
    backgroundColor: '#fff',
    padding: 18,
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
  },
  operatorRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  iconCircle: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: transit.ice,
    alignItems: 'center',
    justifyContent: 'center',
  },
  operatorName: { fontSize: 15, fontWeight: '800', color: transit.ink },
  etaMeta: { fontSize: 12, color: transit.muted, marginTop: 2 },
});
