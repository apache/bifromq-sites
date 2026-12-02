import React, { useId, useRef, useState } from 'react';
import useBaseUrl from '@docusaurus/useBaseUrl';

import styles from './styles.module.css';

const kapaPrivacyUrl = 'https://www.kapa.ai/content/privacy-policy';
const captchaProviders = {
  hcaptcha: {
    name: 'hCaptcha',
    privacyUrl: 'https://www.hcaptcha.com/privacy',
    termsUrl: 'https://www.hcaptcha.com/terms',
  },
  recaptcha: {
    name: 'Google reCAPTCHA',
    privacyUrl: 'https://policies.google.com/privacy',
    termsUrl: 'https://policies.google.com/terms',
  },
};
type CaptchaProvider = keyof typeof captchaProviders;

const widgetAttributes = {
  'data-website-id': 'feff1c82-fc3f-4d3b-81e2-28098fbbf89b',
  'data-project-name': 'Apache BifroMQ',
  'data-project-color': '#3853da',
  'data-consent-required': 'true',
  'data-user-analytics-cookie-enabled': 'false',
  'data-user-analytics-fingerprint-enabled': 'false',
  'data-conversation-history-enabled': 'false',
  'data-launcher-button-hidden': 'true',
  'data-render-on-load': 'false',
};

type KapaWidget = {
  open: () => void;
  render: (options: { onRender: () => void }) => void;
  unmount: () => void;
};

declare global {
  interface Window {
    Kapa?: KapaWidget;
  }
}

let widgetReady: Promise<KapaWidget> | undefined;

function loadWidget(captcha: CaptchaProvider): Promise<KapaWidget> {
  if (widgetReady) return widgetReady;

  widgetReady = new Promise<KapaWidget>((resolve, reject) => {
    const { name, privacyUrl, termsUrl } = captchaProviders[captcha];
    const script = document.createElement('script');
    script.src = 'https://widget.kapa.ai/kapa-widget.bundle.js';
    script.async = true;
    script.setAttribute('data-bot-protection-mechanism', captcha);
    script.setAttribute(
      'data-consent-screen-disclaimer',
      `Questions you submit are sent to Kapa. See [Kapa’s Privacy Policy](${kapaPrivacyUrl}), [${name}’s Privacy Policy](${privacyUrl}), and [${name}’s Terms of Service](${termsUrl}).`,
    );
    for (const [name, value] of Object.entries(widgetAttributes)) {
      script.setAttribute(name, value);
    }

    function fail() {
      window.clearTimeout(timeout);
      script.onload = null;
      script.onerror = null;
      script.remove();
      window.Kapa?.unmount();
      delete window.Kapa;
      reject(new Error('Unable to load the Kapa widget.'));
    }

    const timeout = window.setTimeout(fail, 15_000);
    script.onerror = fail;
    script.onload = () => {
      const widget = window.Kapa;
      if (!widget) {
        fail();
        return;
      }
      widget.render({
        onRender: () => {
          window.clearTimeout(timeout);
          resolve(widget);
        },
      });
    };
    document.head.append(script);
  }).catch((error: unknown) => {
    widgetReady = undefined;
    throw error;
  });
  return widgetReady;
}

export default function AskAi() {
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const descriptionId = useId();
  const iconUrl = useBaseUrl('/img/favicon.ico');
  const [captcha, setCaptcha] = useState<CaptchaProvider>('hcaptcha');
  const [hasConsent, setHasConsent] = useState(false);
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);
  const { name, privacyUrl, termsUrl } = captchaProviders[captcha];

  function showDialog() {
    // hCaptcha rejects loopback hostnames. Kapa supports localhost with reCAPTCHA.
    const loopback = ['localhost', '127.0.0.1', '[::1]'].includes(window.location.hostname);
    setCaptcha(loopback ? 'recaptcha' : 'hcaptcha');
    setHasConsent(Boolean(window.Kapa));
    setFailed(false);
    dialog.current?.showModal();
  }

  async function openWidget() {
    setLoading(true);
    setFailed(false);
    try {
      const widget = await loadWidget(captcha);
      dialog.current?.close();
      widget.open();
    } catch {
      setFailed(true);
    } finally {
      setLoading(false);
    }
  }

  function withdrawConsent() {
    document.cookie = 'kapa_consent=; Max-Age=0; Path=/';
    window.location.reload();
  }

  return (
    <>
      <button
        type="button"
        className={styles.launcher}
        onClick={showDialog}
        aria-label="Ask AI"
        aria-haspopup="dialog">
        <img src={iconUrl} width={28} height={28} alt="" />
        <span>Ask</span>
      </button>
      <dialog
        ref={dialog}
        className={styles.dialog}
        aria-labelledby={titleId}
        aria-describedby={descriptionId}
        onCancel={(event) => {
          if (loading) event.preventDefault();
        }}>
        <h2 id={titleId}>Ask AI</h2>
        <p id={descriptionId}>
          Ask about Apache BifroMQ. Continuing loads Kapa with {name} for bot protection.
          Questions you submit are sent to Kapa.
        </p>
        <p className={styles.links}>
          <a href={kapaPrivacyUrl} target="_blank" rel="noopener noreferrer">Kapa privacy policy</a>
          <a href={privacyUrl} target="_blank" rel="noopener noreferrer">{name} privacy policy</a>
          <a href={termsUrl} target="_blank" rel="noopener noreferrer">{name} terms</a>
        </p>
        {failed && <p role="alert">Ask AI couldn’t load. Please try again.</p>}
        <form method="dialog" className={styles.actions}>
          <button className="button button--secondary" type="submit" disabled={loading}>
            Cancel
          </button>
          {hasConsent && (
            <button className="button button--secondary" type="button" onClick={withdrawConsent} disabled={loading}>
              Withdraw consent
            </button>
          )}
          <button className="button button--primary" type="button" onClick={openWidget} disabled={loading}>
            {loading ? 'Loading Ask AI…' : hasConsent ? 'Open Ask AI' : 'Allow and open'}
          </button>
        </form>
      </dialog>
    </>
  );
}
