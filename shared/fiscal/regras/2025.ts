import type { RegrasAno } from './tipos'

/**
 * Ano-calendário 2025, declaração entregue em 2026.
 * A tabela mensal mudou em maio de 2025, por isso a faixa isenta anual é
 * 4 meses x R$ 2.259,20 + 8 meses x R$ 2.428,80 = R$ 28.467,20.
 * Valores conferidos com a tabela publicada pela Receita em 2026-10-05.
 */
export const regras2025: RegrasAno = {
  anoCalendario: 2025,
  pendenteVerificacao: false,
  tabelaAnual: [
    { ate: 2846720, aliquota: 0, deducao: 0 },
    { ate: 3391980, aliquota: 0.075, deducao: 213504 },
    { ate: 4501260, aliquota: 0.15, deducao: 467903 },
    { ate: 5597616, aliquota: 0.225, deducao: 805497 },
    { ate: null, aliquota: 0.275, deducao: 1085378 },
  ],
  descontoSimplificado: { percentual: 0.2, limite: 1675434 },
  deducaoPorDependente: 227508,
  limiteEducacaoPorPessoa: 356150,
  percentualPgbl: 0.12,
  reducao: null,
  limiteAltasRendas: null,
  fontes: [
    'https://www.gov.br/receitafederal/pt-br/assuntos/meu-imposto-de-renda/tabelas/2025',
    'Lei 9.250/1995, art. 10, IX (limite do desconto simplificado até o ano-calendário 2025)',
    'Lei 9.532/1997, art. 11 (PGBL até 12%)',
  ],
}
