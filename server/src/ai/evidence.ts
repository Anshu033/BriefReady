/** Programmatic evidence verification. No quote in the client's text means no "confirmed" status. */
export const normalizeInput = (s: string) =>
  s.normalize('NFKC').replace(/[\u2018\u2019]/g, "'").replace(/[\u201C\u201D]/g, '"')
    .replace(/\r\n?/g, '\n').replace(/[\t\f\v ]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim();

const fold = (s: string) => normalizeInput(s).toLowerCase().replace(/\s+/g, ' ');

export const sentences = (source: string) =>
  normalizeInput(source).split(/(?<=[.!?])\s+|\n+|;\s+/).map((s) => s.replace(/^[-*•\d.)\s]+(?=[A-Za-z])/, '').trim()).filter(Boolean);

export function verifyEvidence(evidence: string, source: string): { verified: boolean; sourceSentence: string } {
  const needle = fold(evidence).replace(/^["']+|["'.!?,;:]+$/g, '').trim();
  const hay = fold(source);
  if (needle.length < 4 || !/\p{L}|\d/u.test(needle)) return { verified: false, sourceSentence: '' };
  const isWord = (c: string | undefined) => !!c && /[\p{L}\p{N}]/u.test(c);
  for (let i = hay.indexOf(needle); i !== -1; i = hay.indexOf(needle, i + 1)) {
    if (isWord(hay[i - 1]) || isWord(hay[i + needle.length])) continue; // must not match inside a word
    const sentence = sentences(source).find((s) => fold(s).includes(needle)) ?? evidence.trim();
    return { verified: true, sourceSentence: sentence };
  }
  return { verified: false, sourceSentence: '' };
}

const STOP = new Set('a an the and or of to for in on with is are be should must will can able users user system application app website site project that this it its as by from we our need needs want build create add provide requested required request have has using use'.split(' '));
export const contentWords = (s: string) => fold(s).split(/[^\p{L}\p{N}]+/u).filter((w) => w.length > 2 && !STOP.has(w)).map((w) => w.replace(/(ing|ed|es|s)$/, ''));

/** Words in a claim that its own evidence does not mention. */
export function unsupportedWords(title: string, evidence: string): string[] {
  const have = contentWords(evidence);
  return contentWords(title).filter((w) => !have.some((h) => h.startsWith(w) || w.startsWith(h)));
}
