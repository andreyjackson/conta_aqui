import { reais, type Centavos } from './dinheiro'
import { normalizarDocumento } from './documentos'
import {
  pagamento,
  rendaVariavel,
  rendimentoExclusivo,
  rendimentoIsento,
  rendimentoPF,
  type Lancamento,
  type TipoLancamento,
} from './lancamentos'
import { NATUREZA } from './rotulos'

export type TipoCampo = 'dinheiro' | 'dinheiro_com_sinal' | 'texto' | 'documento' | 'pessoa' | 'opcao' | 'sim_nao' | 'mes' | 'data'

export interface CampoFormulario {
  /** Caminho no objeto do lançamento. Ex.: "fonte.documento". */
  caminho: string
  rotulo: string
  tipo: TipoCampo
  dica?: string
  opcoes?: { valor: string; rotulo: string }[]
}

export interface Formulario {
  tipo: TipoLancamento
  titulo: string
  descricao: string
  campos: CampoFormulario[]
}

/** Opções tiradas do próprio esquema Zod, para o formulário nunca divergir da validação. */
const opcoes = (valores: readonly string[]) => valores.map((valor) => ({ valor, rotulo: NATUREZA[valor] ?? valor }))
const pessoa: CampoFormulario = { caminho: 'beneficiarioCpf', rotulo: 'De quem é', tipo: 'pessoa' }
const fonte = (rotulo = 'Fonte pagadora'): CampoFormulario[] => [
  { caminho: 'fonte.nome', rotulo, tipo: 'texto' },
  { caminho: 'fonte.documento', rotulo: `CNPJ ou CPF (${rotulo.toLowerCase()})`, tipo: 'documento', dica: 'Com ou sem pontuação' },
]

