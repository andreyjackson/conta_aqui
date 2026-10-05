import { criarBanco, type BancoDeDados } from '../db/cliente'

let banco: BancoDeDados | undefined

/** Banco único do servidor. O arquivo pode ser trocado pela variável CONTA_AQUI_DB (usada no teste ponta a ponta). */
export function useBanco(): BancoDeDados {
  banco ??= criarBanco(process.env.CONTA_AQUI_DB ?? 'data/conta-aqui.sqlite')
  return banco
}
