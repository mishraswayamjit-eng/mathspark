'use client';

import { useRef, useState } from 'react';
import Button from '@/components/ui/Button';
import { useDialogFocus } from '@/components/ui/useDialogFocus';
import { CHILD_GRADES, CHILD_NAME_MAX } from '@/lib/parent/childEdit';
import { displayName } from '@/lib/displayName';
import Field, { FormMessage, inputClass } from '../../auth/_parts/Field';
import type { Child } from './parts';

// "Edit" on a child's card: change the first name and the grade (the grades a
// parent can pick when adding a child). The page sends the change
// (PATCH /api/parent/children/[childId]); this dialog only holds what is typed.
// Keyboard: useDialogFocus (focus in, Tab kept inside, Escape closes, focus back).

export interface EditChildDialogProps {
  child: Pick<Child, 'id' | 'name' | 'grade'>;
  /** The change is being saved. */
  saving: boolean;
  /** A plain message when the change did not go through. */
  error: string | null;
  onSave: (edit: { name: string; grade: number }) => void;
  onCancel: () => void;
}

export default function EditChildDialog({ child, saving, error, onSave, onCancel }: EditChildDialogProps) {
  const ref = useRef<HTMLDivElement>(null);
  const [name, setName] = useState(child.name);
  const [grade, setGrade] = useState(child.grade);
  useDialogFocus(ref, () => { if (!saving) onCancel(); });

  const trimmed = name.trim();
  const unchanged = trimmed === child.name && grade === child.grade;
  const titleId = `edit-child-title-${child.id}`;

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!trimmed || unchanged || saving) return;
    onSave({ name: trimmed, grade });
  }

  return (
    <div className="fixed inset-0 bg-ink/60 z-[70] flex items-center justify-center p-4">
      <div
        ref={ref}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="bg-card rounded-card border-outline border-line-strong p-6 w-full max-w-sm shadow-pop animate-card-pop focus:outline-none"
      >
        <h2 id={titleId} className="font-display text-title text-ink">
          {`Edit ${displayName(child.name) || 'child'}`}
        </h2>
        <form onSubmit={submit} className="space-y-4 mt-4">
          <Field
            id={`edit-name-${child.id}`}
            label="Child's first name"
            autoComplete="off"
            value={name}
            onChange={setName}
            maxLength={CHILD_NAME_MAX}
            required
            invalid={!trimmed}
          />
          <div>
            <label htmlFor={`edit-grade-${child.id}`} className="block text-label font-extrabold text-ink mb-1.5">
              Grade
            </label>
            <select
              id={`edit-grade-${child.id}`}
              value={grade}
              onChange={(e) => setGrade(Number(e.target.value))}
              className={inputClass}
            >
              {CHILD_GRADES.map((g) => (
                <option key={g} value={g}>Grade {g}</option>
              ))}
            </select>
          </div>

          <FormMessage>{error}</FormMessage>

          <div className="flex gap-2">
            <Button variant="secondary" onClick={onCancel} disabled={saving}>Cancel</Button>
            <Button type="submit" full loading={saving} disabled={!trimmed || unchanged}>Save</Button>
          </div>
        </form>
      </div>
    </div>
  );
}
