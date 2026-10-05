import { describe, expect, it } from 'vitest'
import { cnpjValido, cpfValido, documentoValido, formatarDocumento } from '../../shared/fiscal/documentos'
import { CNPJ_EMPRESA, CPF_TITULAR } from './fixtures'

describe('documentos', () => {
  it('aceita CPF válido, com ou sem máscara', () => {
    expect(cpfValido(CPF_TITULAR)).toBe(true)
    expect(cpfValido('529.982.247-25')).toBe(true)
  })

  it('recusa CPF com dígito errado, tamanho errado ou repetido', () => {
    expect(cpfValido('52998224724')).toBe(false)
    expect(cpfValido('5299822472')).toBe(false)
    expect(cpfValido('11111111111')).toBe(false)
  })

  it('valida CNPJ', () => {
    expect(cnpjValido(CNPJ_EMPRESA)).toBe(true)
    expect(cnpjValido('11222333000180')).toBe(false)
  })

  it('escolhe a validação pelo tamanho', () => {
    expect(documentoValido(CPF_TITULAR)).toBe(true)
    expect(documentoValido(CNPJ_EMPRESA)).toBe(true)
  })

  it('formata CPF e CNPJ', () => {
    expect(formatarDocumento(CPF_TITULAR)).toBe('529.982.247-25')
    expect(formatarDocumento(CNPJ_EMPRESA)).toBe('11.222.333/0001-81')
  })
})
