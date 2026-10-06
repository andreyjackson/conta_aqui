import type { ResultadoCalculo } from './calculo'
import { formatarReais, somar } from './dinheiro'
import { formatarDocumento } from './documentos'
import type { DeclaracaoEntrada } from './entrada'
import { doTipo, type LancamentoDo } from './lancamentos'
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

/** "2025-05-10" -> "10/05/2025" */
function formatarData(data: string): string {
  return data.split('-').reverse().join('/')
}

function nomePorCpf(entrada: DeclaracaoEntrada): (cpf: string) => string {
  const nomes = new Map([entrada.titular, ...entrada.dependentes].map((p) => [p.cpf, p.nome]))
  return (cpf) => (cpf === entrada.titular.cpf ? 'Titular' : `Dependente ${nomes.get(cpf) ?? formatarDocumento(cpf)}`)
}

/** Comuns e day-trade dividem a mesma linha mensal no programa, com um só campo de imposto pago. */
function rendaVariavelPorMes(lista: LancamentoDo<'renda_variavel'>[]): ItemRoteiro[] {
  const itens: ItemRoteiro[] = []
  const meses = [...new Set(lista.map((x) => x.mes))].sort((a, b) => a - b)
  for (const mes of meses) {
    const doMes = lista.filter((x) => x.mes === mes)
    const resultado = (mercado: LancamentoDo<'renda_variavel'>['mercado']) =>
      somar(doMes.filter((x) => x.mercado === mercado).map((x) => x.resultado))
    const acoes = doMes.filter((x) => x.mercado !== 'fii')
    if (acoes.length > 0) {
      itens.push({
        titulo: `Mês ${mes}: Operações Comuns / Day-Trade`,
        campos: [
          { rotulo: 'Mercado à vista – ações, operações comuns', valor: r(resultado('comum')) },
          { rotulo: 'Mercado à vista – ações, day-trade', valor: r(resultado('day_trade')) },
          { rotulo: 'Imposto pago', valor: r(somar(acoes.map((x) => x.impostoPago))) },
        ],
      })
    }
    const fii = doMes.filter((x) => x.mercado === 'fii')
    if (fii.length > 0) {
      itens.push({
        titulo: `Mês ${mes}: Operações Fundos Invest. Imob.`,
        campos: [
          { rotulo: 'Resultado do mês', valor: r(resultado('fii')) },
          { rotulo: 'Imposto pago', valor: r(somar(fii.map((x) => x.impostoPago))) },
        ],
      })
    }
  }
  return itens
}

export function gerarRoteiro(entrada: DeclaracaoEntrada, calculo: ResultadoCalculo): FichaRoteiro[] {
  const l = entrada.lancamentos
  const quem = nomePorCpf(entrada)
  const fichas: FichaRoteiro[] = []
  const adicionar = (ficha: FichaRoteiro) => {
    if (ficha.itens.length > 0) fichas.push(ficha)
  }
  const pensoes = doTipo(l, 'pagamento').filter((x) => x.natureza === 'pensao_alimenticia')

  adicionar({
    ficha: 'Identificação do Contribuinte',
    itens: [{
      titulo: entrada.titular.nome,
      campos: [
        { rotulo: 'CPF', valor: formatarDocumento(entrada.titular.cpf) },
        { rotulo: 'Data de nascimento', valor: formatarData(entrada.titular.dataNascimento) },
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
        { rotulo: 'Data de nascimento', valor: formatarData(d.dataNascimento) },
      ],
    })),
  })

  adicionar({
    ficha: 'Alimentandos',
    instrucao: 'Cadastre aqui quem recebe pensão alimentícia judicial. O pagamento só pode ser lançado depois.',
    // Uma pessoa por CPF, mesmo com vários pagamentos de pensão.
    itens: [...new Map(pensoes.map((x) => [x.prestador.documento, x.prestador])).values()].map((p) => ({
      titulo: p.nome,
      campos: [{ rotulo: 'CPF', valor: formatarDocumento(p.documento) }],
    })),
  })

  adicionar({
    ficha: 'Rendimentos Tributáveis Recebidos de Pessoa Jurídica',
    instrucao: 'Rendimentos de dependentes vão na aba Dependentes desta ficha.',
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
    instrucao:
      'Se você usou o carnê-leão web, importe os dados dele. Sem ele, distribua os valores pelos meses em que recebeu. Rendimentos de dependentes vão na aba Dependentes.',
    itens: doTipo(l, 'rendimento_pf').map((x) => ({
      titulo: `${NATUREZA[x.natureza]}: ${x.pagador.nome} (${quem(x.beneficiarioCpf)})`,
      campos: [
        { rotulo: 'CPF do pagador', valor: formatarDocumento(x.pagador.documento) },
        x.natureza === 'aluguel'
          ? {
              rotulo: 'Aluguéis no ano (já sem IPTU, condomínio e taxa de administração)',
              valor: r(Math.max(0, x.valor - x.despesasAluguel)),
            }
          : { rotulo: `${NATUREZA[x.natureza]} no ano`, valor: r(x.valor) },
        { rotulo: 'Previdência oficial', valor: r(x.previdenciaOficial) },
        { rotulo: 'DARF pago (código 0190, carnê-leão)', valor: r(x.carneLeaoPago) },
      ],
    })),
  })

  adicionar({
    ficha: 'Rendimentos Isentos e Não Tributáveis',
    instrucao: 'Para rendimentos de dependentes, escolha o dependente como beneficiário.',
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
    instrucao: 'O 13º salário já entra pela ficha de rendimentos de pessoa jurídica. Para dependentes, escolha o dependente como beneficiário.',
    itens: doTipo(l, 'rendimento_exclusivo').map((x) => ({
      titulo: `${NATUREZA[x.natureza]} (${quem(x.beneficiarioCpf)})`,
      campos: [
        { rotulo: 'Fonte pagadora', valor: `${x.fonte.nome} (${formatarDocumento(x.fonte.documento)})` },
        { rotulo: 'Valor líquido', valor: r(x.valor) },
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
        x.natureza === 'pensao_alimenticia'
          ? { rotulo: 'Alimentando', valor: 'Escolha a pessoa cadastrada na ficha Alimentandos' }
          : { rotulo: 'Pago para', valor: quem(x.beneficiarioCpf) },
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
        { rotulo: 'Discriminação', valor: b.descricao },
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
        { rotulo: 'Data da venda', valor: formatarData(x.dataAlienacao) },
        { rotulo: 'Ganho estimado sem isenções', valor: r(Math.max(0, x.valorAlienacao - x.custoAquisicao)) },
        { rotulo: 'Imposto pago', valor: r(x.impostoPago) },
      ],
    })),
  })

  adicionar({
    ficha: 'Renda Variável',
    instrucao:
      'Ações e day-trade ficam na subficha Operações Comuns / Day-Trade, na linha Mercado à vista – ações. Lucros com opções ou futuros vão na linha do mercado certo. Fundos imobiliários ficam na subficha Operações Fundos Invest. Imob. Meses sem operação ficam zerados.',
    itens: rendaVariavelPorMes(doTipo(l, 'renda_variavel')),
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
          rotulo: escolhido.saldo > 0 ? 'Imposto a pagar' : escolhido.saldo < 0 ? 'Imposto a restituir' : 'Imposto a pagar ou restituir',
          valor: r(Math.abs(escolhido.saldo)),
        },
        { rotulo: `Total de bens em 31/12/${entrada.anoCalendario}`, valor: r(somar(entrada.bens.map((b) => b.saldoAtual))) },
      ],
    }],
  })

  return fichas
}
