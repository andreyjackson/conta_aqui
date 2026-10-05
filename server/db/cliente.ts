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
  sqlite.pragma('foreign_keys = ON')
  const db = drizzle(sqlite, { schema })
  migrate(db, { migrationsFolder: resolve('server/db/migracoes') })
  return db
}

export type BancoDeDados = ReturnType<typeof criarBanco>
