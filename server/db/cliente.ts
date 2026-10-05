import { mkdirSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import Database from 'better-sqlite3'
import { drizzle } from 'drizzle-orm/better-sqlite3'
import { migrate } from 'drizzle-orm/better-sqlite3/migrator'
import * as schema from './schema'

/** Abre (ou cria) o banco e aplica as migrações pendentes. Use ':memory:' nos testes. */
export function criarBanco(arquivo: string) {
  if (arquivo !== ':memory:') mkdirSync(dirname(arquivo), { recursive: true })
  const sqlite = new Database(arquivo)
  sqlite.pragma('journal_mode = WAL')
  // As migrações rodam com chaves estrangeiras desligadas. O migrator usa uma transação, onde
  // PRAGMA foreign_keys não tem efeito, e recriar `declaracoes` apagaria em cascata dependentes,
  // lançamentos e bens. Depois conferimos a integridade e religamos.
  sqlite.pragma('foreign_keys = OFF')
  const db = drizzle(sqlite, { schema })
  migrate(db, { migrationsFolder: resolve('server/db/migracoes') })
  const violacoes = sqlite.pragma('foreign_key_check') as unknown[]
  if (violacoes.length > 0) {
    throw new Error(`A migração deixou chaves estrangeiras inválidas: ${JSON.stringify(violacoes)}`)
  }
  sqlite.pragma('foreign_keys = ON')
  return db
}

export type BancoDeDados = ReturnType<typeof criarBanco>
