import { Navigate } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import LoadingSpinner from '@/components/shared/LoadingSpinner';
import OnboardingContainer from '../components/onboarding/OnboardingContainer';

const Onboarding = () => {
  const { user, isLoading } = useAuth();

  // Show loading spinner while user is being fetched
  if (isLoading) {
    return <LoadingSpinner fullScreen label="Loading profile..." />;
  }

  if (!user) return <Navigate to="/login" />;

  return (
    <div className="min-h-screen bg-black">
      <OnboardingContainer />
    </div>
  );
};

export default Onboarding;