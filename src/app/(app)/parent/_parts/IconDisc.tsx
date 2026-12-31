import Icon, { type IconName, type IconTone } from '@/components/ui/Icon';

// A drawn icon in a soft circle with an ink ring: the picture of the calm,
// grown-up screens (as on the parent sign-in card). Decorative.

const SIZE = {
  sm: { box: 'w-11 h-11', icon: 24 },
  md: { box: 'w-14 h-14', icon: 30 },
  lg: { box: 'w-16 h-16', icon: 34 },
} as const;

export default function IconDisc({
  name,
  tone = 'action',
  size = 'md',
  className = '',
}: {
  name: IconName;
  tone?: IconTone;
  size?: keyof typeof SIZE;
  className?: string;
}) {
  const s = SIZE[size];
  return (
    <span
      className={`${s.box} shrink-0 rounded-full bg-soft border-2 border-line-strong grid place-items-center text-ink ${className}`}
      aria-hidden="true"
    >
      <Icon name={name} size={s.icon} tone={tone} />
    </span>
  );
}
