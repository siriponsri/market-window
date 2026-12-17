import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

/** Convert hex color to RGB values (0-1 range). */
function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const clean = hex.replace('#', '');
  const r = parseInt(clean.substring(0, 2), 16) / 255;
  const g = parseInt(clean.substring(2, 4), 16) / 255;
  const b = parseInt(clean.substring(4, 6), 16) / 255;
  return { r, g, b };
}

/** Compute relative luminance per WCAG 2.2 (SC 1.4.3). */
function getLuminance(r: number, g: number, b: number): number {
  const toLinear = (c: number) =>
    c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.05) / 1.05, 2.4);
  const rLinear = toLinear(r);
  const gLinear = toLinear(g);
  const bLinear = toLinear(b);
  return 0.2126 * rLinear + 0.7152 * gLinear + 0.0722 * bLinear;
}

/** Compute WCAG 2.2 contrast ratio between two colors. */
function getContrastRatio(hex1: string, hex2: string): number {
  const rgb1 = hexToRgb(hex1);
  const rgb2 = hexToRgb(hex2);
  const lum1 = getLuminance(rgb1.r, rgb1.g, rgb1.b);
  const lum2 = getLuminance(rgb2.r, rgb2.g, rgb2.b);
  const lighter = Math.max(lum1, lum2);
  const darker = Math.min(lum1, lum2);
  return (lighter + 0.05) / (darker + 0.05);
}

/** Extract CSS variable values from a token block. */
function parseTokens(blockContent: string): Record<string, string> {
  const tokens: Record<string, string> = {};
  const regex = /--([a-z0-9-]+)\s*:\s*([^;]+);/g;
  let match;
  while ((match = regex.exec(blockContent)) !== null) {
    tokens[match[1]] = match[2].trim();
  }
  return tokens;
}

