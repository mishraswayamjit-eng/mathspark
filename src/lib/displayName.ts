// How a person's name is shown: "swayamjit" reads "Swayamjit", "anna  maria"
// reads "Anna Maria". Display only: the stored name is never rewritten.
//
//   - spaces at the ends are dropped, and a run of spaces inside becomes one;
//   - the first letter of each word (split on spaces) is made upper case;
//   - every other letter is left exactly as typed ("McDonald", "DeSouza" stay);
//   - scripts with no capitals (Devanagari, Tamil, …) come back unchanged;
//   - empty, blank, null or undefined gives ''.
//
// The upper-casing is locale-free (`toUpperCase`), so it gives the same answer
// on every device, and it works on whole characters, never half of a surrogate pair.

function capitaliseWord(word: string): string {
  const chars = Array.from(word);
  if (chars.length === 0) return word;
  const first = chars[0];
  const upper = first.toUpperCase();
  // A letter whose upper case is more than one character (German "ß" → "SS")
  // is left alone: a name never starts with one, and it must not grow.
  if (Array.from(upper).length !== 1) return word;
  return upper + chars.slice(1).join('');
}

export function displayName(name: string | null | undefined): string {
  if (typeof name !== 'string') return '';
  const words = name.trim().split(/\s+/).filter(Boolean);
  return words.map(capitaliseWord).join(' ');
}
