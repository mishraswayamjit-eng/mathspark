import { ChatsSkeleton } from './ChatsView';

// Its own placeholder, so the report's (../loading.tsx) never shows on the way here.
export default function Loading() {
  return <ChatsSkeleton />;
}