describe('Theme contrast (WCAG 2.2 SC 1.4.3)', () => {
  const cssPath = resolve(__dirname, '../src/app.css');
  const cssContent = readFileSync(cssPath, 'utf8');

  // Extract light theme tokens
  const lightMatch = cssContent.match(/:root\s*\{([^}]+)\}/);
  expect(lightMatch).toBeDefined();
  const lightTokens = parseTokens(lightMatch![1]);

  // Extract dark theme tokens
  const darkMatch = cssContent.match(/:root\[data-theme="dark"\]\s*\{([^}]+)\}/);
  expect(darkMatch).toBeDefined();
  const darkTokens = parseTokens(darkMatch![1]);

  describe('Light theme', () => {
    it('ink on surface >= 4.5:1', () => {
      const ratio = getContrastRatio(lightTokens['ink'], lightTokens['surface']);
      expect(ratio).toBeGreaterThanOrEqual(4.5);
    });

    it('ink on page >= 4.5:1', () => {
      const ratio = getContrastRatio(lightTokens['ink'], lightTokens['page']);
      expect(ratio).toBeGreaterThanOrEqual(4.5);
    });

    it('ink-2 on surface >= 4.5:1', () => {
      const ratio = getContrastRatio(lightTokens['ink-2'], lightTokens['surface']);
      expect(ratio).toBeGreaterThanOrEqual(4.5);
    });

    it('ink-2 on page >= 4.5:1', () => {
      const ratio = getContrastRatio(lightTokens['ink-2'], lightTokens['page']);
      expect(ratio).toBeGreaterThanOrEqual(4.5);
    });

    it('muted on surface >= 4.5:1', () => {
      const ratio = getContrastRatio(lightTokens['muted'], lightTokens['surface']);
      expect(ratio).toBeGreaterThanOrEqual(4.5);
    });

    it('muted on page >= 4.5:1', () => {
      const ratio = getContrastRatio(lightTokens['muted'], lightTokens['page']);
      expect(ratio).toBeGreaterThanOrEqual(4.5);
    });

    it('link on surface >= 4.5:1', () => {
      const ratio = getContrastRatio(lightTokens['link'], lightTokens['surface']);
      expect(ratio).toBeGreaterThanOrEqual(4.5);
    });

    it('link on page >= 4.5:1', () => {
      const ratio = getContrastRatio(lightTokens['link'], lightTokens['page']);
      expect(ratio).toBeGreaterThanOrEqual(4.5);
    });

    it('green on surface >= 4.5:1', () => {
      const ratio = getContrastRatio(lightTokens['green'], lightTokens['surface']);
      expect(ratio).toBeGreaterThanOrEqual(4.5);
    });

    it('green on page >= 4.5:1', () => {
      const ratio = getContrastRatio(lightTokens['green'], lightTokens['page']);
      expect(ratio).toBeGreaterThanOrEqual(4.5);
    });

    it('amber on surface >= 4.5:1', () => {
      const ratio = getContrastRatio(lightTokens['amber'], lightTokens['surface']);
      expect(ratio).toBeGreaterThanOrEqual(4.5);
    });

    it('amber on page >= 4.5:1', () => {
      const ratio = getContrastRatio(lightTokens['amber'], lightTokens['page']);
      expect(ratio).toBeGreaterThanOrEqual(4.5);
    });

    it('red on surface >= 4.5:1', () => {
      const ratio = getContrastRatio(lightTokens['red'], lightTokens['surface']);
      expect(ratio).toBeGreaterThanOrEqual(4.5);
    });

    it('red on page >= 4.5:1', () => {
      const ratio = getContrastRatio(lightTokens['red'], lightTokens['page']);
      expect(ratio).toBeGreaterThanOrEqual(4.5);
    });

    it('on-accent on accent-fill >= 4.5:1', () => {
      const ratio = getContrastRatio(
        lightTokens['on-accent'],
        lightTokens['accent-fill']
      );
      expect(ratio).toBeGreaterThanOrEqual(4.5);
    });

    it('--brand equals #ee5340', () => {
      expect(lightTokens['brand'].toLowerCase()).toBe('#ee5340');
    });
  });

  describe('Dark theme', () => {
    it('ink on surface >= 4.5:1', () => {
      const ratio = getContrastRatio(darkTokens['ink'], darkTokens['surface']);
      expect(ratio).toBeGreaterThanOrEqual(4.5);
    });

    it('ink on page >= 4.5:1', () => {
      const ratio = getContrastRatio(darkTokens['ink'], darkTokens['page']);
      expect(ratio).toBeGreaterThanOrEqual(4.5);
    });

    it('ink-2 on surface >= 4.5:1', () => {
      const ratio = getContrastRatio(darkTokens['ink-2'], darkTokens['surface']);
      expect(ratio).toBeGreaterThanOrEqual(4.5);
    });

    it('ink-2 on page >= 4.5:1', () => {
      const ratio = getContrastRatio(darkTokens['ink-2'], darkTokens['page']);
      expect(ratio).toBeGreaterThanOrEqual(4.5);
    });

    it('muted on surface >= 4.5:1', () => {
      const ratio = getContrastRatio(darkTokens['muted'], darkTokens['surface']);
      expect(ratio).toBeGreaterThanOrEqual(4.5);
    });

    it('muted on page >= 4.5:1', () => {
      const ratio = getContrastRatio(darkTokens['muted'], darkTokens['page']);
      expect(ratio).toBeGreaterThanOrEqual(4.5);
    });

    it('link on surface >= 4.5:1', () => {
      const ratio = getContrastRatio(darkTokens['link'], darkTokens['surface']);
      expect(ratio).toBeGreaterThanOrEqual(4.5);
    });

    it('link on page >= 4.5:1', () => {
      const ratio = getContrastRatio(darkTokens['link'], darkTokens['page']);
      expect(ratio).toBeGreaterThanOrEqual(4.5);
    });

    it('green on surface >= 4.5:1', () => {
      const ratio = getContrastRatio(darkTokens['green'], darkTokens['surface']);
      expect(ratio).toBeGreaterThanOrEqual(4.5);
    });

    it('green on page >= 4.5:1', () => {
      const ratio = getContrastRatio(darkTokens['green'], darkTokens['page']);
      expect(ratio).toBeGreaterThanOrEqual(4.5);
    });

    it('amber on surface >= 4.5:1', () => {
      const ratio = getContrastRatio(darkTokens['amber'], darkTokens['surface']);
      expect(ratio).toBeGreaterThanOrEqual(4.5);
    });

    it('amber on page >= 4.5:1', () => {
      const ratio = getContrastRatio(darkTokens['amber'], darkTokens['page']);
      expect(ratio).toBeGreaterThanOrEqual(4.5);
    });

    it('red on surface >= 4.5:1', () => {
      const ratio = getContrastRatio(darkTokens['red'], darkTokens['surface']);
      expect(ratio).toBeGreaterThanOrEqual(4.5);
    });

    it('red on page >= 4.5:1', () => {
      const ratio = getContrastRatio(darkTokens['red'], darkTokens['page']);
      expect(ratio).toBeGreaterThanOrEqual(4.5);
    });

    it('on-accent on accent-fill >= 4.5:1', () => {
      const ratio = getContrastRatio(
        darkTokens['on-accent'],
        darkTokens['accent-fill']
      );
      expect(ratio).toBeGreaterThanOrEqual(4.5);
    });
  });
});
