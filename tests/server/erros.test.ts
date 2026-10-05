import { z } from 'zod'
import { describe, expect, it } from 'vitest'
import { mensagemDeValidacao } from '../../server/repositorio/erros'

describe('mensagemDeValidacao', () => {
  it('junta as mensagens sem marcadores técnicos e sem repetição', () => {
    const esquema = z.object({ a: z.string().min(1, 'Informe o nome'), b: z.string().min(1, 'Informe o nome'), c: z.number() })
    const resultado = esquema.safeParse({ a: '', b: '', c: 1 })
    expect(mensagemDeValidacao(resultado.error!)).toBe('Informe o nome')
  })
})
