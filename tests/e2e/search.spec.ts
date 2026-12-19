import { expect, test, type Page } from '@playwright/test';
import { format, getDictionary } from '../../src/i18n/utils';
import { byUrl, copied, fixture, fulfill, json, mockClipboard, mockViaCep } from './viacep';

const t = getDictionary('pt-br').search;
const se = fixture('cep-01001000');
const afonsoPena = fixture('address-afonso-pena');
const limit = fixture('address-limit');

const cepInput = (page: Page) => page.getByLabel(t.labelCep);
const result = (page: Page) => page.locator('[data-result]');
const cepPanel = (page: Page) => page.locator('#panel-cep');
const addressPanel = (page: Page) => page.locator('#panel-address');

const openAddressTab = (page: Page) => page.getByRole('tab', { name: t.tabAddress }).click();

const fillAddress = async (page: Page, uf: string, city: string, street: string) => {
  await page.getByLabel(t.hintUf).fill(uf);
  await page.getByLabel(t.hintCity).fill(city);
  await page.getByLabel(t.hintStreet).fill(street);
};

test.afterEach(async ({ page }) => {
  await page.unrouteAll({ behavior: 'ignoreErrors' });
});

test.describe('busca por CEP', () => {
  test('busca sozinha ao completar 8 dígitos e mostra o cartão', async ({ page }) => {
    const { calls } = await mockViaCep(page, byUrl({ '01001000': json(se) }));
    await page.goto('/');
    await expect(result(page)).toContainText(t.initial);
    await cepInput(page).pressSequentially('01001000');
    await expect(cepInput(page)).toHaveValue('01001-000');
    const card = page.locator('[data-card]');
    await expect(card.getByRole('heading', { name: t.addressFound })).toBeVisible();
    await expect(card.locator('[data-field="cep"]')).toHaveText('01001-000');
    await expect(card.locator('[data-field="logradouro"]')).toHaveText('Praça da Sé');
    await expect(card.locator('[data-field="cidade"]')).toHaveText('São Paulo/SP');
    expect(calls).toEqual(['https://viacep.com.br/ws/01001000/json/']);
  });

  test('colar o CEP com pontos e traço vira 00000-000 e busca', async ({ page }) => {
    const { calls } = await mockViaCep(page, byUrl({ '01001000': json(se) }));
    await page.goto('/');
    await cepInput(page).fill('01.001-000');
    await expect(cepInput(page)).toHaveValue('01001-000');
    await expect(page.locator('[data-card]')).toBeVisible();
    expect(calls).toHaveLength(1);
  });

  test('Enter com CEP incompleto mostra o erro ligado ao campo e não chama a API', async ({ page }) => {
    const { calls } = await mockViaCep(page, byUrl({ '01001000': json(se) }));
    await page.goto('/');
    await cepInput(page).pressSequentially('0100');
    await cepInput(page).press('Enter');
    const error = page.locator('#cep-error');
    await expect(error).toHaveText(t.validationCep);
    await expect(cepInput(page)).toHaveAttribute('aria-invalid', 'true');
    await expect(cepInput(page)).toHaveAttribute('aria-describedby', 'cep-error');
    await expect(cepInput(page)).toBeFocused();
    expect(calls).toEqual([]);

    await cepInput(page).pressSequentially('1000');
    await expect(error).toBeHidden();
    await expect(cepInput(page)).not.toHaveAttribute('aria-invalid', /.*/);
    await expect(page.locator('[data-card]')).toBeVisible();
  });

  test('o botão Buscar com o campo vazio também valida', async ({ page }) => {
    const { calls } = await mockViaCep(page, () => json(se));
    await page.goto('/');
    await cepPanel(page).getByRole('button', { name: t.buttonSearch }).click();
    await expect(page.locator('#cep-error')).toHaveText(t.validationCep);
    expect(calls).toEqual([]);
  });

  test('Enter logo depois de completar 8 dígitos gera uma só chamada', async ({ page }) => {
    const { calls } = await mockViaCep(page, byUrl({ '01001000': json(se) }));
    await page.goto('/');
    await cepInput(page).pressSequentially('01001000');
    await cepInput(page).press('Enter');
    await expect(page.locator('[data-card]')).toBeVisible();
    await cepPanel(page).getByRole('button', { name: t.buttonSearch }).click();
    await page.waitForTimeout(200);
    expect(calls).toHaveLength(1);
  });

  for (const flag of ['"true"', 'true']) {
    test(`resposta com erro ${flag} mostra CEP não encontrado`, async ({ page }) => {
      await mockViaCep(page, () => json(`{"erro": ${flag}}`));
      await page.goto('/');
      await cepInput(page).fill('99999999');
      await expect(result(page)).toContainText(t.cepNotFound);
      await expect(page.locator('[data-state]')).toHaveAttribute('data-tone', 'warning');
    });
  }

  test('resposta com campos ausentes mostra só o que veio', async ({ page }) => {
    await mockViaCep(page, () => json({ cep: '01001-000', logradouro: 42 }));
    await page.goto('/');
    await cepInput(page).fill('01001000');
    const card = page.locator('[data-card]');
    await expect(card.locator('[data-field="cep"]')).toHaveText('01001-000');
    await expect(card.locator('[data-row="logradouro"]')).toBeHidden();
    await expect(card.locator('[data-row="bairro"]')).toBeHidden();
    await expect(card.locator('[data-details]')).toBeHidden();
  });

  test('a resposta da API entra como texto, nunca como HTML', async ({ page }) => {
    const hostile = '<img src=x onerror="window.__xss=1">';
    await mockViaCep(page, () => json({ ...(se as object), logradouro: hostile, bairro: '<b>Sé</b>' }));
    await page.goto('/');
    await cepInput(page).fill('01001000');
    const card = page.locator('[data-card]');
    await expect(card.locator('[data-field="logradouro"]')).toHaveText(hostile);
    await expect(card.locator('img, b')).toHaveCount(0);
    expect(await page.evaluate(() => (window as unknown as { __xss?: number }).__xss)).toBeUndefined();
  });

  test('em telas largas os detalhes vêm abertos e o rótulo acompanha', async ({ page }) => {
    await mockViaCep(page, () => json(se));
    await page.setViewportSize({ width: 1024, height: 900 });
    await page.goto('/');
    await cepInput(page).fill('01001000');
    const details = page.locator('[data-details]');
    await expect(details).toHaveAttribute('open', '');
    await expect(details.locator('summary')).toHaveText(t.lessDetails);
    await expect(details.locator('[data-field="estado"]')).toHaveText('São Paulo (SP)');
    await expect(details.locator('[data-field="complemento"]')).toHaveText('lado ímpar');
    await details.locator('summary').click();
    await expect(details.locator('summary')).toHaveText(t.moreDetails);
  });

  test('abaixo de 600 px os detalhes vêm fechados', async ({ page }) => {
    await mockViaCep(page, () => json(se));
    await page.setViewportSize({ width: 360, height: 800 });
    await page.goto('/');
    await cepInput(page).fill('01001000');
    const details = page.locator('[data-details]');
    await expect(details).not.toHaveAttribute('open', /.*/);
    await expect(details.locator('summary')).toHaveText(t.moreDetails);
    await details.locator('summary').click();
    await expect(details.locator('[data-field="ddd"]')).toHaveText('11');
  });
});

