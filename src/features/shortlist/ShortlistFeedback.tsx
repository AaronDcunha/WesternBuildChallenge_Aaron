import { Text } from '@/components/ui/Text';
import { useShortlist } from '@/state/shortlist-context';

const storageMessages = {
  available: null,
  recovered:
    'Some saved shortlist data could not be read. Any valid entries were kept.',
  unavailable:
    'Shortlist storage is unavailable. Recent changes may only last in this tab.',
  'unsupported-version':
    'Saved shortlist data uses a different version. Changes here are only for this session. Your stored data is preserved.',
};

/** Announces save/remove changes and displays a notice when persistence is limited. */
export function ShortlistFeedback() {
  const change = useShortlist((state) => state.lastChange);
  const count = useShortlist((state) => state.savedIds.length);
  const storage = useShortlist((state) => state.storageStatus);
  const message = storageMessages[storage];

  return (
    <>
      <span role="status" aria-atomic="true" className="sr-only">
        {change &&
          (change.kind === 'saved'
            ? `${change.label} saved to shortlist. ${count} saved.`
            : `${change.label} removed from shortlist. ${count} saved.`)}
      </span>
      {message && (
        <Text role="alert" size="small" tone="muted">
          {message}
        </Text>
      )}
    </>
  );
}
