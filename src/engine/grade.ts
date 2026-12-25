// Forgiving answer matching for the final connect: case, accents, punctuation and one typo don't matter.

export function normalise(text: string): string {
  return text
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

export function editDistance(a: string, b: string): number {
  const row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i += 1) {
    let prev = row[0]!;
    row[0] = i;
    for (let j = 1; j <= b.length; j += 1) {
      const temp = row[j]!;
      row[j] = Math.min(row[j]! + 1, row[j - 1]! + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1));
      prev = temp;
    }
  }
  return row[b.length]!;
}

/**
 * True when the guess contains an accepted stem, either as a phrase or as the
 * start of a word ("prison" accepts "prisons"). Stems of six letters or more
 * also forgive one typo against a single word of the guess.
 */
export function gradeConnect(guess: string, accept: string[]): boolean {
  const g = normalise(guess);
  if (!g) return false;
  const words = g.split(" ");
  for (const raw of accept) {
    const stem = normalise(raw);
    if (!stem) continue;
    if (stem.includes(" ")) {
      if (` ${g} `.includes(` ${stem}`)) return true;
      continue;
    }
    for (const word of words) {
      if (word.startsWith(stem)) return true;
      if (stem.length >= 6 && Math.abs(word.length - stem.length) <= 2) {
        const cut = word.slice(0, stem.length);
        if (editDistance(cut, stem) <= 1 || editDistance(word, stem) <= 1) return true;
      }
    }
  }
  return false;
}
