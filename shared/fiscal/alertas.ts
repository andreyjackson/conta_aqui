import { pgblDedutivelPara, type ResultadoCalculo } from './calculo'
import { formatarReais, somar, type Centavos } from './dinheiro'
import { cpfValido } from './documentos'
import type { DeclaracaoEntrada, Parentesco } from './entrada'
import { doTipo } from './lancamentos'
import type { RegrasAno } from './regras/tipos'

export interface Alerta {
  nivel: 'bloqueante' | 'aviso'
  codigo: string
  mensagem: string
}

export interface ContextoAlertas {
  /** CPFs que já aparecem, como titular ou dependente, em OUTRA declaração do mesmo ano. */
  cpfsEmOutrasDeclaracoes: string[]
}

/** Idade completa em 31 de dezembro do ano-calendário. */
export function idadeEm31Dez(dataNascimento: string, ano: number): number {
  return ano - Number(dataNascimento.slice(0, 4))
}

const LIMITE_IDADE: Partial<Record<Parentesco, number>> = { filho_ate_21: 21, filho_universitario_ate_24: 24 }

const MERCADO = { comum: 'operações comuns', day_trade: 'day trade', fii: 'fundos imobiliários' } as const

/**
 * Dinheiro que entrou e ficou disponível no ano, para comparar com o crescimento do patrimônio.
 * Soma rendimentos e ganhos líquidos. Tira o imposto pago, a previdência oficial e os pagamentos informados.
 */
export function recursosDoAno(entrada: DeclaracaoEntrada, calculo: ResultadoCalculo): Centavos {
  const l = entrada.lancamentos
  const { tributaveis, isentos, exclusivos, impostoPago } = calculo.totais
  const entradas =
    tributaveis +
    isentos +
    exclusivos +
    somar(doTipo(l, 'renda_variavel').map((x) => x.resultado - x.impostoPago)) +
    somar(doTipo(l, 'ganho_capital').map((x) => x.valorAlienacao - x.custoAquisicao - x.impostoPago))
  const saidas =
    impostoPago +
    calculo.deducoes.previdenciaOficial +
    somar(doTipo(l, 'rendimento_pj').map((x) => x.impostoRetido13)) +
    somar(doTipo(l, 'pagamento').map((x) => Math.max(0, x.valor - x.reembolso)))
  return entradas - saidas
}

