import { TextButton } from '@/components/ui/TextButton';
import { useShortlist } from '@/state/shortlist-context';

/** Uses the same save/remove control on Browse, Detail, and Shortlist. */
export function ShortlistAction({ id, label }: { id: string; label: string }) {
  const saved = useShortlist((state) => state.savedIds.includes(id));
  const save = useShortlist((state) => state.save);
  const remove = useShortlist((state) => state.remove);
  const text = saved ? 'Remove from shortlist' : 'Save to shortlist';

  return (
    <TextButton
      aria-label={`${text} for ${label}`}
      onClick={() => (saved ? remove(id, label) : save(id, label))}
    >
      {text}
    </TextButton>
  );
}
