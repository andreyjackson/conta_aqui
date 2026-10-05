import { describe, expect, it } from 'vitest'
import { cnpjValido, cpfValido, documentoValido, formatarDocumento } from '../../shared/fiscal/documentos'
import { CNPJ_EMPRESA, CPF_FILHA, CPF_FILHO, CPF_TITULAR } from './fixtures'

// Exemplo oficial de CNPJ alfanumérico divulgado pela Receita Federal.
const CNPJ_ALFANUMERICO = '12ABC34501DE35'

describe('documentos', () => {
  it('os dados de teste têm dígitos verificadores válidos', () => {
    for (const cpf of [CPF_TITULAR, CPF_FILHA, CPF_FILHO]) expect(cpfValido(cpf)).toBe(true)
    expect(cnpjValido(CNPJ_EMPRESA)).toBe(true)
  })

  it('aceita CPF válido, com ou sem máscara', () => {
    expect(cpfValido('529.982.247-25')).toBe(true)
  })

  it('recusa CPF com dígito errado, tamanho errado, repetido ou com lixo', () => {
    expect(cpfValido('52998224724')).toBe(false)
    expect(cpfValido('5299822472')).toBe(false)
    expect(cpfValido('11111111111')).toBe(false)
    expect(cpfValido('52998224725abc')).toBe(false)
    expect(cpfValido('')).toBe(false)
  })

  it('valida CNPJ numérico, inclusive com dígito verificador zero', () => {
    expect(cnpjValido('11.222.333/0001-81')).toBe(true)
    expect(cnpjValido('00000000000191')).toBe(true)
    expect(cnpjValido('11222333000180')).toBe(false)
    expect(cnpjValido('00000000000000')).toBe(false)
  })

  it('valida CNPJ alfanumérico, com ou sem máscara e em minúsculas', () => {
    expect(cnpjValido(CNPJ_ALFANUMERICO)).toBe(true)
    expect(cnpjValido('12.abc.345/01de-35')).toBe(true)
    expect(cnpjValido('12ABC34501DE36')).toBe(false)
    // Os dois dígitos verificadores continuam numéricos.
    expect(cnpjValido('12ABC34501DE3A')).toBe(false)
  })

  it('escolhe a validação pelo tamanho e recusa outros tamanhos', () => {
    expect(documentoValido(CPF_TITULAR)).toBe(true)
    expect(documentoValido(CNPJ_EMPRESA)).toBe(true)
    expect(documentoValido(CNPJ_ALFANUMERICO)).toBe(true)
    expect(documentoValido('123456789012')).toBe(false)
  })

  it('formata CPF e CNPJ e devolve outros valores como vieram', () => {
    expect(formatarDocumento(CPF_TITULAR)).toBe('529.982.247-25')
    expect(formatarDocumento(CNPJ_EMPRESA)).toBe('11.222.333/0001-81')
    expect(formatarDocumento('12abc34501de35')).toBe('12.ABC.345/01DE-35')
    expect(formatarDocumento('529.982.247-25')).toBe('529.982.247-25')
    expect(formatarDocumento('123')).toBe('123')
  })
})
