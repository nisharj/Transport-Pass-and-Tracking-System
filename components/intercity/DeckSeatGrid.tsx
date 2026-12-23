import React from 'react';
import { StyleSheet, TouchableOpacity, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { transit } from '@/components/transit';
import { LocalizedText as Text } from '@/utils/i18n';
import type { BusDeckType, BusLayoutType, IntercitySeat } from '@/types/intercity';

type Props = {
  deck: BusDeckType;
  layout: BusLayoutType;
  seats: IntercitySeat[];
  selectedIds: string[];
  onToggleSeat: (seat: IntercitySeat) => void;
};

const LADIES_BORDER = '#EC4899';
const LADIES_BG = '#FDF2F8';

export function DeckSeatGrid({ deck, layout, seats, selectedIds, onToggleSeat }: Props) {
  const deckSeats = seats.filter((s) => s.deck === deck);
  const maxRow = deckSeats.reduce((m, s) => Math.max(m, s.row), 0);
  const rows: number[] = [];
  for (let r = 0; r <= maxRow; r++) rows.push(r);

  const renderSeat = (seat: IntercitySeat | undefined, key: string) => {
    if (!seat) return <View key={key} style={styles.emptySlot} />;
    const isSelected = selectedIds.includes(seat.id);
    const isBooked = seat.status === 'booked';
    const isLadies = seat.status === 'ladies';
    const isSleeper = seat.kind === 'sleeper';

    return (
      <TouchableOpacity
        key={seat.id}
        disabled={isBooked}
        activeOpacity={0.75}
        accessibilityRole="button"
        accessibilityState={{ disabled: isBooked, selected: isSelected }}
        accessibilityLabel={`${seat.label}, ₹${seat.price}, ${isBooked ? 'booked' : isLadies ? 'ladies' : isSelected ? 'selected' : 'available'}`}
        onPress={() => onToggleSeat(seat)}
        style={[
          styles.seatBase,
          isSleeper ? styles.sleeperSeat : styles.seaterSeat,
          seat.status === 'available' && styles.seatAvailable,
          isLadies && styles.seatLadies,
          isBooked && styles.seatBooked,
          isSelected && styles.seatSelected,
        ]}
      >
        {isSleeper ? (
          <View
            style={[
              styles.pillow,
              isBooked && { backgroundColor: '#CBD5E1' },
              isLadies && !isSelected && { backgroundColor: '#F9A8D4' },
              isSelected && { backgroundColor: transit.night },
            ]}
          />
        ) : (
          <View
            style={[
              styles.headrest,
              isBooked && { backgroundColor: '#CBD5E1' },
              isLadies && !isSelected && { backgroundColor: '#F9A8D4' },
              isSelected && { backgroundColor: transit.night },
            ]}
          />
        )}
        <Text
          style={[
            styles.seatLabel,
            isLadies && !isSelected && { color: '#BE185D' },
            isBooked && { color: '#94A3B8' },
            isSelected && { color: transit.night, fontWeight: '800' },
          ]}
        >
          {seat.label}
        </Text>
        <Text
          style={[
            styles.seatPrice,
            isLadies && !isSelected && { color: '#DB2777' },
            isBooked && { color: '#94A3B8' },
            isSelected && { color: transit.night },
          ]}
        >
          ₹{seat.price}
        </Text>
      </TouchableOpacity>
    );
  };

  return (
    <View style={styles.busShell}>
      {/* Front Cabin / Driver */}
      <View style={styles.cabinRow}>
        <View style={styles.frontTag}>
          <Text style={styles.frontTagText}>Front</Text>
        </View>
        <View style={styles.driverWheel}>
          <MaterialCommunityIcons name="steering" size={22} color={deck === 'lower' ? transit.muted : '#94A3B8'} />
          <Text style={styles.driverText}>{deck === 'lower' ? 'Driver' : 'Upper Deck'}</Text>
        </View>
      </View>

      <View style={styles.cabinDivider} />

      {/* Seat Matrix */}
      <View style={styles.grid}>
        {rows.map((r) => {
          const rowSeats = deckSeats.filter((s) => s.row === r);
          if (layout === '1+2') {
            return (
              <View key={r} style={styles.seatRow}>
                <View style={styles.sideGroup}>{renderSeat(rowSeats.find((s) => s.col === 0), `l-${r}-0`)}</View>
                <View style={styles.aisle} />
                <View style={styles.sideGroup}>
                  {renderSeat(rowSeats.find((s) => s.col === 1), `r-${r}-1`)}
                  {renderSeat(rowSeats.find((s) => s.col === 2), `r-${r}-2`)}
                </View>
              </View>
            );
          }
          return (
            <View key={r} style={styles.seatRow}>
              <View style={styles.sideGroup}>
                {renderSeat(rowSeats.find((s) => s.col === 0), `l-${r}-0`)}
                {renderSeat(rowSeats.find((s) => s.col === 1), `l-${r}-1`)}
              </View>
              <View style={styles.aisle} />
              <View style={styles.sideGroup}>
                {renderSeat(rowSeats.find((s) => s.col === 2), `r-${r}-2`)}
                {renderSeat(rowSeats.find((s) => s.col === 3), `r-${r}-3`)}
              </View>
            </View>
          );
        })}
      </View>

      {/* Legend */}
      <View style={styles.legend}>
        {[
          { label: 'Available', style: styles.legendAvailable },
          { label: 'Selected', style: styles.legendSelected },
          { label: 'Booked', style: styles.legendBooked },
          { label: 'Ladies', style: styles.legendLadies },
        ].map((item) => (
          <View key={item.label} style={styles.legendItem}>
            <View style={[styles.legendSwatch, item.style]} />
            <Text style={styles.legendLabel}>{item.label}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  busShell: {
    backgroundColor: '#FFFFFF',
    borderRadius: 22,
    borderWidth: 1.5,
    borderColor: transit.line,
    padding: 16,
  },
  cabinRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  frontTag: {
    backgroundColor: transit.paper,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
  },
  frontTagText: {
    fontSize: 11,
    fontWeight: '700',
    color: transit.muted,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  driverWheel: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: transit.paper,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 10,
  },
  driverText: {
    fontSize: 11,
    fontWeight: '700',
    color: transit.muted,
  },
  cabinDivider: {
    height: 1,
    backgroundColor: transit.line,
    marginBottom: 14,
  },
  grid: {
    gap: 10,
  },
  seatRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sideGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  aisle: {
    flex: 1,
    minWidth: 18,
  },
  emptySlot: {
    width: 56,
    height: 54,
  },
  seatBase: {
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1.5,
    borderRadius: 10,
    paddingVertical: 6,
    paddingHorizontal: 4,
  },
  sleeperSeat: {
    width: 58,
    height: 78,
  },
  seaterSeat: {
    width: 54,
    height: 58,
  },
  seatAvailable: {
    backgroundColor: '#FFFFFF',
    borderColor: '#CBD5E1',
  },
  seatLadies: {
    backgroundColor: LADIES_BG,
    borderColor: LADIES_BORDER,
  },
  seatBooked: {
    backgroundColor: '#E2E8F0',
    borderColor: '#CBD5E1',
    opacity: 0.72,
  },
  seatSelected: {
    backgroundColor: transit.mint,
    borderColor: transit.blue,
  },
  pillow: {
    width: '68%',
    height: 10,
    borderRadius: 4,
    backgroundColor: '#E2E8F0',
  },
  headrest: {
    width: '66%',
    height: 6,
    borderRadius: 3,
    backgroundColor: '#CBD5E1',
  },
  seatLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: transit.ink,
  },
  seatPrice: {
    fontSize: 10,
    fontWeight: '600',
    color: transit.muted,
  },
  legend: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: 10,
    marginTop: 18,
    paddingTop: 14,
    borderTopWidth: 1,
    borderTopColor: transit.paper,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  legendSwatch: {
    width: 16,
    height: 16,
    borderRadius: 4,
    borderWidth: 1.5,
  },
  legendAvailable: {
    backgroundColor: '#FFFFFF',
    borderColor: '#CBD5E1',
  },
  legendSelected: {
    backgroundColor: transit.mint,
    borderColor: transit.blue,
  },
  legendBooked: {
    backgroundColor: '#E2E8F0',
    borderColor: '#CBD5E1',
  },
  legendLadies: {
    backgroundColor: LADIES_BG,
    borderColor: LADIES_BORDER,
  },
  legendLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: transit.muted,
  },
});
