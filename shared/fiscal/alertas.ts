import { pgblDedutivelPara, type ResultadoCalculo } from './calculo'
import { somar } from './dinheiro'
import { cpfValido } from './documentos'
import type { DeclaracaoEntrada } from './entrada'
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

const LIMITE_IDADE: Partial<Record<string, number>> = { filho_ate_21: 21, filho_universitario_ate_24: 24 }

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

  for (const d of entrada.dependentes) {
    if (!cpfValido(d.cpf)) bloqueia('cpf-dependente', `CPF do dependente ${d.nome} é inválido.`)
    const limite = LIMITE_IDADE[d.parentesco]
    const idade = idadeEm31Dez(d.dataNascimento, ano)
    if (limite !== undefined && idade > limite) {
      bloqueia('idade-dependente', `${d.nome} tem ${idade} anos em 31/12/${ano}, acima do limite de ${limite} anos para esse tipo de dependente.`)
    }
    if (d.parentesco === 'pais_avos') {
      avisa('renda-pais', `${d.nome} só pode ser dependente se recebeu rendimentos até o limite de isenção do ano. Confira.`)
    }
  }

  for (const l of entrada.lancamentos) {
    if ('beneficiarioCpf' in l && !cpfsDaDeclaracao.has(l.beneficiarioCpf)) {
      bloqueia('beneficiario-fora', `Há um lançamento para o CPF ${l.beneficiarioCpf}, que não é titular nem dependente desta declaração.`)
    }
    if (l.tipo === 'pagamento' && l.reembolso > l.valor) {
      bloqueia('reembolso-maior', `O reembolso do pagamento a ${l.prestador.nome} é maior que o valor pago.`)
    }
    if (l.tipo === 'rendimento_pf' && l.valor > 0 && l.carneLeaoPago === 0) {
      avisa('carne-leao', `Recebimento de ${l.pagador.nome} (pessoa física) sem carnê-leão pago. Confira se o imposto mensal era devido.`)
    }
    if (l.tipo === 'renda_variavel' && l.resultado > 0 && l.impostoPago === 0 && l.mercado !== 'comum') {
      avisa('darf-renda-variavel', `Lucro em ${l.mercado === 'fii' ? 'FII' : 'day trade'} no mês ${l.mes} sem DARF pago.`)
    }
    if (l.tipo === 'ganho_capital') {
      avisa('gcap', `A venda "${l.descricao}" precisa ser apurada no programa GCAP da Receita e importada na declaração.`)
    }
  }

  const nomes = new Map([entrada.titular, ...entrada.dependentes].map((p) => [p.cpf, p.nome]))
  for (const l of entrada.lancamentos) {
    if (l.tipo !== 'pagamento' || l.natureza !== 'previdencia_privada_pgbl') continue
    if (!pgblDedutivelPara(entrada.lancamentos, l.beneficiarioCpf)) {
      avisa(
        'pgbl-sem-oficial',
        `O PGBL de ${nomes.get(l.beneficiarioCpf) ?? l.beneficiarioCpf} não foi deduzido: a pessoa não contribuiu para a previdência oficial nem recebe aposentadoria ou pensão.`,
      )
    }
  }

  const variacao = somar(entrada.bens.map((b) => b.saldoAtual - b.saldoAnterior))
  const { tributaveis, isentos, exclusivos } = calculo.totais
  const rendaDisponivel = tributaveis + isentos + exclusivos - calculo.completo.impostoDevido
  if (variacao > rendaDisponivel) {
    avisa('variacao-patrimonial', 'O patrimônio cresceu mais que a renda declarada. Isso costuma levar à malha fina. Confira bens e rendimentos.')
  }

  if (regras.limiteAltasRendas !== null && tributaveis + isentos + exclusivos > regras.limiteAltasRendas) {
    avisa('altas-rendas', 'A renda total passa do limite da tributação mínima de altas rendas. Este app não calcula esse imposto. Procure um contador.')
  }

  return alertas
}
