export const videoScenes = [
  { time: '0:00–0:03', onScreen: ['Você sabe a rua.', 'Mas qual é o CEP?'] },
  { time: '0:04–0:07', onScreen: ['BuscaCep', 'seu CEP, sem complicação', 'Gratuito', 'Rápido', 'Sem anúncios'] },
  {
    time: '0:08–0:15',
    onScreen: [
      'Digitou 8 números? A busca começa sozinha.',
      'Formata sozinho: 00000-000',
      'Endereço na hora. Rua, bairro, cidade e UF.',
    ],
  },
  {
    time: '0:16–0:17',
    onScreen: ['Copie com um toque. CEP ou endereço completo.', 'Copiado para a área de transferência', 'CEP copiado'],
  },
  { time: '0:18–0:22', onScreen: ['Quer mais detalhes? Estado, DDD e código IBGE.'] },
  { time: '0:24–0:25', onScreen: ['Não sabe o CEP?', 'Busque pelo endereço.'] },
  { time: '0:26–0:34', onScreen: ['BUSCA REVERSA', 'UF + cidade + rua. O app lista os CEPs.'] },
  {
    time: '0:35–0:39',
    onScreen: ['32 endereços encontrados', 'Exemplo real: Av. Afonso Pena, Belo Horizonte/MG'],
  },
  { time: '0:40–0:41', onScreen: ['Achou o CEP? Toque no endereço para copiar.', 'Toque para copiar o CEP'] },
  {
    time: '0:42–0:47',
    onScreen: [
      'Sem complicação.',
      '100% gratuito',
      'Sem anúncios',
      'Sem cadastro nem login',
      'CEPs de todo o Brasil',
      'Dados da API pública ViaCEP',
      'Fonte ampliada, tablets e paisagem',
    ],
  },
  {
    time: '0:48–0:54',
    onScreen: [
      'BuscaCep',
      'Baixe grátis na Google Play',
      'Instalar agora',
      'Escaneie e instale',
      'play.google.com/store/apps/details?id=dev.leankar.buscaceplas',
      'Desenvolvido por leankar.dev',
      'App independente · Dados da API pública ViaCEP',
    ],
  },
] as const;
