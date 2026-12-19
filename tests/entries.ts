export const entries = (value: unknown, path = ''): [string, string][] => {
  if (typeof value === 'string') return [[path, value]];
  if (Array.isArray(value)) return value.flatMap((item, index) => entries(item, `${path}[${index}]`));
  return Object.entries(value as object).flatMap(([key, item]) => entries(item, path ? `${path}.${key}` : key));
};
