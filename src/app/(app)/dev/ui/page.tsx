import type { ReactNode } from 'react';
import PageHeader from '@/components/ui/PageHeader';
import { WidePage } from '@/components/ui/PageColumn';
import Panes from '@/components/ui/Panes';
import Card from '@/components/ui/Card';
import ListRow, { StatusPill, type RowTone } from '@/components/ui/ListRow';
import Button from '@/components/ui/Button';
import IconButton from '@/components/ui/IconButton';
import EmptyState from '@/components/ui/EmptyState';
import LoadingState from '@/components/ui/LoadingState';
import ErrorScreen from '@/components/ui/ErrorScreen';
import LoadFailed from '@/components/ui/LoadFailed';
import StopMark from '@/components/ui/StopMark';
import SectionTitle from '@/components/ui/SectionTitle';
import Icon, { ICON_NAMES, type IconName } from '@/components/ui/Icon';
import { ICON_TONE_NAMES } from '@/components/ui/iconTones';
import TopicSticker from '@/components/ui/TopicSticker';
import MasteryDots from '@/components/ui/MasteryDots';
import Note from '@/components/ui/Note';
import Stamp from '@/components/ui/Stamp';
import Highlight from '@/components/ui/Highlight';
import PencilPath from '@/components/ui/PencilPath';
import Sparky from '@/components/Sparky';
import { SPARKY_FACES } from '@/components/sparkyMoods';
import { MASTERY_BANDS } from '@/lib/masteryBand';
import { TOPIC_FAMILIES, topicFamilyClasses, type TopicFamily } from '@/data/topicColors';

/**
 * The review page for the Notebook look (design/DESIGN.md): colours, type,
 * every drawn icon, Sparky's faces, every shared part in every state, the
 * notebook parts, and a few parts put together. Needs no database and no
 * sign-in. Look at it at 390, 820, 1180 and 1440 wide.
 * Closed in production unless unlocked (the /dev layout).
 */

// ── Data for the page ───────────────────────────────────────────────────────

const CORE: Array<{ cls: string; name: string; use: string }> = [
  { cls: 'bg-ink', name: 'ink', use: 'Text, outlines, hard shadows, the rail' },
  { cls: 'bg-ink-muted', name: 'ink-muted', use: 'Second-line text' },
  { cls: 'bg-canvas', name: 'canvas', use: 'The paper' },
  { cls: 'bg-card', name: 'card', use: 'Cards, buttons' },
  { cls: 'bg-soft', name: 'soft', use: 'Quiet fills, tracks' },
  { cls: 'bg-line', name: 'line', use: 'Plain 2px outlines' },
  { cls: 'bg-action', name: 'action', use: 'Do this: the one main button' },
  { cls: 'bg-action-soft', name: 'action-soft', use: 'Lit tab, chosen not checked' },
  { cls: 'bg-success', name: 'success', use: 'Right and mastered only' },
  { cls: 'bg-success-soft', name: 'success-soft', use: 'Right answer wash' },
  { cls: 'bg-retry', name: 'retry', use: 'Not quite (kind words only)' },
  { cls: 'bg-retry-soft', name: 'retry-soft', use: 'Not quite wash' },
  { cls: 'bg-hint', name: 'hint', use: 'Help: hints, notes' },
  { cls: 'bg-hint-ink', name: 'hint-ink', use: 'Text on hint yellow' },
  { cls: 'bg-star', name: 'star', use: 'Stars, XP, rewards' },
];

const ACCENTS: Array<{ cls: string; name: string; use: string }> = [
  { cls: 'bg-hl', name: 'hl', use: 'Highlighter' },
  { cls: 'bg-hl-mint', name: 'hl-mint', use: 'What changed' },
  { cls: 'bg-sparky', name: 'sparky', use: 'Sparky, washi tape' },
  { cls: 'bg-margin', name: 'margin', use: 'Laptop margin line' },
  { cls: 'bg-[color:var(--color-icon-action)]', name: 'icon-action', use: 'Default icon fill' },
  { cls: 'bg-[color:var(--color-icon-retry)]', name: 'icon-retry', use: 'Retry icon fill' },
];

