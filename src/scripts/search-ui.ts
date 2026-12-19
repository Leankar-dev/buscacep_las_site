import type { Dictionary } from '@/i18n/pt-br';
import { createViaCepClient, type SearchErrorKind, type SearchResult } from '@/lib/cep/client';
import { cityWithUf, fullAddress, neighborhoodCity, stateWithUf, type Address } from '@/lib/cep/format';
import {
  digitsOnly,
  formatCep,
  isCompleteCep,
  normalizeAddress,
  normalizeUf,
  validateAddress,
  type AddressField,
  type AddressQuery,
} from '@/lib/cep/validation';

type Strings = Dictionary['search'];
type Tab = 'cep' | 'address';
type Tone = 'neutral' | 'warning' | 'error';
type StateIcon = 'search' | 'alert' | 'wifi-off' | 'clock';

const addressFieldNames: readonly AddressField[] = ['uf', 'city', 'street'];
const detailsBreakpoint = '(min-width: 600px)';
const toastMs = { success: 2000, error: 5000 };
const exampleCep = '01001-000';
const exampleAddress: AddressQuery = { uf: 'MG', city: 'Belo Horizonte', street: 'Avenida Afonso Pena' };

const errorMessages: Record<SearchErrorKind, keyof Strings> = {
  offline: 'errorNoConnection',
  timeout: 'errorTimeout',
  unavailable: 'errorServerUnavailable',
  unexpected: 'errorUnexpected',
};

const errorIcons: Record<SearchErrorKind, StateIcon> = {
  offline: 'wifi-off',
  timeout: 'clock',
  unavailable: 'alert',
  unexpected: 'alert',
};

const validationMessages: Record<AddressField, keyof Strings> = {
  uf: 'validationUf',
  city: 'validationCity',
  street: 'validationStreet',
};

function required<T extends Element>(root: ParentNode, selector: string): T {
  const element = root.querySelector<T>(selector);
  if (!element) throw new Error(`Elemento ausente: ${selector}`);
  return element;
}

function cloneTemplate(root: ParentNode, id: string): DocumentFragment {
  return required<HTMLTemplateElement>(root, `#${id}`).content.cloneNode(true) as DocumentFragment;
}

