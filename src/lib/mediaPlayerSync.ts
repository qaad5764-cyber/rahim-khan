let listenerAttached = false;
let latestClaimToken = 0;

export function getLatestMediaClaimToken(): number {
  return latestClaimToken;
}

export function claimExclusiveMedia(currentEl: HTMLMediaElement): number {
  if (typeof document === 'undefined') return 0;
  if (currentEl.dataset.callMedia === 'true') return latestClaimToken;

  latestClaimToken += 1;
  const token = latestClaimToken;

  const allMedia = document.querySelectorAll<HTMLMediaElement>('audio, video');
  allMedia.forEach((el) => {
    if (el !== currentEl && el.dataset.callMedia !== 'true') {
      if (!el.paused || el.currentTime > 0) {
        if (!el.paused) el.pause();
      }
    }
  });

  return token;
}

export function pauseAllNonCallMedia(): void {
  if (typeof document === 'undefined') return;
  latestClaimToken += 1;

  const allMedia = document.querySelectorAll<HTMLMediaElement>('audio, video');
  allMedia.forEach((el) => {
    if (el.dataset.callMedia !== 'true' && !el.paused) {
      el.pause();
    }
  });
}

export function initGlobalMediaExclusiveSync(): void {
  if (listenerAttached || typeof document === 'undefined') return;
  listenerAttached = true;

  // Capture phase because HTMLMediaElement 'play' event does not bubble
  document.addEventListener(
    'play',
    (event) => {
      const target = event.target;
      if (target instanceof HTMLMediaElement && target.dataset.callMedia !== 'true') {
        claimExclusiveMedia(target);
      }
    },
    true
  );
}
