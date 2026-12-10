export const normalizeIndianPhone = (raw = '') => {
  let cleaned = String(raw || '').replace(/[\s\-()+]+/g, '');
  if (cleaned.length === 12 && cleaned.startsWith('91')) {
    cleaned = cleaned.slice(2);
  } else if (cleaned.length === 11 && cleaned.startsWith('0')) {
    cleaned = cleaned.slice(1);
  }
  return cleaned;
};

export const isValidIndianPhone = (raw = '') => {
  const cleaned = normalizeIndianPhone(raw);
  return /^[6-9]\d{9}$/.test(cleaned);
};

export const isValidPersonName = (raw = '') => {
  const cleaned = String(raw || '').trim();
  return cleaned.length >= 2 && /[A-Za-z]/.test(cleaned);
};
