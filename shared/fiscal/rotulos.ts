import type { Parentesco } from './entrada'

export const PARENTESCO: Record<Parentesco, string> = {
  conjuge: 'Cônjuge ou companheiro(a) (escolha a opção certa no programa)',
  filho_ate_21: 'Filho(a) ou enteado(a) até 21 anos',
  filho_universitario_ate_24: 'Filho(a) ou enteado(a) universitário(a) até 24 anos',
  filho_incapaz: 'Filho(a) ou enteado(a) incapacitado(a) para o trabalho',
  pais_avos: 'Pais, avós ou bisavós',
  outro: 'Outro (confira as opções do programa)',
}

/** Rótulo de cada natureza de lançamento, no vocabulário do programa da Receita. */
export const NATUREZA: Record<string, string> = {
  trabalho: 'Trabalho não assalariado',
  aluguel: 'Aluguéis',
  outros: 'Outros',
  lucros_dividendos: 'Lucros e dividendos recebidos',
  poupanca_lci_lca: 'Rendimentos de poupança, LCI e LCA',
  aposentadoria_65: 'Parcela isenta de aposentadoria de quem tem 65 anos ou mais',
  doenca_grave: 'Pensão ou aposentadoria por moléstia grave',
  indenizacoes_fgts: 'Indenizações por rescisão e FGTS',
  aplicacoes_financeiras: 'Rendimentos de aplicações financeiras',
  plr: 'Participação nos lucros ou resultados (PLR)',
  jcp: 'Juros sobre capital próprio',
  medico: 'Médicos',
  dentista: 'Dentistas',
  psicologo: 'Psicólogos',
  fisioterapeuta: 'Fisioterapeutas',
  hospital_clinica_laboratorio: 'Hospitais, clínicas e laboratórios',
  plano_saude: 'Planos de saúde',
  outros_saude: 'Outra despesa de saúde (escolha o código mais próximo)',
  instrucao: 'Instrução (educação)',
  previdencia_privada_pgbl: 'Previdência complementar (PGBL)',
  pensao_alimenticia: 'Pensão alimentícia judicial',
  comum: 'Operações comuns',
  day_trade: 'Day trade',
  fii: 'Fundos imobiliários',
}

export const STATUS_DECLARACAO = {
  rascunho: 'Rascunho',
  revisada: 'Revisada',
  entregue: 'Entregue',
} as const
