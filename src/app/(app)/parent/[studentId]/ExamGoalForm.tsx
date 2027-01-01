'use client';

import { useEffect, useState } from 'react';
import Button from '@/components/ui/Button';
import Card from '@/components/ui/Card';
import { logError } from '@/lib/logger';
import { repliedLocked } from '@/lib/parent/grownUpLock';
import { TARGET_SCORE_MAX } from '@/lib/parentLink/examGoal';
import Field, { inputClass } from '../../auth/_parts/Field';
import IconDisc from '../_parts/IconDisc';

// The parent sets their child's exam date and target score. Shown on the
// parent's page for one child; saves to POST /api/parent/children/[id]/goal.

type Note = { kind: 'saved' | 'problem'; text: string } | null;

export interface ExamGoalFormProps {
  studentId: string;
  childName: string;
  /**
   * Developer stories only (no database): start from this goal instead of
   * loading it. Saving still goes to the API as usual.
   */
  preview?: { examDate: string; targetScore: number | null };
  /** The grown-up area locked meanwhile (the parent lock): the page asks for the password. */
  onLocked?: () => void;
}

export default function ExamGoalForm({ studentId, childName, preview, onLocked }: ExamGoalFormProps) {
  const [ready, setReady] = useState(preview !== undefined);
  const [examDate, setExamDate] = useState(preview?.examDate ?? '');
  const [target, setTarget] = useState(preview?.targetScore ? String(preview.targetScore) : '');
  const [saving, setSaving] = useState(false);
  const [note, setNote] = useState<Note>(null);

  const previewing = preview !== undefined;
  useEffect(() => {
    if (previewing) return;
    let live = true;
    fetch(`/api/parent/children/${encodeURIComponent(studentId)}/goal`)
      .then(async (res) => {
        if (live && (await repliedLocked(res))) { onLocked?.(); return; }
        if (!live || !res.ok) return;
        const data: { examDate: string | null; targetScore: number | null } = await res.json();
        setExamDate(data.examDate ?? '');
        setTarget(data.targetScore ? String(data.targetScore) : '');
        setReady(true);
      })
      .catch((err) => logError('[parent/goal] load', err));
    return () => { live = false; };
  }, [studentId, previewing]);  // eslint-disable-line react-hooks/exhaustive-deps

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
      if (await repliedLocked(res)) { onLocked?.(); return; }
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
    <Card as="section" pad="lg" aria-label="Exam goal">
      <div className="flex items-start gap-3 mb-4">
        <IconDisc name="target" tone="sparky" size="sm" />
        <div className="min-w-0">
          <h2 className="font-display text-title text-ink">Exam goal</h2>
          <p className="text-label text-ink-muted">
            Set the exam date and a target score, and {childName}&apos;s plan will work towards them.
          </p>
        </div>
      </div>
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
