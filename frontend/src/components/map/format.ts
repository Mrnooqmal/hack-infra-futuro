export const LOCALE = 'es-CL';

const numberFormat = new Intl.NumberFormat(LOCALE);

export const formatNumber = (value: number) => numberFormat.format(value);

export const fillTemplate = (template: string, values: Record<string, string | number>) =>
  Object.entries(values).reduce(
    (text, [key, value]) => text.replaceAll(`{${key}}`, String(value)),
    template,
  );
