import { describe, expect, it } from "vitest";
import { generateCandidates } from "../src/generator/candidates.js";

describe("generateCandidates", () => {
  it("includes English, Russian, Asian, mythology, anime and brandable sources", async () => {
    const candidates = await generateCandidates({
      minLength: 5,
      maxLength: 8,
      maxCandidates: 4_000
    });

    const byName = new Map(candidates.map((candidate) => [candidate.username, candidate]));
    expect(byName.get("lumen")?.source).toBe("dictionary");
    expect(byName.has("dobro")).toBe(false);
    expect(byName.get("pavel")?.source).toBe("given-name");
    expect(byName.get("durov")?.source).toBe("surname");
    expect(byName.get("akira")?.source).toBe("asian-translit");
    expect(byName.get("hades")?.source).toBe("mythology");
    expect(byName.get("naruto")?.source).toBe("anime");
    expect(byName.get("dayso")?.source).toBe("brandable");
    expect(byName.get("siliun")?.source).toBe("brandable");
    expect(candidates.every((candidate) => candidate.username.length >= 5 && candidate.username.length <= 8)).toBe(true);
    expect(candidates.some((candidate) => candidate.username === "dobro")).toBe(false);
  });

  it("does not create random visual substitutions during ordinary Basic searches", async () => {
    const candidates = await generateCandidates({
      minLength: 5,
      maxLength: 8,
      maxCandidates: 4_000
    });

    expect(candidates.some((candidate) => candidate.username === "iumen")).toBe(false);
    expect(candidates.every((candidate) => !["visual-mutation", "constructed", "short-alphanumeric"].includes(candidate.source))).toBe(true);
  });

  it("short mode only returns five- and six-character candidates and prioritizes five", async () => {
    const candidates = await generateCandidates({
      minLength: 5,
      maxLength: 32,
      maxCandidates: 4_000,
      mode: "short"
    });

    expect(candidates.length).toBeGreaterThan(0);
    expect(candidates.every((candidate) => candidate.username.length === 5 || candidate.username.length === 6)).toBe(true);
    expect(candidates.some((candidate) => candidate.username === "pavel")).toBe(true);
    expect(candidates.some((candidate) => candidate.username === "dayso")).toBe(true);
  });

  it("Ultra 4 returns four-character letter/digit patterns from the entire local search space", async () => {
    const candidates = await generateCandidates({
      minLength: 4,
      maxLength: 4,
      maxCandidates: 200,
      mode: "four"
    });

    expect(candidates).toHaveLength(200);
    expect(candidates.every((candidate) => /^[a-z][a-z0-9]{3}$/.test(candidate.username))).toBe(true);
    expect(candidates.some((candidate) => candidate.username === "aiko")).toBe(true);
    expect(candidates.some((candidate) => candidate.username === "ares")).toBe(true);
    expect(candidates.some((candidate) => candidate.username === "gojo")).toBe(true);
    expect(candidates.some((candidate) => candidate.source === "short-alphanumeric" && /[0-9]/.test(candidate.username))).toBe(true);
  });
});
