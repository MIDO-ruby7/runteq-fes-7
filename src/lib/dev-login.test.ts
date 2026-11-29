import { afterEach, describe, expect, it } from "vitest";
import { getAdminLogins, isDevLoginEnabled, isPhasePreviewEnabled, shouldSeedOnEmpty } from "./config";

const previous = {
  DEV_LOGIN: process.env.DEV_LOGIN,
  NODE_ENV: process.env.NODE_ENV,
  SEED_ON_EMPTY: process.env.SEED_ON_EMPTY,
  ADMIN_GITHUB_LOGINS: process.env.ADMIN_GITHUB_LOGINS,
  ENABLE_PHASE_PREVIEW: process.env.ENABLE_PHASE_PREVIEW,
};

afterEach(() => {
  if (previous.DEV_LOGIN === undefined) delete process.env.DEV_LOGIN;
  else process.env.DEV_LOGIN = previous.DEV_LOGIN;
  if (previous.NODE_ENV === undefined) delete process.env.NODE_ENV;
  else process.env.NODE_ENV = previous.NODE_ENV;
  if (previous.SEED_ON_EMPTY === undefined) delete process.env.SEED_ON_EMPTY;
  else process.env.SEED_ON_EMPTY = previous.SEED_ON_EMPTY;
  if (previous.ADMIN_GITHUB_LOGINS === undefined) delete process.env.ADMIN_GITHUB_LOGINS;
  else process.env.ADMIN_GITHUB_LOGINS = previous.ADMIN_GITHUB_LOGINS;
  if (previous.ENABLE_PHASE_PREVIEW === undefined) delete process.env.ENABLE_PHASE_PREVIEW;
  else process.env.ENABLE_PHASE_PREVIEW = previous.ENABLE_PHASE_PREVIEW;
});

describe("production safety", () => {
  it("keeps dev login off unless DEV_LOGIN=1 outside production", () => {
    delete process.env.DEV_LOGIN;
    process.env.NODE_ENV = "development";
    expect(isDevLoginEnabled()).toBe(false);
    process.env.DEV_LOGIN = "1";
    process.env.NODE_ENV = "production";
    expect(isDevLoginEnabled()).toBe(false);
    process.env.NODE_ENV = "development";
    expect(isDevLoginEnabled()).toBe(true);
  });

  it("never seeds demo data in production, and only when asked outside it", () => {
    process.env.NODE_ENV = "production";
    process.env.SEED_ON_EMPTY = "true";
    expect(shouldSeedOnEmpty()).toBe(false);
    process.env.NODE_ENV = "development";
    delete process.env.SEED_ON_EMPTY;
    expect(shouldSeedOnEmpty()).toBe(false);
    process.env.SEED_ON_EMPTY = "1";
    expect(shouldSeedOnEmpty()).toBe(true);
  });

  it("keeps phase preview opt-in", () => {
    delete process.env.ENABLE_PHASE_PREVIEW;
    process.env.NODE_ENV = "development";
    expect(isPhasePreviewEnabled()).toBe(false);
    process.env.ENABLE_PHASE_PREVIEW = "1";
    expect(isPhasePreviewEnabled()).toBe(true);
  });

  it("does not grant a default admin login", () => {
    delete process.env.ADMIN_GITHUB_LOGINS;
    process.env.NODE_ENV = "development";
    expect(getAdminLogins()).toEqual([]);
  });
});
