export function isSamsungInternet(userAgent) {
  return /SamsungBrowser\//i.test(userAgent);
}

export function createChromeIntent(url) {
  const target = new URL(url);
  const intentTarget = `${target.host}${target.pathname}${target.search}`;
  const fallbackUrl = encodeURIComponent(target.href);
  return `intent://${intentTarget}#Intent;scheme=https;package=com.android.chrome;S.browser_fallback_url=${fallbackUrl};end`;
}

export function setupInstallPrompt({
  eventTarget,
  button,
  isStandalone,
  openAlternative = null,
}) {
  let deferredPrompt = null;

  const reset = () => {
    deferredPrompt = null;
    button.hidden = true;
    button.disabled = false;
  };

  eventTarget.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    if (isStandalone()) {
      reset();
      return;
    }
    deferredPrompt = event;
    button.hidden = false;
    button.disabled = false;
  });

  button.addEventListener('click', () => {
    const promptEvent = deferredPrompt;
    if (!promptEvent || button.disabled) return;

    deferredPrompt = null;
    button.disabled = true;
    if (openAlternative) {
      try {
        openAlternative();
      } catch {
        // Stay on the current page when Android cannot resolve the Chrome intent.
      } finally {
        reset();
      }
      return;
    }

    void (async () => {
      try {
        await promptEvent.prompt();
        await promptEvent.userChoice;
      } catch {
        // Browser cancellation and prompt failures both restore the hidden idle state.
      } finally {
        button.hidden = true;
        button.disabled = false;
      }
    })();
  });

  eventTarget.addEventListener('appinstalled', reset);
}
