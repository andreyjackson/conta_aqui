import { describe, expect, it } from 'vitest'
import {
  centavosParaTexto,
  formularios,
  montarLancamento,
  obterFormulario,
  resumirLancamento,
  textoParaCentavos,
} from '../../shared/fiscal/formularios'
import { lancamento } from '../../shared/fiscal/lancamentos'
import { CNPJ_EMPRESA, CPF_TITULAR, pagamento } from './fixtures'

describe('formularios', () => {
  it('existe um formulário para cada tipo de lançamento', () => {
    const tipos = lancamento.options.map((o) => o.shape.tipo.value)
    expect(formularios.map((f) => f.tipo).toSorted()).toEqual(tipos.toSorted())
  })

  it('monta um informe de rendimentos válido a partir dos textos digitados', () => {
    const objeto = montarLancamento(obterFormulario('rendimento_pj'), {
      beneficiarioCpf: '529.982.247-25',
      'fonte.nome': 'Empresa Exemplo',
      'fonte.documento': '11.222.333/0001-81',
      aposentadoria: 'nao',
      rendimentos: '100.000,50',
      previdenciaOficial: '9000',
      impostoRetido: '12000.10',
      decimoTerceiro: '',
      impostoRetido13: '0',
    })

    expect(objeto).toEqual({
      tipo: 'rendimento_pj',
      beneficiarioCpf: CPF_TITULAR,
      fonte: { nome: 'Empresa Exemplo', documento: CNPJ_EMPRESA },
      aposentadoria: false,
      rendimentos: 10000050,
      previdenciaOficial: 900000,
      impostoRetido: 1200010,
      decimoTerceiro: 0,
      impostoRetido13: 0,
    })
    expect(lancamento.safeParse(objeto).success).toBe(true)
  })

  it('aceita resultado negativo em renda variável', () => {
    const objeto = montarLancamento(obterFormulario('renda_variavel'), {
      mes: '3', mercado: 'comum', resultado: '-1.500,00', impostoPago: '0',
    })
    expect(objeto).toMatchObject({ mes: 3, resultado: -150000 })
    expect(lancamento.safeParse(objeto).success).toBe(true)
  })
})

describe('conversões e resumo', () => {
  it('converte textos de dinheiro nos dois sentidos', () => {
    expect(textoParaCentavos('1.234,56')).toBe(123456)
    expect(textoParaCentavos('')).toBe(0)
    expect(centavosParaTexto(123456)).toBe('1234,56')
    expect(textoParaCentavos(centavosParaTexto(-5050))).toBe(-5050)
  })

  it('resume um pagamento numa linha', () => {
    expect(resumirLancamento(pagamento('dentista', 300))).toEqual({
      titulo: 'Pagamento dedutível (saúde, educação, PGBL, pensão)',
      detalhe: 'Dentistas: Prestador Exemplo',
      valor: 30000,
    })
  })
})

describe('documento digitado no formulário', () => {
  it('normaliza CNPJ alfanumérico digitado com máscara e em minúsculas', () => {
    const objeto = montarLancamento(obterFormulario('rendimento_isento'), {
      natureza: 'lucros_dividendos',
      beneficiarioCpf: CPF_TITULAR,
      'fonte.nome': 'Empresa Nova',
      'fonte.documento': '12.abc.345/01de-35',
      valor: '1000',
    })
    expect(objeto).toMatchObject({ fonte: { documento: '12ABC34501DE35' } })
    expect(lancamento.safeParse(objeto).success).toBe(true)
  })
})
