/**
 * Production-Ready App Component
 *
 * Features:
 * - Lazy loading with Suspense for code splitting
 * - Proper route protection with tier-based access
 * - Clean layout management
 * - Analytics integration
 * - Error boundaries
 * - Optimized bundle size
 *
 * @version 2.0.0
 * @author Tickflow Capital
 */

import { Suspense, lazy, useEffect, useRef } from "react";
import { BrowserRouter as Router, Routes, Route, Navigate, useLocation, useNavigate } from "react-router-dom";
import { QueryClient, QueryClientProvider, useQueryClient } from "@tanstack/react-query";
import { ReactQueryDevtools } from "@tanstack/react-query-devtools";
import { TooltipProvider } from "@radix-ui/react-tooltip";
import { MotionConfig } from 'framer-motion';
import ConsentManager from './components/consent/ConsentManager';

// ============================================================================
// Lazy Load Components
// ============================================================================

// Layout components (eager)
import Header from "./components/Header";
import Footer from "./components/Footer";
import Breadcrumbs from "./components/Breadcrumbs";
import ErrorBoundary from "./components/ErrorBoundary";
import LoadingSpinner from '@/components/shared/LoadingSpinner';
import ProtectedRoute from "./components/auth/ProtectedRoute";
import LegalAcceptanceGate from "./components/legal/LegalAcceptanceGate";
import HomeRoute from "./components/auth/HomeRoute";

// Context providers
import { AuthSessionProvider } from "./context/AuthSessionProvider";
import { useAuth } from "./hooks/useAuth";
import { OnboardingProvider } from "./context/OnboardingContext";
import { DashboardProvider, useDashboard } from "./context/DashboardContext";

// Lazy load pages for code splitting
const LandingPage = lazy(() => import("./pages/LandingPage"));
const Signup = lazy(() => import("./pages/Signup"));
const Login = lazy(() => import("./pages/Login"));
const CheckEmail = lazy(() => import("./pages/CheckEmail"));
const VerifyEmail = lazy(() => import("./pages/VerifyEmail"));
const ResetPassword = lazy(() => import("./pages/ResetPassword"));
const ForgotPassword = lazy(() => import("./pages/ForgotPassword"));
const ResendVerification = lazy(() => import("./pages/ResendVerification"));
const WeeklyDigestUnsubscribe = lazy(() => import("./pages/WeeklyDigestUnsubscribe"));
const CancelDeletion = lazy(() => import("./pages/CancelDeletion"));
const LegalCenter = lazy(() => import("./pages/LegalCenter"));
const Onboarding = lazy(() => import("./pages/Onboarding"));
const Dashboard = lazy(() => import("./pages/Dashboard"));
const NewsAnalysis = lazy(() => import("./pages/NewsAnalysis"));
const PredictionHistory = lazy(() => import("./pages/PredictionHistory"));
const Profile = lazy(() => import("./pages/Profile"));
const Settings = lazy(() => import("./pages/Settings"));
const NotFound = lazy(() => import("./pages/NotFound"));
const Unauthorized = lazy(() => import("./pages/Unauthorized"));

// ============================================================================
// Query Client Configuration
// ============================================================================

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      refetchOnWindowFocus: false,
      retry: 1,
      staleTime: 60 * 1000,
      gcTime: 10 * 60 * 1000,
    },
    mutations: {
      // Never replay account changes, key creation or other POST/PATCH actions automatically.
      retry: false,
    },
  },
});

// ============================================================================
// Loading Fallback
// ============================================================================

const PageLoader = () => <LoadingSpinner fullScreen label="Loading page..." />;

// ============================================================================
// Theme – Always Dark Mode
// ============================================================================

function useEnforceDarkMode() {
  useEffect(() => {
    const root = document.documentElement;
    root.classList.add('dark');
    // Remove any light-mode classes if present
    root.classList.remove('light');
  }, []);
}

// ============================================================================
// Auth Route Check
// ============================================================================

const isAuthRoute = (pathname) => {
  const authRoutes = [
    '/signup',
    '/login',
    '/verify-email',
    '/check-email',
    '/reset-password',
    '/forgot-password',
    '/resend-verification',
    '/unsubscribe-weekly-digest',
    '/cancel-deletion',
    '/privacy',
    '/terms',
    '/legal',
    '/onboarding',
    '/unauthorized',
  ];

  return authRoutes.some(route =>
    pathname === route || pathname.startsWith(route + '/')
  );
};

// ============================================================================
// App Content
// ============================================================================

