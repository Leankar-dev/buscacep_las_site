export const cepLength = 8;
export const ufLength = 2;
export const minTextLength = 3;

export interface AddressQuery {
  uf: string;
  city: string;
  street: string;
}

export type AddressField = keyof AddressQuery;
export type AddressErrors = Partial<Record<AddressField, 'uf' | 'city' | 'street'>>;

export function digitsOnly(value: string): string {
  return value.replace(/\D/g, '');
}

export function formatCep(value: string): string {
  const digits = digitsOnly(value).slice(0, cepLength);
  return digits.length > 5 ? `${digits.slice(0, 5)}-${digits.slice(5)}` : digits;
}

export function isCompleteCep(value: string): boolean {
  return digitsOnly(value).length === cepLength;
}

export function normalizeUf(value: string): string {
  return value
    .replace(/[^a-z]/gi, '')
    .toUpperCase()
    .slice(0, ufLength);
}

export function normalizeAddress(query: AddressQuery): AddressQuery {
  return { uf: normalizeUf(query.uf), city: query.city.trim(), street: query.street.trim() };
}

export function validateAddress(query: AddressQuery): AddressErrors {
  const { uf, city, street } = normalizeAddress(query);
  const errors: AddressErrors = {};
  if (uf.length !== ufLength) errors.uf = 'uf';
  if (city.length < minTextLength) errors.city = 'city';
  if (street.length < minTextLength) errors.street = 'street';
  return errors;
}