export function gerarAlertas(
  entrada: DeclaracaoEntrada,
  calculo: ResultadoCalculo,
  regras: RegrasAno,
  contexto: ContextoAlertas,
): Alerta[] {
  const alertas: Alerta[] = []
  const bloqueia = (codigo: string, mensagem: string) => alertas.push({ nivel: 'bloqueante', codigo, mensagem })
  const avisa = (codigo: string, mensagem: string) => alertas.push({ nivel: 'aviso', codigo, mensagem })
  const ano = entrada.anoCalendario
  const nomes = new Map([entrada.titular, ...entrada.dependentes].map((p) => [p.cpf, p.nome]))

  if (regras.pendenteVerificacao) {
    avisa('regras-nao-conferidas', `Os valores das regras de ${ano} ainda não foram conferidos com as fontes oficiais da Receita.`)
  }

  if (!cpfValido(entrada.titular.cpf)) bloqueia('cpf-titular', `CPF do titular ${entrada.titular.nome} é inválido.`)

  const cpfsDaDeclaracao = new Set([entrada.titular.cpf, ...entrada.dependentes.map((d) => d.cpf)])
  for (const cpf of cpfsDaDeclaracao) {
    if (contexto.cpfsEmOutrasDeclaracoes.includes(cpf)) {
      bloqueia('cpf-duplicado', `O CPF ${cpf} já aparece em outra declaração de ${ano}. Uma pessoa só pode estar em uma declaração.`)
    }
  }

  const limiteIsencao = regras.tabelaAnual[0]!.ate!
  for (const d of entrada.dependentes) {
    if (!cpfValido(d.cpf)) bloqueia('cpf-dependente', `CPF do dependente ${d.nome} é inválido.`)
    const limite = LIMITE_IDADE[d.parentesco]
    const idade = idadeEm31Dez(d.dataNascimento, ano)
    if (limite !== undefined && idade > limite) {
      bloqueia('idade-dependente', `${d.nome} tem ${idade} anos em 31/12/${ano}, acima do limite de ${limite} anos para esse tipo de dependente.`)
    }
    if (d.parentesco === 'pais_avos') {
      avisa(
        'renda-pais',
        `${d.nome} só pode ser dependente se recebeu até ${formatarReais(limiteIsencao)} em ${ano}, somando rendimentos tributáveis ou não, inclusive aposentadoria. Confira.`,
      )
    }
    const temRendimento = entrada.lancamentos.some(
      (l) => l.tipo.startsWith('rendimento_') && 'beneficiarioCpf' in l && l.beneficiarioCpf === d.cpf,
    )
    if (!temRendimento) {
      avisa(
        'renda-dependente',
        `Se ${d.nome} teve algum rendimento em ${ano} (salário, estágio, pensão ou aplicações), ele precisa entrar nesta declaração.`,
      )
    }
  }

  for (const l of entrada.lancamentos) {
    if ('beneficiarioCpf' in l && !cpfsDaDeclaracao.has(l.beneficiarioCpf)) {
      bloqueia('beneficiario-fora', `Há um lançamento para o CPF ${l.beneficiarioCpf}, que não é titular nem dependente desta declaração.`)
    }
    if (l.tipo === 'pagamento' && l.reembolso > l.valor) {
      bloqueia('reembolso-maior', `O reembolso do pagamento a ${l.prestador.nome} é maior que o valor pago.`)
    }
    if (l.tipo === 'pagamento' && l.natureza === 'previdencia_privada_pgbl' && !pgblDedutivelPara(entrada.lancamentos, l.beneficiarioCpf)) {
      avisa(
        'pgbl-sem-oficial',
        `O PGBL de ${nomes.get(l.beneficiarioCpf) ?? l.beneficiarioCpf} não foi deduzido: a pessoa não contribuiu para a previdência oficial nem recebe aposentadoria ou pensão.`,
      )
    }
    if (l.tipo === 'rendimento_pf' && l.valor > 0 && l.carneLeaoPago === 0) {
      avisa('carne-leao', `Recebimento de ${l.pagador.nome} (pessoa física) sem carnê-leão pago. Confira se o imposto mensal era devido.`)
    }
    if (l.tipo === 'renda_variavel' && l.resultado > 0 && l.impostoPago === 0) {
      avisa(
        'darf-renda-variavel',
        l.mercado === 'comum'
          ? `Lucro em operações comuns no mês ${l.mes} sem DARF. Só é isento se o total vendido em ações no mês ficou até R$ 20 mil, e ETFs, BDRs, opções e futuros não têm isenção. Confira.`
          : `Lucro em ${MERCADO[l.mercado]} no mês ${l.mes} sem DARF pago. Confira se havia imposto devido: prejuízos anteriores do mesmo mercado compensam o lucro.`,
      )
    }
    if (l.tipo === 'ganho_capital' && l.valorAlienacao > l.custoAquisicao) {
      avisa('gcap', `A venda "${l.descricao}" teve ganho e precisa ser apurada no programa GCAP da Receita e importada na declaração.`)
    }
  }

  const variacao = somar(entrada.bens.map((b) => b.saldoAtual - b.saldoAnterior))
  if (variacao > recursosDoAno(entrada, calculo)) {
    avisa('variacao-patrimonial', 'O patrimônio cresceu mais que a renda declarada. Isso costuma levar à malha fina. Confira bens e rendimentos.')
  }

  const { tributaveis, isentos, exclusivos } = calculo.totais
  if (regras.limiteAltasRendas !== null && tributaveis + isentos + exclusivos > regras.limiteAltasRendas) {
    avisa('altas-rendas', 'A renda total pode passar do limite da tributação mínima de altas rendas. Este app não calcula esse imposto. Procure um contador.')
  }

  // Lançamentos repetidos geram o mesmo alerta. Mostra cada um uma vez só.
  const vistos = new Set<string>()
  return alertas.filter((a) => {
    const chave = `${a.codigo}|${a.mensagem}`
    if (vistos.has(chave)) return false
    vistos.add(chave)
    return true
  })
}
