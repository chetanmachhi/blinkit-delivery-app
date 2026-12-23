import { useEffect } from 'react';
import { PermissionsAndroid, Platform } from 'react-native';
import Geolocation, {
  GeolocationError,
  GeolocationResponse,
} from '@react-native-community/geolocation';
import { deliveryApi, LocationFix } from '../api/delivery.api';
import { getErrorMessage } from '../api/client';
import { keepScreenOn } from './keepAwake';
import { useLocationSharingStore } from './locationSharing.store';

/** Send at most one fix every 10 s ... */
const MIN_INTERVAL_MS = 10000;
/** ... and only after moving at least 50 m from the last one sent. */
const MIN_DISTANCE_M = 50;

const PERMISSION_DENIED = 1;
const POSITION_UNAVAILABLE = 2;

const distanceM = (a: { lat: number; lng: number }, b: { lat: number; lng: number }): number => {
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 6371000 * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
};

const toFix = ({ coords, timestamp }: GeolocationResponse): LocationFix => ({
  lat: coords.latitude,
  lng: coords.longitude,
  heading: coords.heading != null && coords.heading >= 0 ? coords.heading : null,
  speed: coords.speed != null && coords.speed >= 0 ? coords.speed : null,
  accuracy: coords.accuracy ?? null,
  recordedAt: Math.round(timestamp || Date.now()),
});

const requestPermission = async (): Promise<boolean> => {
  if (Platform.OS !== 'android') return true;
  const fine = PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION;
  if (await PermissionsAndroid.check(fine)) return true;
  const result = await PermissionsAndroid.request(fine, {
    title: 'Share your location',
    message:
      'While you have an active delivery, the store and the customer can follow you on a map.',
    buttonPositive: 'Allow',
    buttonNegative: 'Not now',
  });
  return result === PermissionsAndroid.RESULTS.GRANTED;
};

/**
 * Shares the rider's GPS with the backend while `enabled` (the rider has an
 * active order). App-in-use only: the screen is kept on meanwhile, because
 * Android pauses location for locked/background apps without a foreground service.
 */
export const useLocationSharing = (enabled: boolean): void => {
  useEffect(() => {
    const store = useLocationSharingStore.getState();
    if (!enabled) {
      store.set({ status: 'idle', message: null });
      return;
    }

    let cancelled = false;
    let watchId: number | null = null;
    let timer: ReturnType<typeof setTimeout> | null = null;
    let pending: LocationFix | null = null;
    let lastSent: { lat: number; lng: number; at: number } | null = null;

    const send = async (fix: LocationFix) => {
      pending = null;
      lastSent = { lat: fix.lat, lng: fix.lng, at: Date.now() };
      try {
        const result = await deliveryApi.sendLocation(fix);
        if (cancelled) return;
        store.set({
          status: 'sharing',
          lastSentAt: Date.now(),
          message: result.reason === 'inaccurate' ? 'Weak GPS signal' : null,
        });
      } catch (error) {
        // Let the next GPS fix retry straight away.
        lastSent = null;
        if (!cancelled) store.set({ status: 'error', message: getErrorMessage(error) });
      }
    };

    const consider = (fix: LocationFix) => {
      if (!lastSent) {
        send(fix);
        return;
      }
      if (distanceM(lastSent, fix) < MIN_DISTANCE_M) return;
      const wait = MIN_INTERVAL_MS - (Date.now() - lastSent.at);
      if (wait <= 0) {
        send(fix);
        return;
      }
      // Moved far enough but too soon: send the newest fix once 10 s have passed.
      pending = fix;
      if (!timer) {
        timer = setTimeout(() => {
          timer = null;
          if (pending && !cancelled) send(pending);
        }, wait);
      }
    };

    const onError = (error: GeolocationError) => {
      if (cancelled) return;
      if (error.code === PERMISSION_DENIED) {
        store.set({ status: 'permissionDenied', message: null });
      } else if (error.code === POSITION_UNAVAILABLE) {
        store.set({ status: 'gpsOff', message: null });
      }
      // Timeouts are transient: the watch keeps running.
    };

    store.set({ status: 'starting', message: null });
    (async () => {
      const granted = await requestPermission();
      if (cancelled) return;
      if (!granted) {
        store.set({ status: 'permissionDenied' });
        return;
      }
      // Android's own LocationManager: no Google Play Services dependency.
      Geolocation.setRNConfiguration({
        skipPermissionRequests: true,
        authorizationLevel: 'whenInUse',
        locationProvider: 'android',
      });
      keepScreenOn(true);
      watchId = Geolocation.watchPosition(pos => consider(toFix(pos)), onError, {
        enableHighAccuracy: true,
        distanceFilter: 25,
        interval: 5000,
        fastestInterval: 5000,
        maximumAge: 10000,
        timeout: 30000,
      });
    })();

    return () => {
      cancelled = true;
      if (watchId != null) Geolocation.clearWatch(watchId);
      if (timer) clearTimeout(timer);
      keepScreenOn(false);
      store.set({ status: 'idle', message: null });
    };
  }, [enabled]);
};
