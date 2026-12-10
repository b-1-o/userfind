import { readFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { getExcludedUsernames } from "./exclusions.js";
import { CandidateSource, scoreCandidate } from "./scoring.js";

export type SearchMode = "standard" | "short" | "four";

export interface Candidate {
  username: string;
  source: CandidateSource;
  score: ReturnType<typeof scoreCandidate>;
}

export interface CandidateOptions {
  minLength: number;
  maxLength: number;
  maxCandidates: number;
  mode?: SearchMode;
}

export const FOUR_CHARACTER_SPACE_SIZE = 26 * 36 ** 3;

const moduleDirectory = dirname(fileURLToPath(import.meta.url));
const ALPHANUMERIC = "abcdefghijklmnopqrstuvwxyz0123456789";

const WORD_LISTS: Array<[string, CandidateSource]> = [
  ["words-en.txt", "dictionary"],
  ["words-ru-latin.txt", "russian-translit"],
  ["names-given.txt", "given-name"],
  ["names-surname.txt", "surname"],
  ["words-asian-latin.txt", "asian-translit"],
  ["names-mythology.txt", "mythology"],
  ["names-anime.txt", "anime"],
  ["words-brandable.txt", "brandable"]
];

async function loadWordList(fileName: string): Promise<string[]> {
  // Source mode resolves to ../../data; the production build resolves to ../data.
  const paths = [
    resolve(moduleDirectory, "../../data", fileName),
    resolve(moduleDirectory, "../data", fileName)
  ];

  for (const path of paths) {
    try {
      const raw = await readFile(path, "utf8");
      return raw
        .split(/\r?\n/)
        .map((line) => line.trim().toLowerCase())
        .filter((line) => /^[a-z][a-z0-9]{2,31}$/.test(line));
    } catch {
      // Try the next known source/build asset location.
    }
  }

  console.error("Could not load candidate word list: " + fileName);
  return [];
}

function isCandidate(value: string): boolean {
  return /^[a-z][a-z0-9]{3,31}$/.test(value);
}

function compareCandidates(left: Candidate, right: Candidate): number {
  return right.score.total - left.score.total
    || left.username.length - right.username.length
    || left.username.localeCompare(right.username);
}

function makeCandidate(username: string, source: CandidateSource): Candidate {
  return { username, source, score: scoreCandidate(username, source) };
}

/**
 * Keeps the best candidates while retaining only a bounded amount of memory.
 * The root of the heap is always the weakest retained candidate.
 */
function pushTopCandidate(heap: Candidate[], candidate: Candidate, limit: number): void {
  if (limit <= 0) return;

  if (heap.length < limit) {
    heap.push(candidate);
    let index = heap.length - 1;

    while (index > 0) {
      const parent = Math.floor((index - 1) / 2);
      if (compareCandidates(heap[parent]!, heap[index]!) >= 0) break;
      [heap[parent], heap[index]] = [heap[index]!, heap[parent]!];
      index = parent;
    }
    return;
  }

  if (compareCandidates(candidate, heap[0]!) >= 0) return;
  heap[0] = candidate;

  let index = 0;
  while (true) {
    const left = index * 2 + 1;
    const right = left + 1;
    let weakest = index;

    if (left < heap.length && compareCandidates(heap[left]!, heap[weakest]!) > 0) {
      weakest = left;
    }
    if (right < heap.length && compareCandidates(heap[right]!, heap[weakest]!) > 0) {
      weakest = right;
    }
    if (weakest === index) break;
    [heap[index], heap[weakest]] = [heap[weakest]!, heap[index]!];
    index = weakest;
  }
}

async function generateFourCharacterCandidates(
  maxCandidates: number,
  excluded: Set<string>
): Promise<Candidate[]> {
  const curated = new Map<string, Candidate>();
  const lists = await Promise.all(WORD_LISTS.map(async ([fileName, source]) => ({
    source,
    words: await loadWordList(fileName)
  })));

  for (const { source, words } of lists) {
    for (const word of words) {
      if (word.length === 4 && isCandidate(word) && !excluded.has(word) && !curated.has(word)) {
        curated.set(word, makeCandidate(word, source));
      }
    }
  }

  // Every valid 4-character Basic-shaped combination is generated locally:
  // first character a-z, followed by any a-z or 0-9 characters.
  // This is a suggestion space only; Telegram's Basic checker rejects 4 chars.
  // Reserve capacity for curated names and for mixed letter/digit patterns so
  // that the final shortlist does not silently discard one entire category.
  const curatedLimit = Math.min(curated.size, Math.floor(maxCandidates * 0.75));
  const remaining = maxCandidates - curatedLimit;
  const letterLimit = Math.floor(remaining / 2);
  const numberLimit = remaining - letterLimit;
  const letterHeap: Candidate[] = [];
  const numberHeap: Candidate[] = [];

  for (const first of "abcdefghijklmnopqrstuvwxyz") {
    for (const second of ALPHANUMERIC) {
      for (const third of ALPHANUMERIC) {
        for (const fourth of ALPHANUMERIC) {
          const username = first + second + third + fourth;
          if (excluded.has(username) || curated.has(username)) continue;

          const hasDigits = /[0-9]/.test(username);
          const candidate = makeCandidate(
            username,
            hasDigits ? "short-alphanumeric" : "brandable"
          );
          pushTopCandidate(
            hasDigits ? numberHeap : letterHeap,
            candidate,
            hasDigits ? numberLimit : letterLimit
          );
        }
      }
    }
  }

  const curatedTop = [...curated.values()]
    .sort(compareCandidates)
    .slice(0, curatedLimit);

  return [...curatedTop, ...letterHeap, ...numberHeap].sort(compareCandidates);
}

export async function generateCandidates(options: CandidateOptions): Promise<Candidate[]> {
  const mode = options.mode ?? "standard";
  const excluded = await getExcludedUsernames();

  if (mode === "four") {
    return generateFourCharacterCandidates(options.maxCandidates, excluded);
  }

  const candidates = new Map<string, Candidate>();
  const minLength = Math.max(5, options.minLength);
  const maxLength = mode === "short"
    ? Math.min(6, options.maxLength)
    : options.maxLength;

  const add = (raw: string, source: CandidateSource) => {
    const username = raw.toLowerCase().trim();
    if (!isCandidate(username) || excluded.has(username)) return;
    if (username.length < minLength || username.length > maxLength) return;
    if (candidates.has(username)) return;
    candidates.set(username, makeCandidate(username, source));
  };

  const lists = await Promise.all(WORD_LISTS.map(async ([fileName, source]) => ({
    source,
    words: await loadWordList(fileName)
  })));

  for (const { source, words } of lists) {
    for (const word of words) add(word, source);
  }

  return [...candidates.values()]
    .sort(compareCandidates)
    .slice(0, options.maxCandidates);
}
