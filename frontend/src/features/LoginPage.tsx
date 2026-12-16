import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { BRAND_LOGO } from '../assets';
import { useAuth } from '../context/authHelpers';
import { Button, Card } from '../components/ui';
import './login.css';

type Identity = {
  initialize(config: {
    client_id: string;
    nonce: string;
    callback: (response: { credential: string }) => void;
  }): void;
  renderButton(element: HTMLElement, config: Record<string, string>): void;
};

let sdk: Promise<Identity> | undefined;
function loadGoogle() {
  return sdk ??= new Promise<Identity>((resolve, reject) => {
    const script = document.createElement('script');
    script.src = 'https://accounts.google.com/gsi/client';
    script.onload = () => {
      const google = (window as Window & { google?: { accounts: { id: Identity } } }).google;
      if (google?.accounts.id) resolve(google.accounts.id);
      else reject(new Error('Identity SDK unavailable'));
    };
    script.onerror = reject;
    document.head.appendChild(script);
  });
}

export function LoginPage() {
  const { t, i18n } = useTranslation();
  const { failure } = useAuth();
  const button = useRef<HTMLDivElement>(null);
  const [error, setError] = useState(failure);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    async function login({ credential }: { credential: string }) {
      if (signal.aborted) return;
      setBusy(true);
      try {
        const response = await fetch('/api/auth/google', {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ credential }), signal,
        });
        if (response.status === 204) return window.location.replace('/');
        setError(response.status === 403 ? 'denied' : 'unavailable');
      } catch {
        if (!signal.aborted) setError('unavailable');
      } finally {
        if (!signal.aborted) setBusy(false);
      }
    }
    async function start() {
      const google = await loadGoogle();
      if (signal.aborted) return;
      const response = await fetch('/api/auth/google', { signal });
      if (!response.ok) throw new Error('Sign-in unavailable');
      const { clientId, nonce } = await response.json();
      if (signal.aborted || !button.current) return;
      google.initialize({ client_id: clientId, nonce, callback: login });
      google.renderButton(button.current, { theme: 'outline', size: 'large', locale: i18n.language });
    }
    start().catch(() => { if (!signal.aborted) setError('unavailable'); });
    return () => controller.abort();
  }, [i18n.language]);

  return (
    <main className="access-page">
      <Card className="access-panel">
        <img src={BRAND_LOGO} width={80} height={80} alt="Opossibim" />
        <span className="access-brand">Opossibim{import.meta.env.MODE === 'staging' && ' · Staging'}</span>
        <h1>{t('auth.accessTitle')}</h1>
        <p>{t('auth.accessHint')}</p>
        <div ref={button} hidden={busy || !!error} />
        {busy && <progress />}
        {error && <>
          <p role="alert">{t(error === 'denied' ? 'auth.denied' : 'auth.unavailable')}</p>
          <Button onClick={() => window.location.reload()}>{t('auth.retryBtn')}</Button>
        </>}
      </Card>
    </main>
  );
}
