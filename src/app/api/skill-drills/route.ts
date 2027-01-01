import { NextResponse } from 'next/server';
import * as fs from 'fs';
import * as path from 'path';
import { drillSessionsForGrade, drillTopicsForGrade, type DrillData } from '@/lib/drillBand';

export const dynamic = 'force-dynamic';

let cached: DrillData | null = null;

function loadData(): DrillData | null {
  if (cached) return cached;
  const filePath = path.join(process.cwd(), 'data', 'skill-drills.json');
  if (!fs.existsSync(filePath)) return null;
  cached = JSON.parse(fs.readFileSync(filePath, 'utf-8')) as DrillData;
  return cached;
}

/** A grade from the query, or null when there is none (or it is not a school grade). */
function gradeFrom(value: string | null): number | null {
  if (!value) return null;
  const grade = parseInt(value, 10);
  return Number.isInteger(grade) && grade >= 2 && grade <= 9 ? grade : null;
}

// GET /api/skill-drills?topic=algebra_equations&level=L2&session=1&grade=4
// Without topic: returns topics + meta (no sessions/questions)
// With topic+level: returns sessions list for that topic/level (no questions)
// With topic+level+session: returns full session with questions
//
// With a grade, only questions in that grade's band are given and the sessions
// are the ones built for the grade (src/lib/drillBand.ts); session numbers then
// count those sessions. Without a grade, the bank is returned as it is.
export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const topicId = searchParams.get('topic');
  const levelId = searchParams.get('level');
  const sessionNum = searchParams.get('session');
  const grade = gradeFrom(searchParams.get('grade'));

  const data = loadData();

  if (!data) {
    return NextResponse.json({ error: 'Skill drills not found' }, { status: 404 });
  }

  // No params — return topics + meta only
  if (!topicId) {
    if (grade === null) {
      return NextResponse.json({ meta: data.meta, topics: data.topics });
    }
    return NextResponse.json({ meta: data.meta, topics: drillTopicsForGrade(data, grade) });
  }

  if (!levelId) {
    return NextResponse.json({ error: 'Invalid params' }, { status: 400 });
  }

  const sessions = grade === null
    ? data.sessions.filter((s) => s.topicId === topicId && s.levelId === levelId)
    : drillSessionsForGrade(data, topicId, levelId, grade);

  // Topic + level — return matching sessions (without questions)
  if (!sessionNum) {
    const list = sessions.map((s) => {
      const { questions, answerKey, ...rest } = s;
      return rest;
    });
    return NextResponse.json({ sessions: list });
  }

  // Full session with questions
  const wanted = parseInt(sessionNum, 10);
  const session = sessions.find((s) => s.sessionNumber === wanted);
  if (!session) {
    return NextResponse.json({ error: 'Session not found' }, { status: 404 });
  }
  return NextResponse.json({ session });
}
