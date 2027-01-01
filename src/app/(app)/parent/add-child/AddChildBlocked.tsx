import Card from '@/components/ui/Card';
import Button from '@/components/ui/Button';
import type { AddChildBlock } from '@/lib/billing/addChild';
import IconDisc from '../_parts/IconDisc';

// Add a child when the family's plan has no free place (only with payments
// on: src/lib/billing/addChild.ts). A calm note for the grown-up, never a fault
// message. It says what would make room and, when a bigger plan or an extra
// place would, leads to "Your plan" (/parent/plan) to choose it. Presentational:
// the dev story draws it (/dev/parents-story?view=add-child-full).

/** The note from a refused add, or null when the reply is not one. */
export function blockFromReply(body: unknown): AddChildBlock | null {
  if (!body || typeof body !== 'object') return null;
  const block = (body as { block?: unknown }).block;
  if (!block || typeof block !== 'object') return null;
  const { title, line } = block as { title?: unknown; line?: unknown };
  return typeof title === 'string' && typeof line === 'string' ? (block as AddChildBlock) : null;
}

/** Is there something to choose on "Your plan" that would make room? */
export function blockHasPlans(block: AddChildBlock): boolean {
  return block.upgradeTo.length > 0 || block.extraPlacePaise !== null;
}

export default function AddChildBlocked({
  block,
  backHref = '/parent/dashboard',
  plansHref = '/parent/plan',
}: { block: AddChildBlock; backHref?: string; plansHref?: string }) {
  const plans = blockHasPlans(block);
  return (
    <Card pop pad="lg">
      <div className="text-center" role="status">
        <IconDisc name="child" size="lg" className="mx-auto mb-3" />
        <h2 className="font-display text-heading tab:text-display text-ink">{block.title}</h2>
        <p className="text-body text-ink-muted mt-1.5">{block.line}</p>
      </div>
      <div className="mt-6 space-y-3">
        {plans && (
          <Button full href={plansHref} iconEnd="arrow-right">
            See plans
          </Button>
        )}
        <Button variant="secondary" full href={backHref}>
          Back to the parent dashboard
        </Button>
      </div>
    </Card>
  );
}
