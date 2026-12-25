import { afterEach, describe, expect, it, vi } from "vitest";
import { loadOwnPricesEnabled, storeOwnPricesEnabled } from "./own-prices-store.js";

const STORAGE_KEY = "claude3pcost.ownPrices";

afterEach(() => {
  localStorage.clear();
  vi.restoreAllMocks();
});

describe("loadOwnPricesEnabled", () => {
  it("returns null for an absent key", () => {
    expect(loadOwnPricesEnabled()).toBeNull();
  });

  it("returns null for a throwing localStorage", () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("boom");
    });
    expect(loadOwnPricesEnabled()).toBeNull();
  });

  it("returns null for a malformed stored value", () => {
    localStorage.setItem(STORAGE_KEY, "not-a-boolean");
    expect(loadOwnPricesEnabled()).toBeNull();
  });

  it("round-trips true and false", () => {
    storeOwnPricesEnabled(true);
    expect(loadOwnPricesEnabled()).toBe(true);
    storeOwnPricesEnabled(false);
    expect(loadOwnPricesEnabled()).toBe(false);
  });
});

describe("storeOwnPricesEnabled", () => {
  it("swallows a quota error", () => {
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("QuotaExceededError");
    });
    expect(() => storeOwnPricesEnabled(true)).not.toThrow();
  });
});
