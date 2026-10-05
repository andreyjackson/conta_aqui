import type { RegrasAno } from './tipos'

/**
 * Ano-calendário 2026, declaração entregue em 2027.
 * Primeiro ano da reforma da Lei 15.270/2025: redução do imposto anual,
 * novo limite do desconto simplificado e tributação mínima de altas rendas.
 * Valores conferidos com a tabela de 2026 da Receita e com a lei em 2026-10-05.
 * Fica pendente até a Receita publicar o programa do IRPF 2027.
 */
export const regras2026: RegrasAno = {
  anoCalendario: 2026,
  pendenteVerificacao: true,
  tabelaAnual: [
    { ate: 2914560, aliquota: 0, deducao: 0 },
    { ate: 3391980, aliquota: 0.075, deducao: 218592 },
    { ate: 4501260, aliquota: 0.15, deducao: 472991 },
    { ate: 5597616, aliquota: 0.225, deducao: 810585 },
    { ate: null, aliquota: 0.275, deducao: 1090466 },
  ],
  descontoSimplificado: { percentual: 0.2, limite: 1764000 },
  deducaoPorDependente: 227508,
  limiteEducacaoPorPessoa: 356150,
  percentualPgbl: 0.12,
  reducao: { zeraAte: 6000000, reducaoMaxima: 269415, ate: 8820000, constante: 842973, fator: 0.095575 },
  limiteAltasRendas: 60000000,
  fontes: [
    'https://www.gov.br/receitafederal/pt-br/assuntos/meu-imposto-de-renda/tabelas/2026',
    'Lei 15.270/2025 (redução anual, desconto simplificado de R$ 17.640,00 e altas rendas)',
    'Lei 15.191/2025 (tabela mensal mantida a partir de janeiro de 2026)',
  ],
}