test.describe('busca por endereço', () => {
  test('valida no envio, foca o primeiro campo inválido e depois valida a cada alteração', async ({ page }) => {
    const { calls } = await mockViaCep(page, () => json(afonsoPena));
    await page.goto('/');
    await openAddressTab(page);
    await page.getByLabel(t.hintCity).fill('   ');
    await addressPanel(page).getByRole('button', { name: t.buttonSearch }).click();
    await expect(page.locator('#uf-error')).toHaveText(t.validationUf);
    await expect(page.locator('#city-error')).toHaveText(t.validationCity);
    await expect(page.locator('#street-error')).toHaveText(t.validationStreet);
    await expect(page.getByLabel(t.hintUf)).toBeFocused();
    await expect(page.getByLabel(t.hintUf)).toHaveAttribute('aria-describedby', 'uf-error');

    await page.getByLabel(t.hintUf).fill('mg');
    await expect(page.locator('#uf-error')).toBeHidden();
    await expect(page.locator('#city-error')).toBeVisible();
    expect(calls).toEqual([]);
  });

  test('UF aceita só letras e vira maiúscula', async ({ page }) => {
    await page.goto('/');
    await openAddressTab(page);
    await page.getByLabel(t.hintUf).pressSequentially('m1g');
    await expect(page.getByLabel(t.hintUf)).toHaveValue('MG');
  });

  test('lista os endereços, codifica a URL e copia o CEP ao tocar num item', async ({ page }) => {
    await mockClipboard(page);
    const { calls } = await mockViaCep(page, () => json(afonsoPena));
    await page.goto('/');
    await openAddressTab(page);
    await fillAddress(page, 'mg', ' Belo Horizonte ', 'Avenida Afonso Pena ');
    await page.getByLabel(t.hintStreet).press('Enter');
    const list = page.locator('[data-list]');
    await expect(list.getByRole('heading', { name: '32 endereços encontrados' })).toBeVisible();
    await expect(list.locator('[data-item]')).toHaveCount(32);
    await expect(list.locator('[data-limit]')).toBeHidden();
    expect(calls).toEqual(['https://viacep.com.br/ws/MG/Belo%20Horizonte/Avenida%20Afonso%20Pena/json/']);

    await list.locator('[data-item]').first().click();
    await expect(page.locator('[data-toast]')).toHaveText(t.cepCopied);
    expect(await copied(page)).toEqual(['30130-905']);
  });

  test('com 50 itens avisa que é o limite do ViaCEP', async ({ page }) => {
    await mockViaCep(page, () => json(limit));
    await page.goto('/');
    await openAddressTab(page);
    await fillAddress(page, 'SP', 'São Paulo', 'Rua');
    await page.getByLabel(t.hintStreet).press('Enter');
    await expect(page.locator('[data-item]')).toHaveCount(50);
    await expect(page.locator('[data-limit]')).toHaveText(t.limitReached);
  });

  test('lista vazia mostra nenhum endereço encontrado', async ({ page }) => {
    await mockViaCep(page, () => json([]));
    await page.goto('/');
    await openAddressTab(page);
    await fillAddress(page, 'SP', 'São Paulo', 'Rua que não existe');
    await page.getByLabel(t.hintStreet).press('Enter');
    await expect(result(page)).toContainText(t.addressNotFound);
  });

  test('item sem logradouro mostra o aviso do app', async ({ page }) => {
    await mockViaCep(page, () =>
      json([
        { cep: '35590-000', localidade: 'Lagoa da Prata', uf: 'MG' },
        { cep: '35590-001', logradouro: 'Rua A', localidade: 'Lagoa da Prata', uf: 'MG' },
      ]),
    );
    await page.goto('/');
    await openAddressTab(page);
    await fillAddress(page, 'MG', 'Lagoa da Prata', 'Rua');
    await page.getByLabel(t.hintStreet).press('Enter');
    await expect(page.locator('[data-item-street]').first()).toHaveText(t.streetNotInformed);
  });
});

