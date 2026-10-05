import { expect } from 'vitest'
import type { BancoDeDados } from '../../server/db/cliente'
import { ErroNegocio } from '../../server/repositorio/erros'
import { criarPessoa } from '../../server/repositorio/pessoas'
import { CPF_FILHA, CPF_FILHO, CPF_TITULAR } from '../fiscal/fixtures'

/** Cadastra Ana (titular), Bia (filha) e Caio (cônjuge) num banco de teste. */
export function familia(db: BancoDeDados) {
  const ana = criarPessoa(db, { nome: 'Ana', cpf: CPF_TITULAR, dataNascimento: '1985-03-10' })
  const bia = criarPessoa(db, { nome: 'Bia', cpf: CPF_FILHA, dataNascimento: '2012-01-01' })
  const caio = criarPessoa(db, { nome: 'Caio', cpf: CPF_FILHO, dataNascimento: '1983-07-20' })
  return { ana, bia, caio }
}

export function esperarErro(fn: () => unknown, status: number) {
  try {
    fn()
  } catch (erro) {
    expect(erro).toBeInstanceOf(ErroNegocio)
    expect((erro as ErroNegocio).status).toBe(status)
    return
  }
  throw new Error('Era esperado um ErroNegocio')
}
