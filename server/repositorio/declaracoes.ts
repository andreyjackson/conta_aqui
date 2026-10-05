import { and, desc, eq, lt } from 'drizzle-orm'
import { z } from 'zod'
import { esquemaLancamento } from '../../shared/fiscal'
import { anosSuportados } from '../../shared/fiscal/regras'
import type { BancoDeDados } from '../db/cliente'
import { bens, declaracoes, dependentes, lancamentos, pessoas } from '../db/schema'
import { ErroNegocio } from './erros'

export const esquemaNovaDeclaracao = z.object({
  pessoaId: z.number().int().positive(),
  anoCalendario: z.number().int(),
})

export const esquemaStatus = z.object({ status: z.enum(['rascunho', 'revisada', 'entregue']) })

export const esquemaNovoDependente = z.object({
  pessoaId: z.number().int().positive(),
  parentesco: z.enum(['conjuge', 'filho_ate_21', 'filho_universitario_ate_24', 'filho_incapaz', 'pais_avos', 'outro']),
})

const centavos = z.number().int().nonnegative()
export const esquemaBem = z.object({
  grupo: z.string().regex(/^\d{2}$/, 'Grupo com 2 dígitos'),
  codigo: z.string().regex(/^\d{2}$/, 'Código com 2 dígitos'),
  descricao: z.string().trim().min(1, 'Descreva o bem'),
  saldoAnterior: centavos,
  saldoAtual: centavos,
})

export function listarDeclaracoes(db: BancoDeDados) {
  return db
    .select({
      id: declaracoes.id,
      anoCalendario: declaracoes.anoCalendario,
      status: declaracoes.status,
      pessoaId: pessoas.id,
      titular: pessoas.nome,
    })
    .from(declaracoes)
    .innerJoin(pessoas, eq(pessoas.id, declaracoes.pessoaId))
    .orderBy(desc(declaracoes.anoCalendario), pessoas.nome)
    .all()
}

export function criarDeclaracao(db: BancoDeDados, dados: z.infer<typeof esquemaNovaDeclaracao>) {
  if (!anosSuportados.includes(dados.anoCalendario)) {
    throw new ErroNegocio(400, `Ano-calendário sem regras: ${dados.anoCalendario}. Anos suportados: ${anosSuportados.join(', ')}.`)
  }
  const existente = db
    .select()
    .from(declaracoes)
    .where(and(eq(declaracoes.pessoaId, dados.pessoaId), eq(declaracoes.anoCalendario, dados.anoCalendario)))
    .get()
  if (existente) throw new ErroNegocio(409, `Essa pessoa já tem declaração de ${dados.anoCalendario}.`)

  return db.transaction((tx) => {
    const nova = tx.insert(declaracoes).values(dados).returning().get()
    // Bens da declaração anterior entram com o saldo atual dela como saldo anterior desta.
    const anterior = tx
      .select()
      .from(declaracoes)
      .where(and(eq(declaracoes.pessoaId, dados.pessoaId), lt(declaracoes.anoCalendario, dados.anoCalendario)))
      .orderBy(desc(declaracoes.anoCalendario))
      .get()
    if (anterior) {
      const bensAnteriores = tx.select().from(bens).where(eq(bens.declaracaoId, anterior.id)).all()
      for (const b of bensAnteriores) {
        tx.insert(bens).values({
          declaracaoId: nova.id,
          grupo: b.grupo,
          codigo: b.codigo,
          descricao: b.descricao,
          saldoAnterior: b.saldoAtual,
          saldoAtual: b.saldoAtual,
        }).run()
      }
    }
    return nova
  })
}

export function obterDeclaracao(db: BancoDeDados, id: number) {
  const declaracao = db.select().from(declaracoes).where(eq(declaracoes.id, id)).get()
  if (!declaracao) throw new ErroNegocio(404, `Declaração ${id} não encontrada.`)
  const titular = db.select().from(pessoas).where(eq(pessoas.id, declaracao.pessoaId)).get()!
  const deps = db
    .select({ id: dependentes.id, parentesco: dependentes.parentesco, pessoa: pessoas })
    .from(dependentes)
    .innerJoin(pessoas, eq(pessoas.id, dependentes.pessoaId))
    .where(eq(dependentes.declaracaoId, id))
    .all()
  return {
    ...declaracao,
    titular,
    dependentes: deps,
    lancamentos: db.select().from(lancamentos).where(eq(lancamentos.declaracaoId, id)).all(),
    bens: db.select().from(bens).where(eq(bens.declaracaoId, id)).all(),
  }
}

export type DeclaracaoCompleta = ReturnType<typeof obterDeclaracao>

export function atualizarStatus(db: BancoDeDados, id: number, dados: z.infer<typeof esquemaStatus>) {
  obterDeclaracao(db, id)
  return db.update(declaracoes).set(dados).where(eq(declaracoes.id, id)).returning().get()
}

export function adicionarDependente(db: BancoDeDados, declaracaoId: number, dados: z.infer<typeof esquemaNovoDependente>) {
  const declaracao = obterDeclaracao(db, declaracaoId)
  if (dados.pessoaId === declaracao.pessoaId) throw new ErroNegocio(400, 'O titular não pode ser dependente de si mesmo.')
  const jaDependente = db
    .select()
    .from(dependentes)
    .where(and(eq(dependentes.pessoaId, dados.pessoaId), eq(dependentes.anoCalendario, declaracao.anoCalendario)))
    .get()
  if (jaDependente) {
    throw new ErroNegocio(409, `Essa pessoa já é dependente em outra declaração de ${declaracao.anoCalendario}.`)
  }
  return db
    .insert(dependentes)
    .values({ ...dados, declaracaoId, anoCalendario: declaracao.anoCalendario })
    .returning()
    .get()
}

export function removerDependente(db: BancoDeDados, declaracaoId: number, dependenteId: number) {
  db.delete(dependentes).where(and(eq(dependentes.id, dependenteId), eq(dependentes.declaracaoId, declaracaoId))).run()
}

export function adicionarLancamento(db: BancoDeDados, declaracaoId: number, dados: unknown) {
  obterDeclaracao(db, declaracaoId)
  const resultado = esquemaLancamento.safeParse(dados)
  if (!resultado.success) throw new ErroNegocio(400, z.prettifyError(resultado.error))
  return db
    .insert(lancamentos)
    .values({ declaracaoId, tipo: resultado.data.tipo, dados: resultado.data })
    .returning()
    .get()
}

export function removerLancamento(db: BancoDeDados, declaracaoId: number, lancamentoId: number) {
  db.delete(lancamentos).where(and(eq(lancamentos.id, lancamentoId), eq(lancamentos.declaracaoId, declaracaoId))).run()
}

export function adicionarBem(db: BancoDeDados, declaracaoId: number, dados: z.infer<typeof esquemaBem>) {
  obterDeclaracao(db, declaracaoId)
  return db.insert(bens).values({ ...dados, declaracaoId }).returning().get()
}

export function atualizarBem(db: BancoDeDados, declaracaoId: number, bemId: number, dados: z.infer<typeof esquemaBem>) {
  const atualizado = db
    .update(bens)
    .set(dados)
    .where(and(eq(bens.id, bemId), eq(bens.declaracaoId, declaracaoId)))
    .returning()
    .get()
  if (!atualizado) throw new ErroNegocio(404, `Bem ${bemId} não encontrado.`)
  return atualizado
}

export function removerBem(db: BancoDeDados, declaracaoId: number, bemId: number) {
  db.delete(bens).where(and(eq(bens.id, bemId), eq(bens.declaracaoId, declaracaoId))).run()
}
