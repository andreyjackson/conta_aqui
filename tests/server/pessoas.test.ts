import { beforeEach, describe, expect, it } from 'vitest'
import { criarBanco, type BancoDeDados } from '../../server/db/cliente'
import { criarPessoa, listarPessoas } from '../../server/repositorio/pessoas'
import { CPF_TITULAR } from '../fiscal/fixtures'
import { esperarErro, familia } from './ajuda'

let db: BancoDeDados
beforeEach(() => {
  db = criarBanco(':memory:')
})

describe('pessoas', () => {
  it('cria e lista em ordem alfabética', () => {
    familia(db)
    expect(listarPessoas(db).map((p) => p.nome)).toEqual(['Ana', 'Bia', 'Caio'])
  })

  it('recusa CPF repetido', () => {
    familia(db)
    esperarErro(() => criarPessoa(db, { nome: 'Outra', cpf: CPF_TITULAR, dataNascimento: '1990-01-01' }), 409)
  })
})
