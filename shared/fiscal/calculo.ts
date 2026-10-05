import { percentual, somar, type Centavos } from './dinheiro'
import type { DeclaracaoEntrada } from './entrada'
import { doTipo, naturezasSaude, type Lancamento, type LancamentoDo } from './lancamentos'
import type { RegrasAno } from './regras/tipos'
import { impostoPelaTabela } from './tabela'

export interface ResultadoModelo {
  baseCalculo: Centavos
  impostoTabela: Centavos
  reducao: Centavos
  impostoDevido: Centavos
  /** impostoDevido - impostoPago. Positivo = a pagar. Negativo = a restituir. */
  saldo: Centavos
}

export interface Deducoes {
  previdenciaOficial: Centavos
  previdenciaPrivada: Centavos
  dependentes: Centavos
  educacao: Centavos
  saude: Centavos
  pensaoAlimenticia: Centavos
  total: Centavos
}

export interface ResultadoCalculo {
  totais: {
    tributaveis: Centavos
    isentos: Centavos
    exclusivos: Centavos
    impostoPago: Centavos
  }
  deducoes: Deducoes
  completo: ResultadoModelo
  simplificado: ResultadoModelo & { desconto: Centavos }
  recomendado: 'completo' | 'simplificado'
  /** Quanto o modelo recomendado economiza em relação ao outro. */
  economia: Centavos
}

function liquido(p: LancamentoDo<'pagamento'>): Centavos {
  return Math.max(0, p.valor - p.reembolso)
}

/**
 * PGBL só é dedutível para quem contribui para a previdência oficial ou é aposentado ou pensionista
 * (Lei 9.532/1997, art. 11). A condição vale para cada pessoa, não para a família.
 * A aposentadoria aparece como informe marcado ou como parcela isenta de aposentado.
 * TODO: a Receita também aceita PGBL pago para dependente de até 16 anos sem renda própria.
 */
export function pgblDedutivelPara(lancamentos: Lancamento[], cpf: string): boolean {
  return lancamentos.some(
    (l) =>
      'beneficiarioCpf' in l &&
      l.beneficiarioCpf === cpf &&
      ((l.tipo === 'rendimento_pj' && (l.previdenciaOficial > 0 || l.aposentadoria)) ||
        (l.tipo === 'rendimento_pf' && l.previdenciaOficial > 0) ||
        (l.tipo === 'rendimento_isento' && (l.natureza === 'aposentadoria_65' || l.natureza === 'doenca_grave'))),
  )
}

export function calcularReducao(tributaveis: Centavos, imposto: Centavos, regras: RegrasAno): Centavos {
  const r = regras.reducao
  if (!r || imposto <= 0) return 0
  if (tributaveis <= r.zeraAte) return Math.min(imposto, r.reducaoMaxima)
  if (tributaveis > r.ate) return 0
  const reducao = r.constante - percentual(tributaveis, r.fator)
  return Math.min(imposto, Math.max(0, reducao))
}

function modelo(base: Centavos, tributaveis: Centavos, impostoPago: Centavos, regras: RegrasAno): ResultadoModelo {
  const baseCalculo = Math.max(0, base)
  const impostoTabela = impostoPelaTabela(baseCalculo, regras.tabelaAnual)
  const reducao = calcularReducao(tributaveis, impostoTabela, regras)
  const impostoDevido = impostoTabela - reducao
  return { baseCalculo, impostoTabela, reducao, impostoDevido, saldo: impostoDevido - impostoPago }
}

export function calcularDeducoes(entrada: DeclaracaoEntrada, tributaveis: Centavos, regras: RegrasAno): Deducoes {
  const { lancamentos } = entrada
  const pj = doTipo(lancamentos, 'rendimento_pj')
  const pf = doTipo(lancamentos, 'rendimento_pf')
  const pagamentos = doTipo(lancamentos, 'pagamento')
  const daNatureza = (...naturezas: LancamentoDo<'pagamento'>['natureza'][]) =>
    pagamentos.filter((p) => naturezas.includes(p.natureza))

  const previdenciaOficial = somar([...pj.map((l) => l.previdenciaOficial), ...pf.map((l) => l.previdenciaOficial)])

  // PGBL de quem tem direito, somado, até 12% dos tributáveis da declaração.
  const pgbl = somar(
    daNatureza('previdencia_privada_pgbl')
      .filter((p) => pgblDedutivelPara(lancamentos, p.beneficiarioCpf))
      .map(liquido),
  )
  const previdenciaPrivada = Math.min(pgbl, percentual(tributaveis, regras.percentualPgbl))

  const dependentes = entrada.dependentes.length * regras.deducaoPorDependente

  // Educação tem limite por pessoa (titular e cada dependente).
  const educacaoPorPessoa = new Map<string, Centavos>()
  for (const p of daNatureza('instrucao')) {
    educacaoPorPessoa.set(p.beneficiarioCpf, (educacaoPorPessoa.get(p.beneficiarioCpf) ?? 0) + liquido(p))
  }
  const educacao = somar([...educacaoPorPessoa.values()].map((v) => Math.min(v, regras.limiteEducacaoPorPessoa)))

  const saude = somar(daNatureza(...naturezasSaude).map(liquido))
  const pensaoAlimenticia = somar(daNatureza('pensao_alimenticia').map(liquido))

  const total = previdenciaOficial + previdenciaPrivada + dependentes + educacao + saude + pensaoAlimenticia
  return { previdenciaOficial, previdenciaPrivada, dependentes, educacao, saude, pensaoAlimenticia, total }
}

export function calcularDeclaracao(entrada: DeclaracaoEntrada, regras: RegrasAno): ResultadoCalculo {
  const { lancamentos } = entrada
  const pj = doTipo(lancamentos, 'rendimento_pj')
  const pf = doTipo(lancamentos, 'rendimento_pf')

  const tributaveis = somar([
    ...pj.map((l) => l.rendimentos),
    ...pf.map((l) => Math.max(0, l.valor - (l.natureza === 'aluguel' ? l.despesasAluguel : 0))),
  ])
  const isentos = somar(doTipo(lancamentos, 'rendimento_isento').map((l) => l.valor))
  const exclusivos = somar([
    ...pj.map((l) => l.decimoTerceiro),
    ...doTipo(lancamentos, 'rendimento_exclusivo').map((l) => l.valor),
  ])
  const impostoPago = somar([...pj.map((l) => l.impostoRetido), ...pf.map((l) => l.carneLeaoPago)])

  const deducoes = calcularDeducoes(entrada, tributaveis, regras)
  const completo = modelo(tributaveis - deducoes.total, tributaveis, impostoPago, regras)

  const desconto = Math.min(
    percentual(tributaveis, regras.descontoSimplificado.percentual),
    regras.descontoSimplificado.limite,
  )
  const simplificado = { ...modelo(tributaveis - desconto, tributaveis, impostoPago, regras), desconto }

  const recomendado = completo.impostoDevido < simplificado.impostoDevido ? 'completo' : 'simplificado'
  const economia = Math.abs(completo.impostoDevido - simplificado.impostoDevido)

  return {
    totais: { tributaveis, isentos, exclusivos, impostoPago },
    deducoes,
    completo,
    simplificado,
    recomendado,
    economia,
  }
}
