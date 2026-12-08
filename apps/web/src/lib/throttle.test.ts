import { afterEach, describe, expect, it } from "vitest";
import {
  checkThrottle,
  recordFailure,
  recordSuccess,
  resetThrottle,
  throttleLimits,
} from "./throttle";

const { windowMs, emailLimit, ipLimit } = throttleLimits();

afterEach(() => resetThrottle());

describe("login throttle", () => {
  it("allows attempts below the per-email limit", () => {
    for (let attempt = 0; attempt < emailLimit - 1; attempt += 1) {
      recordFailure("10.0.0.1", "bplo@csfp.gov.ph");
    }
    expect(checkThrottle("10.0.0.1", "bplo@csfp.gov.ph").allowed).toBe(true);
  });

  it("blocks the email at the limit and reports a wait", () => {
    for (let attempt = 0; attempt < emailLimit; attempt += 1) {
      recordFailure("10.0.0.1", "bplo@csfp.gov.ph");
    }
    const state = checkThrottle("10.0.0.1", "bplo@csfp.gov.ph");
    expect(state.allowed).toBe(false);
    expect(state.retryAfterSeconds).toBeGreaterThan(0);
    expect(state.retryAfterSeconds).toBeLessThanOrEqual(windowMs / 1000);
  });

  it("blocks an address that sprays many emails", () => {
    for (let attempt = 0; attempt < ipLimit; attempt += 1) {
      recordFailure("10.0.0.9", `user${attempt}@csfp.gov.ph`);
    }
    expect(checkThrottle("10.0.0.9", "someone-else@csfp.gov.ph").allowed).toBe(false);
    expect(checkThrottle("10.0.0.10", "someone-else@csfp.gov.ph").allowed).toBe(true);
  });

  it("clears the email counter after a successful sign-in", () => {
    for (let attempt = 0; attempt < emailLimit; attempt += 1) {
      recordFailure("10.0.0.1", "auditor@csfp.gov.ph");
    }
    recordSuccess("auditor@csfp.gov.ph");
    expect(checkThrottle("10.0.0.1", "auditor@csfp.gov.ph").allowed).toBe(true);
  });

  it("expires the window instead of blocking forever", () => {
    const start = 1_000_000;
    for (let attempt = 0; attempt < emailLimit; attempt += 1) {
      recordFailure("10.0.0.1", "exec@csfp.gov.ph", start);
    }
    expect(checkThrottle("10.0.0.1", "exec@csfp.gov.ph", start + windowMs - 1).allowed).toBe(false);
    expect(checkThrottle("10.0.0.1", "exec@csfp.gov.ph", start + windowMs + 1).allowed).toBe(true);
  });
});
