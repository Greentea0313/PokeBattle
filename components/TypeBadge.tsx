import { TYPE_LABELS } from '@/lib/core/recommendation';
import { TYPE_COLORS } from '@/lib/core/typeColors';
import type { TypeName } from '@/lib/core/types';

export default function TypeBadge({ type, size = 'sm' }: { type: TypeName; size?: 'sm' | 'xs' }) {
  const color = TYPE_COLORS[type];
  return (
    <span
      className={`inline-block rounded-full font-medium ${size === 'xs' ? 'px-1.5 py-0 text-[10px]' : 'px-2 py-0.5 text-xs'}`}
      style={{ backgroundColor: color.bg, color: color.fg }}
    >
      {TYPE_LABELS[type]}
    </span>
  );
}
