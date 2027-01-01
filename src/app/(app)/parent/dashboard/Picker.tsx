import type { ReactNode } from 'react';
import Link from 'next/link';
import Button from '@/components/ui/Button';
import Icon from '@/components/ui/Icon';
import { TOPIC_FAMILIES, topicFamilyClasses } from '@/data/topicColors';
import { displayName } from '@/lib/displayName';
import { FormMessage } from '../../auth/_parts/Field';
import ParentFrame from '../_parts/ParentFrame';
import type { Child } from './parts';
import { ACCOUNT_CHILD_LIMIT } from '@/lib/billing/plans';

// "Who's practising?": the first screen a signed-in parent with at least one
// child lands on (Notebook look, calm). A centred heading, one big tile per
// child (the first letter of the name on a colour of its own), an "Add a child"
// tile, and "Manage children" for the cards (reports, PINs, edit, remove).
// Tapping a child does what "Practise" on a card does (page.tsx passes the same
// handler), and locks the grown-up area again: Manage children, the reports and
// Add a child ask for the parent password (src/lib/parent/grownUpLock.ts).
// Presentational: no hooks, so the dev story can draw it.
//
//   Phone     two tiles a row, the heading above, "Manage children" under them
//   Tablet    three or four a row, bigger tiles
//   Laptop    all in one row (at most 5 children plus "Add a child")

/** The most children one parent account can have (the plan catalogue, src/lib/billing/plans.ts). */
export const MAX_CHILDREN = ACCOUNT_CHILD_LIMIT;

/** Each child's tile colour, by their place in the list: the deep shade of a topic family. */
export function avatarClass(index: number): string {
  return topicFamilyClasses(TOPIC_FAMILIES[index % TOPIC_FAMILIES.length]).bgDeep;
}

/** The first letter of the shown name, or "?" for a name with none. */
export function avatarInitial(name: string): string {
  return Array.from(displayName(name))[0] ?? '?';
}

const TILE = 'w-[132px] min-[400px]:w-[148px] tab:w-[168px] lap:w-[184px]';
const FACE =
  'w-full aspect-square rounded-card border-2 grid place-items-center motion-safe:transition-transform ui-press';

/** While the children load: the real header, the heading, and two blank tiles. */
export function PickerSkeleton() {
  return (
    <ParentFrame header={{ title: 'Parent dashboard' }}>
      <div role="status" aria-live="polite" className="flex flex-col items-center pt-6 tab:pt-12 lap:pt-16">
        <span className="sr-only">Getting your children&apos;s details</span>
        <div aria-hidden="true" className="flex flex-col items-center w-full">
          <div className="h-8 w-60 max-w-full rounded-full bg-line motion-safe:animate-pulse" />
          <div className="mt-8 tab:mt-10 flex flex-wrap justify-center gap-x-4 tab:gap-x-6">
            {[0, 1].map((i) => (
              <div key={i} className={`${TILE} flex flex-col items-center gap-2`}>
                <div className="w-full aspect-square rounded-card bg-line motion-safe:animate-pulse" />
                <div className="h-5 w-3/4 rounded-full bg-line motion-safe:animate-pulse" />
              </div>
            ))}
          </div>
        </div>
      </div>
    </ParentFrame>
  );
}

/** All the picker needs (and all the server sends while the grown-up area is locked). */
export type PickerChild = Pick<Child, 'id' | 'name' | 'grade'>;

export interface PickerProps {
  /** The parent's first name as typed (shown with a capital), or '' when not known. */
  parentName: string;
  kids: PickerChild[];
  /** The child whose practice is opening. */
  openingId: string | null;
  /** The child whose practice could not be opened just now. */
  failedId: string | null;
  onPick: (child: PickerChild) => void;
  /** Where "Manage children" goes (the dashboard cards). */
  manageHref: string;
  /** The header's right-hand slot (Sign out). */
  right?: ReactNode;
}

export function Picker({ parentName, kids, openingId, failedId, onPick, manageHref, right }: PickerProps) {
  const shownParent = displayName(parentName);
  const failed = failedId ? kids.find((k) => k.id === failedId) : undefined;
  return (
    <ParentFrame
      header={{
        title: shownParent ? `Hi, ${shownParent}` : 'Hi',
        subtitle: 'Parent dashboard',
        right,
      }}
    >
      <section aria-labelledby="picker-title" className="flex flex-col items-center text-center pt-6 tab:pt-12 lap:pt-16">
        <h2 id="picker-title" className="font-display text-display text-ink">Who&apos;s practising?</h2>
        <p className="text-body text-ink-muted mt-1.5">Tap a name to open MathSpark as that child.</p>

        <ul className="mt-8 tab:mt-10 flex flex-wrap justify-center gap-x-4 gap-y-6 tab:gap-x-6 tab:gap-y-8 max-w-full">
          {kids.map((child, i) => {
            const name = displayName(child.name);
            const opening = openingId === child.id;
            return (
              <li key={child.id} className={TILE}>
                <button
                  type="button"
                  onClick={() => onPick(child)}
                  disabled={openingId !== null}
                  aria-busy={opening || undefined}
                  className="group w-full flex flex-col items-center gap-2 rounded-card disabled:cursor-wait"
                >
                  <span
                    aria-hidden="true"
                    className={`${FACE} ui-edge border-line-strong ${avatarClass(i)} group-hover:-translate-y-0.5`}
                  >
                    <span className="font-display text-board tab:text-board-lg text-white leading-none">{avatarInitial(child.name)}</span>
                  </span>
                  <span className="block w-full font-display text-title text-ink [overflow-wrap:anywhere]">
                    <span className="sr-only">Practise as </span>{name}
                  </span>
                  <span className="block text-label text-ink-muted -mt-1.5">
                    {opening ? 'Opening…' : `Grade ${child.grade}`}
                  </span>
                </button>
              </li>
            );
          })}

          {kids.length < MAX_CHILDREN && (
            <li className={TILE}>
              <Link href="/parent/add-child" className="group w-full flex flex-col items-center gap-2 rounded-card">
                <span
                  aria-hidden="true"
                  className={`${FACE} border-dashed border-line-strong bg-card group-hover:bg-soft group-hover:-translate-y-0.5`}
                >
                  <Icon name="child" size={56} tone="action" className="text-ink" />
                </span>
                <span className="block w-full font-display text-title text-ink">Add a child</span>
                <span className="block text-label text-ink-muted -mt-1.5">Up to {MAX_CHILDREN}</span>
              </Link>
            </li>
          )}
        </ul>

        {failed && (
          <div className="mt-6 w-full max-w-md">
            <FormMessage>{`We couldn't open ${displayName(failed.name)}'s practice just now. Please try again.`}</FormMessage>
          </div>
        )}

        <div className="mt-10 tab:mt-12">
          <Button variant="secondary" href={manageHref} icon="settings">
            Manage children
          </Button>
        </div>
        <p className="text-label text-ink-muted mt-3 max-w-md">
          Progress reports, login PINs, names and grades are under Manage children. It is for grown-ups, so it may ask for your password.
        </p>
      </section>
    </ParentFrame>
  );
}
