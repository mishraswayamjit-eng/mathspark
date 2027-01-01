'use client';

import { useEffect, useRef } from 'react';
import { useLookSignIn } from '@/lib/look/LookProvider';
import { useStudent } from './StudentProvider';

// The app's layout renders once and stays across in-app moves, so a child who signs in on
// /student/login (or is chosen by a parent) and is sent on to Home without a reload would
// keep the signed-out Notebook look. StudentProvider learns about the new child (it refetches
// the shell data); this tells the look provider, so the device's look is drawn from then on.
// Only changes count: the server's own answer stands for the first render (a child whose
// shell data failed to load is still signed in).
export default function LookFollowsChild() {
  const { student } = useStudent();
  const followSignIn = useLookSignIn();
  const had = useRef(student !== null);

  useEffect(() => {
    const has = student !== null;
    if (has === had.current) return;
    had.current = has;
    followSignIn(has);
  }, [student, followSignIn]);

  return null;
}
