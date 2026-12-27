// Writes the game's English word list from the SCOWL-based wordlist-english package.
import { copyFileSync, readFileSync, writeFileSync } from 'node:fs';

const source = 'node_modules/wordlist-english';
const tiers = [10, 20, 35, 40, 50, 55, 60];
const words = new Set();
for (const list of ['english', 'american']) {
  for (const tier of tiers) {
    for (const word of JSON.parse(readFileSync(`${source}/${list}-words-${tier}.json`))) {
      if (/^[a-z]{3,10}$/.test(word)) words.add(word);
    }
  }
}
writeFileSync('src/dictionaries/english.txt', [...words].sort().join('\n') + '\n');
copyFileSync(`${source}/Copyright`, 'src/dictionaries/english.LICENSE');
console.log(`${words.size} words`);

// Keywords are common words with one position that every shorter word inside covers, so
// filling that position last completes the keyword before anything else clears.
function canBeFinished(word) {
  let first = 0;
  let last = word.length - 1;
  for (let start = 0; start < word.length; start++) {
    for (let end = start + 3; end <= word.length; end++) {
      const part = word.slice(start, end);
      if (part === word || !words.has(part)) continue;
      first = Math.max(first, start);
      last = Math.min(last, end - 1);
    }
  }
  return first <= last;
}

// Common words not fit to put on screen as a goal.
const unfit = new Set(
  `ass sex sexy gay god die died dies dead kill hell damn crap cum cums rape anal anus arse butt
  dick cock tit tits piss shit fuck slut whore bitch porn nude nazi hate drug drugs bomb dole
  murder killed killing killer suicide sexual sexually penis vagina orgasm raping rapist`.split(/\s+/),
);

const common = [10, 20].flatMap((tier) =>
  JSON.parse(readFileSync(`${source}/english-words-${tier}.json`)),
);
const keywords = [...new Set(common)].filter(
  (w) => /^[a-z]{3,10}$/.test(w) && words.has(w) && !unfit.has(w) && canBeFinished(w),
);
writeFileSync('src/dictionaries/english-keywords.txt', keywords.sort().join('\n') + '\n');
for (let n = 3; n <= 10; n++) {
  console.log(`${n} letters: ${keywords.filter((w) => w.length === n).length} keywords`);
}