export function initSearch(root: HTMLElement): void {
  const strings = JSON.parse(required(root, '#search-strings').textContent ?? '{}') as Strings;
  const client = createViaCepClient({ fetch: (input, init) => window.fetch(input, init) });

  const tabs = [...root.querySelectorAll<HTMLButtonElement>('[role="tab"]')];
  const panels = [...root.querySelectorAll<HTMLElement>('[role="tabpanel"]')];
  const cepForm = required<HTMLFormElement>(root, '[data-form="cep"]');
  const addressForm = required<HTMLFormElement>(root, '[data-form="address"]');
  const cepInput = required<HTMLInputElement>(root, '[data-input="cep"]');
  const addressInputs = Object.fromEntries(
    addressFieldNames.map((name) => [name, required<HTMLInputElement>(root, `[data-input="${name}"]`)]),
  ) as Record<AddressField, HTMLInputElement>;
  const result = required<HTMLElement>(root, '[data-result]');
  const announcer = required<HTMLElement>(root, '[data-announcer]');
  const toast = required<HTMLElement>(root, '[data-toast]');
  const toastText = required<HTMLElement>(root, '[data-toast-text]');
  const manualCopy = required<HTMLElement>(root, '[data-manual-copy]');
  const manualCopyInput = required<HTMLInputElement>(root, '[data-manual-copy-input]');
  const submitButtons = [...root.querySelectorAll<HTMLButtonElement>('[data-submit]')];

  let currentKey: string | null = null;
  let controller: AbortController | null = null;
  let cepValidated = false;
  let addressValidated = false;
  let toastTimer: ReturnType<typeof setTimeout> | undefined;

  const announce = (text: string) => {
    announcer.textContent = text;
  };

  const setFieldError = (input: HTMLInputElement, name: string, message: string | null) => {
    const error = required<HTMLElement>(root, `[data-error-for="${name}"]`);
    required<HTMLElement>(error, '[data-error-text]').textContent = message ?? '';
    error.hidden = message === null;
    if (message === null) {
      input.removeAttribute('aria-invalid');
      input.removeAttribute('aria-describedby');
    } else {
      input.setAttribute('aria-invalid', 'true');
      input.setAttribute('aria-describedby', error.id);
    }
  };

  const selectTab = (tab: Tab, focus = false) => {
    tabs.forEach((button) => {
      const selected = button.dataset.tab === tab;
      button.setAttribute('aria-selected', String(selected));
      button.tabIndex = selected ? 0 : -1;
      if (selected && focus) button.focus();
    });
    panels.forEach((panel) => {
      panel.hidden = panel.dataset.panel !== tab;
    });
  };

  const setLoading = (loading: boolean) => {
    result.setAttribute('aria-busy', String(loading));
    submitButtons.forEach((button) => {
      required<HTMLElement>(button, '[data-submit-label]').textContent = loading
        ? strings.loading
        : strings.buttonSearch;
      if (loading) button.setAttribute('aria-disabled', 'true');
      else button.removeAttribute('aria-disabled');
    });
  };

  const show = (content: Node) => {
    result.replaceChildren(content);
  };

  const showState = (text: string, tone: Tone, icon: StateIcon) => {
    const fragment = cloneTemplate(root, 'tpl-state');
    const state = required<HTMLElement>(fragment, '[data-state]');
    state.dataset.tone = tone;
    required<HTMLElement>(state, '[data-state-text]').textContent = text;
    state.querySelectorAll<HTMLElement>('[data-state-icon]').forEach((element) => {
      element.classList.toggle('hidden', element.dataset.stateIcon !== icon);
    });
    show(fragment);
  };

  const showInitial = () => showState(strings.initial, 'neutral', 'search');

  const hideToast = () => {
    clearTimeout(toastTimer);
    toast.hidden = true;
    toastText.textContent = '';
  };

  const showToast = (text: string, tone: 'success' | 'error') => {
    clearTimeout(toastTimer);
    toast.classList.toggle('text-accent', tone === 'success');
    toast.classList.toggle('text-error', tone === 'error');
    toastText.textContent = text;
    toast.hidden = false;
    toastTimer = setTimeout(hideToast, toastMs[tone]);
  };

  const hideManualCopy = () => {
    manualCopy.hidden = true;
    manualCopyInput.value = '';
  };

  const showManualCopy = (text: string) => {
    manualCopy.hidden = false;
    manualCopyInput.value = text;
    manualCopyInput.focus();
    manualCopyInput.select();
  };

  const copy = async (text: string, confirmation: string) => {
    hideManualCopy();
    try {
      if (!navigator.clipboard?.writeText) throw new Error('clipboard');
      await navigator.clipboard.writeText(text);
      showToast(confirmation, 'success');
    } catch {
      showToast(strings.clipboardDenied, 'error');
      showManualCopy(text);
    }
  };

  const fillField = (container: ParentNode, field: string, value: string) => {
    const target = container.querySelector<HTMLElement>(`[data-field="${field}"]`);
    if (target) target.textContent = value;
    const row = container.querySelector<HTMLElement>(`[data-row="${field}"]`);
    if (row) row.hidden = value === '';
  };

  const showCard = (address: Address) => {
    const fragment = cloneTemplate(root, 'tpl-card');
    const values: Record<string, string> = {
      cep: address.cep,
      logradouro: address.logradouro,
      bairro: address.bairro,
      cidade: cityWithUf(address),
      estado: stateWithUf(address),
      complemento: address.complemento,
      ddd: address.ddd,
      ibge: address.ibge,
    };
    Object.entries(values).forEach(([field, value]) => fillField(fragment, field, value));

    const details = required<HTMLDetailsElement>(fragment, '[data-details]');
    const detailsLabel = required<HTMLElement>(details, '[data-details-label]');
    details.hidden = ['estado', 'complemento', 'ddd', 'ibge'].every((field) => values[field] === '');
    details.open = window.matchMedia(detailsBreakpoint).matches;
    const syncDetailsLabel = () => {
      detailsLabel.textContent = details.open ? strings.lessDetails : strings.moreDetails;
    };
    syncDetailsLabel();
    details.addEventListener('toggle', syncDetailsLabel);

    required<HTMLButtonElement>(fragment, '[data-copy="cep"]').addEventListener('click', () =>
      copy(address.cep, strings.cepCopied),
    );
    required<HTMLButtonElement>(fragment, '[data-copy="address"]').addEventListener('click', () =>
      copy(fullAddress(address), strings.addressCopied),
    );
    show(fragment);
    announce(`${strings.addressFound}: ${address.cep}`);
  };

  const showList = (addresses: Address[], limitReached: boolean) => {
    const fragment = cloneTemplate(root, 'tpl-list');
    const countText = strings.addressesFound.replace('{n}', String(addresses.length));
    required<HTMLElement>(fragment, '[data-count]').textContent = countText;
    required<HTMLElement>(fragment, '[data-limit]').hidden = !limitReached;
    const list = required<HTMLElement>(fragment, '[data-items]');

    addresses.forEach((address) => {
      const item = cloneTemplate(root, 'tpl-item');
      required<HTMLElement>(item, '[data-item-street]').textContent = address.logradouro || strings.streetNotInformed;
      const place = required<HTMLElement>(item, '[data-item-place]');
      place.textContent = neighborhoodCity(address);
      place.hidden = place.textContent === '';
      required<HTMLElement>(item, '[data-item-cep]').textContent = address.cep;
      required<HTMLButtonElement>(item, '[data-item]').addEventListener('click', () =>
        copy(address.cep, strings.cepCopied),
      );
      list.append(item);
    });

    show(fragment);
    announce(limitReached ? `${countText}. ${strings.limitReached}` : countText);
  };

  const render = (outcome: Exclude<SearchResult, { kind: 'aborted' }>) => {
    if (outcome.kind === 'found') return showCard(outcome.address);
    if (outcome.kind === 'list') return showList(outcome.addresses, outcome.limitReached);
    if (outcome.kind === 'empty') {
      const text = outcome.reason === 'cep' ? strings.cepNotFound : strings.addressNotFound;
      showState(text, 'warning', 'alert');
      return announce(text);
    }
    const text = strings[errorMessages[outcome.error]];
    showState(text, 'error', errorIcons[outcome.error]);
    announce(text);
  };

  const run = async (key: string, request: (signal: AbortSignal) => Promise<SearchResult>) => {
    if (key === currentKey) return;
    controller?.abort();
    const own = new AbortController();
    controller = own;
    currentKey = key;
    hideManualCopy();
    setLoading(true);
    show(cloneTemplate(root, 'tpl-skeleton'));
    announce(strings.loading);

    const outcome = await request(own.signal);
    if (controller !== own) return;
    controller = null;
    setLoading(false);
    if (outcome.kind === 'aborted') return;
    if (outcome.kind === 'error') currentKey = null;
    render(outcome);
  };

  const searchCep = (value: string) => {
    const digits = digitsOnly(value);
    run(`cep:${digits}`, (signal) => client.byCep(digits, signal));
  };

  const readAddress = (): AddressQuery => ({
    uf: addressInputs.uf.value,
    city: addressInputs.city.value,
    street: addressInputs.street.value,
  });

  const showAddressErrors = () => {
    const errors = validateAddress(readAddress());
    addressFieldNames.forEach((name) => {
      setFieldError(addressInputs[name], name, errors[name] ? strings[validationMessages[name]] : null);
    });
    return addressFieldNames.filter((name) => errors[name]);
  };

  const searchAddress = () => {
    addressValidated = true;
    const invalid = showAddressErrors();
    if (invalid.length > 0) {
      addressInputs[invalid[0]].focus();
      return;
    }
    const query = normalizeAddress(readAddress());
    run(`address:${query.uf}/${query.city}/${query.street}`, (signal) => client.byAddress(query, signal));
  };

  const clearAll = () => {
    controller?.abort();
    controller = null;
    currentKey = null;
    cepValidated = false;
    addressValidated = false;
    cepInput.value = '';
    setFieldError(cepInput, 'cep', null);
    addressFieldNames.forEach((name) => {
      addressInputs[name].value = '';
      setFieldError(addressInputs[name], name, null);
    });
    setLoading(false);
    hideManualCopy();
    hideToast();
    showInitial();
    announce('');
  };

  tabs.forEach((tab, index) => {
    tab.addEventListener('click', () => selectTab(tab.dataset.tab as Tab));
    tab.addEventListener('keydown', (event) => {
      const last = tabs.length - 1;
      const targets: Record<string, number> = {
        ArrowRight: index === last ? 0 : index + 1,
        ArrowLeft: index === 0 ? last : index - 1,
        Home: 0,
        End: last,
      };
      if (!(event.key in targets)) return;
      event.preventDefault();
      selectTab(tabs[targets[event.key]].dataset.tab as Tab, true);
    });
  });

  cepInput.addEventListener('input', () => {
    const formatted = formatCep(cepInput.value);
    if (formatted !== cepInput.value) cepInput.value = formatted;
    const complete = isCompleteCep(formatted);
    if (cepValidated) setFieldError(cepInput, 'cep', complete ? null : strings.validationCep);
    if (complete) searchCep(formatted);
  });

  cepForm.addEventListener('submit', (event) => {
    event.preventDefault();
    if (!isCompleteCep(cepInput.value)) {
      cepValidated = true;
      setFieldError(cepInput, 'cep', strings.validationCep);
      cepInput.focus();
      return;
    }
    searchCep(cepInput.value);
  });

  addressInputs.uf.addEventListener('input', () => {
    const normalized = normalizeUf(addressInputs.uf.value);
    if (normalized !== addressInputs.uf.value) addressInputs.uf.value = normalized;
  });

  addressFieldNames.forEach((name) => {
    addressInputs[name].addEventListener('input', () => {
      if (addressValidated) showAddressErrors();
    });
  });

  addressForm.addEventListener('submit', (event) => {
    event.preventDefault();
    searchAddress();
  });

  root.querySelectorAll<HTMLButtonElement>('[data-clear]').forEach((button) => button.addEventListener('click', clearAll));

  root.querySelector('[data-example="cep"]')?.addEventListener('click', () => {
    selectTab('cep');
    cepInput.value = exampleCep;
    setFieldError(cepInput, 'cep', null);
    searchCep(exampleCep);
  });

  root.querySelector('[data-example="address"]')?.addEventListener('click', () => {
    selectTab('address');
    addressInputs.uf.value = exampleAddress.uf;
    addressInputs.city.value = exampleAddress.city;
    addressInputs.street.value = exampleAddress.street;
    searchAddress();
  });
}