test.describe('abas e exemplos', () => {
  test('as setas trocam de aba e o que foi digitado é preservado', async ({ page }) => {
    await mockViaCep(page, () => 'hang');
    await page.goto('/');
    await cepInput(page).pressSequentially('0100');
    const cepTab = page.getByRole('tab', { name: t.tabCep });
    const addressTab = page.getByRole('tab', { name: t.tabAddress });
    await expect(cepTab).toHaveAttribute('aria-selected', 'true');
    await cepTab.focus();
    await page.keyboard.press('ArrowRight');
    await expect(addressTab).toBeFocused();
    await expect(addressTab).toHaveAttribute('aria-selected', 'true');
    await expect(addressPanel(page)).toBeVisible();
    await expect(cepPanel(page)).toBeHidden();
    await page.getByLabel(t.hintCity).fill('Belo Horizonte');

    await addressTab.press('ArrowLeft');
    await expect(cepTab).toBeFocused();
    await expect(cepInput(page)).toHaveValue('0100');
    await cepTab.press('End');
    await expect(page.getByLabel(t.hintCity)).toHaveValue('Belo Horizonte');
    await addressTab.press('Home');
    await expect(cepTab).toHaveAttribute('aria-selected', 'true');
  });

  test('os exemplos preenchem a aba certa e buscam só por clique', async ({ page }) => {
    const { calls } = await mockViaCep(page, byUrl({ '01001000': json(se), 'Afonso%20Pena': json(afonsoPena) }));
    await page.goto('/');
    expect(calls).toEqual([]);
    await page.getByRole('button', { name: t.tryCep }).click();
    await expect(cepInput(page)).toHaveValue('01001-000');
    await expect(page.locator('[data-card]')).toBeVisible();

    await page.getByRole('button', { name: t.tryAddress }).click();
    await expect(page.getByRole('tab', { name: t.tabAddress })).toHaveAttribute('aria-selected', 'true');
    await expect(page.getByLabel(t.hintUf)).toHaveValue('MG');
    await expect(page.locator('[data-item]')).toHaveCount(32);
    expect(calls).toHaveLength(2);
  });
});

