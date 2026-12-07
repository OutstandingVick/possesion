/** Original 8-bit football sprites in brand colours. */
import type { Sprite } from './Pixel';

const K = '#0a0a0c';
const W = '#ffffff';
const G = '#c9c9d4';
const L = '#f2ff49';
const P = '#6331d8';
const D = '#3b1b8f';
const S = '#a68cf5';

export const BALL: Sprite = {
  palette: { k: K, w: W, g: G },
  rows: [
    '....kkkkkk....',
    '..kkwwkkwwkk..',
    '.kwwwkkkkwwwk.',
    '.kwwwwkkwwwwk.',
    'kkwwwwwwwwwwkk',
    'kkkwwwwwwwwkkk',
    'kkwwwwkkwwwwkk',
    'kwwwwkkkkwwwwk',
    'kwwwwkkkkwwwgk',
    'kkwwwwkkwwwgkk',
    '.kkwwwwwwwgkk.',
    '.kwkkwwwwkkwk.',
    '..kkwwwwwgkk..',
    '....kkkkkk....',
  ],
};

export const COIN: Sprite = {
  palette: { k: K, l: L, d: '#b3bf00', w: W },
  rows: [
    '...kkkkk...',
    '.kkllllldk.',
    '.klwlllllk.',
    'klwllkllldk',
    'klllkllllkd',
    'kllllkllldk',
    'kllllkllldk',
    'kllllkllldk',
    '.kllllllldk',
    '.kkdddddkk.',
    '...kkkkk...',
  ],
};

export const TROPHY: Sprite = {
  palette: { k: K, l: L, d: '#b3bf00', w: W, p: P },
  rows: [
    'kkkkkkkkkkkkk',
    'kllwlllllllkk',
    'kklwllllllkk.',
    'k.klllllldk.k',
    'k.kllllllld.k',
    '.kklllllldkk.',
    '...klllldk...',
    '....kllkk....',
    '.....kdk.....',
    '....kkkkk....',
    '...kpppppk...',
    '..kpppppppk..',
    '..kkkkkkkkk..',
  ],
};

export const WHISTLE: Sprite = {
  palette: { k: K, s: S, p: P, w: W, g: G },
  rows: [
    '.......kkk..',
    '......kgggk.',
    '..kkkkkgwgk.',
    '.kssssskggk.',
    'kswssssskk..',
    'kssssskkpk..',
    'ksssssk.k...',
    '.kssssk.....',
    '..kkkk......',
  ],
};

export const BOOT: Sprite = {
  palette: { k: K, l: L, p: P, w: W, d: D },
  rows: [
    '..kkkk.......',
    '..kppk.......',
    '..kppk.......',
    '..kpwk.......',
    '..kppkkkk....',
    '.kpppppppkk..',
    '.kpllllllppk.',
    'kppppppppppk.',
    'kkkkkkkkkkkkk',
    '.w..w..w..w..',
  ],
};

/** Possession's mascot: a pixel ball-head in a lime sweatband, grinning. */
export const MASCOT: Sprite = {
  palette: { k: K, w: W, l: L, p: P, g: G },
  rows: [
    '...kkkkkkk...',
    '..kwwkkkwwk..',
    '.kllllllllllk',
    'kllllllllllk.',
    'kwwwwkwwwwwwk',
    'kwwkkwwwkkwwk',
    'kwwkkwwwkkwwk',
    'kwwwwwkwwwwwk',
    'kwpwwwwwwwpwk',
    'kwwkwwwwwkwgk',
    '.kwwkkkkkwgk.',
    '..kwwwwwwgk..',
    '...kkkkkkk...',
  ],
};

export const STAR: Sprite = {
  palette: { k: K, l: L },
  rows: [
    '....k....',
    '...klk...',
    'kkkklkkkk',
    'klllllllk',
    '.klllllk.',
    '..klllk..',
    '.klkkklk.',
    'kk.....kk',
  ],
};

export const ARROW_UP: Sprite = {
  palette: { k: K, s: S, p: P },
  rows: [
    '....kk....',
    '...kssk...',
    '..ksssskk.',
    '.kssssssk.',
    'kkkpssskkk',
    '...kssk...',
    '...kssk...',
    '...kppk...',
    '...kkkk...',
  ],
};
