import { useLayoutEffect, useState } from 'react';
import { Stack } from '@/components/layout/Stack';
import { FormInput } from '@/components/ui/FormControl';
import { Panel } from '@/components/ui/Panel';
import { SectionHeading } from '@/components/ui/Text';
import { TextButton } from '@/components/ui/TextButton';
import './theme-palette.css';

const tokens = [
  ['--palette-slate', 'Primary'],
  ['--palette-teal', 'Secondary'],
  ['--palette-white', 'Surface'],
  ['--palette-stone', 'Borders'],
  ['--palette-charcoal', 'Main text'],
] as const;

type Token = (typeof tokens)[number][0];
const hexPattern = /^#?[\da-f]{6}$/i;

/** Reads the versioned palette from the shared stylesheet as the starting draft. */
function readPalette() {
  const styles = getComputedStyle(document.documentElement);
  return Object.fromEntries(
    tokens.map(([token]) => [token, styles.getPropertyValue(token).trim()]),
  ) as Record<Token, string>;
}

/** Previews five palette tokens live and downloads their CSS without changing the source stylesheet. */
export function ThemePaletteEditor() {
  const [original] = useState(readPalette);
  const [palette, setPalette] = useState(original);
  const [hexDrafts, setHexDrafts] = useState<Partial<Record<Token, string>>>(
    {},
  );
  const hasInvalidHex = Object.values(hexDrafts).some(
    (value) => !hexPattern.test(value),
  );

  useLayoutEffect(() => {
    const root = document.documentElement.style;
    const previous = tokens.map(
      ([token]) => [token, root.getPropertyValue(token)] as const,
    );
    for (const [token] of tokens) {
      if (palette[token]) root.setProperty(token, palette[token]);
    }

    return () => {
      for (const [token, value] of previous) {
        if (value) root.setProperty(token, value);
        else root.removeProperty(token);
      }
    };
  }, [palette]);

  /** Applies a valid six-digit hex code immediately while preserving incomplete text during typing. */
  function updateHex(token: Token, value: string) {
    setHexDrafts((draft) => ({ ...draft, [token]: value }));
    if (hexPattern.test(value)) {
      const hex = value.startsWith('#') ? value : `#${value}`;
      setPalette((current) => ({ ...current, [token]: hex.toLowerCase() }));
    }
  }

  /** Exports the previewed palette declarations for a deliberate source update. */
  function exportPalette() {
    const lines = tokens.map(([token]) => `  ${token}: ${palette[token]};`);
    const file = new Blob([`:root {\n${lines.join('\n')}\n}\n`], {
      type: 'text/css',
    });
    const url = URL.createObjectURL(file);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'theme-palette.css';
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  return (
    <Panel as="section" aria-labelledby="palette-heading">
      <SectionHeading id="palette-heading">Palette</SectionHeading>
      <Stack gap="compact">
        {tokens.map(([token, label]) => (
          <div className="theme-palette-row" key={token}>
            <label htmlFor={`picker${token}`}>{label}</label>
            <div className="theme-palette-picker">
              <FormInput
                id={`picker${token}`}
                type="color"
                value={palette[token]}
                onChange={(event) => {
                  const color = event.target.value;
                  setPalette((draft) => ({ ...draft, [token]: color }));
                  setHexDrafts((draft) => ({ ...draft, [token]: color }));
                }}
              />
            </div>
            <div className="theme-palette-hex">
              <FormInput
                aria-label={`${label} hex`}
                aria-invalid={
                  hexDrafts[token] !== undefined &&
                  !hexPattern.test(hexDrafts[token])
                    ? true
                    : undefined
                }
                aria-describedby="theme-hex-help"
                autoComplete="off"
                spellCheck={false}
                maxLength={7}
                value={hexDrafts[token] ?? palette[token]}
                onChange={(event) => updateHex(token, event.target.value)}
              />
            </div>
          </div>
        ))}
      </Stack>
      <p id="theme-hex-help" className="theme-palette-help">
        Enter six hexadecimal digits with an optional #.
      </p>
      <TextButton
        variant="secondary"
        disabled={hasInvalidHex}
        onClick={exportPalette}
      >
        Download palette CSS
      </TextButton>
      <TextButton
        onClick={() => {
          setPalette(original);
          setHexDrafts({});
        }}
      >
        Reset
      </TextButton>
    </Panel>
  );
}