test.describe('erros e cancelamento', () => {
  const errorCases = [
    { name: 'erro 400', reply: json('<html>Bad Request</html>', 400), text: t.errorUnexpected },
    { name: 'erro 500', reply: json('<html>Erro</html>', 500), text: t.errorServerUnavailable },
    { name: 'sem conexão', reply: 'offline' as const, text: t.errorNoConnection },
  ];

  for (const { name, reply, text } of errorCases) {
    test(`${name} mostra a mensagem do app e permite tentar de novo`, async ({ page }) => {
      const { calls } = await mockViaCep(page, () => reply);
      await page.goto('/');
      await cepInput(page).fill('01001000');
      await expect(result(page)).toContainText(text);
      await expect(page.locator('[data-state]')).toHaveAttribute('data-tone', 'error');
      await cepInput(page).press('Enter');
      await expect.poll(() => calls.length).toBe(2);
    });
  }

  test('a demora mostra a mensagem de tempo esgotado', async ({ page }) => {
    await page.clock.install();
    await mockViaCep(page, () => 'hang');
    await page.goto('/');
    await cepInput(page).fill('01001000');
    await expect(result(page)).toHaveAttribute('aria-busy', 'true');
    await expect(page.locator('[data-skeleton]')).toBeVisible();
    await page.clock.runFor(9_000);
    await expect(page.locator('[data-skeleton]')).toBeVisible();
    await page.clock.runFor(1_100);
    await expect(result(page)).toContainText(t.errorTimeout);
    await expect(result(page)).toHaveAttribute('aria-busy', 'false');
  });

  test('Limpar durante o carregamento cancela a busca e apaga as duas abas', async ({ page }) => {
    const { pending } = await mockViaCep(page, () => 'hang');
    await page.goto('/');
    await openAddressTab(page);
    await page.getByLabel(t.hintCity).fill('Belo Horizonte');
    await page.getByRole('tab', { name: t.tabCep }).click();
    await cepInput(page).fill('01001000');
    await expect(page.locator('[data-skeleton]')).toBeVisible();
    await expect(cepPanel(page).locator('[data-submit]')).toHaveText(t.loading);

    await cepPanel(page).getByRole('button', { name: t.buttonClear }).click();
    await expect(result(page)).toContainText(t.initial);
    await expect(result(page)).toHaveAttribute('aria-busy', 'false');
    await expect(cepInput(page)).toHaveValue('');
    await expect(page.getByLabel(t.hintCity)).toHaveValue('');
    await expect(cepPanel(page).locator('[data-submit]')).toHaveText(t.buttonSearch);

    await expect.poll(() => pending.length).toBe(1);
    await fulfill(pending[0], json(se)).catch(() => undefined);
    await page.waitForTimeout(200);
    await expect(page.locator('[data-card]')).toHaveCount(0);
    await expect(result(page)).toContainText(t.initial);
  });

  test('uma busca nova cancela a anterior', async ({ page }) => {
    const { pending } = await mockViaCep(page, (url) => (url.includes('01001000') ? 'hang' : json({ erro: true })));
    await page.goto('/');
    await cepInput(page).fill('01001000');
    await expect.poll(() => pending.length).toBe(1);
    await cepInput(page).fill('99999999');
    await expect(result(page)).toContainText(t.cepNotFound);
    await fulfill(pending[0], json(se)).catch(() => undefined);
    await page.waitForTimeout(200);
    await expect(page.locator('[data-card]')).toHaveCount(0);
  });
});

