import type { IconName } from './icons/paths';

// Which drawn icon stands for a topic. Takes either a database topic id
// (`ch01-05` … `ch21`, `dh`, `grade2` … `grade9`, and the bare `ch01` … `ch10`
// pool ids) or a topic-tree node id (`gr5_fractions`, `gr4_circle_hand2`).
// Unknown ids get the book, never a missing icon.

const CHAPTER_ICON: Readonly<Record<string, IconName>> = {
  'ch01-05': 'place-value',
  ch06: 'factors',
  'ch07-08': 'fractions',
  'ch09-10': 'bodmas',
  ch11: 'decimals',
  ch12: 'measure',
  ch13: 'algebra',
  ch14: 'equations',
  ch15: 'puzzle',
  ch16: 'sequences',
  ch17: 'time',
  ch18: 'angles',
  ch19: 'triangles',
  ch20: 'quadrilaterals',
  ch21: 'circle',
  dh: 'data',
};

/** The topic word of a node id (`gr5_<word>`), to an icon. */
const NODE_WORD_ICON: Readonly<Record<string, IconName>> = {
  numbers: 'place-value',
  number: 'place-value',
  placevalue: 'place-value',
  addition: 'add-subtract',
  operations1: 'add-subtract',
  operations2: 'multiply-divide',
  multiply: 'multiply-divide',
  operations: 'bodmas',
  bodmas: 'bodmas',
  integers: 'integers',
  factors: 'factors',
  divisibility: 'factors',
  hcflcm: 'hcf-lcm',
  squares: 'squares',
  fractions: 'fractions',
  decimals: 'decimals',
  units: 'measure',
  measurement: 'measure',
  algebra: 'algebra',
  polynomials: 'algebra',
  equations: 'equations',
  linear: 'equations',
  puzzles: 'puzzle',
  mixed: 'puzzle',
  sequences: 'sequences',
  counting: 'counting',
  ratio: 'ratio',
  variation: 'ratio',
  percentage: 'percentage',
  percentages: 'percentage',
  profitloss: 'profit-loss',
  interest: 'interest',
  speed: 'speed',
  ages: 'ages',
  time: 'time',
  angles: 'angles',
  triangles: 'triangles',
  quads: 'quadrilaterals',
  circle: 'circle',
  area: 'area',
  mensuration: 'cube',
  surface: 'cube',
  shapes: 'geometry',
  geometry: 'geometry',
  coordinate: 'data',
  data: 'data',
  ipm: 'paper',
};

export const DEFAULT_TOPIC_ICON: IconName = 'book';

export function topicIconName(topicId: string): IconName {
  const id = topicId.trim().toLowerCase();
  const chapter = CHAPTER_ICON[id];
  if (chapter) return chapter;

  // Bare chapter pools that the database stores as merged ranges.
  const ch = /^ch(\d{2})$/.exec(id);
  if (ch) {
    const n = Number(ch[1]);
    if (n >= 1 && n <= 5) return 'place-value';
    if (n === 7 || n === 8) return 'fractions';
    if (n === 9 || n === 10) return 'bodmas';
  }

  // IPM past-paper and practice pools.
  if (/^grade[2-9]$/.test(id)) return 'paper';

  const node = /^gr\d+_([a-z0-9]+?)(?:_hand\d*)?$/.exec(id);
  if (node) return NODE_WORD_ICON[node[1]] ?? DEFAULT_TOPIC_ICON;

  return DEFAULT_TOPIC_ICON;
}
