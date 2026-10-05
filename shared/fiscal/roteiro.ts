import type { ResultadoCalculo } from './calculo'
import { formatarReais, somar } from './dinheiro'
import { formatarDocumento } from './documentos'
import type { DeclaracaoEntrada } from './entrada'
import { doTipo } from './lancamentos'
import { NATUREZA, PARENTESCO } from './rotulos'

export interface CampoRoteiro {
  rotulo: string
  valor: string
}

export interface ItemRoteiro {
  titulo: string
  campos: CampoRoteiro[]
}

export interface FichaRoteiro {
  ficha: string
  instrucao?: string
  itens: ItemRoteiro[]
}

const r = formatarReais

function nomePorCpf(entrada: DeclaracaoEntrada): (cpf: string) => string {
  const nomes = new Map([entrada.titular, ...entrada.dependentes].map((p) => [p.cpf, p.nome]))
  return (cpf) => (cpf === entrada.titular.cpf ? 'Titular' : `Dependente ${nomes.get(cpf) ?? cpf}`)
}

export function gerarRoteiro(entrada: DeclaracaoEntrada, calculo: ResultadoCalculo): FichaRoteiro[] {
  const l = entrada.lancamentos
  const quem = nomePorCpf(entrada)
  const fichas: FichaRoteiro[] = []
  const adicionar = (ficha: FichaRoteiro) => {
    if (ficha.itens.length > 0) fichas.push(ficha)
  }

  adicionar({
    ficha: 'Identificação do Contribuinte',
    itens: [{
      titulo: entrada.titular.nome,
      campos: [
        { rotulo: 'CPF', valor: formatarDocumento(entrada.titular.cpf) },
        { rotulo: 'Data de nascimento', valor: entrada.titular.dataNascimento.split('-').reverse().join('/') },
      ],
    }],
  })

  adicionar({
    ficha: 'Dependentes',
    itens: entrada.dependentes.map((d) => ({
      titulo: d.nome,
      campos: [
        { rotulo: 'Tipo de dependência', valor: PARENTESCO[d.parentesco] },
        { rotulo: 'CPF', valor: formatarDocumento(d.cpf) },
        { rotulo: 'Data de nascimento', valor: d.dataNascimento.split('-').reverse().join('/') },
      ],
    })),
  })

  adicionar({
    ficha: 'Rendimentos Tributáveis Recebidos de Pessoa Jurídica',
    itens: doTipo(l, 'rendimento_pj').map((x) => ({
      titulo: `${x.fonte.nome} (${quem(x.beneficiarioCpf)})`,
      campos: [
        { rotulo: 'CNPJ/CPF da fonte pagadora', valor: formatarDocumento(x.fonte.documento) },
        { rotulo: 'Rendimentos recebidos de pessoa jurídica', valor: r(x.rendimentos) },
        { rotulo: 'Contribuição previdenciária oficial', valor: r(x.previdenciaOficial) },
        { rotulo: 'Imposto retido na fonte', valor: r(x.impostoRetido) },
        { rotulo: '13º salário', valor: r(x.decimoTerceiro) },
        { rotulo: 'IRRF sobre 13º salário', valor: r(x.impostoRetido13) },
      ],
    })),
  })

  adicionar({
    ficha: 'Rendimentos Tributáveis Recebidos de Pessoa Física e do Exterior',
    instrucao: 'Se você usou o carnê-leão web, importe os dados dele em vez de digitar mês a mês.',
    itens: doTipo(l, 'rendimento_pf').map((x) => ({
      titulo: `${NATUREZA[x.natureza]}: ${x.pagador.nome} (${quem(x.beneficiarioCpf)})`,
      campos: [
        { rotulo: 'CPF do pagador', valor: formatarDocumento(x.pagador.documento) },
        { rotulo: 'Valor recebido no ano', valor: r(x.valor) },
        ...(x.natureza === 'aluguel' ? [{ rotulo: 'Despesas do aluguel pagas pelo locador', valor: r(x.despesasAluguel) }] : []),
        { rotulo: 'Previdência oficial', valor: r(x.previdenciaOficial) },
        { rotulo: 'Carnê-leão pago', valor: r(x.carneLeaoPago) },
      ],
    })),
  })

  adicionar({
    ficha: 'Rendimentos Isentos e Não Tributáveis',
    itens: doTipo(l, 'rendimento_isento').map((x) => ({
      titulo: `${NATUREZA[x.natureza]} (${quem(x.beneficiarioCpf)})`,
      campos: [
        { rotulo: 'Fonte pagadora', valor: `${x.fonte.nome} (${formatarDocumento(x.fonte.documento)})` },
        { rotulo: 'Valor', valor: r(x.valor) },
      ],
    })),
  })

  adicionar({
    ficha: 'Rendimentos Sujeitos à Tributação Exclusiva/Definitiva',
    instrucao: 'O 13º salário já entra pela ficha de rendimentos de pessoa jurídica.',
    itens: doTipo(l, 'rendimento_exclusivo').map((x) => ({
      titulo: `${NATUREZA[x.natureza]} (${quem(x.beneficiarioCpf)})`,
      campos: [
        { rotulo: 'Fonte pagadora', valor: `${x.fonte.nome} (${formatarDocumento(x.fonte.documento)})` },
        { rotulo: 'Valor líquido', valor: r(x.valor) },
      ],
    })),
  })

  adicionar({
    ficha: 'Renda Variável',
    instrucao: 'Preencha cada mês com o resultado do relatório da corretora. Meses sem operação ficam zerados.',
    itens: doTipo(l, 'renda_variavel')
      .toSorted((a, b) => a.mes - b.mes)
      .map((x) => ({
        titulo: `Mês ${x.mes}: ${NATUREZA[x.mercado]}`,
        campos: [
          { rotulo: 'Resultado do mês', valor: r(x.resultado) },
          { rotulo: 'Imposto pago (DARF)', valor: r(x.impostoPago) },
        ],
      })),
  })

  adicionar({
    ficha: 'Pagamentos Efetuados',
    instrucao: 'Escolha no programa o código que corresponde ao tipo indicado em cada item.',
    itens: doTipo(l, 'pagamento').map((x) => ({
      titulo: `${NATUREZA[x.natureza]}: ${x.prestador.nome}`,
      campos: [
        { rotulo: 'CPF/CNPJ do beneficiário do pagamento', valor: formatarDocumento(x.prestador.documento) },
        { rotulo: 'Pago para', valor: quem(x.beneficiarioCpf) },
        { rotulo: 'Valor pago', valor: r(x.valor) },
        { rotulo: 'Parcela não dedutível/reembolsada', valor: r(x.reembolso) },
      ],
    })),
  })

  adicionar({
    ficha: 'Bens e Direitos',
    itens: entrada.bens.map((b) => ({
      titulo: b.descricao,
      campos: [
        { rotulo: 'Grupo e código', valor: `${b.grupo} / ${b.codigo}` },
        { rotulo: `Situação em 31/12/${entrada.anoCalendario - 1}`, valor: r(b.saldoAnterior) },
        { rotulo: `Situação em 31/12/${entrada.anoCalendario}`, valor: r(b.saldoAtual) },
      ],
    })),
  })

  adicionar({
    ficha: 'Ganhos de Capital',
    instrucao: 'Apure cada venda no programa GCAP e use a opção de importar GCAP na declaração.',
    itens: doTipo(l, 'ganho_capital').map((x) => ({
      titulo: x.descricao,
      campos: [
        { rotulo: 'Data da venda', valor: x.dataAlienacao.split('-').reverse().join('/') },
        { rotulo: 'Ganho estimado sem isenções', valor: r(Math.max(0, x.valorAlienacao - x.custoAquisicao)) },
        { rotulo: 'Imposto pago', valor: r(x.impostoPago) },
      ],
    })),
  })

  const escolhido = calculo[calculo.recomendado]
  fichas.push({
    ficha: 'Resumo',
    instrucao: `Na hora de entregar, escolha o modelo ${calculo.recomendado === 'completo' ? 'por deduções legais (completo)' : 'por desconto simplificado'} e confira se o programa chegou aos mesmos valores.`,
    itens: [{
      titulo: 'Valores esperados',
      campos: [
        { rotulo: 'Total de rendimentos tributáveis', valor: r(calculo.totais.tributaveis) },
        { rotulo: 'Imposto devido', valor: r(escolhido.impostoDevido) },
        { rotulo: 'Imposto já pago', valor: r(calculo.totais.impostoPago) },
        {
          rotulo: escolhido.saldo >= 0 ? 'Imposto a pagar' : 'Imposto a restituir',
          valor: r(Math.abs(escolhido.saldo)),
        },
        { rotulo: 'Total de bens em 31/12', valor: r(somar(entrada.bens.map((b) => b.saldoAtual))) },
      ],
    }],
  })

  return fichas
}