const FAMILY: Record<TopicFamily, { name: string; sample: string; topics: string }> = {
  parts: { name: 'Parts', sample: 'gr5_fractions', topics: 'Fractions, percentage and money, profit and loss, simple interest' },
  algebra: { name: 'Algebra', sample: 'gr5_equations', topics: 'Expressions, equations, sequences, BODMAS, integers, puzzles' },
  number: { name: 'Number', sample: 'gr5_decimals', topics: 'Place value, the four operations, decimals, units, squares and roots' },
  comparing: { name: 'Comparing', sample: 'gr5_variation', topics: 'Ratio and variation, speed, HCF and LCM, factors and primes, ages' },
  shape: { name: 'Shape and data', sample: 'gr5_angles', topics: 'Angles, triangles, quadrilaterals, circle, time and calendar, data' },
};

const TYPE_STEPS: Array<{ cls: string; name: string; use: string }> = [
  { cls: 'font-display text-board-lg', name: 'board-lg 60', use: 'Maths on the lesson board, laptop' },
  { cls: 'font-display text-board', name: 'board 44', use: 'Maths on the lesson board, tablet' },
  { cls: 'text-stage', name: 'stage 30', use: 'The question on the practice stage (wide screens)' },
  { cls: 'font-display text-display', name: 'display 28', use: 'Page titles from tab, a big number' },
  { cls: 'font-display text-heading', name: 'heading 22', use: 'Section titles' },
  { cls: 'font-display text-title', name: 'title 18', use: 'Card and row titles, phone page title' },
  { cls: 'text-question', name: 'question 19', use: 'The question being asked (phone)' },
  { cls: 'text-body', name: 'body 17', use: 'Sentences a child reads' },
  { cls: 'text-label', name: 'label 15', use: 'Row help text, counts' },
  { cls: 'text-caption', name: 'caption 13', use: 'Smallest text allowed: pills, chips' },
  { cls: 'font-hand text-question', name: 'hand 19', use: 'Margin notes only, never needed to answer' },
];

const ICON_GROUPS: Array<{ name: string; icons: IconName[] }> = [
  { name: 'Navigation', icons: ['home', 'learn', 'practise', 'progress'] },
  {
    name: 'Topics',
    icons: [
      'place-value', 'add-subtract', 'multiply-divide', 'factors', 'hcf-lcm', 'fractions', 'decimals', 'measure',
      'squares', 'integers', 'bodmas', 'algebra', 'equations', 'sequences', 'puzzle', 'ratio', 'percentage',
      'profit-loss', 'interest', 'speed', 'ages', 'counting', 'geometry', 'angles', 'triangles', 'quadrilaterals',
      'circle', 'area', 'cube', 'time', 'data', 'paper',
    ],
  },
  {
    name: 'Controls',
    icons: [
      'play', 'pause', 'back', 'next', 'arrow-right', 'prev-step', 'next-step', 'replay', 'speed-dial', 'sound-on',
      'sound-off', 'close', 'check', 'chevron-right', 'chevron-left', 'chevron-down', 'chevron-up', 'expand', 'edit', 'hint', 'pencil-pad', 'eraser',
      'flag', 'share', 'camera', 'mic', 'send', 'settings', 'search',
    ],
  },
  { name: 'Rewards', icons: ['streak', 'star', 'trophy', 'league', 'badge', 'target', 'rocket', 'sparkle'] },
  { name: 'States', icons: ['lock', 'unlock', 'clock', 'calendar'] },
  { name: 'Things and people', icons: ['book', 'lightbulb', 'cards', 'chat', 'mail', 'child', 'parent'] },
];
const GROUPED = new Set<string>(ICON_GROUPS.flatMap((g) => g.icons));
const UNGROUPED = ICON_NAMES.filter((n) => !GROUPED.has(n));

const PILL_TONES: Array<{ tone: RowTone; label: string }> = [
  { tone: 'neutral', label: 'Medium' },
  { tone: 'action', label: 'New' },
  { tone: 'success', label: 'Done' },
  { tone: 'strong', label: 'Strong' },
  { tone: 'hint', label: 'Hint used' },
  { tone: 'retry', label: 'Try again' },
];

