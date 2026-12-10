import { appConfig } from '../constants/appConfig';

export const formatCurrency = (amount, { showDecimals = false } = {}) => {
  const num = Number(amount || 0);
  if (Number.isNaN(num)) return `${appConfig.CURRENCY_SYMBOL}0`;
  const abs = Math.abs(num);
  const formatted = abs.toLocaleString('en-IN', {
    minimumFractionDigits: showDecimals ? 2 : 0,
    maximumFractionDigits: showDecimals ? 2 : 0,
  });
  return `${num < 0 ? '-' : ''}${appConfig.CURRENCY_SYMBOL}${formatted}`;
};

export const formatCompactCurrency = (amount) => {
  const num = Number(amount || 0);
  if (Number.isNaN(num)) return `${appConfig.CURRENCY_SYMBOL}0`;
  const sign = num < 0 ? '-' : '';
  const abs = Math.abs(num);
  if (abs >= 10000000) return `${sign}${appConfig.CURRENCY_SYMBOL}${(abs / 10000000).toFixed(2)}Cr`;
  if (abs >= 100000) return `${sign}${appConfig.CURRENCY_SYMBOL}${(abs / 100000).toFixed(2)}L`;
  if (abs >= 10000) return `${sign}${appConfig.CURRENCY_SYMBOL}${(abs / 1000).toFixed(1)}k`;
  return formatCurrency(num);
};

export const getInitials = (name = '') => {
  const parts = String(name).trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'AK';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
};
