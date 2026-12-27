/**
 * The truth rules every Living Maths scene must pass, hand-made or generated.
 * Returns a list of problems; an empty list means the scene may be shown.
 *
 * The unit tests run this over every scene and every bank equation the
 * generators can teach, and the lesson route runs it again before serving a
 * generated scene, so a scene that breaks a rule never reaches a child.
 *
 *   - each line is written exactly as its tokens;
 *   - each solving line is true at the answer, and the answer is its only solution;
 *   - each check line has no unknown left, and each side is worth what that side
 *     of the first line is at the answer; the last check line has the same number
 *     on both sides and is ticked;
 *   - every working note equals the term it becomes;
 *   - every move points at something that is really there;
 *   - every token of a line is shown exactly once;
 *   - the answer line is "x = value" and is ringed;
 *   - nothing said uses words a child must never hear from us.
 */

import { evaluate, solveLinear, tokensToText } from './equation';
import { allCursors, boardAt, earlierSource, type FlowScene } from './flow';

const FORBIDDEN = /\b(wrong|incorrect|failed|error)\b/i;

function close(a: number, b: number): boolean {
  return Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(a), Math.abs(b));
}

export function sceneProblems(scene: FlowScene): string[] {
  const problems: string[] = [];
  const bad = (msg: string) => problems.push(msg);
  try {
    check(scene, bad);
  } catch (e) {
    bad('could not be checked: ' + (e instanceof Error ? e.message : String(e)));
  }
  return problems;
}

