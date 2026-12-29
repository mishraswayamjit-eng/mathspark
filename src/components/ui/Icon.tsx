import type { CSSProperties } from 'react';
import { ICONS, ICON_NAMES, type IconDef, type IconName } from './icons/paths';
import { ICON_FILL, ICON_FILL_VAR, ICON_TONES, type IconTone } from './iconTones';

export { ICON_NAMES, type IconName, type IconTone };

// One drawn icon from the app's own set (src/components/ui/icons/paths.ts).
// The outline is currentColor, so set the colour on the icon or its parent
// (`text-ink`, `text-action`, ...). The offset fill comes from `tone`; with no
// `tone` it uses the `--icon-fill` CSS variable from a parent (a sticker or a
// lit nav item can set it once for all its icons), else the action wash.
//
// Decorative by default. Give `title` only when the icon is the only thing
// that says what something means; then it is announced as an image.

export interface IconProps {
  name: IconName;
  /** Width and height in px. The drawings are made for 20 to 48. */
  size?: number;
  tone?: IconTone;
  className?: string;
  title?: string;
}

export default function Icon({ name, size = 24, tone, className = '', title }: IconProps) {
  const def: IconDef = ICONS[name];
  const style = tone ? ({ [ICON_FILL_VAR]: ICON_TONES[tone] } as CSSProperties) : undefined;
  const a11y = title
    ? { role: 'img' as const, 'aria-label': title }
    : { 'aria-hidden': true as const, focusable: 'false' as const };
  return (
    <svg
      viewBox="0 0 32 32"
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeWidth={def.b ? 3 : 2.3}
      strokeLinecap="round"
      strokeLinejoin="round"
      overflow="visible"
      className={`shrink-0 ${className}`.trim()}
      style={style}
      {...a11y}
    >
      {title ? <title>{title}</title> : null}
      {def.f ? <path d={def.f} transform="translate(2 2)" fill={ICON_FILL} stroke="none" /> : null}
      {def.fi ? <path d={def.fi} fill={ICON_FILL} stroke="none" /> : null}
      <path d={def.l} />
      {def.s ? <path d={def.s} fill="currentColor" stroke="none" /> : null}
    </svg>
  );
}
