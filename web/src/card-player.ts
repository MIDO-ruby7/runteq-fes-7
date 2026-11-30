type Handle = { stop: () => void };

let active: { key: string; handle: Handle } | null = null;

/** Keep at most one list-card YouTube player mounted. */
export function claimCardPlayer(key: string, handle: Handle) {
  if (active && active.key !== key) active.handle.stop();
  active = { key, handle };
}

export function releaseCardPlayer(key: string) {
  if (active?.key === key) active = null;
}