function check(scene: FlowScene, bad: (msg: string) => void): void {
  const { variable, value } = scene.check;
  if (scene.lines.length === 0) { bad('no lines'); return; }
  const [firstLeft, firstRight] = scene.lines[0].text.split('=');
  const noteIds = new Set<string>();

  const sourceOk = (s: string, l: number, above: Set<string>): boolean => {
    if (s.startsWith('note:')) return noteIds.has(s.slice(5));
    const earlier = earlierSource(s);
    if (earlier) return earlier.line < l && scene.lines[earlier.line].tokens.some((t) => t.id === earlier.id);
    return above.has(s);
  };

  scene.lines.forEach((line, l) => {
    const where = `line ${l} (${line.text})`;
    const ids = line.tokens.map((t) => t.id);
    const above = l > 0 ? new Set(scene.lines[l - 1].tokens.map((t) => t.id)) : new Set<string>();

    if (tokensToText(line.tokens) !== line.text) bad(`${where}: text does not match its tokens`);
    if (new Set(ids).size !== ids.length) bad(`${where}: a token id is used twice`);
    const sides = line.text.split('=');
    if (sides.length !== 2) { bad(`${where}: not one equals sign`); return; }
    const [left, right] = sides;

    if (line.kind === 'check') {
      if (line.text.includes(variable)) bad(`${where}: the unknown is still there`);
      if (!close(evaluate(left, variable, value), evaluate(firstLeft, variable, value))) bad(`${where}: left side is not worth the first line's left side`);
      if (!close(evaluate(right, variable, value), evaluate(firstRight, variable, value))) bad(`${where}: right side is not worth the first line's right side`);
    } else {
      if (!close(evaluate(left, variable, value), evaluate(right, variable, value))) bad(`${where}: not true at the answer`);
      const only = solveLinear(line.text, variable);
      if (only === null || !close(only, value)) bad(`${where}: the answer is not its only solution`);
    }

    const shown: string[] = [];
    for (const frame of line.frames) {
      if (FORBIDDEN.test(frame.say)) bad(`${where}: a forbidden word in "${frame.say}"`);
      for (const note of frame.notes ?? []) {
        if (noteIds.has(note.id)) bad(`${where}: note id ${note.id} used twice`);
        noteIds.add(note.id);
        if (note.place === 'slot' && !ids.includes(note.at)) bad(`${where}: note ${note.id} is not over a token of this line`);
        if (note.place === 'above' && !above.has(note.at)) bad(`${where}: note ${note.id} is not over a token of the line above`);
        if (note.place === 'under' && note.at !== 'left' && note.at !== 'right') bad(`${where}: note ${note.id} is not under a side`);
        for (const s of note.from ?? []) if (!sourceOk(s, l, above)) bad(`${where}: note ${note.id} comes from nothing (${s})`);
        if (note.kind === 'value') {
          const target = line.tokens.find((t) => t.id === note.at);
          if (!target || target.kind !== 'term') { bad(`${where}: note ${note.id} does not become a term`); continue; }
          for (const x of [0, 1, 2, value]) {
            const want = (target.sign === '−' ? -1 : 1) * evaluate(target.body, variable, x);
            if (!close(evaluate(note.text, variable, x), want)) bad(`${where}: note "${note.text}" is not ${target.sign}${target.body}`);
          }
        }
      }
      for (const id of frame.show ?? []) {
        if (!ids.includes(id)) bad(`${where}: shows ${id}, which is not on this line`);
        shown.push(id);
        const sources = frame.from?.[id];
        if (!sources && l > 0 && !above.has(id)) bad(`${where}: ${id} has no source and is not on the line above`);
        for (const s of sources ?? []) if (!sourceOk(s, l, above)) bad(`${where}: ${id} comes from nothing (${s})`);
      }
      for (const s of frame.strike ?? []) {
        if (s.startsWith('note:') ? !noteIds.has(s.slice(5)) : !above.has(s)) bad(`${where}: crosses out ${s}, which is not there`);
      }
      for (const id of frame.lift ?? []) if (!above.has(id)) bad(`${where}: lights up ${id}, which is not on the line above`);
      for (const id of frame.focus ?? []) if (!shown.includes(id)) bad(`${where}: lights up ${id} before it is shown`);
      for (const a of frame.arcs ?? []) for (const id of [a.from, ...a.to]) if (!above.has(id)) bad(`${where}: arc touches ${id}, not on the line above`);
      if (frame.ask) {
        const ask = frame.ask;
        if (ask.answer < 0 || ask.answer >= ask.choices.length) bad(`${where}: ask answer out of range`);
        if (new Set(ask.choices).size !== ask.choices.length) bad(`${where}: two choices are the same`);
        for (const said of [ask.prompt, ask.ifNot, ...Object.values(ask.replies ?? {})]) {
          if (FORBIDDEN.test(said)) bad(`${where}: a forbidden word in "${said}"`);
        }
        for (const c of Object.keys({ ...ask.replies, ...ask.lopsided }).map(Number)) {
          if (c === ask.answer || c >= ask.choices.length) bad(`${where}: a reply for the choice that works`);
        }
      }
    }
    const a = [...shown].sort();
    const b = [...ids].sort();
    if (a.length !== b.length || a.some((v, i) => v !== b[i])) bad(`${where}: not every token is shown exactly once`);
  });

  const cursors = allCursors(scene);
  for (const c of cursors) boardAt(scene, c);
  const end = boardAt(scene, cursors[cursors.length - 1]);
  const solveCount = scene.lines.findIndex((line) => line.kind === 'check');
  const solving = solveCount < 0 ? scene.lines.length : solveCount;
  if (scene.lines.slice(solving).some((line) => line.kind !== 'check')) bad('a solving line comes after the check');
  const answer = scene.lines[solving - 1];
  if (!answer || answer.text !== `${variable} = ${formatValue(value)}`) bad('the last solving line is not the answer');
  if (!end.rings.has(solving - 1)) bad('the answer is not ringed');
  if (solving < scene.lines.length) {
    const last = scene.lines[scene.lines.length - 1];
    const [a, b] = last.text.split('=').map((side) => side.trim());
    if (a !== b) bad('the check does not end with the same number on both sides');
    if (!end.ticks.has(scene.lines.length - 1)) bad('the check is not ticked');
  }
  for (const { note } of Array.from(end.notes.values())) if (note.place === 'slot') bad(`working note ${note.id} is never used`);
}

/** The answer as the board writes it: "7", "0.5", "−3". */
function formatValue(v: number): string {
  const s = String(Math.round(v * 1000) / 1000);
  return s.startsWith('-') ? '−' + s.slice(1) : s;
}
