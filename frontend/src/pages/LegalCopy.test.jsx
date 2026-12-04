import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import Privacy from './Privacy';
import Terms from './Terms';

describe('hosted app legal pages', () => {
  it('renders the privacy draft with its scope, data categories and unverified contact position', () => {
    render(<MemoryRouter><Privacy /></MemoryRouter>);
    expect(screen.getByRole('heading', { name: 'Privacy Policy' })).toBeInTheDocument();
    expect(screen.getByText(/Draft for review\. Not yet effective\./i)).toBeInTheDocument();
    expect(screen.getByText(/intelligence\.tickflowcapital\.com/i)).toBeInTheDocument();
    expect(screen.getByText(/password hash and email-verification status/i)).toBeInTheDocument();
    expect(screen.getByText(/A monitored privacy-request email address.*must be verified/i)).toBeInTheDocument();
    expect(screen.queryByText(/privacy@tickflow\.com/i)).not.toBeInTheDocument();
  });

  it('keeps analytics consent controls available from the privacy page', () => {
    const dispatchSpy = vi.spyOn(window, 'dispatchEvent');
    render(<MemoryRouter><Privacy /></MemoryRouter>);
    fireEvent.click(screen.getByRole('button', { name: /manage privacy preferences/i }));
    expect(dispatchSpy).toHaveBeenCalledWith(expect.objectContaining({
      type: 'tickflow:open-consent-settings',
    }));
    dispatchSpy.mockRestore();
  });

  it('explains the hosted service and separates it from the MIT-licensed repository', () => {
    render(<MemoryRouter><Terms /></MemoryRouter>);
    expect(screen.getByRole('heading', { name: 'Terms of Service' })).toBeInTheDocument();
    expect(screen.getByText(/Draft for review\. Not yet effective\./i)).toBeInTheDocument();
    expect(screen.getByText(/recommendation-style labels/i)).toBeInTheDocument();
    expect(screen.getByText(/The public TickFlow Intelligence source repository is published under a separate MIT licence/i)).toBeInTheDocument();
    expect(screen.getByText(/Ownership review required/i)).toBeInTheDocument();
    expect(screen.queryByText(/Tickflow Capital Limited is not a licensed investment adviser/i)).not.toBeInTheDocument();
  });
});