// A gentle S through three stops, in a 400 x 120 box.
const PATH_D = 'M24 96C90 96 110 24 200 24S310 96 376 96';

// ── Page furniture ──────────────────────────────────────────────────────────

function Section({ id, title, note, children }: { id: string; title: string; note?: string; children: ReactNode }) {
  return (
    <section aria-labelledby={id} className="space-y-4">
      <div>
        <h2 id={id} className="font-display text-heading text-ink">{title}</h2>
        {note ? <p className="text-label text-ink-muted max-w-[70ch]">{note}</p> : null}
      </div>
      {children}
    </section>
  );
}

function Label({ children }: { children: ReactNode }) {
  return <p className="text-caption text-ink-muted">{children}</p>;
}

function Swatch({ cls, name, use }: { cls: string; name: string; use: string }) {
  return (
    <div className="min-w-0">
      <div className={`h-12 rounded-tile border-2 border-line-strong ${cls}`} />
      <p className="text-label text-ink mt-1.5">{name}</p>
      <p className="text-caption text-ink-muted">{use}</p>
    </div>
  );
}

// ── The page ────────────────────────────────────────────────────────────────

export default function UiGalleryPage() {
  return (
    <WidePage className="min-h-screen pb-16">
      <PageHeader title="Notebook look" subtitle="Every part, icon and face in one place" backHref="/dev" avatar />

      <div className="px-4 tab:px-0 pt-5 space-y-12 max-w-[1240px]">
        {/* ── Colours ─────────────────────────────────────────────────── */}
        <Section
          id="colours"
          title="Colours"
          note="Indigo means do this, green means right, yellow means help, soft red means not quite. Topic colours never mean any of those."
        >
          <Card>
            <div className="grid grid-cols-2 tab:grid-cols-5 lap:grid-cols-5 gap-x-4 gap-y-5">
              {CORE.map((c) => (
                <Swatch key={c.name} {...c} />
              ))}
            </div>
          </Card>
          <Card>
            <p className="font-display text-title text-ink mb-3">Notebook accents</p>
            <div className="grid grid-cols-2 tab:grid-cols-3 lap:grid-cols-6 gap-x-4 gap-y-5">
              {ACCENTS.map((c) => (
                <Swatch key={c.name} {...c} />
              ))}
            </div>
          </Card>
          <div className="grid grid-cols-1 tab:grid-cols-2 lap:grid-cols-3 gap-5">
            {TOPIC_FAMILIES.map((f) => {
              const fc = topicFamilyClasses(f);
              return (
                <Card key={f} family={f} as="article">
                  <div className="flex items-start gap-4">
                    <TopicSticker topic={FAMILY[f].sample} />
                    <div className="min-w-0 flex-1">
                      <h3 className={`font-display text-title ${fc.textDeep}`}>{FAMILY[f].name}</h3>
                      <p className="text-label text-ink-muted">{FAMILY[f].topics}</p>
                    </div>
                  </div>
                  <div className="grid grid-cols-3 gap-2 mt-4">
                    <div>
                      <div className={`h-9 rounded-note border-2 border-line-strong ${fc.bg}`} />
                      <Label>mid: fill only</Label>
                    </div>
                    <div>
                      <div className={`h-9 rounded-note border-2 border-line-strong ${fc.bgDeep}`} />
                      <Label>deep: text</Label>
                    </div>
                    <div>
                      <div className={`h-9 rounded-note border-2 border-line-strong ${fc.bgWash}`} />
                      <Label>wash: behind</Label>
                    </div>
                  </div>
                  <p className={`mt-3 rounded-note px-3 py-2 text-label font-extrabold ${fc.bgWash} ${fc.textDeep}`}>
                    Deep text on its wash
                  </p>
                </Card>
              );
            })}
          </div>
          <p className="text-label text-ink-muted max-w-[70ch]">
            A topic id maps to a family with <code className="font-extrabold">topicFamily(id)</code> in src/data/topicColors.ts.
            Take class names from <code className="font-extrabold">topicFamilyClasses()</code>, never by joining strings.
          </p>
        </Section>

        {/* ── Type ────────────────────────────────────────────────────── */}
        <Section id="type" title="Text sizes" note="Type tokens only. Nothing under 13px; 13 only for captions and chips.">
          <Card>
            <div className="space-y-4">
              {TYPE_STEPS.map((t) => (
                <div key={t.name} className="grid tab:grid-cols-[minmax(0,1fr)_minmax(0,18rem)] gap-x-6 items-baseline">
                  <p className={`${t.cls} text-ink break-words`}>{t.name}</p>
                  <Label>{t.use}</Label>
                </div>
              ))}
            </div>
          </Card>
        </Section>

        {/* ── Icons ───────────────────────────────────────────────────── */}
        <Section
          id="icons"
          title="Icons"
          note={`${ICON_NAMES.length} drawings: 2.3px ink outline on a 32px grid, the fill printed 2px down and right. Shown at 32px with the action fill.`}
        >
          {ICON_GROUPS.concat(UNGROUPED.length ? [{ name: 'Not grouped yet', icons: UNGROUPED }] : []).map((g) => (
            <Card key={g.name}>
              <p className="font-display text-title text-ink mb-3">
                {g.name} <span className="text-label text-ink-muted">({g.icons.length})</span>
              </p>
              <ul className="grid grid-cols-3 tab:grid-cols-6 lap:grid-cols-8 gap-x-2 gap-y-4">
                {g.icons.map((n) => (
                  <li key={n} className="flex flex-col items-center gap-1 text-center text-ink min-w-0">
                    <Icon name={n} size={32} tone="action" />
                    <span className="text-caption text-ink-muted break-all">{n}</span>
                  </li>
                ))}
              </ul>
            </Card>
          ))}
          <Card>
            <p className="font-display text-title text-ink mb-3">Fill tones</p>
            <ul className="grid grid-cols-3 tab:grid-cols-6 gap-x-2 gap-y-4">
              {ICON_TONE_NAMES.map((t) => (
                <li key={t} className="flex flex-col items-center gap-1 text-ink">
                  <Icon name="star" size={36} tone={t} />
                  <span className="text-caption text-ink-muted">{t}</span>
                </li>
              ))}
            </ul>
          </Card>
        </Section>

        {/* ── Sparky ──────────────────────────────────────────────────── */}
        <Section
          id="sparky"
          title="Sparky"
          note="Six faces at three sizes: under 40px only the body (chat, headers), 40 to 63 the whole figure with bold features, 64 and up with pupils."
        >
          <Card>
            <div className="grid grid-cols-2 tab:grid-cols-3 lap:grid-cols-6 gap-6">
              {SPARKY_FACES.map((face) => (
                <div key={face} className="flex flex-col items-center gap-2">
                  <div className="flex items-end gap-3">
                    <Sparky mood={face} size={32} />
                    <Sparky mood={face} size={56} />
                    <Sparky mood={face} size={96} />
                  </div>
                  <span className="text-label text-ink">{face}</span>
                </div>
              ))}
            </div>
          </Card>
          <div className="rounded-card bg-ink p-4 flex flex-wrap items-center gap-6 [--sparky-line:white]">
            <Sparky mood="hello" size={72} />
            <Sparky mood="cheering" size={48} />
            <p className="text-label text-white max-w-[36ch]">
              On ink, set <code className="font-extrabold">--sparky-line</code> to white on a parent so his arms and antenna show.
            </p>
          </div>
        </Section>

        {/* ── Buttons ─────────────────────────────────────────────────── */}
        <Section id="buttons" title="Buttons" note="Ink outline, hard shadow, and they press down. One primary per screen. Disabled is flat, not faded.">
          <Panes
            main={
              <Card>
                <div className="space-y-3">
                  <Button full>Primary: the one main action</Button>
                  <Button variant="secondary" full>Secondary: the other choice</Button>
                  <Button variant="good" full>Good: after a right answer</Button>
                  <Button variant="reward" full>Reward: stars and treats</Button>
                  <Button variant="retry" full>Retry: try that one again</Button>
                  <Button variant="quiet" full>Quiet: a minor choice</Button>
                </div>
              </Card>
            }
            side={
              <Card>
                <div className="space-y-3">
                  <Label>Pressed look (what a tap shows)</Label>
                  <Button full className="translate-x-[2px] translate-y-[2px] !shadow-hard-xs">Pressed</Button>
                  <Label>Not available yet</Label>
                  <Button full disabled>Check</Button>
                  <Label>Loading (a spinner, &quot;Please wait&quot; for screen readers)</Label>
                  <Button full loading>Saving</Button>
                  <Label>With drawn icons</Label>
                  <div className="flex flex-wrap gap-3">
                    <Button iconEnd="arrow-right">Carry on</Button>
                    <Button variant="secondary" icon={<Icon name="play" tone="action" />}>Explain it to me</Button>
                    <Button variant="secondary" href="/dev" icon="back">A link</Button>
                  </div>
                  <Label>Icon only on a phone (the label is still spoken), no icon under 440px</Label>
                  <div className="flex flex-wrap gap-3">
                    <Button variant="secondary" icon="chat" hideLabelUnder="tab">Ask Sparky</Button>
                    <Button variant="good" icon="check" hideIconUnder={440}>Nailed it!</Button>
                  </div>
                  <Label>On the ink header bar (onInk), enabled and disabled</Label>
                  <div className="rounded-control bg-ink p-2 flex flex-wrap gap-2">
                    <Button variant="onInk">New chat</Button>
                    <Button variant="onInk" disabled>New chat</Button>
                  </div>
                </div>
              </Card>
            }
          />
          <Card>
            <p className="font-display text-title text-ink mb-3">Icon buttons</p>
            <div className="flex flex-wrap items-center gap-4">
              <IconButton label="Close" icon="close" />
              <IconButton label="Sound on" icon="sound-on" />
              <IconButton label="Working pad" icon="pencil-pad" pressed />
              <IconButton label="Replay" icon="replay" raised />
              <IconButton label="Hint" icon="hint" disabled />
              <IconButton label="Change my name" icon="edit" />
              <IconButton label="Make it taller" icon="chevron-up" />
              <IconButton label="Open full screen" icon="expand" />
              <IconButton label="Close (legacy text child)">✕</IconButton>
              <IconButton label="Pause" icon="pause" primary />
              <span className="rounded-control bg-ink p-2 inline-flex gap-2">
                <IconButton label="Back" icon="back" onDark />
                <IconButton label="Sound off" icon="sound-off" onDark />
              </span>
            </div>
            <Label>Plain, plain, pressed (a toggle), raised, disabled (flat, not faded), edit, chevron-up, expand, legacy child, primary (filled, for the one main control), on the ink bar.</Label>
          </Card>
        </Section>

        {/* ── Cards ───────────────────────────────────────────────────── */}
        <Section id="cards" title="Cards" note="One pop card and one taped thing per pane. A topic card swaps the ink shadow for its colour.">
          <div className="grid grid-cols-1 tab:grid-cols-2 lap:grid-cols-3 gap-6 pt-3">
            <Card>
              <p className="font-display text-title text-ink">Plain card</p>
              <p className="text-label text-ink-muted mt-1">White, 2px line outline, 16px padding.</p>
            </Card>
            <Card pop>
              <p className="font-display text-title text-ink">Pop card</p>
              <p className="text-label text-ink-muted mt-1">Ink outline and a hard shadow: the main thing in the pane.</p>
            </Card>
            <Card pop tape>
              <p className="font-display text-title text-ink">Taped pop card</p>
              <p className="text-label text-ink-muted mt-1">The hero on Home. The tape sticks out above, so no overflow-hidden.</p>
            </Card>
            <Card topic="gr5_equations">
              <div className="flex items-center gap-3">
                <TopicSticker topic="gr5_equations" size="sm" />
                <p className="font-display text-title text-ink">Topic card</p>
              </div>
              <div className="mt-2">
                <MasteryDots pct={62} />
              </div>
            </Card>
            <Card topic="gr5_fractions" tape="topic">
              <p className="font-display text-title text-ink">Topic tape</p>
              <p className="text-label text-ink-muted mt-1">The second strip, in the topic colour.</p>
            </Card>
            <Card accent="success">
              <p className="font-display text-title text-ink">Status edge</p>
              <p className="text-label text-ink-muted mt-1">The edge says something: a win, a next step.</p>
            </Card>
          </div>
        </Section>

        {/* ── Rows and pills ──────────────────────────────────────────── */}
        <Section id="rows" title="Rows and pills" note="Rows are at least 64px tall. A topic row starts with its sticker; others take a drawn icon or a numbered stop. Emoji still work (legacy).">
          <Panes
            tab="minmax(0,1fr)"
            main={
              <div className="space-y-3">
                <ListRow href="/dev" topic="gr5_equations" title="Two-step equations" sub="Lesson, then 10 questions" pop />
                <ListRow href="/dev" topic="gr5_fractions" title="Fractions" sub="Next: adding unlike fractions" progress={40} />
                <ListRow href="/dev" topic="gr5_angles" title="Angles" sub="12 of 12 done" progress={100} status={{ label: 'Mastered', tone: 'success' }} />
                <ListRow href="/dev" topic="gr5_variation" title="Ratio" sub={<MasteryDots pct={0} attempted={false} topic="gr5_variation" />} />
                <ListRow href="/dev" family="parts" stop={{ number: 1, state: 'done' }} title="Level 1: halves" sub="Numbered stop, done" />
                <ListRow href="/dev" stop={{ number: 2, state: 'next' }} title="Level 2: quarters" sub="Numbered stop, next" pop />
                <ListRow href="/dev" stop={{ number: 3, state: 'later' }} title="Level 3: eighths" sub="Numbered stop, later" />
              </div>
            }
            side={
              <div className="space-y-3">
                <ListRow href="/dev" icon="play" title="Watch it move" sub="See the working, line by line" status={{ label: 'New', tone: 'action' }} />
                <ListRow href="/dev" icon="cards" tileClass="bg-hint" title="Flashcards" sub="Ten cards, about 3 minutes" />
                <ListRow icon="lock" title="Not open yet" sub="Finish Fractions first" disabled />
                <ListRow href="/dev" emoji="🍕" title="Legacy emoji row" sub="Move to icon or topic" />
                <ListRow title="A row with no picture" sub="For plain settings lists" href="/dev" />
              </div>
            }
          />
          <Card>
            <p className="font-display text-title text-ink mb-3">Pills</p>
            <div className="flex flex-wrap gap-2 items-center">
              {PILL_TONES.map((p) => (
                <StatusPill key={p.tone} label={p.label} tone={p.tone} />
              ))}
              <StatusPill label="Watched" tone="success" icon="check" />
              {TOPIC_FAMILIES.map((f) => (
                <span key={f} className={topicFamilyClasses(f).scope}>
                  <StatusPill label={FAMILY[f].name} tone="topic" />
                </span>
              ))}
            </div>
            <Label>neutral, action, success, strong, hint, retry, with an icon, then tone &quot;topic&quot; inside each family.</Label>
          </Card>
        </Section>

        {/* ── Mastery ─────────────────────────────────────────────────── */}
        <Section id="mastery" title="How well I know a topic" note="Five pencil-shaded dots and the word from masteryBand(). Ink alone, or in the topic colour.">
          <Card>
            <div className="grid grid-cols-1 tab:grid-cols-2 gap-x-8 gap-y-3">
              {MASTERY_BANDS.map((b, i) => (
                <div key={b.id} className="flex flex-wrap items-center gap-x-6 gap-y-1">
                  <MasteryDots band={b.id} />
                  <MasteryDots band={b.id} topic={FAMILY[TOPIC_FAMILIES[i]].sample} />
                </div>
              ))}
            </div>
          </Card>
        </Section>

        {/* ── Notebook parts ──────────────────────────────────────────── */}
        <Section id="notebook" title="Notebook parts" note="Stickers, notes, stamps, highlighter and the pencil path. Decoration is rationed: never tilt anything a child must read to answer.">
          <Card>
            <p className="font-display text-title text-ink mb-4">TopicSticker</p>
            <div className="flex flex-wrap items-center gap-6 pb-1">
              {TOPIC_FAMILIES.map((f) => (
                <TopicSticker key={f} topic={FAMILY[f].sample} size="lg" tilt={f === 'algebra' || f === 'comparing' ? 'right' : 'left'} />
              ))}
              <TopicSticker topic="gr5_percentage" />
              <TopicSticker topic="gr5_speed" size="sm" />
              <TopicSticker topic="gr5_area" size="sm" quiet />
              <TopicSticker family="number" icon="squares" tilt="none" />
            </div>
            <Label>lg, md, sm, sm quiet (not selected), upright.</Label>
          </Card>
          <div className="grid grid-cols-1 tab:grid-cols-2 gap-6 pt-3">
            <Note title="Sparky says" sparky="hello">
              You solved 8 equations yesterday without a single hint. Shall we try for 10 today?
            </Note>
            <Note tape>Little and often wins. Ten minutes today keeps your streak glowing.</Note>
            <Note hand className="self-start">about 20 minutes</Note>
            <Note sparky="kind" sparkySize={48} actions={<Button variant="secondary" href="/dev">Try one</Button>}>
              A note with an action under its words (actions).
            </Note>
            <Card>
              <SectionTitle size="title" icon="book">Step by step</SectionTitle>
              <p className="text-label text-ink-muted mt-1">SectionTitle with an icon before the words.</p>
              <div className="flex items-center gap-5 mt-4">
                <StopMark number={1} state="done" family="algebra" />
                <StopMark number={2} state="next" />
                <StopMark number={3} state="later" />
              </div>
              <Label>StopMark: done (family colour), next, later.</Label>
            </Card>
            <Card>
              <p className="font-display text-title text-ink mb-3">Stamp</p>
              <div className="flex flex-wrap items-center gap-3">
                <Stamp>Done</Stamp>
                <Stamp tone="success" icon="check">Done</Stamp>
                <Stamp tone="star" icon="star">+20 XP</Stamp>
                <Stamp tone="action">Next</Stamp>
                <Stamp tone="strong">Strong</Stamp>
                {TOPIC_FAMILIES.map((f) => (
                  <Stamp key={f} family={f}>Mastered</Stamp>
                ))}
                <Stamp tilt={false}>Upright</Stamp>
              </div>
            </Card>
          </div>
          <Card>
            <p className="font-display text-title text-ink mb-2">Highlight</p>
            <p className="text-body text-ink">
              You are <Highlight>3 right answers</Highlight> away from Strong. The line that changed is{' '}
              <Highlight tone="mint">x = 11</Highlight>. A longer phrase uses the band:{' '}
              <Highlight wrap>so it can wrap neatly onto the next line when the screen is narrow</Highlight>.{' '}
              <Highlight wipe>This one wipes in.</Highlight>
            </p>
          </Card>
          <Card>
            <p className="font-display text-title text-ink mb-2">PencilPath</p>
            <div className="grid grid-cols-1 tab:grid-cols-3 gap-6">
              <div>
                <div className="relative">
                  <PencilPath viewBox="0 0 400 120" d={PATH_D} done={0.5} />
                  {/* The stops are the page's own markup on top of the path. */}
                  <span className="absolute left-[6%] top-[80%] -translate-x-1/2 -translate-y-1/2 w-6 h-6 rounded-full bg-topic-algebra border-2 border-line-strong" />
                  <span className="absolute left-1/2 top-[20%] -translate-x-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-action border-2 border-[color:var(--fill-outline)]" />
                  <span className="absolute left-[94%] top-[80%] -translate-x-1/2 -translate-y-1/2 w-6 h-6 rounded-full bg-card border-2 border-dashed border-ink-muted" />
                </div>
                <Label>Half walked, drawing on, with stops on top.</Label>
              </div>
              <div className="t-parts">
                <PencilPath viewBox="0 0 400 120" d={PATH_D} tone="topic" />
                <Label>All done, in the topic colour.</Label>
              </div>
              <div>
                <PencilPath viewBox="0 0 400 120" d={PATH_D} done={0.75} draw={false} />
                <Label>Still (draw off). The pencil filter (rough) is for paths at full size.</Label>
              </div>
            </div>
          </Card>
        </Section>

        {/* ── Empty and loading ───────────────────────────────────────── */}
        <Section id="states" title="Empty and loading" note="Never a bare grey sentence; never the word Loading as a title. ErrorScreen (here inline) is every error and not-found screen. LoadingState shapes: row, card, wide, panes.">
          <Panes
            main={
              <div className="space-y-4">
                <EmptyState
                  title="No practice yet"
                  line="Try a few questions and your topics will show up here."
                  action={{ label: 'Start practising', href: '/dev' }}
                />
                <EmptyState title="Nothing saved yet" line="Tap the star on a card to keep it here." icon="star" />
                <ErrorScreen layout="inline" title="The home page hit a bump" line="Sparky tripped over a number. Let's try again!" action={{ label: 'Try again', href: '/dev/ui' }} />
                <LoadFailed onRetry={() => {}} />
              </div>
            }
            side={
              <div className="space-y-3">
                <LoadingState rows={2} />
                <LoadingState rows={1} shape="card" />
                <LoadingState rows={1} shape="wide" />
              </div>
            }
          />
          <LoadingState rows={2} shape="panes" label="Two panes" />
        </Section>

        {/* ── In context ──────────────────────────────────────────────── */}
        <Section id="context" title="In context" note="The parts put together: a topic list, a question card and a result sheet. Screens are rebuilt from exactly these.">
          <Panes
            lap="minmax(0,1fr) minmax(0,1.35fr) 340px"
            main={
              <div className="space-y-3">
                <SectionTitle link={{ label: 'See all', href: '/dev' }}>Your topics</SectionTitle>
                <ListRow
                  href="/dev"
                  topic="gr5_equations"
                  title="Equations"
                  sub={<MasteryDots pct={62} topic="gr5_equations" />}
                  pop
                />
                <ListRow href="/dev" topic="gr5_fractions" title="Fractions" sub={<MasteryDots pct={80} topic="gr5_fractions" />} />
                <ListRow href="/dev" topic="gr5_angles" title="Angles" sub={<MasteryDots pct={95} topic="gr5_angles" />} />
              </div>
            }
            side={
              <Card pop pad="lg" as="section" aria-label="Question">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="t-parts">
                    <StatusPill label="Fractions" tone="topic" />
                  </span>
                  <StatusPill label="Medium" />
                </div>
                <p className="text-question lap:text-stage text-ink mt-3">
                  What is <Highlight>three quarters</Highlight> of 20?
                </p>
                <div className="grid grid-cols-2 gap-3 mt-4">
                  {['10', '15', '12', '16'].map((o) => (
                    <Button key={o} variant="secondary" className="min-h-[84px] font-display text-display">
                      {o}
                    </Button>
                  ))}
                </div>
                <div className="flex gap-3 mt-4">
                  <Button variant="secondary" icon="hint">Hint</Button>
                  <Button className="flex-1">Check</Button>
                </div>
              </Card>
            }
            aside={
              <div className="space-y-4">
                <section aria-label="Result" className="rounded-card border-2 border-success bg-success-soft p-4 space-y-3">
                  <div className="flex items-center gap-3">
                    <Sparky mood="cheering" size={56} />
                    <div className="flex-1 min-w-0">
                      <h3 className="font-display text-heading text-success">Great job!</h3>
                      <p className="text-label text-ink">Three quarters of 20 is 15.</p>
                    </div>
                    <Stamp tone="star" icon="star">+10 XP</Stamp>
                  </div>
                  <Button variant="good" full iconEnd="arrow-right">Next question</Button>
                </section>
                <section aria-label="Result" className="rounded-card border-2 border-retry bg-retry-soft p-4 space-y-3">
                  <div className="flex items-center gap-3">
                    <Sparky mood="kind" size={56} />
                    <div className="flex-1 min-w-0">
                      <h3 className="font-display text-title text-retry">Not quite. Let&apos;s think about this together!</h3>
                      <p className="text-label text-ink">One quarter of 20 is 5. How many quarters do you need?</p>
                    </div>
                  </div>
                  <Button variant="secondary" full icon="replay">Try again</Button>
                </section>
              </div>
            }
          />
        </Section>
      </div>
    </WidePage>
  );
}
