import { NextResponse } from 'next/server';
import { getAuthenticatedStudentId } from '@/lib/studentAuth';
import { chapterForPractice, chaptersOfferedFor } from '@/lib/chapters/offer';
import { TOPIC_TREE } from '@/data/topicTree';
import { levelCountsFor } from '@/lib/practice/levelCounts';
import { logError } from '@/lib/logger';

export const dynamic = 'force-dynamic';

/** The topic-tree node a practice link names (database topic and sub-topic key), or ''. */
function nodeIdForPractice(topicId: string, subTopic: string): string {
  const key = subTopic.toLowerCase();
  for (const n of TOPIC_TREE) {
    if (n.dbTopicId === topicId && (n.subTopicKey ?? '').toLowerCase() === key) return n.id;
  }
  return '';
}

// GET /api/practice/level-counts?topicId=&subTopic=&chapter=
//
// How many questions each level can serve in a practice session's pool (the topic, or
// the chapter when the link names one the topic offers), so the practice top bar's level
// select never offers an empty level. The same pool and source switches as serving
// (src/lib/practice/levelCounts.ts). `counts` is null when the counts could not be read:
// the screen then offers every level, as before. Nothing about the child is read.
export async function GET(req: Request) {
  try {
    const studentId = await getAuthenticatedStudentId();
    if (!studentId) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const { searchParams } = new URL(req.url);
    const topicId = (searchParams.get('topicId') ?? '').trim();
    const subTopic = (searchParams.get('subTopic') ?? '').trim();
    if (!topicId || topicId.length > 40 || subTopic.length > 60) {
      return NextResponse.json({ error: 'topicId required' }, { status: 400 });
    }
    const chapter = chapterForPractice(topicId, subTopic, searchParams.get('chapter'));
    const nodeId = nodeIdForPractice(topicId, subTopic);
    const withChapters = !!nodeId && chaptersOfferedFor(nodeId).length > 0;
    const counts = await levelCountsFor(topicId, subTopic, withChapters);
    if (!counts) return NextResponse.json({ counts: null });
    const zero = { easy: 0, medium: 0, hard: 0 };
    return NextResponse.json({ counts: chapter ? counts.chapters[chapter.id] ?? zero : counts.all });
  } catch (err) {
    logError('[practice/level-counts] GET', err);
    return NextResponse.json({ counts: null });
  }
}
