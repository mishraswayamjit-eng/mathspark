import type { ReactNode } from 'react';
import PageHeader from '@/components/ui/PageHeader';
import Card from '@/components/ui/Card';

// The frame of every sign-in and account screen: the shared header with a back
// arrow, then one card with a friendly heading, then anything that goes below.

export interface AuthScreenProps {
  /** Header title, for example "Parent sign in". */
  title: string;
  backHref: string;
  backLabel?: string;
  emoji: string;
  heading: string;
  line?: ReactNode;
  children: ReactNode;
  /** Links and other choices under the card. */
  below?: ReactNode;
}

export default function AuthScreen({ title, backHref, backLabel, emoji, heading, line, children, below }: AuthScreenProps) {
  return (
    <div className="min-h-screen bg-paper animate-fade-in">
      <PageHeader title={title} backHref={backHref} backLabel={backLabel} />
      <div className="px-4 py-6 space-y-4">
        <Card pop pad="lg">
          <div className="text-center mb-5">
            <div className="text-display mb-2" aria-hidden="true">{emoji}</div>
            <h2 className="font-display text-heading text-ink">{heading}</h2>
            {line ? <p className="text-label text-ink-muted mt-1">{line}</p> : null}
          </div>
          {children}
        </Card>
        {below}
      </div>
    </div>
  );
}

/** A text link that is still a 48px touch target. */
export const textLinkClass =
  'inline-flex items-center justify-center min-h-[48px] px-2 text-label font-extrabold text-action underline underline-offset-4';
