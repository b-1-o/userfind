import { readFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const moduleDirectory = dirname(fileURLToPath(import.meta.url));
let excludedNamesPromise: Promise<Set<string>> | undefined;

async function loadExcludedNames(): Promise<Set<string>> {
  const paths = [
    resolve(moduleDirectory, "../../data", "excluded-usernames.txt"),
    resolve(moduleDirectory, "../data", "excluded-usernames.txt")
  ];

  for (const path of paths) {
    try {
      const raw = await readFile(path, "utf8");
      return new Set(
        raw
          .split(/\r?\n/)
          .map((line) => line.trim().replace(/^@/, "").toLowerCase())
          .filter((line) => /^[a-z][a-z0-9_]{4,31}$/.test(line))
      );
    } catch {
      // Try the next source/build asset location.
    }
  }

  console.warn("Could not load excluded usernames list; continuing with an empty exclusion list.");
  return new Set();
}

export function getExcludedUsernames(): Promise<Set<string>> {
  excludedNamesPromise ??= loadExcludedNames();
  return excludedNamesPromise;
}

export async function isExcludedUsername(input: string): Promise<boolean> {
  const username = input.trim().replace(/^@/, "").toLowerCase();
  return (await getExcludedUsernames()).has(username);
}