const AppContent = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const { setStockSymbol } = useDashboard();
  const previousUserIdRef = useRef(user?.id ?? null);

  useEffect(() => {
    const publicTitles = {
      '/': 'TickFlow Intelligence | Stock Research Workspace',
      '/privacy': 'Privacy Policy | TickFlow Intelligence',
      '/terms': 'Terms of Service | TickFlow Intelligence',
      '/legal': 'Legal Centre | TickFlow Intelligence',
      '/legal/terms': 'Terms of Service | TickFlow Intelligence',
      '/legal/privacy': 'Privacy Policy | TickFlow Intelligence',
      '/legal/financial-disclaimer': 'Financial Disclaimer | TickFlow Intelligence',
      '/legal/risk-disclosure': 'Risk Disclosure | TickFlow Intelligence',
      '/legal/cookies': 'Cookie Policy | TickFlow Intelligence',
      '/legal/data-processing': 'Data Processing Information | TickFlow Intelligence',
      '/legal/market-data': 'Market Data Disclaimer | TickFlow Intelligence',
      '/legal/methodology': 'Research Methodology | TickFlow Intelligence',
      '/legal/ai-disclosure': 'AI Disclosure | TickFlow Intelligence',
      '/legal/performance-disclosure': 'Performance Disclosure | TickFlow Intelligence',
      '/legal/attribution': 'Third-Party Attribution | TickFlow Intelligence',
      '/legal/api-terms': 'API Terms | TickFlow Intelligence',
      '/legal/subscription-terms': 'Subscription Terms | TickFlow Intelligence',
      '/legal/refunds': 'Refund and Cancellation Policy | TickFlow Intelligence',
      '/legal/acceptable-use': 'Acceptable Use Policy | TickFlow Intelligence',
      '/legal/account-termination': 'Account Suspension and Termination | TickFlow Intelligence',
      '/legal/intellectual-property': 'Intellectual Property Notice | TickFlow Intelligence',
      '/legal/contact': 'Contact and Legal Notices | TickFlow Intelligence',
      '/login': 'Sign in | TickFlow Intelligence',
      '/signup': 'Create account | TickFlow Intelligence',
      '/forgot-password': 'Reset your password | TickFlow Intelligence',
      '/verify-email': 'Verify your email | TickFlow Intelligence',
      '/dashboard': 'Dashboard | TickFlow Intelligence',
      '/news-analysis': 'News Analysis | TickFlow Intelligence',
      '/prediction-history': 'Prediction History | TickFlow Intelligence',
      '/profile': 'Your Profile | TickFlow Intelligence',
      '/settings': 'Settings | TickFlow Intelligence',
    };
    const isIndexable = location.pathname === '/';

    document.title = location.pathname.startsWith('/dashboard/')
      ? `Dashboard | TickFlow Intelligence`
      : (publicTitles[location.pathname] || 'TickFlow Intelligence | Workspace');

    let robots = document.querySelector('meta[name="robots"]');
    if (!robots) {
      robots = document.createElement('meta');
      robots.name = 'robots';
      document.head.appendChild(robots);
    }
    robots.content = isIndexable ? 'index,follow' : 'noindex,nofollow';

    let canonical = document.querySelector('link[rel="canonical"]');
    if (isIndexable) {
      if (!canonical) {
        canonical = document.createElement('link');
        canonical.rel = 'canonical';
        document.head.appendChild(canonical);
      }
      canonical.href = `${window.location.origin}${location.pathname}`;
    } else {
      canonical?.remove();
    }
  }, [location.pathname]);

  useEffect(() => {
    const currentUserId = user?.id ?? null;
    if (previousUserIdRef.current && previousUserIdRef.current !== currentUserId) {
      // Clear user-scoped query data when an account signs out or changes.
      queryClient.clear();
      setStockSymbol(null);
    }
    previousUserIdRef.current = currentUserId;
  }, [user?.id, queryClient, setStockSymbol]);

  const handleSymbolSelect = (symbol) => {
    if (!symbol) {
      setStockSymbol(null);
      navigate('/dashboard');
      return;
    }

    const normalizedSymbol = symbol.trim().toUpperCase();
    setStockSymbol(normalizedSymbol);
    navigate(`/dashboard/${encodeURIComponent(normalizedSymbol)}`);
  };

  // Auth routes (no header/footer)
  if (isAuthRoute(location.pathname)) {
    return (
      <div className="min-h-screen flex flex-col bg-black">
        <Suspense fallback={<PageLoader />}>
          <main className={location.pathname.startsWith('/legal') ? "flex-grow px-4 py-8" : "flex-grow flex items-center justify-center px-4"}>
            <ErrorBoundary resetKeys={[location.pathname]}>
              <Routes>
                <Route path="/signup" element={<Signup />} />
                <Route path="/login" element={<Login />} />
                <Route path="/check-email" element={<CheckEmail />} />
                <Route path="/verify-email" element={<VerifyEmail />} />
                <Route path="/reset-password" element={<ResetPassword />} />
                <Route path="/forgot-password" element={<ForgotPassword />} />
                <Route path="/resend-verification" element={<ResendVerification />} />
                <Route path="/unsubscribe-weekly-digest" element={<WeeklyDigestUnsubscribe />} />
                <Route path="/cancel-deletion" element={<CancelDeletion />} />
                <Route path="/legal" element={<LegalCenter />} />
                <Route path="/legal/:slug" element={<LegalCenter />} />
                <Route path="/privacy" element={<Navigate to="/legal/privacy" replace />} />
                <Route path="/terms" element={<Navigate to="/legal/terms" replace />} />
                <Route path="/unauthorized" element={<Unauthorized />} />
                <Route
                  path="/onboarding"
                  element={
                    <ProtectedRoute requireVerified={false}>
                      <Onboarding />
                    </ProtectedRoute>
                  }
                />
                <Route path="*" element={<NotFound />} />
              </Routes>
            </ErrorBoundary>
          </main>
        </Suspense>
        {location.pathname.startsWith('/legal') && <Footer />}
      </div>
    );
  }

  // Landing page
  if (location.pathname === '/') {
    return (
      <div className="min-h-screen flex flex-col bg-black">
        <ErrorBoundary resetKeys={[location.pathname]}>
          <Suspense fallback={<PageLoader />}>
            <Routes>
              <Route path="/" element={<HomeRoute><LandingPage /></HomeRoute>} />
            </Routes>
          </Suspense>
        </ErrorBoundary>
      </div>
    );
  }

  // Protected routes (full layout)
  return (
    <div className="min-h-screen flex flex-col bg-black">
      <Header onSymbolSelect={handleSymbolSelect} />
      <main
        className="flex-grow max-w-[1450px] w-full mx-auto px-5 md:px-8"
        style={{
          paddingTop: '1rem',
          paddingBottom: '2rem',
        }}
      >
        <Breadcrumbs />
        <ErrorBoundary resetKeys={[location.pathname]}>
          <Suspense fallback={<PageLoader />}>
            <Routes>
              {/* Free tier routes */}
              <Route
                path="/dashboard"
                element={
                  <ProtectedRoute requiredTiers={['free', 'pro', 'enterprise']}>
                    <Dashboard />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/dashboard/:symbol"
                element={
                  <ProtectedRoute requiredTiers={['free', 'pro', 'enterprise']}>
                    <Dashboard />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/news-analysis"
                element={
                  <ProtectedRoute requiredTiers={['free', 'pro', 'enterprise']}>
                    <NewsAnalysis />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/prediction-history"
                element={
                  <ProtectedRoute requiredTiers={['free', 'pro', 'enterprise']}>
                    <PredictionHistory />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/profile"
                element={
                  <ProtectedRoute requiredTiers={['free', 'pro', 'enterprise']}>
                    <Profile />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/settings"
                element={
                  <ProtectedRoute requiredTiers={['free', 'pro', 'enterprise']}>
                    <Settings />
                  </ProtectedRoute>
                }
              />

              {/* Pro+ tier routes */}
              <Route
                path="/advanced-analytics"
                element={
                  <ProtectedRoute requiredTiers={['pro', 'enterprise']}>
                    <NewsAnalysis />
                  </ProtectedRoute>
                }
              />

              {/* Enterprise tier routes */}
              <Route
                path="/admin"
                element={
                  <ProtectedRoute requiredTiers={['enterprise']}>
                    <Settings />
                  </ProtectedRoute>
                }
              />

              {/* 404 Not Found */}
              <Route path="*" element={<NotFound />} />
            </Routes>
          </Suspense>
        </ErrorBoundary>
      </main>
      <Footer />
    </div>
  );
};

// ============================================================================
// Main App
// ============================================================================

const App = () => {
  useEnforceDarkMode();

  return (
    <MotionConfig reducedMotion="user">
      <QueryClientProvider client={queryClient}>
      <TooltipProvider delayDuration={200}>
        <Router>
          <AuthSessionProvider>
            <OnboardingProvider>
              <DashboardProvider>
                <AppContent />
                {/* Mounted for every route: the gate must appear on the main app layout too. */}
                <LegalAcceptanceGate />
                <ConsentManager />
              </DashboardProvider>
            </OnboardingProvider>
          </AuthSessionProvider>
        </Router>
        {import.meta.env.DEV && <ReactQueryDevtools initialIsOpen={false} />}
      </TooltipProvider>
      </QueryClientProvider>
    </MotionConfig>
  );
};

export default App;
