import { getAuthenticatedStudentId } from '@/lib/studentAuth';
import { addSpeechSigs, type VoiceSigs } from '@/lib/speech/voiceSign';
import { stockReactionLines } from '@/lib/tutor/stockLines';
import { logError } from '@/lib/logger';

export const dynamic = 'force-dynamic';

// The signatures depend only on the server secret, the voice cache version and
// the fixed lines, so one copy per server instance is enough.
let cached: VoiceSigs | null = null;

/**
 * GET /api/voice/reaction-sigs → { voiceSigs }
 *
 * Signatures for the tutor's fixed reaction lines ("Nicely done.", "Take your
 * time."), so the voice can fetch them from the shared, cached GET
 * /api/voice/say instead of making each one again through POST. Lines that
 * say the child's name, or numbers and topics, are not included (see
 * stockReactionLines). Signed-in children only.
 */
export async function GET() {
  let studentId: string | null = null;
  try {
    studentId = await getAuthenticatedStudentId();
  } catch (err) {
    logError('[voice/reaction-sigs] could not confirm the signed-in child', err);
    return Response.json({ error: 'Unavailable' }, { status: 503, headers: { 'Cache-Control': 'no-store' } });
  }
  if (!studentId) {
    return Response.json({ error: 'Unauthorized' }, { status: 401, headers: { 'Cache-Control': 'no-store' } });
  }
  if (!cached) cached = addSpeechSigs({}, stockReactionLines());
  return Response.json({ voiceSigs: cached }, { headers: { 'Cache-Control': 'private, max-age=3600' } });
}
