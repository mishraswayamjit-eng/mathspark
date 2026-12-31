import type { ReactNode } from 'react';
import PageHeader from '@/components/ui/PageHeader';
import Card from '@/components/ui/Card';
import Icon, { type IconName, type IconTone } from '@/components/ui/Icon';
import { WidePage } from '@/components/ui/PageColumn';
import Sparky, { type SparkyMood } from '@/components/Sparky';

// The frame of every sign-in and account screen (Notebook look): the shared
// header with a back arrow, then one card on the graph paper with a friendly
// heading, then anything that goes below. No app navigation at any width.
//
// Two moods:
//  - grown-up screens (parent sign-in, account, links, the weekly email): calm.
//    A drawn icon at the top of the card, no Sparky, no tape, no doodles.
//  - the child's sign-in (`sparky`): Sparky hosts. On a phone he sits at the top
//    of the card; from `tab` he stands beside it, and the card wears the tape.
//
// Layout: phone, one column. Tablet: the card (at most 520px) centred, Sparky
// beside it on the child's screen. Laptop: the card and the choices under it
// sit side by side, so the page is never one stretched column.

export interface AuthScreenProps {
  /** Header title, for example "Parent sign in". */
  title: string;
  backHref: string;
  backLabel?: string;
  /** The drawn icon at the top of the card (grown-up screens). */
  icon?: IconName;
  /** The icon's fill. Default the action wash. */
  iconTone?: IconTone;
  /** The child's screens: Sparky hosts with this face (replaces the icon). */
  sparky?: SparkyMood;
  heading: string;
  line?: ReactNode;
  children: ReactNode;
  /** Links and other choices under the card (beside it on a laptop). */
  below?: ReactNode;
}

export default function AuthScreen({
  title,
  backHref,
  backLabel,
  icon,
  iconTone = 'action',
  sparky,
  heading,
  line,
  children,
  below,
}: AuthScreenProps) {
  const child = sparky !== undefined;

  const head = (
    <div className="text-center mb-6">
      {child ? (
        // Phone: Sparky at the top of the card. From `tab` he stands beside it.
        <span className="flex justify-center mb-2 tab:hidden" aria-hidden="true">
          <Sparky mood={sparky} size={72} />
        </span>
      ) : icon ? (
        <span
          className="mx-auto mb-3 w-16 h-16 rounded-full bg-soft border-2 border-line-strong grid place-items-center text-ink"
          aria-hidden="true"
        >
          <Icon name={icon} size={34} tone={iconTone} />
        </span>
      ) : null}
      <h2 className="font-display text-heading tab:text-display text-ink">{heading}</h2>
      {line ? <p className="text-body text-ink-muted mt-1.5 max-w-[40ch] mx-auto">{line}</p> : null}
    </div>
  );

  const card = (
    <Card pop pad="lg" tape={child} className={child ? 'mt-3 tab:mt-4' : ''}>
      {head}
      {children}
    </Card>
  );

  return (
    <WidePage>
      <div className="min-h-screen bg-paper animate-fade-in">
        <div className="mx-auto w-full tab:max-w-[920px] lap:max-w-[1120px]">
          <PageHeader title={title} backHref={backHref} backLabel={backLabel} />
          <div className="px-4 pt-6 pb-16 tab:pt-4">
            {child ? (
              <div
                className={`grid gap-5 tab:grid-cols-[150px_minmax(0,520px)] tab:justify-center tab:gap-x-8 ${
                  below ? 'lap:grid-cols-[170px_minmax(0,520px)_minmax(0,300px)] lap:items-start' : ''
                }`}
              >
                <div className="hidden tab:flex justify-end pt-24" aria-hidden="true">
                  <Sparky mood={sparky} size={140} idle />
                </div>
                <div className="min-w-0">{card}</div>
                {below ? <div className="min-w-0 space-y-4 tab:col-start-2 lap:col-start-3 lap:pt-4">{below}</div> : null}
              </div>
            ) : (
              <div
                className={`grid gap-5 mx-auto w-full max-w-[520px] ${
                  below ? 'lap:max-w-none lap:grid-cols-[minmax(0,520px)_minmax(0,320px)] lap:justify-center lap:gap-x-8 lap:items-start' : ''
                }`}
              >
                <div className="min-w-0">{card}</div>
                {below ? <div className="min-w-0 space-y-4">{below}</div> : null}
              </div>
            )}
          </div>
        </div>
      </div>
    </WidePage>
  );
}

/** A text link that is still a 48px touch target. */
export const textLinkClass =
  'inline-flex items-center justify-center min-h-[48px] px-2 text-label font-extrabold text-action underline underline-offset-4';
