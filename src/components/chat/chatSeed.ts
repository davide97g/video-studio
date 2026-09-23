// Fork: auto-sent chat seeds (the "Crea short/reel" dialog starts a run
// directly instead of filling the composer).

export interface ChatSeedLike {
  text: string;
  nonce: number;
  autoSend?: boolean;
}

/** Nonces already auto-sent. Module scope so a remounted chat panel (layout
 *  switch) that sees the same seed again does not start a second run. */
export const AUTO_SENT_SEED_NONCES = new Set<number>();

/** Whether a seed should start a run now instead of only filling the composer. */
export function shouldAutoSendSeed(
  seed: ChatSeedLike | null | undefined,
  running: boolean,
  ready: boolean,
  sent: ReadonlySet<number> = AUTO_SENT_SEED_NONCES,
): boolean {
  return Boolean(seed?.autoSend && seed.text.trim() && !running && ready && !sent.has(seed.nonce));
}
