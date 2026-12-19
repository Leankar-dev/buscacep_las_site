export interface Address {
  cep: string;
  logradouro: string;
  complemento: string;
  bairro: string;
  localidade: string;
  uf: string;
  estado: string;
  ddd: string;
  ibge: string;
}

export const addressFields: readonly (keyof Address)[] = [
  'cep',
  'logradouro',
  'complemento',
  'bairro',
  'localidade',
  'uf',
  'estado',
  'ddd',
  'ibge',
];

const joinFilled = (parts: string[], separator: string) => parts.filter((part) => part !== '').join(separator);

export function parseAddress(value: unknown): Address {
  const source = typeof value === 'object' && value !== null ? (value as Record<string, unknown>) : {};
  const entries = addressFields.map((field) => {
    const raw = source[field];
    return [field, typeof raw === 'string' ? raw.trim() : ''];
  });
  return Object.fromEntries(entries) as Address;
}

export function cityWithUf(address: Address): string {
  return joinFilled([address.localidade, address.uf], '/');
}

export function stateWithUf(address: Address): string {
  if (address.estado === '') return '';
  return address.uf === '' ? address.estado : `${address.estado} (${address.uf})`;
}

export function fullAddress(address: Address): string {
  const cityUf = joinFilled([address.localidade, address.uf], ' - ');
  return joinFilled([address.logradouro, address.bairro, cityUf, address.cep], ', ');
}

export function neighborhoodCity(address: Address): string {
  return joinFilled([address.bairro, cityWithUf(address)], ' - ');
}
