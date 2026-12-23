import React from 'react';
import { Linking, StyleProp, StyleSheet, TouchableOpacity, View, ViewStyle } from 'react-native';
import { MapPin, MapPinOff } from 'lucide-react-native';
import { colors, radii, spacing } from '../config/theme';
import { useLocationSharingStore } from '../location/locationSharing.store';
import { AppText } from './AppText';

/** Tells the rider whether the store and customer can see them on the map. */
export const LocationSharingBanner: React.FC<{ style?: StyleProp<ViewStyle> }> = ({ style }) => {
  const status = useLocationSharingStore(s => s.status);
  const message = useLocationSharingStore(s => s.message);

  if (status === 'idle') return null;

  const ok = status === 'sharing' || status === 'starting';
  const text = {
    starting: 'Starting live location…',
    sharing: message ?? 'Sharing live location · keep the app open',
    permissionDenied: 'Location permission is off. Tap to allow it in Settings.',
    gpsOff: 'Turn on GPS so the customer can track you.',
    error: `Could not send location: ${message ?? 'network error'}`,
  }[status];

  const Icon = ok ? MapPin : MapPinOff;
  const content = (
    <View style={[styles.banner, ok ? styles.ok : styles.warn, style]}>
      <Icon size={16} color={ok ? colors.primaryDark : colors.danger} />
      <AppText variant="sm" weight="medium" color={ok ? colors.primaryDark : colors.danger} style={styles.text}>
        {text}
      </AppText>
    </View>
  );

  return status === 'permissionDenied' ? (
    <TouchableOpacity onPress={() => Linking.openSettings()} accessibilityRole="button">
      {content}
    </TouchableOpacity>
  ) : (
    content
  );
};

const styles = StyleSheet.create({
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginHorizontal: spacing.lg,
    marginBottom: spacing.sm,
    padding: spacing.md,
    borderRadius: radii.md,
  },
  ok: { backgroundColor: colors.primarySoft },
  warn: { backgroundColor: colors.dangerSoft },
  text: { flex: 1 },
});
