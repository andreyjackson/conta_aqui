import { percentual, type Centavos } from './dinheiro'
import type { FaixaIR } from './regras/tipos'

/** Imposto pela tabela progressiva: base x alíquota - parcela a deduzir. */
export function impostoPelaTabela(base: Centavos, tabela: FaixaIR[]): Centavos {
  if (base <= 0) return 0
  const faixa = tabela.find((f) => f.ate === null || base <= f.ate)
  if (!faixa) throw new Error('Tabela progressiva sem faixa final (ate: null)')
  return Math.max(0, percentual(base, faixa.aliquota) - faixa.deducao)
}