export const formularios: Formulario[] = [
  {
    tipo: 'rendimento_pj',
    titulo: 'Informe de rendimentos (salário, aposentadoria, pró-labore)',
    descricao:
      'Copie os valores do informe que a empresa ou o INSS entrega até o fim de fevereiro. As linhas 3 e 4 do quadro 3 entram como pagamento dedutível (PGBL ou pensão), o quadro 4 como rendimento isento e a linha 3 do quadro 5 (PLR) como tributação exclusiva.',
    campos: [
      pessoa,
      ...fonte(),
      { caminho: 'aposentadoria', rotulo: 'É aposentadoria ou pensão?', tipo: 'sim_nao', dica: 'Do INSS ou de regime próprio de servidor' },
      { caminho: 'rendimentos', rotulo: 'Total dos rendimentos', tipo: 'dinheiro', dica: 'Quadro 3, linha 1 do informe' },
      { caminho: 'previdenciaOficial', rotulo: 'Contribuição previdenciária oficial', tipo: 'dinheiro', dica: 'Quadro 3, linha 2' },
      { caminho: 'impostoRetido', rotulo: 'Imposto retido na fonte', tipo: 'dinheiro', dica: 'Quadro 3, linha 5' },
      { caminho: 'decimoTerceiro', rotulo: '13º salário', tipo: 'dinheiro', dica: 'Quadro 5, linha 1' },
      { caminho: 'impostoRetido13', rotulo: 'IRRF sobre o 13º', tipo: 'dinheiro', dica: 'Quadro 5, linha 2' },
    ],
  },
  {
    tipo: 'rendimento_pf',
    titulo: 'Recebimento de pessoa física (autônomo, aluguel)',
    descricao: 'Valores recebidos de pessoas físicas no ano, somados.',
    campos: [
      { caminho: 'natureza', rotulo: 'Tipo', tipo: 'opcao', opcoes: opcoes(rendimentoPF.shape.natureza.options) },
      pessoa,
      { caminho: 'pagador.nome', rotulo: 'Quem pagou', tipo: 'texto' },
      { caminho: 'pagador.documento', rotulo: 'CPF de quem pagou', tipo: 'documento', dica: 'Com ou sem pontuação' },
      { caminho: 'valor', rotulo: 'Total recebido no ano', tipo: 'dinheiro' },
      { caminho: 'despesasAluguel', rotulo: 'Despesas do aluguel pagas por você', tipo: 'dinheiro', dica: 'IPTU, condomínio e taxa da imobiliária. Zero se não for aluguel.' },
      { caminho: 'previdenciaOficial', rotulo: 'INSS pago como autônomo', tipo: 'dinheiro' },
      { caminho: 'carneLeaoPago', rotulo: 'Carnê-leão pago no ano', tipo: 'dinheiro' },
    ],
  },
  {
    tipo: 'rendimento_isento',
    titulo: 'Rendimento isento',
    descricao: 'Lucros e dividendos, poupança, LCI, LCA, aposentadoria isenta e outros.',
    campos: [
      { caminho: 'natureza', rotulo: 'Tipo', tipo: 'opcao', opcoes: opcoes(rendimentoIsento.shape.natureza.options) },
      pessoa,
      ...fonte(),
      { caminho: 'valor', rotulo: 'Valor', tipo: 'dinheiro', dica: 'Quadro 4 do informe de rendimentos, ou o informe do banco' },
    ],
  },
  {
    tipo: 'rendimento_exclusivo',
    titulo: 'Rendimento de tributação exclusiva',
    descricao: 'Aplicações financeiras, PLR e juros sobre capital próprio. O 13º vai no informe de rendimentos.',
    campos: [
      { caminho: 'natureza', rotulo: 'Tipo', tipo: 'opcao', opcoes: opcoes(rendimentoExclusivo.shape.natureza.options) },
      pessoa,
      ...fonte(),
      { caminho: 'valor', rotulo: 'Valor líquido', tipo: 'dinheiro', dica: 'Quadro 5, linha 3 do informe (PLR), ou o informe do banco' },
      { caminho: 'impostoRetido', rotulo: 'Imposto retido', tipo: 'dinheiro' },
    ],
  },
  {
    tipo: 'pagamento',
    titulo: 'Pagamento dedutível (saúde, educação, PGBL, pensão)',
    descricao: 'Cada recibo ou informe de pagamento. Guarde o comprovante por 5 anos.',
    campos: [
      {
        caminho: 'natureza', rotulo: 'Tipo', tipo: 'opcao',
        opcoes: opcoes(pagamento.shape.natureza.options),
      },
      { ...pessoa, rotulo: 'Para quem foi o pagamento' },
      { caminho: 'prestador.nome', rotulo: 'Quem recebeu', tipo: 'texto' },
      { caminho: 'prestador.documento', rotulo: 'CNPJ ou CPF de quem recebeu', tipo: 'documento', dica: 'Com ou sem pontuação' },
      { caminho: 'valor', rotulo: 'Valor pago', tipo: 'dinheiro' },
      { caminho: 'reembolso', rotulo: 'Valor reembolsado', tipo: 'dinheiro', dica: 'Pelo plano de saúde ou empresa. Zero se não houve.' },
    ],
  },
  {
    tipo: 'renda_variavel',
    titulo: 'Resultado mensal em bolsa',
    descricao: 'Lucro ou prejuízo do mês, do relatório da corretora. Um lançamento por mês e mercado.',
    campos: [
      { caminho: 'mes', rotulo: 'Mês', tipo: 'mes' },
      { caminho: 'mercado', rotulo: 'Mercado', tipo: 'opcao', opcoes: opcoes(rendaVariavel.shape.mercado.options) },
      { caminho: 'resultado', rotulo: 'Resultado do mês', tipo: 'dinheiro_com_sinal', dica: 'Use sinal de menos para prejuízo' },
      { caminho: 'impostoPago', rotulo: 'Imposto pago no mês (DARF)', tipo: 'dinheiro' },
    ],
  },
  {
    tipo: 'ganho_capital',
    titulo: 'Venda de bem (imóvel, veículo, cripto)',
    descricao: 'O app registra a venda e lembra de apurar no programa GCAP.',
    campos: [
      { caminho: 'descricao', rotulo: 'O que foi vendido', tipo: 'texto' },
      { caminho: 'dataAlienacao', rotulo: 'Data da venda', tipo: 'data' },
      { caminho: 'valorAlienacao', rotulo: 'Valor da venda', tipo: 'dinheiro' },
      { caminho: 'custoAquisicao', rotulo: 'Quanto você pagou pelo bem', tipo: 'dinheiro', dica: 'Custo de aquisição' },
      { caminho: 'impostoPago', rotulo: 'Imposto pago', tipo: 'dinheiro' },
    ],
  },
]

export function obterFormulario(tipo: TipoLancamento): Formulario {
  const formulario = formularios.find((f) => f.tipo === tipo)
  if (!formulario) throw new Error(`Formulário inexistente: ${tipo}`)
  return formulario
}

