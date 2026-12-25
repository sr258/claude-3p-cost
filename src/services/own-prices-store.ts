/**
 * `localStorage` persistence of US-4.1's own-prices on/off switch (S16d D6).
 * Its own key, `claude3pcost.ownPrices` — one key per preference is the
 * existing convention (`claude3pcost.locale`, `.roots`, `.prices`); a shared
 * settings blob would need a schema version the moment S17 adds the budget.
 *
 * `locale-store.ts`'s defensive shape: a throwing `localStorage`, an absent
 * key or a non-boolean value all degrade to `null` ("never stored"), never
 * to an exception (NFR-3).
 */
const STORAGE_KEY = "claude3pcost.ownPrices";

/** `null` means the key was never written — D7's caller then derives it. */
export function loadOwnPricesEnabled(): boolean | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw === "true") {
      return true;
    }
    if (raw === "false") {
      return false;
    }
    return null;
  } catch {
    return null;
  }
}

/** Stores `enabled`. Swallows write failures (private mode, quota). */
export function storeOwnPricesEnabled(enabled: boolean): void {
  try {
    localStorage.setItem(STORAGE_KEY, String(enabled));
  } catch {
    // Ignore: private mode, quota exceeded, or storage disabled.
  }
}
