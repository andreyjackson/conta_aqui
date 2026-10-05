import Database from 'better-sqlite3'
import { describe, expect, it } from 'vitest'
import { criarBanco } from '../../server/db/cliente'
import { exportarBackup } from '../../server/repositorio/backup'
import { criarPessoa } from '../../server/repositorio/pessoas'
import { CPF_TITULAR } from '../fiscal/fixtures'

describe('backup', () => {
  it('exporta um arquivo SQLite com os dados', () => {
    const db = criarBanco(':memory:')
    criarPessoa(db, { nome: 'Ana', cpf: CPF_TITULAR, dataNascimento: '1985-03-10' })

    const copia = new Database(exportarBackup(db))
    expect(copia.prepare('select nome from pessoas').get()).toEqual({ nome: 'Ana' })
  })
})
