/** Todo valor monetário do app é um inteiro em centavos. Nunca use float para dinheiro. */
export type Centavos = number

/** Converte reais (ex.: 1234.56) para centavos (123456). Use só em testes e na borda da UI. */
export function reais(valor: number): Centavos {
  return Math.round(valor * 100)
}

/** Aplica um percentual (ex.: 0.2) arredondando para o centavo mais próximo. */
export function percentual(valor: Centavos, taxa: number): Centavos {
  return Math.round(valor * taxa)
}

export function somar(valores: Centavos[]): Centavos {
  return valores.reduce((total, v) => total + v, 0)
}

const formatador = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })

/** 123456 -> "R$ 1.234,56" (o espaço é não separável, U+00A0). */
export function formatarReais(valor: Centavos): string {
  return formatador.format(valor / 100)
}
