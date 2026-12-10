import { describe, expect, it, vi } from "vitest";
import { FOUR_CHARACTER_SPACE_SIZE } from "../src/generator/candidates.js";
import { TelegramCheckError, TelegramUsernameChecker } from "../src/telegram/checker.js";
import { runDeepSearch } from "../src/search/engine.js";

const baseOptions = {
  minLength: 5,
  maxLength: 5,
  resultLimit: 5,
  maxCandidates: 40,
  watchCandidatesLimit: 10,
  durationMs: 10_000
};

describe("runDeepSearch", () => {
  it("stops after an unexpected Telegram error instead of continuing to issue requests", async () => {
    const check = vi.fn().mockRejectedValue(new TelegramCheckError("AUTH_KEY_UNREGISTERED"));
    const checker = { check } as unknown as TelegramUsernameChecker;

    const summary = await runDeepSearch(checker, baseOptions);

    expect(summary.stopReason).toBe("telegram_error");
    expect(summary.errorMessage).toContain("AUTH_KEY_UNREGISTERED");
    expect(check).toHaveBeenCalledTimes(1);
    expect(summary.unknown).toBe(1);
    expect(summary.invalid).toBe(0);
  });

  it("counts Telegram-invalid usernames separately from unknown errors", async () => {
    const check = vi.fn().mockResolvedValue({
      username: "apple",
      status: "INVALID",
      claimable: false,
      checkedAt: new Date().toISOString(),
      detail: "Telegram rejected this username as invalid or reserved."
    });
    const checker = { check } as unknown as TelegramUsernameChecker;

    const summary = await runDeepSearch(checker, {
      ...baseOptions,
      maxCandidates: 1
    });

    expect(summary.checked).toBe(1);
    expect(summary.invalid).toBe(1);
    expect(summary.unknown).toBe(0);
  });

  it("honors an already-aborted search signal", async () => {
    const check = vi.fn();
    const checker = { check } as unknown as TelegramUsernameChecker;
    const controller = new AbortController();
    controller.abort();

    const summary = await runDeepSearch(checker, {
      ...baseOptions,
      signal: controller.signal
    });

    expect(summary.stopReason).toBe("cancelled");
    expect(summary.checked).toBe(0);
    expect(check).not.toHaveBeenCalled();
  });

  it("runs Ultra 4 completely offline and never calls Telegram", async () => {
    const check = vi.fn();
    const checker = { check } as unknown as TelegramUsernameChecker;

    const summary = await runDeepSearch(checker, {
      ...baseOptions,
      minLength: 4,
      maxLength: 4,
      resultLimit: 20,
      maxCandidates: 200,
      mode: "four"
    });

    expect(check).not.toHaveBeenCalled();
    expect(summary.checked).toBe(0);
    expect(summary.available).toBe(0);
    expect(summary.notBasicLength).toBe(FOUR_CHARACTER_SPACE_SIZE);
    expect(summary.candidatesGenerated).toBe(FOUR_CHARACTER_SPACE_SIZE);
    expect(summary.candidateSuggestions).toHaveLength(20);
    expect(summary.candidateSuggestions.every((candidate) => candidate.username.length === 4)).toBe(true);
  });
});
