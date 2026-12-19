import splash from './01_splash.png';
import home from './02_inicio.png';
import cepResult from './03_resultado_cep.png';
import addressDetails from './04_detalhes_endereco.png';
import addressSearch from './05_busca_endereco.png';
import addressList from './06_lista_enderecos.png';
import settings from './07_configuracoes.png';
import about from './08_sobre_fonte_aviso.png';

export const screens = [splash, home, cepResult, addressDetails, addressSearch, addressList, settings, about];

export const screenIndex = {
  splash: 0,
  home: 1,
  cepResult: 2,
  addressDetails: 3,
  addressSearch: 4,
  addressList: 5,
  settings: 6,
  about: 7,
} as const;
