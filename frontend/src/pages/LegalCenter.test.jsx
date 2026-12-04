import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import LegalCenter from './LegalCenter';

const renderAt = (path) => render(
  <MemoryRouter initialEntries={[path]}>
    <Routes>
      <Route path="/legal" element={<LegalCenter />} />
      <Route path="/legal/:slug" element={<LegalCenter />} />
      <Route path="*" element={<p>Redirected</p>} />
    </Routes>
  </MemoryRouter>
);

describe('public legal centre', () => {
  it('lists all 18 required public legal pages and marks them as drafts', () => {
    renderAt('/legal');

    expect(screen.getByRole('heading', { name: 'Legal Centre' })).toBeInTheDocument();
    expect(screen.getByText(/Draft for review\. Not yet effective\./i)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /^Terms of Service/ })).toHaveAttribute('href', '/legal/terms');
    expect(screen.getByRole('link', { name: /^Privacy Policy/ })).toHaveAttribute('href', '/legal/privacy');
    expect(screen.getByRole('link', { name: /^API Terms of Use/ })).toHaveAttribute('href', '/legal/api-terms');
    expect(screen.getByRole('link', { name: /^Contact and Legal Notices/ })).toHaveAttribute('href', '/legal/contact');
    expect(screen.getAllByText(/Draft · Not effective/i)).toHaveLength(18);
  });

  it('renders substantive market-data disclosure and draft status', () => {
    renderAt('/legal/market-data');

    expect(screen.getByRole('heading', { name: 'Market Data Disclaimer' })).toBeInTheDocument();
    expect(screen.getByText(/Provider-by-provider commercial display/i)).toBeInTheDocument();
    expect(screen.getByText(/Draft for review\. Not yet effective\./i)).toBeInTheDocument();
  });

  it('renders AI disclosure without claiming confidence is a calibrated probability', () => {
    renderAt('/legal/ai-disclosure');

    expect(screen.getByRole('heading', { name: 'AI and Automated Analysis Disclosure' })).toBeInTheDocument();
    expect(screen.getByText(/not automatically the probability of a correct forecast/i)).toBeInTheDocument();
    expect(screen.getByText(/ProsusAI\/finbert/i)).toBeInTheDocument();
  });

  it('renders the subscription distinction without inventing paid billing terms', () => {
    renderAt('/legal/subscription-terms');

    expect(screen.getByRole('heading', { name: 'Subscription and Billing Terms' })).toBeInTheDocument();
    expect(screen.getByText(/does not, by itself, establish paid billing/i)).toBeInTheDocument();
    expect(screen.getByText(/No prices, billing cycles/i)).toBeInTheDocument();
  });


  it('renders the exact server-pinned canonical Terms version and content', () => {
    renderAt('/legal/terms');

    expect(screen.getByText(/Version 2026-12-02/)).toBeInTheDocument();
    expect(screen.getByText(/Ownership review required/i)).toBeInTheDocument();
    expect(screen.getByText(/The public TickFlow Intelligence source repository is published under a separate MIT licence/i)).toBeInTheDocument();
  });

  it('renders the exact server-pinned canonical Privacy version and product scope', () => {
    renderAt('/legal/privacy');

    expect(screen.getByText(/Version 2026-12-02/)).toBeInTheDocument();
    expect(screen.getByText(/intelligence\.tickflowcapital\.com/i)).toBeInTheDocument();
    expect(screen.getByText(/Brevo is used for transactional email/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Manage privacy preferences/i })).toBeInTheDocument();
  });

  it('redirects unknown legal slugs to the legal index', () => {
    renderAt('/legal/not-a-real-policy');
    expect(screen.getByRole('heading', { name: 'Legal Centre' })).toBeInTheDocument();
  });
});
