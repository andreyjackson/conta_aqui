import type { Centavos } from '../dinheiro'

export interface FaixaIR {
  /** Limite superior da faixa, em centavos. null = sem limite (última faixa). */
  ate: Centavos | null
  aliquota: number
  /** Parcela a deduzir da faixa, em centavos. */
  deducao: Centavos
}

/**
 * Redução do imposto anual criada pela Lei 15.270/2025 (vale a partir do ano-calendário 2026).
 * A faixa é escolhida pelos rendimentos tributáveis brutos, antes das deduções.
 * Até `zeraAte`: redução de até `reducaoMaxima`.
 * Entre `zeraAte` e `ate`: redução = constante - fator x rendimentos tributáveis, com o produto
 * arredondado ao centavo por `percentual`.
 * Acima de `ate`: sem redução. Em todos os casos a redução fica limitada ao imposto da tabela.
 */
export interface ReducaoAnual {
  zeraAte: Centavos
  reducaoMaxima: Centavos
  ate: Centavos
  constante: Centavos
  fator: number
}

export interface RegrasAno {
  anoCalendario: number
  /** true enquanto alguém não conferir TODOS os valores com as fontes oficiais. */
  pendenteVerificacao: boolean
  tabelaAnual: FaixaIR[]
  descontoSimplificado: { percentual: number; limite: Centavos }
  deducaoPorDependente: Centavos
  limiteEducacaoPorPessoa: Centavos
  /** Limite de dedução do PGBL sobre os rendimentos tributáveis (0.12 = 12%). */
  percentualPgbl: number
  reducao: ReducaoAnual | null
  /**
   * Renda total anual acima da qual existe a tributação mínima de altas rendas (Lei 15.270/2025).
   * Serve só para avisar: o app não calcula esse imposto. null = não existe no ano.
   */
  limiteAltasRendas: Centavos | null
  fontes: string[]
}