/**
 * Converte o valor digitado em centavos. Texto vazio vale zero.
 * Formato brasileiro: "1.234,56", "1234,56", "-50,00", "R$ 1.234,56" e "5.000" (cinco mil).
 * Ponto decimal só com 1 ou 2 casas: "1234.56", "1.5".
 * Qualquer outra coisa ("1,2,3", "1e3", "10,005") vira NaN, para ser recusada em vez de virar um valor errado.
 */
export function textoParaCentavos(texto: string): Centavos {
  const limpo = texto.trim().replace(/^R\$/i, '').replace(/\s/g, '')
  if (limpo === '') return 0
  if (/^[-+]?(\d{1,3}(\.\d{3})+|\d+)(,\d{1,2})?$/.test(limpo)) {
    return reais(Number(limpo.replace(/\./g, '').replace(',', '.')))
  }
  if (/^[-+]?\d+\.\d{1,2}$/.test(limpo)) return reais(Number(limpo))
  return Number.NaN
}

/** Rótulos dos campos de dinheiro com texto que não é um valor. Use antes de enviar o formulário. */
export function camposInvalidos(formulario: Formulario, valores: Record<string, string>): string[] {
  return formulario.campos
    .filter((c) => (c.tipo === 'dinheiro' || c.tipo === 'dinheiro_com_sinal') && Number.isNaN(textoParaCentavos(valores[c.caminho] ?? '')))
    .map((c) => c.rotulo)
}

/** 123456 -> "1234,56", o formato que os campos de texto aceitam de volta. */
export function centavosParaTexto(valor: Centavos): string {
  return (valor / 100).toFixed(2).replace('.', ',')
}

function converter(campo: CampoFormulario, bruto: string): unknown {
  const texto = bruto.trim()
  switch (campo.tipo) {
    case 'dinheiro':
    case 'dinheiro_com_sinal':
      return textoParaCentavos(texto)
    case 'sim_nao':
      return texto === 'sim'
    case 'mes':
      return Number(texto)
    case 'documento':
      return normalizarDocumento(texto)
    case 'pessoa':
      return texto.replace(/\D/g, '')
    default:
      return texto
  }
}

/** Transforma os textos digitados no formulário no objeto do lançamento (a validação fica com o Zod). */
export function montarLancamento(formulario: Formulario, valores: Record<string, string>): Record<string, unknown> {
  const resultado: Record<string, unknown> = { tipo: formulario.tipo }
  for (const campo of formulario.campos) {
    const partes = campo.caminho.split('.')
    let alvo = resultado
    for (const parte of partes.slice(0, -1)) {
      alvo = (alvo[parte] ??= {}) as Record<string, unknown>
    }
    alvo[partes.at(-1)!] = converter(campo, valores[campo.caminho] ?? '')
  }
  return resultado
}

const VALOR_PRINCIPAL: { [T in TipoLancamento]: (l: Extract<Lancamento, { tipo: T }>) => Centavos } = {
  rendimento_pj: (l) => l.rendimentos,
  rendimento_pf: (l) => l.valor,
  rendimento_isento: (l) => l.valor,
  rendimento_exclusivo: (l) => l.valor,
  pagamento: (l) => l.valor,
  renda_variavel: (l) => l.resultado,
  ganho_capital: (l) => l.valorAlienacao,
}

/** Uma linha legível para listar o lançamento na tela. */
export function resumirLancamento(l: Lancamento): { titulo: string; detalhe: string; valor: Centavos } {
  const titulo = obterFormulario(l.tipo).titulo
  // O TypeScript não liga o tipo de `l` à entrada certa do mapa, por isso a conversão.
  const valor = (VALOR_PRINCIPAL[l.tipo] as (x: Lancamento) => Centavos)(l)
  switch (l.tipo) {
    case 'rendimento_pj':
    case 'rendimento_isento':
    case 'rendimento_exclusivo':
      return { titulo, detalhe: 'natureza' in l ? `${NATUREZA[l.natureza]}: ${l.fonte.nome}` : l.fonte.nome, valor }
    case 'rendimento_pf':
      return { titulo, detalhe: `${NATUREZA[l.natureza]}: ${l.pagador.nome}`, valor }
    case 'pagamento':
      return { titulo, detalhe: `${NATUREZA[l.natureza]}: ${l.prestador.nome}`, valor }
    case 'renda_variavel':
      return { titulo, detalhe: `Mês ${l.mes}, ${NATUREZA[l.mercado]}`, valor }
    case 'ganho_capital':
      return { titulo, detalhe: l.descricao, valor }
  }
}
