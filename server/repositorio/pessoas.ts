import { eq } from 'drizzle-orm'
import { z } from 'zod'
import { esquemaCpf, esquemaData } from '../../shared/fiscal/lancamentos'
import type { BancoDeDados } from '../db/cliente'
import { pessoas } from '../db/schema'
import { ErroNegocio } from './erros'

export const esquemaNovaPessoa = z.object({
  nome: z.string().trim().min(1, 'Informe o nome'),
  cpf: esquemaCpf,
  dataNascimento: esquemaData,
})

export function listarPessoas(db: BancoDeDados) {
  return db.select().from(pessoas).orderBy(pessoas.nome).all()
}

export function criarPessoa(db: BancoDeDados, dados: z.infer<typeof esquemaNovaPessoa>) {
  const existente = db.select().from(pessoas).where(eq(pessoas.cpf, dados.cpf)).get()
  if (existente) throw new ErroNegocio(409, `Já existe uma pessoa com o CPF ${dados.cpf}: ${existente.nome}.`)
  return db.insert(pessoas).values(dados).returning().get()
}
