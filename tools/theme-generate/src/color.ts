export function normalizeHex(hex: string): string {
  const trimmed = hex.trim();
  const match = /^#?([0-9a-fA-F]{6})$/.exec(trimmed);
  if (!match) {
    throw new Error(`Expected a 6-digit hex color (e.g. #1964EB), received "${hex}".`);
  }
  return `#${match[1]!.toUpperCase()}`;
}

export function parseHex(hex: string): readonly [number, number, number] {
  const normalized = normalizeHex(hex).slice(1);
  return [
    parseInt(normalized.slice(0, 2), 16),
    parseInt(normalized.slice(2, 4), 16),
    parseInt(normalized.slice(4, 6), 16),
  ];
}

export function formatHex(r: number, g: number, b: number): string {
  const toByte = (value: number) =>
    Math.max(0, Math.min(255, Math.round(value)))
      .toString(16)
      .padStart(2, '0');
  return `#${toByte(r)}${toByte(g)}${toByte(b)}`.toUpperCase();
}

export function mixHex(from: string, to: string, amount: number): string {
  const t = Math.max(0, Math.min(1, amount));
  const [r1, g1, b1] = parseHex(from);
  const [r2, g2, b2] = parseHex(to);
  return formatHex(r1 + (r2 - r1) * t, g1 + (g2 - g1) * t, b1 + (b2 - b1) * t);
}

export function relativeLuminance(hex: string): number {
  const [r, g, b] = parseHex(hex).map((channel) => {
    const s = channel / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
}

export function contrastRatio(foreground: string, background: string): number {
  const lumA = relativeLuminance(foreground);
  const lumB = relativeLuminance(background);
  const lighter = Math.max(lumA, lumB);
  const darker = Math.min(lumA, lumB);
  return (lighter + 0.05) / (darker + 0.05);
}

export function pickOnColor(background: string): string {
  const light = '#FFFFFF';
  const dark = '#0B1120';
  return contrastRatio(background, light) >= contrastRatio(background, dark) ? light : dark;
}

export function ensureContrast(
  foreground: string,
  background: string,
  targetPole: string,
  minRatio: number,
): string {
  let candidate = normalizeHex(foreground);
  if (contrastRatio(candidate, background) >= minRatio) {
    return candidate;
  }

  for (let step = 1; step <= 20; step += 1) {
    candidate = mixHex(foreground, targetPole, step / 20);
    if (contrastRatio(candidate, background) >= minRatio) {
      return candidate;
    }
  }
  return normalizeHex(targetPole);
}
