/**
 * Lightweight haptic feedback wrapper using the standard Vibration API
 * (supported in Android WebView & Chrome without extra native Gradle plugins).
 */
export function triggerHaptic(kind: 'tap' | 'boost' | 'nos' | 'stage' | 'finish'): void {
  if (typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') {
    return;
  }
  try {
    if (kind === 'tap') {
      navigator.vibrate(10);
    } else if (kind === 'boost' || kind === 'stage') {
      navigator.vibrate(35);
    } else if (kind === 'nos') {
      navigator.vibrate([40, 25, 65]);
    } else if (kind === 'finish') {
      navigator.vibrate([50, 40, 50, 40, 90]);
    }
  } catch {
    // Silently ignore if blocked by browser policy
  }
}
