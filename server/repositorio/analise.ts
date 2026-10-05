import { and, eq, ne } from 'drizzle-orm'
import { analisarDeclaracao, type DeclaracaoEntrada } from '../../shared/fiscal'
import type { BancoDeDados } from '../db/cliente'
import { declaracoes, dependentes, pessoas } from '../db/schema'
import { listarDeclaracoes, obterDeclaracao, type DeclaracaoCompleta } from './declaracoes'

export function paraEntrada(d: DeclaracaoCompleta): DeclaracaoEntrada {
  const pessoa = (p: { cpf: string; nome: string; dataNascimento: string }) => ({
    cpf: p.cpf,
    nome: p.nome,
    dataNascimento: p.dataNascimento,
  })
  return {
    anoCalendario: d.anoCalendario,
    titular: pessoa(d.titular),
    dependentes: d.dependentes.map((dep) => ({ ...pessoa(dep.pessoa), parentesco: dep.parentesco })),
    lancamentos: d.lancamentos.map((l) => l.dados),
    bens: d.bens.map(({ grupo, codigo, descricao, saldoAnterior, saldoAtual }) => ({ grupo, codigo, descricao, saldoAnterior, saldoAtual })),
  }
}

/** CPFs que aparecem como titular ou dependente em outras declarações do mesmo ano. */
export function cpfsEmOutrasDeclaracoes(db: BancoDeDados, declaracaoId: number, anoCalendario: number): string[] {
  const outras = and(eq(declaracoes.anoCalendario, anoCalendario), ne(declaracoes.id, declaracaoId))
  const titulares = db
    .select({ cpf: pessoas.cpf })
    .from(declaracoes)
    .innerJoin(pessoas, eq(pessoas.id, declaracoes.pessoaId))
    .where(outras)
    .all()
  const deps = db
    .select({ cpf: pessoas.cpf })
    .from(dependentes)
    .innerJoin(declaracoes, eq(declaracoes.id, dependentes.declaracaoId))
    .innerJoin(pessoas, eq(pessoas.id, dependentes.pessoaId))
    .where(outras)
    .all()
  return [...titulares, ...deps].map((p) => p.cpf)
}

export function analisar(db: BancoDeDados, declaracaoId: number) {
  const declaracao = obterDeclaracao(db, declaracaoId)
  const analise = analisarDeclaracao(paraEntrada(declaracao), {
    cpfsEmOutrasDeclaracoes: cpfsEmOutrasDeclaracoes(db, declaracaoId, declaracao.anoCalendario),
  })
  return {
    declaracao: { id: declaracao.id, anoCalendario: declaracao.anoCalendario, status: declaracao.status, titular: declaracao.titular.nome },
    ...analise,
  }
}

/** Lista do painel da família: cada declaração com o saldo previsto no modelo recomendado. */
export function painelDaFamilia(db: BancoDeDados) {
  return listarDeclaracoes(db).map((d) => {
    const { calculo, alertas } = analisar(db, d.id)
    return {
      ...d,
      recomendado: calculo.recomendado,
      saldo: calculo[calculo.recomendado].saldo,
      bloqueantes: alertas.filter((a) => a.nivel === 'bloqueante').length,
    }
  })
}
