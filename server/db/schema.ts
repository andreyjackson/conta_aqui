import { integer, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core'
import type { Lancamento } from '../../shared/fiscal/lancamentos'

export const pessoas = sqliteTable('pessoas', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  nome: text('nome').notNull(),
  cpf: text('cpf').notNull().unique(),
  dataNascimento: text('data_nascimento').notNull(),
})

export const declaracoes = sqliteTable(
  'declaracoes',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    pessoaId: integer('pessoa_id').notNull().references(() => pessoas.id),
    anoCalendario: integer('ano_calendario').notNull(),
    status: text('status', { enum: ['rascunho', 'revisada', 'entregue'] }).notNull().default('rascunho'),
  },
  (t) => [uniqueIndex('declaracao_pessoa_ano').on(t.pessoaId, t.anoCalendario)],
)

export const dependentes = sqliteTable(
  'dependentes',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    declaracaoId: integer('declaracao_id').notNull().references(() => declaracoes.id, { onDelete: 'cascade' }),
    pessoaId: integer('pessoa_id').notNull().references(() => pessoas.id),
    // Repetido aqui para o banco garantir: uma pessoa é dependente em no máximo uma declaração por ano.
    anoCalendario: integer('ano_calendario').notNull(),
    parentesco: text('parentesco', {
      enum: ['conjuge', 'filho_ate_21', 'filho_universitario_ate_24', 'filho_incapaz', 'pais_avos', 'outro'],
    }).notNull(),
  },
  (t) => [uniqueIndex('dependente_pessoa_ano').on(t.pessoaId, t.anoCalendario)],
)

export const lancamentos = sqliteTable('lancamentos', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  declaracaoId: integer('declaracao_id').notNull().references(() => declaracoes.id, { onDelete: 'cascade' }),
  tipo: text('tipo').notNull(),
  dados: text('dados', { mode: 'json' }).$type<Lancamento>().notNull(),
})

export const bens = sqliteTable('bens', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  declaracaoId: integer('declaracao_id').notNull().references(() => declaracoes.id, { onDelete: 'cascade' }),
  grupo: text('grupo').notNull(),
  codigo: text('codigo').notNull(),
  descricao: text('descricao').notNull(),
  saldoAnterior: integer('saldo_anterior').notNull().default(0),
  saldoAtual: integer('saldo_atual').notNull().default(0),
})
