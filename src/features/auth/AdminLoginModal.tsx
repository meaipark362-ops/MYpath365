import React, { useState, useEffect } from 'react';
import { authStore, useAuthStore } from '../../stores/authStore';
import { getSupabaseConfig } from '../../services/supabase/supabaseClient';
import styles from './AdminLoginModal.module.css';

export const AdminLoginModal: React.FC = () => {
  const isOpen = useAuthStore((s) => s.isAuthModalOpen);
  const isAdmin = useAuthStore((s) => s.isAdmin);
  const userEmail = useAuthStore((s) => s.email);
  const isConfigured = useAuthStore((s) => s.isConfigured);
  const isLoading = useAuthStore((s) => s.isLoading);
  const error = useAuthStore((s) => s.error);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showConfig, setShowConfig] = useState(!isConfigured);
  const [supabaseUrl, setSupabaseUrl] = useState('');
  const [supabaseKey, setSupabaseKey] = useState('');
  const [configSavedNotice, setConfigSavedNotice] = useState(false);

  useEffect(() => {
    if (isOpen) {
      const cfg = getSupabaseConfig();
      setSupabaseUrl(cfg.url);
      setSupabaseKey(cfg.anonKey);
      setShowConfig(!isConfigured);
      setConfigSavedNotice(false);
    }
  }, [isOpen, isConfigured]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) {
        authStore.getState().closeAuthModal();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen]);

  if (!isOpen) return null;

  const handleSaveConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    await authStore.getState().configureSupabase(supabaseUrl, supabaseKey);
    setConfigSavedNotice(true);
    if (supabaseUrl.trim() && supabaseKey.trim()) {
      setShowConfig(false);
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    const ok = await authStore.getState().signIn(email, password);
    if (ok) {
      setPassword('');
    }
  };

  const handleLogout = async () => {
    await authStore.getState().signOut();
    authStore.getState().closeAuthModal();
  };

  return (
    <div
      className={styles.overlay}
      onClick={() => authStore.getState().closeAuthModal()}
      role="presentation"
    >
      <div
        className={styles.modal}
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label="관리자 인증"
      >
        <div className={styles.header}>
          <div>
            <div className={styles.eyebrow}>MYPATH365 ADMIN</div>
            <h2 className={styles.title}>
              {isAdmin ? '편집 모드 활성화됨' : '관리자 로그인'}
            </h2>
          </div>
          <button
            type="button"
            className={styles.closeBtn}
            onClick={() => authStore.getState().closeAuthModal()}
            aria-label="닫기"
          >
            ✕
          </button>
        </div>

        {isAdmin ? (
          <div className={styles.body}>
            <div className={styles.statusBox}>
              <div className={styles.statusLabel}>인증된 계정</div>
              <div className={styles.statusEmail}>{userEmail}</div>
              <p className={styles.statusDesc}>
                이제 모든 문서 페이지 상단의 <strong>편집</strong> 버튼을 눌러 Notion처럼 바로 수정하고 Supabase에 실시간 저장할 수 있습니다.
              </p>
            </div>
            <div className={styles.actions}>
              <button
                type="button"
                className={styles.secondaryBtn}
                onClick={() => authStore.getState().closeAuthModal()}
              >
                계속 편집하기
              </button>
              <button
                type="button"
                className={styles.dangerBtn}
                onClick={handleLogout}
              >
                로그아웃
              </button>
            </div>
          </div>
        ) : (
          <div className={styles.body}>
            {showConfig ? (
              <form className={styles.form} onSubmit={handleSaveConfig}>
                <p className={styles.helpText}>
                  Supabase 프로젝트의 <strong>Project URL</strong>과 <strong>anon public key</strong>를 입력해 연결하세요. (`.env`에 설정하면 모든 방문자에게도 자동 적용됩니다.)
                </p>
                <label className={styles.field}>
                  <span className={styles.label}>Supabase Project URL</span>
                  <input
                    type="url"
                    className={styles.input}
                    placeholder="https://xxxxx.supabase.co"
                    value={supabaseUrl}
                    onChange={(e) => setSupabaseUrl(e.target.value)}
                    required
                  />
                </label>
                <label className={styles.field}>
                  <span className={styles.label}>Supabase Anon Key</span>
                  <input
                    type="password"
                    className={styles.input}
                    placeholder="eyJhbGciOi..."
                    value={supabaseKey}
                    onChange={(e) => setSupabaseKey(e.target.value)}
                    required
                  />
                </label>
                <div className={styles.actions}>
                  {isConfigured && (
                    <button
                      type="button"
                      className={styles.secondaryBtn}
                      onClick={() => setShowConfig(false)}
                    >
                      로그인으로 돌아가기
                    </button>
                  )}
                  <button type="submit" className={styles.primaryBtn}>
                    Supabase 연결 저장
                  </button>
                </div>
              </form>
            ) : (
              <form className={styles.form} onSubmit={handleLogin}>
                {configSavedNotice && (
                  <div className={styles.noticeBox}>
                    Supabase 연결이 저장되었습니다. 관리자 계정으로 로그인하세요.
                  </div>
                )}
                {error && <div className={styles.errorBox}>{error}</div>}
                <label className={styles.field}>
                  <span className={styles.label}>이메일</span>
                  <input
                    type="email"
                    className={styles.input}
                    placeholder="admin@example.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    autoComplete="email"
                    required
                  />
                </label>
                <label className={styles.field}>
                  <span className={styles.label}>비밀번호</span>
                  <input
                    type="password"
                    className={styles.input}
                    placeholder="비밀번호 입력"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    autoComplete="current-password"
                    required
                  />
                </label>
                <div className={styles.footerRow}>
                  <button
                    type="button"
                    className={styles.textLink}
                    onClick={() => setShowConfig(true)}
                  >
                    Supabase 연결 설정
                  </button>
                  <button
                    type="submit"
                    className={styles.primaryBtn}
                    disabled={isLoading}
                  >
                    {isLoading ? '로그인 중...' : '로그인'}
                  </button>
                </div>
              </form>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
