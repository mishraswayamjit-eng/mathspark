import PageHeader from '@/components/ui/PageHeader';
import Card from '@/components/ui/Card';
import ListRow, { StatusPill } from '@/components/ui/ListRow';
import Button from '@/components/ui/Button';
import IconButton from '@/components/ui/IconButton';
import EmptyState from '@/components/ui/EmptyState';
import LoadingState from '@/components/ui/LoadingState';
import SectionTitle from '@/components/ui/SectionTitle';
import { MASTERY_BANDS } from '@/lib/masteryBand';

/**
 * Developer gallery of the shared screen parts (src/components/ui). Every screen is
 * built from these, so this page is the place to check how they look together.
 * Closed in production unless unlocked (the /dev layout).
 */

const TYPE_STEPS: Array<{ cls: string; name: string; use: string }> = [
  { cls: 'font-display text-display', name: 'display 28', use: 'One big number or a celebration' },
  { cls: 'font-display text-heading', name: 'heading 22', use: 'Section titles' },
  { cls: 'font-display text-title', name: 'title 18', use: 'Page title, card and row titles' },
  { cls: 'text-question', name: 'question 19', use: 'The question being asked' },
  { cls: 'text-body', name: 'body 17', use: 'Sentences a child reads' },
  { cls: 'text-label', name: 'label 15', use: 'Row help text, button-side notes' },
  { cls: 'text-caption', name: 'caption 13', use: 'Smallest text allowed: pills, counts' },
];

export default function UiGalleryPage() {
  return (
    <div className="min-h-screen bg-paper pb-24">
      <PageHeader title="Screen parts" subtitle="The shared building blocks" backHref="/dev" avatar />

      <div className="max-w-lg mx-auto px-4 pt-5 space-y-6">
        <section className="space-y-3">
          <SectionTitle>Text sizes</SectionTitle>
          <Card>
            <div className="space-y-3">
              {TYPE_STEPS.map((t) => (
                <div key={t.name}>
                  <p className={`${t.cls} text-ink`}>{t.name}</p>
                  <p className="text-caption text-ink-muted">{t.use}</p>
                </div>
              ))}
            </div>
          </Card>
        </section>

        <section className="space-y-3">
          <SectionTitle>Buttons</SectionTitle>
          <Card>
            <div className="space-y-3">
              <Button full>Primary: the one main action</Button>
              <Button variant="secondary" full>Secondary: the other choice</Button>
              <Button variant="good" full>Good: after a right answer</Button>
              <Button variant="reward" full>Reward: stars and treats</Button>
              <Button full disabled>Not available yet</Button>
              <Button full loading>Saving</Button>
              <div className="flex items-center gap-3">
                <IconButton label="Close">✕</IconButton>
                <IconButton label="Sound on">🔊</IconButton>
                <Button variant="secondary" href="/dev">A link that looks like a button</Button>
              </div>
            </div>
          </Card>
        </section>

        <section className="space-y-3">
          <SectionTitle link={{ label: 'See all', href: '/dev' }}>Cards</SectionTitle>
          <Card pop>
            <p className="text-caption text-ink-muted">Emphasised card: one per screen</p>
            <p className="font-display text-title text-ink mt-1">Start with Fractions</p>
            <p className="text-label text-ink-muted mt-1">Ink outline and a hard shadow mark the main thing to do.</p>
          </Card>
          <Card>
            <p className="font-display text-title text-ink">Plain card</p>
            <p className="text-label text-ink-muted mt-1">White, 2px line border, 16px padding.</p>
          </Card>
          <Card accent="success">
            <p className="font-display text-title text-ink">Card with a status edge</p>
            <p className="text-label text-ink-muted mt-1">The edge says something: a win, a next step.</p>
          </Card>
        </section>

        <section className="space-y-3">
          <SectionTitle>Rows</SectionTitle>
          <ListRow href="/dev" emoji="🍕" title="Fractions" sub="Next: adding unlike fractions" progress={40} pop />
          <ListRow href="/dev" emoji="⚖️" title="Equations" sub="12 of 12 done" status={{ label: 'Mastered', tone: 'success' }} />
          <ListRow href="/dev" emoji="✨" title="Watch it move" sub="See the working, line by line" status={{ label: 'New', tone: 'action' }} />
          <ListRow emoji="🔒" title="Not open yet" sub="Finish Fractions first" disabled />
          <ListRow title="A row with no picture" sub="For plain settings lists" href="/dev" />
        </section>

        <section className="space-y-3">
          <SectionTitle>How well I know a topic</SectionTitle>
          <Card>
            <div className="space-y-3">
              {MASTERY_BANDS.map((b, i) => (
                <div key={b.id} className="flex items-center gap-3">
                  <span className={`w-28 shrink-0 text-caption ${b.text}`}>{b.label}</span>
                  <span className="ui-meter flex-1 h-2.5">
                    <span className={`block h-full ${b.bar}`} style={{ width: `${i * 24 + 4}%` }} />
                  </span>
                  <span className={`shrink-0 rounded-full border-2 px-2.5 py-0.5 text-caption ${b.soft} ${b.text} ${b.border}`}>
                    {b.label}
                  </span>
                </div>
              ))}
            </div>
          </Card>
          <div className="flex flex-wrap gap-2">
            <StatusPill label="Neutral" />
            <StatusPill label="Done" tone="success" />
            <StatusPill label="Strong" tone="strong" />
            <StatusPill label="Hint" tone="hint" />
            <StatusPill label="Try again" tone="retry" />
            <StatusPill label="New" tone="action" />
          </div>
        </section>

        <section className="space-y-3">
          <SectionTitle>Nothing here yet</SectionTitle>
          <EmptyState
            title="No practice yet"
            line="Try a few questions and your topics will show up here."
            action={{ label: 'Start practising', href: '/dev' }}
          />
        </section>

        <section className="space-y-3">
          <SectionTitle>While things arrive</SectionTitle>
          <LoadingState rows={2} />
          <LoadingState rows={1} shape="card" />
        </section>
      </div>
    </div>
  );
}
