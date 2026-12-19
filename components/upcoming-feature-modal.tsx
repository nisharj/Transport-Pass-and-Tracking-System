import React, { useEffect, useRef } from 'react';
import {
  Modal, Pressable, StyleSheet, Text, View, useWindowDimensions,
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import { transit } from '@/components/transit';
import { useTranslation } from '@/utils/i18n';

type UpcomingFeatureModalProps = {
  visible: boolean;
  title: string;
  message: string;
  icon?: React.ComponentProps<typeof Feather>['name'];
  onDismiss: () => void;
  secondaryAction?: { label: string; onPress: () => void };
};

export function UpcomingFeatureModal({
  visible,
  title,
  message,
  icon = 'clock',
  onDismiss,
  secondaryAction,
}: UpcomingFeatureModalProps) {
  const { t } = useTranslation();
  const { width } = useWindowDimensions();
  const secondaryRef = useRef<React.ElementRef<typeof Pressable>>(null);
  const dismissRef = useRef<React.ElementRef<typeof Pressable>>(null);

  useEffect(() => {
    if (!visible) return;
    const previousFocus = typeof document !== 'undefined' && document.activeElement instanceof HTMLElement
      ? document.activeElement
      : null;
    const initialFocus = secondaryAction ? secondaryRef : dismissRef;
    const timer = setTimeout(() => initialFocus.current?.focus(), 0);
    if (typeof document === 'undefined') return () => clearTimeout(timer);
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onDismiss();
      }
      if (event.key === 'Tab') {
        event.preventDefault();
        if (secondaryAction) {
          const current = document.activeElement;
          if (event.shiftKey) {
            if (current === secondaryRef.current) dismissRef.current?.focus();
            else secondaryRef.current?.focus();
          } else if (current === dismissRef.current) secondaryRef.current?.focus();
          else dismissRef.current?.focus();
        } else {
          dismissRef.current?.focus();
        }
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      clearTimeout(timer);
      document.removeEventListener('keydown', handleKeyDown);
      previousFocus?.focus();
    };
  }, [visible, onDismiss, secondaryAction]);

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onDismiss}
      statusBarTranslucent
    >
      <View style={styles.overlay}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('Dismiss dialog')}
          style={StyleSheet.absoluteFill}
          onPress={onDismiss}
        />
        <View
          accessibilityViewIsModal
          accessibilityRole="alert"
          accessibilityLabel={`${t(title)}. ${t(message)}`}
          style={[styles.card, { width: Math.min(width - 32, 440) }]}
        >
          <View style={styles.iconWrap}>
            <Feather name={icon} size={24} color={transit.blue} />
          </View>
          <Text style={styles.title}>{t(title)}</Text>
          <Text style={styles.message}>{t(message)}</Text>
          {secondaryAction && (
            <Pressable
              ref={secondaryRef}
              accessibilityRole="button"
              onPress={secondaryAction.onPress}
              style={({ pressed }) => [styles.secondaryButton, pressed && styles.pressed]}
            >
              <Text style={styles.secondaryText}>{t(secondaryAction.label)}</Text>
            </Pressable>
          )}
          <Pressable
            ref={dismissRef}
            accessibilityRole="button"
            onPress={onDismiss}
            style={({ pressed }) => [styles.dismissButton, pressed && styles.pressed]}
          >
            <Text style={styles.dismissText}>{t('Got it')}</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 16, backgroundColor: 'rgba(7, 24, 23, 0.56)' },
  card: { maxWidth: 440, padding: 26, borderRadius: 22, backgroundColor: '#fff', alignItems: 'flex-start', elevation: 16, shadowColor: '#071817', shadowOpacity: 0.18, shadowRadius: 24 },
  iconWrap: { width: 48, height: 48, borderRadius: 15, backgroundColor: transit.ice, alignItems: 'center', justifyContent: 'center', marginBottom: 18 },
  title: { color: transit.ink, fontSize: 22, lineHeight: 29, fontWeight: '800', marginBottom: 10 },
  message: { color: '#52645E', fontSize: 15, lineHeight: 23, marginBottom: 22 },
  dismissButton: { width: '100%', minHeight: 48, alignItems: 'center', justifyContent: 'center', borderRadius: 12, backgroundColor: transit.blue },
  dismissText: { color: '#fff', fontSize: 15, fontWeight: '700' },
  secondaryButton: { width: '100%', minHeight: 46, alignItems: 'center', justifyContent: 'center', borderRadius: 12, marginBottom: 10, borderWidth: 1, borderColor: transit.line },
  secondaryText: { color: transit.ink, fontSize: 14, fontWeight: '700' },
  pressed: { opacity: 0.82 },
});
