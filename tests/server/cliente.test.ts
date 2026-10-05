import { describe, expect, it } from 'vitest'
import { criarBanco } from '../../server/db/cliente'
import { declaracoes } from '../../server/db/schema'

describe('criarBanco', () => {
  it('aplica as migrações e deixa as chaves estrangeiras ligadas', () => {
    const db = criarBanco(':memory:')
    expect(db.$client.pragma('foreign_keys', { simple: true })).toBe(1)
    // Declaração de uma pessoa que não existe precisa ser recusada.
    expect(() => db.insert(declaracoes).values({ pessoaId: 999, anoCalendario: 2025 }).run()).toThrow(/FOREIGN KEY/)
  })
})
