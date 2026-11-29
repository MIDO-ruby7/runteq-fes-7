import { afterEach, describe, expect, it } from "vitest";
import { isDevLoginEnabled, shouldSeedOnEmpty } from "./config";

const previous = {
  DEV_LOGIN: process.env.DEV_LOGIN,
  NODE_ENV: process.env.NODE_ENV,
  SEED_ON_EMPTY: process.env.SEED_ON_EMPTY,
};

afterEach(() => {
  if (previous.DEV_LOGIN === undefined) delete process.env.DEV_LOGIN;
  else process.env.DEV_LOGIN = previous.DEV_LOGIN;
  if (previous.NODE_ENV === undefined) delete process.env.NODE_ENV;
  else process.env.NODE_ENV = previous.NODE_ENV;
  if (previous.SEED_ON_EMPTY === undefined) delete process.env.SEED_ON_EMPTY;
  else process.env.SEED_ON_EMPTY = previous.SEED_ON_EMPTY;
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

  it("never seeds demo data in production", () => {
    process.env.NODE_ENV = "production";
    process.env.SEED_ON_EMPTY = "true";
    expect(shouldSeedOnEmpty()).toBe(false);
    process.env.SEED_ON_EMPTY = "1";
    expect(shouldSeedOnEmpty()).toBe(false);
  });
});
