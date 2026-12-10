const normalizeApiBaseUrl = (raw) => {
  const value = (raw || 'http://192.168.1.9:8000/api/v1/').trim();
  return value.endsWith('/') ? value : `${value}/`;
};

export const appConfig = {
  API_BASE_URL: normalizeApiBaseUrl(process.env.EXPO_PUBLIC_API_BASE_URL),
  APP_NAME: (process.env.EXPO_PUBLIC_APP_NAME || 'AK').trim(),
  APP_SUBTITLE: (process.env.EXPO_PUBLIC_APP_SUBTITLE || 'Expense Management').trim(),
  CURRENCY_SYMBOL: (process.env.EXPO_PUBLIC_CURRENCY_SYMBOL || '₹').trim(),
};
