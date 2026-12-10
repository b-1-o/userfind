export type CandidateSource =
  | "dictionary"
  | "russian-translit"
  | "given-name"
  | "surname"
  | "asian-translit"
  | "mythology"
  | "anime"
  | "brandable"
  | "short-alphanumeric"
  | "visual-mutation"
  | "constructed";

export interface ScoreBreakdown {
  total: number;
  lexical: number;
  pronunciation: number;
  visual: number;
  rarity: number;
  brandability: number;
}

const VOWELS = new Set(["a", "e", "i", "o", "u", "y"]);

export function scoreCandidate(username: string, source: CandidateSource): ScoreBreakdown {
  const name = username.toLowerCase();
  const chars = [...name];
  const letters = chars.filter((char) => /^[a-z]$/.test(char));
  const vowelCount = letters.filter((char) => VOWELS.has(char)).length;
  const vowelRatio = letters.length ? vowelCount / letters.length : 0;
  const uniqueRatio = new Set(chars).size / Math.max(1, chars.length);
  const digitCount = chars.filter((char) => /^[0-9]$/.test(char)).length;

  let longestConsonantRun = 0;
  let currentRun = 0;
  for (const char of chars) {
    if (!/^[a-z]$/.test(char)) {
      currentRun = 0;
    } else if (VOWELS.has(char)) {
      currentRun = 0;
    } else {
      currentRun += 1;
      longestConsonantRun = Math.max(longestConsonantRun, currentRun);
    }
  }

  const vowelFit = Math.max(0, 100 - Math.abs(vowelRatio - 0.40) * 190);
  const clusterPenalty = Math.max(0, longestConsonantRun - 2) * 22;
  const pronunciation = Math.max(5, Math.min(100, vowelFit - clusterPenalty - digitCount * 8));

  const isPalindrome = name === [...name].reverse().join("");
  const alternatesVowelsAndConsonants = chars.length > 3
    && chars.every((char, index) => index === 0
      || (/^[a-z]$/.test(char)
        && /^[a-z]$/.test(chars[index - 1]!)
        && VOWELS.has(char) !== VOWELS.has(chars[index - 1]!)));
  const duplicatePenalty = (1 - uniqueRatio) * 34;
  const hasBalancedLetters = vowelCount > 0 && vowelCount < letters.length;
  const visual = Math.max(
    8,
    Math.min(
      100,
      68
        + (uniqueRatio * 23)
        + (hasBalancedLetters ? 8 : -14)
        + (isPalindrome ? 10 : 0)
        + (alternatesVowelsAndConsonants ? 5 : 0)
        - duplicatePenalty
        - digitCount * 7
    )
  );

  const lexicalBySource: Record<CandidateSource, number> = {
    dictionary: 100,
    "russian-translit": 99,
    "given-name": 98,
    "asian-translit": 97,
    mythology: 97,
    surname: 96,
    anime: 95,
    brandable: 74,
    "short-alphanumeric": 58,
    "visual-mutation": 42,
    constructed: 24
  };
  const lexical = lexicalBySource[source];

  // Five characters are the main target; four-character suggestions are
  // generated separately and are not checked as Basic usernames.
  const rarityByLength: Record<number, number> = {
    4: 96,
    5: 100,
    6: 88,
    7: 74,
    8: 62,
    9: 52,
    10: 44
  };
  const rarity = rarityByLength[name.length] ?? Math.max(20, 44 - Math.max(0, name.length - 10) * 3);

  const brandability = Math.max(
    5,
    Math.min(100, pronunciation * 0.52 + visual * 0.38 + (lexical >= 90 ? 8 : 0))
  );

  const total = Math.round(
    lexical * 0.42
      + pronunciation * 0.22
      + visual * 0.16
      + rarity * 0.15
      + brandability * 0.05
  );

  return {
    total: Math.max(0, Math.min(100, total)),
    lexical: Math.round(lexical),
    pronunciation: Math.round(pronunciation),
    visual: Math.round(visual),
    rarity: Math.round(rarity),
    brandability: Math.round(brandability)
  };
}
