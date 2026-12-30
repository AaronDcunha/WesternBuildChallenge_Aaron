interface PageIntroProps {
  title: string;
  description?: string;
  action?: ReactNode;
}

export function PageIntro({ title, description, action }: PageIntroProps) {
  return (
    <Stack gap="compact">
      <div className="ui-page-intro-heading">
        <h1 className="ui-page-heading">{title}</h1>
        {action}
      </div>
      {description && <Text tone="muted">{description}</Text>}
    </Stack>
  );
}
import { Stack } from '@/components/layout/Stack';
import { Text } from './Text';
import type { ReactNode } from 'react';
