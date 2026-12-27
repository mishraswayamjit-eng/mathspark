/**
 * The Grade 5 equations picked for the Living Maths page in Learn: one of each
 * kind, from past papers and worksheets (not AI-written or imported-textbook
 * questions, which have their own switches). Each plays through the ordinary
 * lesson route, so the same checks apply; a question that stops qualifying
 * simply plays its ordinary lesson. src/lib/__tests__/livingGenerate.test.ts
 * checks every one still makes a Living scene.
 */

export interface ShowcaseItem {
  questionId: string;
  equation: string;
  title: string;
  sub: string;
}

export const LIVING_SHOWCASE: ShowcaseItem[] = [
  { questionId: 'BOOST_EXT_G5_WS_B6_013_06', equation: '7x + 18 = 95', title: 'Clear the number, then divide', sub: 'Take the same away from both sides' },
  { questionId: 'BOOST_EXT_G5_WS_B6_013_07', equation: '5x − 3 = 47', title: 'Undo a minus', sub: 'Add the same to both sides' },
  { questionId: 'EXT_G5_WS_B6_013', equation: '7a + 6 − 2a = 26', title: 'Like terms first', sub: 'Put the a terms together' },
  { questionId: 'EXT_G5_FP_2024_014', equation: '6x − 9 = 2x + 15', title: 'x on both sides', sub: 'IPM 2024: move the x terms to one side' },
  { questionId: 'EXT_G5_FP_2018_026', equation: '4a − 5 = 2a + 3', title: 'Letters on both sides', sub: 'IPM 2018' },
  { questionId: 'EXT_G5_FP_2022_006', equation: '4(2x − 1) = 5(x + 2) + 4', title: 'Open the brackets', sub: 'IPM 2022: follow the number into the bracket' },
];
