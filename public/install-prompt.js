export function setupInstallPrompt({ eventTarget, button, isStandalone }) {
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
