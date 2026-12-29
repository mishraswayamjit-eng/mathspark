import Card from '@/components/ui/Card';
import TopicSticker from '@/components/ui/TopicSticker';
import Icon, { type IconName } from '@/components/ui/Icon';
import { topicIconName } from '@/components/ui/topicIcon';
import { getTopicsForGrade } from '@/data/topicTree';
import { TOPIC_FAMILIES, topicFamily, topicFamilyClasses, type TopicFamily } from '@/data/topicColors';

// The topics of Grades 4 and 5, grouped by family, each family with its colour
// and sticker. The names come straight from the topic tree (the same list the
// app uses), so the front page never lists a topic the app does not have.
// "Extra practice" topics are left out, and a Grade 5 topic that is the same
// subject as a Grade 4 one (same drawn icon: "BODMAS & Order of Operations"
// after "Operations & BODMAS") is shown once. Server component.

const FAMILY_NAME: Record<TopicFamily, string> = {
  parts: 'Parts',
  algebra: 'Algebra',
  number: 'Number',
  comparing: 'Comparing',
  shape: 'Shape and data',
};

const FAMILY_ICON: Record<TopicFamily, IconName> = {
  parts: 'fractions',
  algebra: 'equations',
  number: 'place-value',
  comparing: 'ratio',
  shape: 'angles',
};

interface ShownTopic {
  name: string;
  icon: IconName;
}

function topicsByFamily(): Record<TopicFamily, ShownTopic[]> {
  const out: Record<TopicFamily, ShownTopic[]> = { parts: [], algebra: [], number: [], comparing: [], shape: [] };
  const seen = new Set<string>();
  for (const grade of [4, 5]) {
    for (const t of getTopicsForGrade(grade)) {
      if (t.extra) continue;
      const icon = topicIconName(t.id);
      // The book is the "unknown" icon: never merge two topics on it.
      const key = icon === 'book' ? `name:${t.name.toLowerCase()}` : `icon:${icon}`;
      if (seen.has(key)) continue;
      seen.add(key);
      out[topicFamily(t.id)].push({ name: t.name, icon });
    }
  }
  return out;
}

// Laptop: three cards, then two wider ones (six-column grid). Tablet: two
// columns, the fifth card across both.
function cellClass(i: number, count: number): string {
  const tab = i === count - 1 && count % 2 === 1 ? 'tab:col-span-2' : '';
  const lap = count === 5 ? (i < 3 ? 'lap:col-span-2' : 'lap:col-span-3') : 'lap:col-span-2';
  return `${tab} ${lap}`;
}

export default function TopicFamilies() {
  const groups = topicsByFamily();
  const families = TOPIC_FAMILIES.filter((f) => groups[f].length > 0);
  return (
    <ul className="grid gap-6 tab:grid-cols-2 lap:grid-cols-6">
      {families.map((family, i) => {
        const fc = topicFamilyClasses(family);
        return (
          <li key={family} className={cellClass(i, families.length)}>
            <Card family={family} pad="lg" className="h-full" as="article">
              <div className="flex items-center gap-4 mb-4">
                <TopicSticker family={family} icon={FAMILY_ICON[family]} tilt={i % 2 ? 'right' : 'left'} />
                <h3 className={`font-display text-heading ${fc.textDeep}`}>{FAMILY_NAME[family]}</h3>
              </div>
              <ul className="flex flex-wrap gap-2">
                {groups[family].map((t) => (
                  <li key={t.name} className={`inline-flex items-center gap-1.5 text-label font-bold rounded-control pl-2 pr-3 py-1 ${fc.bgWash} ${fc.textDeep}`}>
                    <Icon name={t.icon} size={20} tone="none" />
                    {t.name}
                  </li>
                ))}
              </ul>
            </Card>
          </li>
        );
      })}
    </ul>
  );
}
