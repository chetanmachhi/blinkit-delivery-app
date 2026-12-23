import { NativeModules } from 'react-native';

/** Native module in android/app (KeepAwakeModule.kt). No-ops if it is missing. */
const KeepAwake = NativeModules.KeepAwake as
  | { activate: () => void; deactivate: () => void }
  | undefined;

export const keepScreenOn = (on: boolean): void => {
  try {
    if (on) KeepAwake?.activate();
    else KeepAwake?.deactivate();
  } catch {
    // Never let a display flag break location sharing.
  }
};
