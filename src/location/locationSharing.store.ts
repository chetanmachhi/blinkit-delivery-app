import { create } from 'zustand';

export type SharingStatus =
  | 'idle' // no active delivery
  | 'starting' // asking for permission / waiting for the first GPS fix
  | 'sharing'
  | 'permissionDenied'
  | 'gpsOff'
  | 'error';

interface LocationSharingState {
  status: SharingStatus;
  lastSentAt: number | null;
  message: string | null;
  set: (patch: Partial<Omit<LocationSharingState, 'set'>>) => void;
}

export const useLocationSharingStore = create<LocationSharingState>(set => ({
  status: 'idle',
  lastSentAt: null,
  message: null,
  set: patch => set(patch),
}));
