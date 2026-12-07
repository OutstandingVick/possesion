/** Original 8-bit football sprites in brand colours. */
import type { Sprite } from './Pixel';

const K = '#0a0a0c';
const W = '#ffffff';
const G = '#c9c9d4';
const L = '#c6ff3d';
const P = '#8b3dff';
const D = '#4b1a9e';
const S = '#b98cff';

export const BALL: Sprite = {
  palette: { k: K, w: W, g: G, p: P },
  rows: [
    '....kkkkk....',
    '..kkwwwwwkk..',
    '.kwwwkkkwwwk.',
    '.kwwkkkkkwwk.',
    'kwwwkkkkkwwwk',
    'kkwwwkkkwwwkk',
    'kkkwwwwwwwkkk',
    'kwwwwgwgwwwwk',
    'kwwkkwwwkkwwk',
    '.kwkkkwkkkwk.',
    '.kwwkkwkkwwk.',
    '..kkwwwwwkk..',
    '....kkkkk....',
  ],
};

export const COIN: Sprite = {
  palette: { k: K, l: L, d: '#7fa81c', w: W },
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
  palette: { k: K, l: L, d: '#7fa81c', w: W, p: P },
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
