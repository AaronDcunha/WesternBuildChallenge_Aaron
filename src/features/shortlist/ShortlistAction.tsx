import { TextButton } from '@/components/ui/TextButton';
import { useShortlist } from '@/state/shortlist-context';

/** Uses the same save/remove control on Browse, Detail, and Shortlist. */
export function ShortlistAction({
  id,
  label,
  primary = false,
  compact = false,
  iconOnly = false,
}: {
  id: string;
  label: string;
  primary?: boolean;
  compact?: boolean;
  iconOnly?: boolean;
}) {
  const saved = useShortlist((state) => state.savedIds.includes(id));
  const save = useShortlist((state) => state.save);
  const remove = useShortlist((state) => state.remove);
  const text = saved ? 'Remove from shortlist' : 'Save to shortlist';

  return (
    <TextButton
      variant={primary ? 'primary' : 'text'}
      aria-label={`${text} for ${label}`}
      aria-pressed={saved}
      title={text}
      data-bookmark={iconOnly ? 'icon' : 'label'}
      onClick={() => (saved ? remove(id, label) : save(id, label))}
    >
      <svg
        width="18"
        height="18"
        viewBox="0 0 24 24"
        fill={saved ? 'currentColor' : 'none'}
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M6 4h12v16l-6-4-6 4z" />
      </svg>
      {!iconOnly && (compact ? (saved ? 'Saved' : 'Save') : text)}
    </TextButton>
  );
}
