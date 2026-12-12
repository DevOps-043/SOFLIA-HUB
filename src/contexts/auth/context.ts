import { createContext } from 'react';
import type { AuthContextType } from './types';

export const AuthContext = createContext<AuthContextType>({
  session: null,
  user: null,
  dataUserId: null,
  loading: true,
  signOut: async () => {},
  usingSofia: false,
  sofiaContext: null,
  liaDegraded: false,
  liaStatusMessage: null,
  retryConversations: async () => false,
  recoverSofiaSession: async () => false,
  sofiaContextDegraded: false,
  sofiaStatusMessage: null,
  sofiaContextRetryable: false,
  retrySofiaContext: async () => false,
  signInWithSofia: async () => ({ success: false, user: null, session: null, error: 'Not initialized' }),
  learningSsoAvailable: false,
  signInWithLearningSso: async () => {},
  cancelLearningSso: () => {},
  ssoPending: false,
  ssoError: null,
  setCurrentOrganization: () => {},
  setCurrentTeam: () => {},
});