test.describe('cópia', () => {
  test('copia o CEP e o endereço completo, com confirmação anunciada', async ({ page }) => {
    await mockClipboard(page);
    await mockViaCep(page, () => json(se));
    await page.goto('/');
    await cepInput(page).fill('01001000');
    await page.getByRole('button', { name: t.copyCep }).click();
    await expect(page.locator('[data-toast-region]')).toHaveAttribute('role', 'status');
    await expect(page.locator('[data-toast]')).toHaveText(t.cepCopied);
    await page.getByRole('button', { name: t.copyAddress }).click();
    await expect(page.locator('[data-toast]')).toHaveText(t.addressCopied);
    expect(await copied(page)).toEqual(['01001-000', 'Praça da Sé, Sé, São Paulo - SP, 01001-000']);
  });

  test('área de transferência negada: avisa e seleciona o texto para cópia manual', async ({ page }) => {
    await mockClipboard(page, 'denied');
    await mockViaCep(page, () => json(se));
    await page.goto('/');
    await cepInput(page).fill('01001000');
    await page.getByRole('button', { name: t.copyAddress }).click();
    const manual = page.getByLabel(t.manualCopyLabel);
    await expect(manual).toBeVisible();
    await expect(manual).toBeFocused();
    await expect(manual).toHaveValue('Praça da Sé, Sé, São Paulo - SP, 01001-000');
    const selected = await manual.evaluate((input: HTMLInputElement) =>
      input.value.slice(input.selectionStart ?? 0, input.selectionEnd ?? 0),
    );
    expect(selected).toBe('Praça da Sé, Sé, São Paulo - SP, 01001-000');
    await expect(page.locator('[data-manual-copy]')).toContainText(t.clipboardDenied);
  });
});

test.describe('privacidade', () => {
  test('nada da consulta é gravado no navegador e a URL não muda', async ({ page }) => {
    await mockViaCep(page, byUrl({ '01001000': json(se), 'Afonso%20Pena': json(afonsoPena) }));
    await page.goto('/');
    const before = await page.evaluate(() => ({ url: location.href, history: history.length }));
    await cepInput(page).fill('01001000');
    await expect(page.locator('[data-card]')).toBeVisible();
    await page.getByRole('button', { name: t.tryAddress }).click();
    await expect(page.locator('[data-item]')).toHaveCount(32);

    const after = await page.evaluate(() => ({
      url: location.href,
      history: history.length,
      local: Object.keys(localStorage),
      session: Object.keys(sessionStorage),
      cookie: document.cookie,
    }));
    expect(after.url).toBe(before.url);
    expect(after.history).toBe(before.history);
    expect(after.local).toEqual([]);
    expect(after.session).toEqual([]);
    expect(after.cookie).toBe('');
  });

  test('o aviso de privacidade e o de app independente ficam junto da busca', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('[data-privacy-note]')).toHaveText(t.privacyNote);
    await expect(page.locator('[data-hero-independence]')).toBeVisible();
  });
});

for (const locale of ['en', 'es'] as const) {
  test(`em ${locale}, a busca por CEP e por endereço usa os textos traduzidos`, async ({ page }) => {
    const strings = getDictionary(locale).search;
    await mockViaCep(page, byUrl({ '01001000': json(se), 'Afonso%20Pena': json(afonsoPena) }));
    await page.goto(`/${locale}/`);
    await expect(page.locator('[data-result]')).toContainText(strings.initial);
    await page.getByLabel(strings.labelCep).fill('01001000');
    await expect(page.locator('[data-card]').getByRole('heading', { name: strings.addressFound })).toBeVisible();
    await page.getByRole('tab', { name: strings.tabAddress }).click();
    await page.getByLabel(strings.hintUf).press('Enter');
    await expect(page.locator('#uf-error')).toHaveText(strings.validationUf);
    await page.getByLabel(strings.hintUf).fill('MG');
    await page.getByLabel(strings.hintCity).fill('Belo Horizonte');
    await page.getByLabel(strings.hintStreet).fill('Avenida Afonso Pena');
    await page.getByLabel(strings.hintStreet).press('Enter');
    await expect(page.locator('[data-list] h2')).toHaveText(format(strings.addressesFound, { n: 32 }));
  });
}

test.describe('sem JavaScript', () => {
  test.use({ javaScriptEnabled: false, viewport: { width: 360, height: 800 } });

  test('esconde o formulário e mostra uma captura real e o selo da loja', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('[data-search]')).toBeHidden();
    const fallback = page.locator('[data-no-script]');
    await expect(fallback).toBeVisible();
    await expect(fallback.getByRole('img')).toBeVisible();
    await expect(page.locator('#busca [data-play-badge]')).toBeVisible();
  });
});
