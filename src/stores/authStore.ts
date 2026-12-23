import { useSyncExternalStore } from 'react';
import { createStore } from './createStore';
import {
  getSupabaseClient,
  isSupabaseConfigured,
  setLocalSupabaseConfig,
} from '../services/supabase/supabaseClient';

export interface AuthStoreState {
  email: string | null;
  userId: string | null;
  isAdmin: boolean;
  isConfigured: boolean;
  isLoading: boolean;
  isAuthModalOpen: boolean;
  error: string | null;

  initialize: () => Promise<void>;
  signIn: (email: string, password: string) => Promise<boolean>;
  signOut: () => Promise<void>;
  openAuthModal: () => void;
  closeAuthModal: () => void;
  clearError: () => void;
  configureSupabase: (url: string, anonKey: string) => Promise<void>;
}

let authSubscriptionCleanup: (() => void) | null = null;

export const authStore = createStore<AuthStoreState>({
  email: null,
  userId: null,
  isAdmin: false,
  isConfigured: isSupabaseConfigured(),
  isLoading: false,
  isAuthModalOpen: false,
  error: null,

  initialize: async () => {
    const configured = isSupabaseConfigured();
    const client = getSupabaseClient();

    if (!configured || !client) {
      authStore.setState({
        isConfigured: false,
        email: null,
        userId: null,
        isAdmin: false,
      });
      return;
    }

    authStore.setState({ isConfigured: true, isLoading: true });
    try {
      const { data } = await client.auth.getSession();
      const session = data.session;
      authStore.setState({
        email: session?.user?.email || null,
        userId: session?.user?.id || null,
        isAdmin: Boolean(session?.user),
        isLoading: false,
      });

      if (authSubscriptionCleanup) {
        authSubscriptionCleanup();
      }
      const { data: listener } = client.auth.onAuthStateChange((_event, nextSession) => {
        authStore.setState({
          email: nextSession?.user?.email || null,
          userId: nextSession?.user?.id || null,
          isAdmin: Boolean(nextSession?.user),
        });
      });
      authSubscriptionCleanup = () => listener.subscription.unsubscribe();
    } catch {
      authStore.setState({ isLoading: false });
    }
  },

  signIn: async (email: string, password: string) => {
    const client = getSupabaseClient();
    if (!client) {
      authStore.setState({
        error: 'Supabase URL과 Anon Key를 먼저 연결해 주세요.',
      });
      return false;
    }

    authStore.setState({ isLoading: true, error: null });
    try {
      const { data, error } = await client.auth.signInWithPassword({
        email: email.trim(),
        password,
      });

      if (error || !data.user) {
        authStore.setState({
          isLoading: false,
          error: error?.message || '이메일 또는 비밀번호가 올바르지 않습니다.',
        });
        return false;
      }

      authStore.setState({
        email: data.user.email || null,
        userId: data.user.id,
        isAdmin: true,
        isLoading: false,
        isAuthModalOpen: false,
        error: null,
      });
      return true;
    } catch (err) {
      authStore.setState({
        isLoading: false,
        error: err instanceof Error ? err.message : '로그인 중 오류가 발생했습니다.',
      });
      return false;
    }
  },

  signOut: async () => {
    const client = getSupabaseClient();
    if (client) {
      await client.auth.signOut();
    }
    authStore.setState({
      email: null,
      userId: null,
      isAdmin: false,
      error: null,
    });
  },

  openAuthModal: () => {
    authStore.setState({ isAuthModalOpen: true, error: null });
  },

  closeAuthModal: () => {
    authStore.setState({ isAuthModalOpen: false, error: null });
  },

  clearError: () => {
    authStore.setState({ error: null });
  },

  configureSupabase: async (url: string, anonKey: string) => {
    setLocalSupabaseConfig(url, anonKey);
    await authStore.getState().initialize();
  },
});

export function useAuthStore<T>(selector: (state: AuthStoreState) => T): T {
  return useSyncExternalStore(
    authStore.subscribe,
    () => selector(authStore.getState()),
    () => selector(authStore.getState())
  );
}
