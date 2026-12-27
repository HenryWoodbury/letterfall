import keywordList from './english-keywords.txt?raw';
import wordList from './english.txt?raw';

const lines = (text: string) => text.split('\n').filter(Boolean);

export const english: ReadonlySet<string> = new Set(lines(wordList));
export const englishKeywords: readonly string[] = lines(keywordList);
