// The loading skeleton for /flashcards (loading.tsx shows it while the route
// loads). It is the hub as page.tsx draws it while the decks arrive: the same
// page frame and header, then FlashcardsHub's own loading panes (one column on
// a phone, two panes from `tab`, a 440px first pane from `lap`). Keep it in step
// with page.tsx and the `loading` branch of FlashcardsHub. No hooks.

import PageHeader from '@/components/ui/PageHeader';
import LoadingState from '@/components/ui/LoadingState';
import Panes from '@/components/ui/Panes';
import { WidePage } from '@/components/ui/PageColumn';

export default function FlashcardsSkeleton() {
  return (
    <WidePage className="min-h-screen bg-paper px-4 pb-[calc(32px_+_var(--shell-bottom,0px))] tab:px-0 tab:pb-12">
      <div className="-mx-4 tab:mx-0">
        <PageHeader title="Sparky's Cards" subtitle="Flip, match and race through your cards" backHref="/practice" />
      </div>
      <div className="pt-4 tab:pt-2">
        <Panes
          main={<LoadingState rows={4} shape="card" label="Getting your cards ready" />}
          side={
            <div aria-hidden="true">
              <LoadingState rows={4} />
            </div>
          }
          lap="minmax(0,440px) minmax(0,1fr)"
        />
      </div>
    </WidePage>
  );
}
