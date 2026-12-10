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

const PERSIAN_MONTHS = [
  'فروردین',
  'اردیبهشت',
  'خرداد',
  'تیر',
  'مرداد',
  'شهریور',
  'مهر',
  'آبان',
  'آذر',
  'دی',
  'بهمن',
  'اسفند',
] as const;

/**
 * Converts a Gregorian date (gy, gm: 1..12, gd: 1..31) to Solar Hijri (Jalali).
 * Deterministic and dependency-free so Android Hermes always renders true Persian dates.
 */
export function gregorianToJalali(
  gy: number,
  gm: number,
  gd: number
): { jy: number; jm: number; jd: number } {
  const gdm = [0, 31, 59, 90, 120, 151, 181, 212, 243, 273, 304, 334];
  let jy: number;
  let gy2 = gy;
  if (gy2 > 1600) {
    jy = 979;
    gy2 -= 1600;
  } else {
    jy = 0;
    gy2 -= 621;
  }
  const gy3 = gm > 2 ? gy2 + 1 : gy2;
  let days =
    365 * gy2 +
    Math.floor((gy3 + 3) / 4) -
    Math.floor((gy3 + 99) / 100) +
    Math.floor((gy3 + 399) / 400) -
    80 +
    gd +
    gdm[gm - 1];
  jy += 33 * Math.floor(days / 12053);
  days %= 12053;
  jy += 4 * Math.floor(days / 1461);
  days %= 1461;
  if (days > 365) {
    jy += Math.floor((days - 1) / 365);
    days = (days - 1) % 365;
  }
  const jm =
    days < 186 ? 1 + Math.floor(days / 31) : 7 + Math.floor((days - 186) / 30);
  const jd = 1 + (days < 186 ? days % 31 : (days - 186) % 30);
  return { jy, jm, jd };
}

export function formatPersianDate(timestamp: number): string {
  const d = new Date(timestamp);
  const { jy, jm, jd } = gregorianToJalali(
    d.getFullYear(),
    d.getMonth() + 1,
    d.getDate()
  );
  const now = new Date();
  const currentJalali = gregorianToJalali(
    now.getFullYear(),
    now.getMonth() + 1,
    now.getDate()
  );
  const monthName = PERSIAN_MONTHS[jm - 1] ?? '';
  if (jy !== currentJalali.jy) {
    return `${toPersianDigits(jd)} ${monthName} ${toPersianDigits(jy)}`;
  }
  return `${toPersianDigits(jd)} ${monthName}`;
}

export function formatPersianDateTime(timestamp: number): string {
  const datePart = formatPersianDate(timestamp);
  const timePart = formatPersianTime(timestamp);
  return `${datePart}، ${timePart}`;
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
