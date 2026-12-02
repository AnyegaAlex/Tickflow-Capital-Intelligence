import PropTypes from 'prop-types';
import { createContext, useState, useContext, useEffect, useRef } from 'react';
import { useAuth } from '@/hooks/useAuth';
import { useLocalStorage } from '@/hooks/useLocalStorage';
import apiClient from '@/services/client';

export const OnboardingContext = createContext();

export const OnboardingProvider = ({ children }) => {
  const { user } = useAuth();
  const [isComplete, setIsComplete] = useLocalStorage('onboardingComplete', false);
  const setIsCompleteRef = useRef(setIsComplete);
  setIsCompleteRef.current = setIsComplete;
  const [step, setStep] = useState('welcome');
  const [persona, setPersona] = useState(null);

  // Sync with backend when user loads
  useEffect(() => {
    if (user) {
      setIsCompleteRef.current(user.onboarded || false);
      setPersona(user.persona || null);
    }
  }, [user]);

  const completeOnboarding = async (selectedPersona = null) => {
    console.log('[OnboardingContext] Starting onboarding...', selectedPersona);
    
    try {
      const payload = { onboarded: true };
      if (selectedPersona) {
        payload.persona = selectedPersona;
        setPersona(selectedPersona);
      }
      
      console.log('[OnboardingContext] Saving profile...', payload);
      
      // Direct API call to update profile
      await apiClient.patch('/auth/profile/update/', payload);
      
      // Completion state is derived from the refreshed authenticated profile.
      // Do not mark onboarding complete from the PATCH response alone.
      
    } catch (error) {
      console.error('[OnboardingContext] Failed to complete onboarding:', error);
      throw error;
    }
  };

  const skipOnboarding = async () => {
    await completeOnboarding();
  };

  const value = {
    isComplete,
    step,
    setStep,
    persona,
    setPersona,
    completeOnboarding,
    skipOnboarding,
  };

  return (
    <OnboardingContext.Provider value={value}>
      {children}
    </OnboardingContext.Provider>
  );
};

OnboardingProvider.propTypes = {
  children: PropTypes.node.isRequired,
};

export const useOnboarding = () => {
  const context = useContext(OnboardingContext);
  if (!context) {
    throw new Error('useOnboarding must be used within an OnboardingProvider');
  }
  return context;
};