import type { H3Event } from 'h3'
import { z } from 'zod'
import { ErroNegocio, mensagemDeValidacao } from '../repositorio/erros'

const MOTIVO = { 400: 'Bad Request', 404: 'Not Found', 409: 'Conflict' } as const

/** defineEventHandler que converte ErroNegocio na resposta HTTP certa. A mensagem vai em `message`, que preserva acentos. */
export function rota<T>(manipulador: (event: H3Event) => T | Promise<T>) {
  return defineEventHandler(async (event) => {
    try {
      return await manipulador(event)
    } catch (erro) {
      if (erro instanceof ErroNegocio) {
        throw createError({ statusCode: erro.status, statusMessage: MOTIVO[erro.status], message: erro.message })
      }
      throw erro
    }
  })
}

export function parametroId(event: H3Event, nome: 'id' | 'itemId' = 'id'): number {
  const id = Number(getRouterParam(event, nome))
  if (!Number.isInteger(id) || id <= 0) throw new ErroNegocio(400, `Parâmetro ${nome} inválido.`)
  return id
}

export async function lerCorpo<T>(event: H3Event, esquema: z.ZodType<T>): Promise<T> {
  const resultado = esquema.safeParse(await readBody(event))
  if (!resultado.success) throw new ErroNegocio(400, mensagemDeValidacao(resultado.error))
  return resultado.data
}
