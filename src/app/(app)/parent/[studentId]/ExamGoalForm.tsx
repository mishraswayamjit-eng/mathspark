'use client';

import { useEffect, useState } from 'react';
import Button from '@/components/ui/Button';
import Card from '@/components/ui/Card';
import { logError } from '@/lib/logger';
import { TARGET_SCORE_MAX } from '@/lib/parentLink/examGoal';
import Field, { inputClass } from '../../auth/_parts/Field';

// The parent sets their child's exam date and target score. Shown on the
// parent's page for one child; saves to POST /api/parent/children/[id]/goal.

type Note = { kind: 'saved' | 'problem'; text: string } | null;

export default function ExamGoalForm({ studentId, childName }: { studentId: string; childName: string }) {
  const [ready, setReady] = useState(false);
  const [examDate, setExamDate] = useState('');
  const [target, setTarget] = useState('');
  const [saving, setSaving] = useState(false);
  const [note, setNote] = useState<Note>(null);

  useEffect(() => {
    let live = true;
    fetch(`/api/parent/children/${encodeURIComponent(studentId)}/goal`)
      .then(async (res) => {
        if (!live || !res.ok) return;
        const data: { examDate: string | null; targetScore: number | null } = await res.json();
        setExamDate(data.examDate ?? '');
        setTarget(data.targetScore ? String(data.targetScore) : '');
        setReady(true);
      })
      .catch((err) => logError('[parent/goal] load', err));
    return () => { live = false; };
  }, [studentId]);

  // Nothing is shown until the goal has loaded for a parent who may change it.
  if (!ready) return null;

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setNote(null);
    const score = target.trim() === '' ? null : Number(target);
    if (score !== null && (!Number.isInteger(score) || score < 1 || score > TARGET_SCORE_MAX)) {
      setNote({ kind: 'problem', text: `The target score is a whole number from 1 to ${TARGET_SCORE_MAX}.` });
      return;
    }
    setSaving(true);
    try {
      const res = await fetch(`/api/parent/children/${encodeURIComponent(studentId)}/goal`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ examDate, targetScore: score }),
      });
      if (res.ok) setNote({ kind: 'saved', text: 'Saved.' });
      else if (res.status === 400) {
        const data: { error?: string } = await res.json();
        setNote({ kind: 'problem', text: data.error || 'Please check the date and the score.' });
      } else setNote({ kind: 'problem', text: "We couldn't save that. Please try again." });
    } catch (err) {
      logError('[parent/goal] save', err);
      setNote({ kind: 'problem', text: "We couldn't save that. Please try again." });
    } finally {
      setSaving(false);
    }
  }

  return (
    <Card as="section" className="mt-3" aria-label="Exam goal">
      <h2 className="text-title text-ink mb-1">Exam goal</h2>
      <p className="text-label text-ink-muted mb-4">
        Set the exam date and a target score, and {childName}&apos;s plan will work towards them.
      </p>
      <form onSubmit={save} className="space-y-4">
        <div>
          <label htmlFor="goal-exam-date" className="block text-label font-extrabold text-ink mb-1.5">Exam date</label>
          <input
            id="goal-exam-date"
            type="date"
            value={examDate}
            onChange={(e) => { setExamDate(e.target.value); setNote(null); }}
            className={inputClass}
          />
        </div>
        <Field
          id="goal-target-score" label={`Target score (out of ${TARGET_SCORE_MAX})`} inputMode="numeric" maxLength={2}
          value={target} onChange={(v) => { setTarget(v.replace(/\D/g, '').slice(0, 2)); setNote(null); }}
          help="Leave empty if you don't want to set one yet."
        />
        {note ? (
          <p
            role={note.kind === 'problem' ? 'alert' : 'status'}
            className={`text-label font-bold text-ink border-2 rounded-control px-3 py-2 text-center ${
              note.kind === 'problem' ? 'bg-retry-soft border-retry' : 'bg-success-soft border-success'
            }`}
          >
            {note.text}
          </p>
        ) : null}
        <Button type="submit" full loading={saving}>Save exam goal</Button>
      </form>
    </Card>
  );
}
