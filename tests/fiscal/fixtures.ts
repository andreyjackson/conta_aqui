import { reais } from '../../shared/fiscal/dinheiro'
import type { DeclaracaoEntrada } from '../../shared/fiscal/entrada'
import type { LancamentoDo } from '../../shared/fiscal/lancamentos'

// CPFs e CNPJ fictícios, mas com dígitos verificadores válidos.
export const CPF_TITULAR = '52998224725'
export const CPF_FILHA = '11144477735'
export const CPF_FILHO = '12345678909'
export const CNPJ_EMPRESA = '11222333000181'

export function entradaBase(sobrescrever: Partial<DeclaracaoEntrada> = {}): DeclaracaoEntrada {
  return {
    anoCalendario: 2025,
    titular: { cpf: CPF_TITULAR, nome: 'Ana Teste', dataNascimento: '1985-03-10' },
    dependentes: [],
    lancamentos: [],
    bens: [],
    ...sobrescrever,
  }
}

export function salario(rendimentos: number, extras: Partial<LancamentoDo<'rendimento_pj'>> = {}): LancamentoDo<'rendimento_pj'> {
  return {
    tipo: 'rendimento_pj',
    beneficiarioCpf: CPF_TITULAR,
    fonte: { documento: CNPJ_EMPRESA, nome: 'Empresa Exemplo Ltda' },
    rendimentos: reais(rendimentos),
    previdenciaOficial: 0,
    impostoRetido: 0,
    decimoTerceiro: 0,
    impostoRetido13: 0,
    aposentadoria: false,
    ...extras,
  }
}

export function pagamento(
  natureza: LancamentoDo<'pagamento'>['natureza'],
  valor: number,
  extras: Partial<LancamentoDo<'pagamento'>> = {},
): LancamentoDo<'pagamento'> {
  return {
    tipo: 'pagamento',
    natureza,
    beneficiarioCpf: CPF_TITULAR,
    prestador: { documento: CNPJ_EMPRESA, nome: 'Prestador Exemplo' },
    valor: reais(valor),
    reembolso: 0,
    ...extras,
  }
}
