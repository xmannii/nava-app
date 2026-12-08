const PERSIAN_DIGITS = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'];

export function toPersianDigits(input: string | number): string {
  return String(input).replace(/\d/g, (d) => PERSIAN_DIGITS[Number(d)] ?? d);
}

/**
 * Normalizes Persian/Arabic character variants (ي/ی, ك/ک, half-spaces, diacritics)
 * so keyword detection reliably catches user names and alert words.
 */
export function normalizePersian(text: string): string {
  return text
    .replace(/ي/g, 'ی')
    .replace(/ك/g, 'ک')
    .replace(/ة/g, 'ه')
    .replace(/[\u064B-\u065F\u0670]/g, '') // strip Arabic diacritics
    .replace(/\u200C/g, ' ') // normalize ZWNJ for loose matching
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

export function findMatchedKeywords(
  text: string,
  keywords: string[]
): string[] {
  if (!text || keywords.length === 0) return [];
  const normText = normalizePersian(text);
  const matched: string[] = [];

  for (const rawKw of keywords) {
    const kw = rawKw.trim();
    if (!kw) continue;
    const normKw = normalizePersian(kw);
    if (normKw.length > 0 && normText.includes(normKw)) {
      matched.push(kw);
    }
  }
  return matched;
}

export interface TextHighlightPart {
  text: string;
  isKeyword: boolean;
}

/**
 * Splits a Persian sentence into normal and highlighted keyword spans
 * while preserving the original characters for clean rendering.
 */
export function splitTextByKeywords(
  text: string,
  keywords: string[]
): TextHighlightPart[] {
  const cleanedKeywords = keywords
    .map((k) => k.trim())
    .filter((k) => k.length > 0);
  if (cleanedKeywords.length === 0) {
    return [{ text, isKeyword: false }];
  }

  // Build flexible Persian regex that matches both ي/ی and ك/ک.
  const escaped = cleanedKeywords
    .sort((a, b) => b.length - a.length)
    .map((kw) =>
      kw
        .replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
        .replace(/[یي]/g, '[یي]')
        .replace(/[کك]/g, '[کك]')
    );

  const regex = new RegExp(`(${escaped.join('|')})`, 'gi');
  const parts: TextHighlightPart[] = [];
  let lastIndex = 0;

  let match: RegExpExecArray | null;
  while ((match = regex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      parts.push({
        text: text.slice(lastIndex, match.index),
        isKeyword: false,
      });
    }
    parts.push({
      text: match[0],
      isKeyword: true,
    });
    lastIndex = match.index + match[0].length;
    if (match[0].length === 0) {
      regex.lastIndex += 1;
    }
  }

  if (lastIndex < text.length) {
    parts.push({
      text: text.slice(lastIndex),
      isKeyword: false,
    });
  }

  return parts.length > 0 ? parts : [{ text, isKeyword: false }];
}

export function formatPersianTime(timestamp: number): string {
  const d = new Date(timestamp);
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return toPersianDigits(`${hh}:${mm}`);
}

export function formatPersianDateTime(timestamp: number): string {
  try {
    const formatted = new Intl.DateTimeFormat('fa-IR', {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(timestamp));
    return formatted;
  } catch {
    return formatPersianTime(timestamp);
  }
}

export function formatBytesFa(bytes: number): string {
  if (bytes <= 0) return '۰ مگابایت';
  const mb = bytes / (1024 * 1024);
  if (mb >= 1) {
    return `${toPersianDigits(mb.toFixed(1))} مگابایت`;
  }
  const kb = Math.max(1, Math.round(bytes / 1024));
  return `${toPersianDigits(kb)} کیلوبایت`;
}
