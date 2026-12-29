'use client';

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import type { PublicProfile } from '@/types';
import { logError } from '@/lib/logger';
import PublicProfileView, { PublicProfileMessage, PublicProfileSkeleton } from './PublicProfileView';

// ── Page ──────────────────────────────────────────────────────────────────────

export default function PublicProfilePage() {
  const params    = useParams();
  const router    = useRouter();
  const targetId  = params?.studentId as string;

  const [profile,  setProfile]  = useState<PublicProfile | null>(null);
  const [loading,  setLoading]  = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [isMe,     setIsMe]     = useState(false);

  useEffect(() => {
    const myId = localStorage.getItem('mathspark_student_id');
    setIsMe(myId === targetId);

    if (!targetId) { setNotFound(true); setLoading(false); return; }

    fetch(`/api/profile/${targetId}`)
      .then((r) => {
        // 404 = hidden or gone. Anything else that is not OK (busy server, too
        // many requests) has no profile in it either, so it must not be drawn.
        if (!r.ok) { setNotFound(true); setLoading(false); return null; }
        return r.json();
      })
      .then((d: PublicProfile | null) => {
        if (d) setProfile(d);
        setLoading(false);
      })
      .catch((err) => { logError('[profile] fetch public profile', err); setNotFound(true); setLoading(false); });
  }, [targetId]);

  const goBack = () => (window.history.length > 1 ? router.back() : router.push('/home'));

  // Keep in step with profile/[studentId]/loading.tsx.
  if (loading) {
    return <PublicProfileSkeleton onBack={goBack} />;
  }

  if (notFound || !profile) {
    return <PublicProfileMessage onBack={goBack} />;
  }

  return <PublicProfileView profile={profile} isMe={isMe} targetId={targetId} onBack={goBack} />;
}
