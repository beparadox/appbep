/**
 * The page's theme music: the first 75 seconds of Kevin MacLeod's "Life of Riley", faded
 * out at the end (the film runs about a minute). It's CC BY 4.0, which asks for the credit
 * below; the page shows it at the end.
 *
 * To swap the track: put the audio file in web/public/first-of-the-month/ (an .mp3 or .m4a
 * plays everywhere) and point `src` at it; set `credit` (and `license`) if its license asks for one, or
 * set TRACK to null for silence (the sound button goes away with it).
 */
export const TRACK: {
  src: string;
  credit?: string;
  license?: { name: string; url: string };
} | null = {
  src: '/first-of-the-month/life-of-riley.mp3',
  credit: '“Life of Riley” by Kevin MacLeod (incompetech.com)',
  license: { name: 'CC BY 4.0', url: 'https://creativecommons.org/licenses/by/4.0/' },
};
