import { describe, expect, it } from 'vitest'
import {
  camposInvalidos,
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

describe('valores digitados no formato brasileiro', () => {
  it.each([
    ['1.234,56', 123456],
    ['1234,56', 123456],
    ['5.000', 500000],
    ['1.234', 123400],
    ['12.345', 1234500],
    ['1.234.567', 123456700],
    ['R$ 1.234,56', 123456],
    ['1 234,56', 123456],
    ['1234.56', 123456],
    ['1.5', 150],
    ['-50,00', -5000],
    ['', 0],
  ])('"%s" vira %i centavos', (texto, esperado) => {
    expect(textoParaCentavos(texto)).toBe(esperado)
  })

  it.each(['1,2,3', '1e3', '0x10', '10,005', '1.234,5.6', 'abc'])('recusa "%s" em vez de adivinhar', (texto) => {
    expect(textoParaCentavos(texto)).toBeNaN()
  })

  it('aponta os campos de dinheiro com valor inválido pelo rótulo', () => {
    const formulario = obterFormulario('ganho_capital')
    expect(camposInvalidos(formulario, { valorAlienacao: '80.000', custoAquisicao: '1,2,3', impostoPago: '' })).toEqual([
      'Quanto você pagou pelo bem',
    ])
  })
})

describe('todos os formulários', () => {
  const exemplo: Record<string, string> = {
    dinheiro: '100,00',
    dinheiro_com_sinal: '-50,00',
    texto: 'Exemplo',
    documento: CNPJ_EMPRESA,
    pessoa: CPF_TITULAR,
    sim_nao: 'nao',
    mes: '3',
    data: '2025-05-10',
  }

  it.each(formularios.map((f) => [f.tipo, f] as const))('%s gera um lançamento válido', (_, formulario) => {
    const valores = Object.fromEntries(
      formulario.campos.map((c) => [c.caminho, c.tipo === 'opcao' ? c.opcoes![0]!.valor : exemplo[c.tipo]!]),
    )
    expect(lancamento.safeParse(montarLancamento(formulario, valores)).success).toBe(true)
  })
})
