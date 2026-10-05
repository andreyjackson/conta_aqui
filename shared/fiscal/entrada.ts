import type { Centavos } from './dinheiro'
import type { Lancamento } from './lancamentos'

export type Parentesco =
  | 'conjuge'
  | 'filho_ate_21'
  | 'filho_universitario_ate_24'
  | 'filho_incapaz'
  | 'pais_avos'
  | 'outro'

export interface PessoaEntrada {
  cpf: string
  nome: string
  /** AAAA-MM-DD */
  dataNascimento: string
}

export interface DependenteEntrada extends PessoaEntrada {
  parentesco: Parentesco
}

export interface BemEntrada {
  grupo: string
  codigo: string
  descricao: string
  saldoAnterior: Centavos
  saldoAtual: Centavos
}

/** Tudo o que o motor precisa para analisar uma declaração. Não depende de banco nem de Nuxt. */
export interface DeclaracaoEntrada {
  anoCalendario: number
  titular: PessoaEntrada
  dependentes: DependenteEntrada[]
  lancamentos: Lancamento[]
  bens: BemEntrada[]
}
