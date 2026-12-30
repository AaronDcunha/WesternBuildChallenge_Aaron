import { Link, type LinkProps } from 'react-router';

type TextLinkProps = Omit<LinkProps, 'className' | 'style'> & {
  emphasis?: 'normal' | 'strong';
};

export function TextLink({ emphasis = 'normal', ...props }: TextLinkProps) {
  return <Link {...props} className="ui-text-link" data-emphasis={emphasis} />;
}
