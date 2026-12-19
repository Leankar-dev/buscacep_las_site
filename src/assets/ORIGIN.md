# Origem dos arquivos copiados

Copiados sem alterar os originais em 2026-12-19.

| No site | Origem | Observação |
|---|---|---|
| `src/assets/brand/app-icon.png` | app BuscaCep, `docs/google_play/icone/icone_app_512.png` (512×512) | igual ao ícone publicado na Google Play; base de `public/icons/`, `public/favicon.ico` e `public/og/` |
| `public/icons/*.png`, `public/favicon.ico` | gerados de `app-icon.png` por `npm run icons` | os ícones da pasta `web/` do app são o logo padrão do Flutter e não foram usados |
| `public/og/*.jpg` | gerados por `npm run og` | sem o logo antigo "BC" e sem "qualquer CEP" |
| `src/assets/brand/leankar.webp` | site da Lista da Casa, `src/assets/brand/leankar.webp` (192×192), que veio de `leankar.dev/assets/logos/logo_leankar-192.webp` | logo da Leankar.dev no cabeçalho |
| `src/assets/brand/google-play/Badge_GetItOnGP_{ptbr,enus,eses}_*.svg` | site da Lista da Casa, `src/assets/brand/google-play/` | selos oficiais da Google Play, sem alteração |
| `src/assets/screens/01..08_*.png` | app BuscaCep, `docs/google_play/capturas_telefone/originais/` (1080×1920, versão 0.6.0, pt-BR, tema escuro, dados reais do ViaCEP) | sem texto de divulgação |
| `public/video/buscacep.mp4` | `leankar.dev`, `assets/videos/busca-cep-las.mp4` (1280×720, 56 s, 2,2 MB) | trilha e efeitos sintetizados no projeto do app, sem fala; ver `docs/google_play/videos/licencas.md` do app. O original saiu do `leankar.dev` em 2026-12-19, quando a página antiga do app virou redirecionamento; esta é a única cópia publicada |
| `public/video/buscacep-poster.jpg` | `leankar.dev`, `assets/videos/busca-cep-las-poster.jpg` (1280×720) | capa do vídeo; saiu do `leankar.dev` junto com o vídeo |

Fontes: só as do sistema; nenhum arquivo de fonte é distribuído.
