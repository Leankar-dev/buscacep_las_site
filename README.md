# BuscaCep — Website

Site oficial do aplicativo **BuscaCep_Las**, desenvolvido por [Leankar.dev](https://leankar.dev).

**Site:** <https://buscacep.leankar.dev>

[Baixar o app na Google Play](https://play.google.com/store/apps/details?id=dev.leankar.buscaceplas)

O site é estático e tem:

- Página inicial com busca de CEP real, feita do navegador direto na API pública [ViaCEP](https://viacep.com.br): por CEP (busca sozinha aos 8 dígitos) ou por endereço (UF, cidade e rua, até 50 resultados), com cópia do CEP e do endereço. Depois, recursos, capturas de tela, vídeo com transcrição, privacidade, requisitos, sobre, perguntas e chamada para baixar.
- FAQ completo por categoria, suporte e página 404.
- Três versões: português do Brasil (padrão, na raiz), inglês e espanhol. O app está só em português, e o site avisa isso em inglês e espanhol.
- Tema claro e escuro, com preferência do sistema.

O site não guarda o que a pessoa busca: a consulta não vai para a URL, o histórico, o armazenamento do navegador nem o Analytics. O único dado gravado é o tema escolhido.

## Tecnologias

- [Astro 7](https://astro.build/) com saída estática
- TypeScript estrito, sem framework de interface, backend nem banco de dados; Google Analytics 4 só no domínio publicado
- Tailwind CSS 4
- Vitest (lógica) e Playwright com axe (navegador e acessibilidade)

## Requisitos

- Node.js 22.23.4 ou superior (o projeto usa o 24, fixado em `.nvmrc`)
- npm

## Instalação e execução local

```sh
git clone https://github.com/Leankar-dev/buscacep_las_site.git
cd buscacep_las_site
npm ci
npm run dev
```

O endereço local é <http://localhost:4321>. A busca funciona localmente, porque usa o ViaCEP real.

## Comandos

| Comando | O que faz |
|---|---|
| `npm run dev` | Servidor de desenvolvimento |
| `npm run check` | Verifica tipos e chaves de tradução |
| `npm run build` | Executa a verificação e gera o site em `dist/` |
| `npm run preview` | Serve o conteúdo de `dist/` |
| `npm test` | Testes de unidade (Vitest) |
| `npm run test:e2e` | Testes no navegador (Playwright) |
| `npm run og` | Regera as imagens de compartilhamento em `public/og/` |
| `npm run icons` | Regera o favicon e os ícones em `public/icons/` a partir do ícone do app |
| `npm run review` | Exporta os textos dos três idiomas em tabelas, para revisão |

Os testes no navegador usam o build de produção e **nunca chamam o ViaCEP real**: as respostas vêm de `tests/e2e/fixtures/viacep/`. Antes da primeira execução, instale os navegadores e gere o build:

```sh
npx playwright install
npm run build
npm run test:e2e
```

A porta 4321 precisa estar livre, pois o Playwright inicia o próprio servidor. Depois de mudar um componente, rode `npm run build` de novo antes dos testes. O `npm run og` e o `npm run icons` usam o Chromium instalado pelo Playwright.

A suíte roda no Chromium, no Firefox e no WebKit, mais um percurso por toque em Pixel 7, iPhone 13 e iPad Mini. Para reproduzir o ambiente do GitHub Actions no Windows, use o contêiner `mcr.microsoft.com/playwright:v1.66.0-noble`.

## Configuração

### Endereço do site

A variável de ambiente `SITE_URL` define o endereço usado em canonical, `hreflang`, sitemap, `robots.txt` e dados estruturados. Sem ela, o build usa `http://localhost:4321`. No GitHub Actions, o build falha se ela não for informada.

PowerShell:

```powershell
$env:SITE_URL = 'https://buscacep.leankar.dev'; npm run build
```

Bash:

```sh
SITE_URL=https://buscacep.leankar.dev npm run build
```

### Publicação

O workflow [deploy.yml](.github/workflows/deploy.yml) tem três jobs:

1. **Testes:** testes de unidade, build e testes no navegador, em cada push e pull request para `main`. Se algum falhar, o relatório do Playwright fica anexado à execução por 7 dias.
2. **Build de publicação:** só na `main`, e só se a variável `SITE_URL` existir.
3. **Publicação:** envia o resultado ao GitHub Pages.

Se algum teste falhar, a versão no ar continua. O endereço vem da variável `SITE_URL` do repositório (*Settings > Secrets and variables > Actions > Variables*), que deve ser `https://buscacep.leankar.dev`, sem barra no final. O domínio personalizado fica em *Settings > Pages*, e o DNS é um registro `CNAME` de `buscacep` para `leankar-dev.github.io`. Domínios `.dev` só abrem por HTTPS.

Para publicar sem um novo commit, use *Actions > Testes e publicação > Run workflow*.

### Dados do produto

Ficam em `src/config/site.ts`: links, e-mail de suporte, versão do app, ID do Analytics e os dados do vídeo (arquivo e capa em `public/video/`, data e duração usadas nos dados estruturados). A página pede ao navegador que só baixe o vídeo depois do clique.

- `privacyApproved`: fica `false`. O site não tem página de privacidade própria; os links levam à política publicada do app (na seção do idioma) e à política do `leankar.dev`, que cobre este site.
- `analytics.hostname`: o Analytics só carrega nesse domínio. Em `localhost`, em pré-visualizações e em cópias do site, nada é enviado ao Google.

## Segurança

- A resposta do ViaCEP é tratada como dado: entra na página só por `textContent`, nunca como HTML.
- Política de segurança de conteúdo (CSP) por `<meta>`, gerada pelo Astro com *hashes* dos scripts. Só o ViaCEP e o Google Analytics podem ser contatados.
- A consulta usa `GET` simples, com limite de 10 segundos e uma busca por vez.

## Estrutura

```text
.
├── .github/workflows/    testes e publicação
├── public/               vídeo, ícones, imagens de compartilhamento, manifesto
├── scripts/              imagens de compartilhamento, ícones e exportação de textos
├── src/
│   ├── assets/           logos, selos da Google Play e capturas do app
│   ├── components/       layout, seções e interface (formulários e resultados da busca)
│   ├── config/site.ts    dados do produto
│   ├── i18n/             textos dos três idiomas e perguntas frequentes
│   ├── layouts/          layout base (SEO, tema, Analytics)
│   ├── lib/cep/          validação, formatação e cliente do ViaCEP (funções puras)
│   ├── lib/              Analytics, dados estruturados e tema
│   ├── scripts/          interface da busca no navegador
│   ├── pages/            rotas
│   └── styles/           estilos e tokens de design
└── tests/
    ├── unit/             busca, textos, contraste, SEO, Analytics e frases proibidas
    └── e2e/              busca, navegação, idiomas, SEO, links, layout, temas, desempenho e acessibilidade
```

## Idiomas

O português do Brasil fica na raiz (`/`); os demais usam prefixo (`/en/`, `/es/`). Os textos ficam em `src/i18n/`, com o português do Brasil como referência: uma chave faltando em outro idioma quebra a verificação. Os textos da busca em português são os mesmos do app. Os endereços devolvidos pelo ViaCEP ficam em português nos três idiomas.

A origem das imagens e do vídeo copiados está em [src/assets/ORIGIN.md](src/assets/ORIGIN.md).

## Limitações

- A busca depende do ViaCEP: se ele estiver fora do ar ou bloquear o acesso, o site mostra a mensagem de erro do app e não tenta de novo sozinho.
- O GitHub Pages não permite cabeçalhos HTTP próprios nem mudar o cache de 10 minutos.

O BuscaCep é um app independente, sem vínculo com os Correios, o IBGE ou o governo. Google Play e o logotipo do Google Play são marcas da Google LLC.
