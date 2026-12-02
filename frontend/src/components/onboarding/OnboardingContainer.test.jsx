import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import OnboardingContainer from './OnboardingContainer';

const { updateUser, refreshUser, completeOnboarding, patch, navigate } = vi.hoisted(() => ({
  updateUser: vi.fn(),
  refreshUser: vi.fn(),
  completeOnboarding: vi.fn(),
  patch: vi.fn(),
  navigate: vi.fn(),
}));

vi.mock('react-router-dom', async (importOriginal) => {
  const actual = await importOriginal();
  return { ...actual, useNavigate: () => navigate };
});

vi.mock('../../hooks/useAuth', () => ({
  useAuth: () => ({
    user: { id: 42, username: 'reader', persona: 'researcher', onboarded: false },
    isAuthenticated: true,
    isLoading: false,
    updateUser,
    refreshUser,
  }),
}));

vi.mock('../../hooks/useOnboarding', () => ({
  useOnboarding: () => ({ completeOnboarding }),
}));

vi.mock('@/services/client', () => ({
  default: { patch },
}));

vi.mock('framer-motion', () => ({
  useReducedMotion: () => false,
  AnimatePresence: ({ children }) => children,
  motion: { div: ({ children, ...props }) => <div {...props}>{children}</div> },
}));

vi.mock('react-confetti', () => ({ default: () => null }));

const renderOnboarding = () => render(
  <MemoryRouter>
    <OnboardingContainer />
  </MemoryRouter>
);

describe('onboarding profile persistence', () => {
  beforeEach(() => {
    updateUser.mockReset();
    refreshUser.mockReset().mockResolvedValue({
      id: 42,
      username: 'reader',
      persona: 'researcher',
      onboarded: true,
    });
    completeOnboarding.mockReset().mockResolvedValue({});
    patch.mockReset().mockResolvedValue({});
    navigate.mockReset();
    sessionStorage.clear();
  });

  it('persists the selected persona and refreshes the complete authenticated user', async () => {
    const user = userEvent.setup();
    sessionStorage.setItem('onboardingStep', 'persona');

    renderOnboarding();

    await user.click(screen.getByRole('button', { name: /Trader/ }));
    await user.click(screen.getByRole('button', { name: 'Continue' }));

    await waitFor(() => {
      expect(patch).toHaveBeenCalledWith('/auth/profile/update/', { persona: 'trader' });
      expect(refreshUser).toHaveBeenCalledTimes(1);
      expect(screen.getByRole('heading', { name: 'All set, Trader!' })).toBeInTheDocument();
    });
    expect(updateUser).not.toHaveBeenCalled();
  });

  it('persists profile names through the writable update endpoint without clearing authentication', async () => {
    const user = userEvent.setup();
    sessionStorage.setItem('onboardingStep', 'profile');

    renderOnboarding();

    await user.type(screen.getByLabelText('First name'), 'Alex');
    await user.type(screen.getByLabelText('Last name'), 'Kamau');
    await user.click(screen.getByRole('button', { name: 'Continue' }));

    await waitFor(() => {
      expect(patch).toHaveBeenCalledWith('/auth/profile/update/', {
        first_name: 'Alex',
        last_name: 'Kamau',
      });
      expect(refreshUser).toHaveBeenCalledTimes(1);
      expect(screen.getByText('What is your primary focus?')).toBeInTheDocument();
    });
    expect(updateUser).not.toHaveBeenCalled();
  });

  it('does not clear the session when onboarding is completed and skipped', async () => {
    const user = userEvent.setup();
    sessionStorage.setItem('onboardingStep', 'tour');

    renderOnboarding();

    await user.click(screen.getByRole('button', { name: 'Skip tour' }));

    await waitFor(() => {
      expect(completeOnboarding).toHaveBeenCalledWith('researcher');
      expect(refreshUser).toHaveBeenCalledTimes(1);
    });
    expect(navigate).toHaveBeenCalledWith('/dashboard', { replace: true });
    expect(updateUser).not.toHaveBeenCalled();
  });

  it('does not navigate when the refresh fails after saving onboarding', async () => {
    const user = userEvent.setup();
    refreshUser.mockResolvedValueOnce(null);
    sessionStorage.setItem('onboardingStep', 'tour');

    renderOnboarding();
    await user.click(screen.getByRole('button', { name: 'Skip tour' }));

    expect(await screen.findByText(/Your setup was saved, but we could not confirm that onboarding is complete/)).toBeInTheDocument();
    expect(navigate).not.toHaveBeenCalled();
    expect(sessionStorage.getItem('onboardingStep')).toBe('tour');
  });

  it('does not navigate when the refreshed profile still reports onboarding incomplete', async () => {
    const user = userEvent.setup();
    refreshUser.mockResolvedValueOnce({ id: 42, username: 'reader', onboarded: false });
    sessionStorage.setItem('onboardingStep', 'tour');

    renderOnboarding();
    await user.click(screen.getByRole('button', { name: 'Skip tour' }));

    expect(await screen.findByText(/Your setup was saved, but we could not confirm that onboarding is complete/)).toBeInTheDocument();
    expect(navigate).not.toHaveBeenCalled();
  });

  it('does not leave the completion step when final verification fails', async () => {
    const user = userEvent.setup();
    refreshUser.mockResolvedValueOnce({ id: 42, username: 'reader', onboarded: false });
    sessionStorage.setItem('onboardingStep', 'tour');

    renderOnboarding();
    await user.click(screen.getByRole('button', { name: 'Go to Dashboard' }));

    expect(await screen.findByText(/Your setup was saved, but we could not confirm that onboarding is complete/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Go to Dashboard' })).toBeInTheDocument();
    expect(navigate).not.toHaveBeenCalled();
  });

  it('returns to the welcome step if the saved step is no longer valid', () => {
    sessionStorage.setItem('onboardingStep', 'removed-step');

    renderOnboarding();

    expect(screen.getByRole('heading', { name: 'Welcome, reader' })).toBeInTheDocument();
  });
});
