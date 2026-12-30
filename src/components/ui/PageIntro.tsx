interface PageIntroProps {
  title: string;
  description: string;
}

export function PageIntro({ title, description }: PageIntroProps) {
  return (
    <Stack gap="compact">
      <h1 className="ui-page-heading">{title}</h1>
      <Text tone="muted">{description}</Text>
    </Stack>
  );
}
import { Stack } from '@/components/layout/Stack';
import { Text } from './Text';
