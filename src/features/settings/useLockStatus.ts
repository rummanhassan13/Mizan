import { useEffect, useState } from 'react';
import { getLockSettings, isLockEnabled, onLockConfigChange } from '../../security';
import { DEFAULT_LOCK_SETTINGS, type LockSettings } from '../../security/lockPolicy';

export interface LockStatus {
  loaded: boolean;
  enabled: boolean;
  settings: LockSettings;
}

/** The app-lock state from secure storage, updated whenever it changes. */
export function useLockStatus(): LockStatus {
  const [status, setStatus] = useState<LockStatus>({ loaded: false, enabled: false, settings: DEFAULT_LOCK_SETTINGS });
  useEffect(() => {
    let alive = true;
    const load = async () => {
      try {
        const [enabled, settings] = await Promise.all([isLockEnabled(), getLockSettings()]);
        if (alive) setStatus({ loaded: true, enabled, settings });
      } catch {
        if (alive) setStatus((s) => ({ ...s, loaded: true }));
      }
    };
    void load();
    const off = onLockConfigChange(() => void load());
    return () => {
      alive = false;
      off();
    };
  }, []);
  return status;
}
