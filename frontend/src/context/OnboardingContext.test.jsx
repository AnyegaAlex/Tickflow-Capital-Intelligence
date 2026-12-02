import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { OnboardingProvider, useOnboarding } from './OnboardingContext';

const { refreshUser, patch, authState } = vi.hoisted(() => ({
  refreshUser: vi.fn(),
  patch: vi.fn(),
  authState: { user: { id: 42, username: 'reader', persona: 'researcher', onboarded: false } },
}));

vi.mock('@/hooks/useAuth', () => ({
  useAuth: () => ({
    user: authState.user,
    refreshUser,
  }),
}));

vi.mock('@/services/client', () => ({
  default: { patch },
}));

const wrapper = ({ children }) => (
  <OnboardingProvider>{children}</OnboardingProvider>
);

describe('OnboardingContext persistence', () => {
  beforeEach(() => {
    authState.user = { id: 42, username: 'reader', persona: 'researcher', onboarded: false };
    refreshUser.mockReset().mockResolvedValue({
      id: 42,
      username: 'reader',
      persona: 'trader',
      onboarded: true,
    });
    patch.mockReset().mockResolvedValue({});
    localStorage.clear();
  });

  it('persists persona and completion through the writable profile endpoint', async () => {
    const { result, rerender } = renderHook(() => useOnboarding(), { wrapper });

    await act(async () => {
      await result.current.completeOnboarding('trader');
    });

    expect(patch).toHaveBeenCalledWith('/auth/profile/update/', {
      onboarded: true,
      persona: 'trader',
    });
    expect(refreshUser).not.toHaveBeenCalled();
    expect(result.current.isComplete).toBe(false);

    authState.user = { ...authState.user, persona: 'trader', onboarded: true };
    await act(async () => rerender());
    expect(result.current.isComplete).toBe(true);
  });

  it('completes onboarding without overwriting the existing persona when none is selected', async () => {
    const { result } = renderHook(() => useOnboarding(), { wrapper });

    await act(async () => {
      await result.current.skipOnboarding();
    });

    expect(patch).toHaveBeenCalledWith('/auth/profile/update/', { onboarded: true });
    expect(refreshUser).not.toHaveBeenCalled();
    expect(result.current.isComplete).toBe(false);
  });
});
