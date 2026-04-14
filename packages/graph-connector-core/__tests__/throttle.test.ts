import { describe, it, expect } from "vitest";
import {
  throttledRequest,
  createSemaphore,
  checkPayloadSize,
} from "../src/throttle.js";

describe("throttledRequest", () => {
  it("returns immediately on success", async () => {
    let calls = 0;
    const result = await throttledRequest(async () => {
      calls++;
      return "ok";
    });
    expect(result).toBe("ok");
    expect(calls).toBe(1);
  });

  it("retries on 429 with exponential backoff and succeeds", async () => {
    let calls = 0;
    const result = await throttledRequest(
      async () => {
        calls++;
        if (calls < 3)
          throw { statusCode: 429, responseHeaders: { "retry-after": "0" } };
        return "success";
      },
      5,
      1, // 1ms base delay for fast tests
    );
    expect(result).toBe("success");
    expect(calls).toBe(3);
  });

  it("throws on non-429 errors immediately", async () => {
    let calls = 0;
    await expect(
      throttledRequest(
        async () => {
          calls++;
          throw { statusCode: 503, message: "Service Unavailable" };
        },
        5,
        1,
      ),
    ).rejects.toMatchObject({ statusCode: 503 });
    expect(calls).toBe(1);
  });

  it("throws after exhausting all retries on 429", async () => {
    await expect(
      throttledRequest(
        async () => {
          throw { statusCode: 429, responseHeaders: { "retry-after": "0" } };
        },
        2,
        1,
      ),
    ).rejects.toMatchObject({ statusCode: 429 });
  });
});

describe("createSemaphore", () => {
  it("limits concurrency to the specified maximum", async () => {
    const sem = createSemaphore(2);
    let running = 0;
    let maxRunning = 0;

    const task = async () => {
      const release = await sem.acquire();
      running++;
      maxRunning = Math.max(maxRunning, running);
      await new Promise((r) => setTimeout(r, 10));
      running--;
      release();
    };

    await Promise.all([task(), task(), task(), task()]);
    expect(maxRunning).toBeLessThanOrEqual(2);
  });

  it("acquire returns a release function", async () => {
    const sem = createSemaphore(1);
    const release = await sem.acquire();
    expect(typeof release).toBe("function");
    release();
  });
});

describe("checkPayloadSize", () => {
  it("passes for payloads within the limit", () => {
    expect(() => checkPayloadSize({ key: "value" })).not.toThrow();
  });

  it("passes for payloads at a custom limit", () => {
    expect(() => checkPayloadSize("hi", 100)).not.toThrow();
  });

  it("throws for payloads exceeding the default 4 MB limit", () => {
    const large = "x".repeat(4_000_001);
    expect(() => checkPayloadSize(large)).toThrow(/exceeds the 4000000 byte limit/);
  });

  it("throws for payloads exceeding a custom byte limit", () => {
    expect(() => checkPayloadSize({ data: "too big" }, 5)).toThrow(
      /exceeds the 5 byte limit/,
    );
  });
});
