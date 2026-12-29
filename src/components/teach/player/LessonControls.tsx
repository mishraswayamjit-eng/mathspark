'use client';

import IconButton from '@/components/ui/IconButton';
import ActionBar from '@/components/ui/ActionBar';

/**
 * The lesson's controls: say this step again, back a step, pause or carry on, on a
 * step, slower speed, voice on or off. Each is a 48px IconButton with a drawn icon
 * and a spoken name. Keyboard (handled by the player): Space pauses, the arrow keys step.
 *
 *   layout 'row'  a plain row (the practice sheet and other narrow players)
 *   layout 'bar'  the lesson stage: an ActionBar, fixed to the bottom on a phone,
 *                 inline under the board from `tab`
 */

interface LessonControlsProps {
  paused: boolean;
  /** False while there is nothing to pause (the child's turn, the end). */
  canPause: boolean;
  canGoBack: boolean;
  atEnd: boolean;
  muted: boolean;
  slow: boolean;
  onTogglePause: () => void;
  onReplay: () => void;
  onBack: () => void;
  /** On one step (at the last step: to the end). */
  onForward: () => void;
  onToggleSlow: () => void;
  onToggleMute: () => void;
  layout?: 'row' | 'bar';
}

export default function LessonControls(props: LessonControlsProps) {
  const { paused, canPause, canGoBack, atEnd, muted, slow, layout = 'row' } = props;
  // Tight enough that all six fit on one row in a 320px screen or a narrow side pane.
  const group = `flex items-center ${layout === 'bar' ? 'gap-0 min-[360px]:gap-2 tab:gap-3' : 'gap-1'}`;

  const buttons = (
    <>
      <IconButton label="Say this step again" icon="replay" onClick={props.onReplay} />
      <span className={group}>
        <IconButton label="Back one step" icon="prev-step" raised onClick={props.onBack} disabled={!canGoBack} />
        <IconButton
          label={paused ? 'Carry on' : 'Pause'}
          icon={paused ? 'play' : 'pause'}
          raised
          onClick={props.onTogglePause}
          disabled={!canPause}
        />
        <IconButton label="Next step" icon="next-step" raised onClick={props.onForward} disabled={atEnd} />
      </span>
      <span className={group}>
        <IconButton
          label={slow ? 'Slower speed is on. Go back to normal speed' : 'Go a bit slower'}
          icon="speed-dial"
          pressed={slow}
          onClick={props.onToggleSlow}
        />
        <IconButton
          label={muted ? 'Turn the voice on' : 'Turn the voice off'}
          icon={muted ? 'sound-off' : 'sound-on'}
          pressed={muted}
          onClick={props.onToggleMute}
        />
      </span>
    </>
  );

  if (layout === 'bar') {
    return (
      <ActionBar aria-label="Lesson controls">
        <div className="flex w-full items-center justify-between tab:justify-center tab:gap-6">{buttons}</div>
      </ActionBar>
    );
  }

  return (
    <div className="flex flex-wrap items-center justify-between gap-2" role="group" aria-label="Lesson controls">
      {buttons}
    </div>
  );
}
