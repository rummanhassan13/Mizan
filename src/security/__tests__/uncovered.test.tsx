import { renderHook } from '@testing-library/react-native';
import type { ReactNode } from 'react';
import { AppUncoveredContext, useAppUncovered } from '../uncovered';

describe('useAppUncovered', () => {
  it('is true outside a LockGate', async () => {
    expect((await renderHook(() => useAppUncovered())).result.current).toBe(true);
  });

  it('reads what the gate provides', async () => {
    const covered = ({ children }: { children: ReactNode }) => (
      <AppUncoveredContext value={false}>{children}</AppUncoveredContext>
    );
    expect((await renderHook(() => useAppUncovered(), { wrapper: covered })).result.current).toBe(false);
  });
});
