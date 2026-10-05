import type { z } from 'zod'

/** Erro esperado de regra de negócio. As rotas da API o transformam na resposta HTTP com o mesmo status. */
export class ErroNegocio extends Error {
  constructor(
    public status: 400 | 404 | 409,
    mensagem: string,
  ) {
    super(mensagem)
    this.name = 'ErroNegocio'
  }
}

/** Mensagens de validação do Zod, uma por linha, sem repetição e sem os marcadores técnicos. */
export function mensagemDeValidacao(erro: z.ZodError): string {
  return [...new Set(erro.issues.map((i) => i.message))].join('\n')
}
