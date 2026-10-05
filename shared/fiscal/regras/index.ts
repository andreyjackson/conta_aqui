import { regras2025 } from './2025'
import { regras2026 } from './2026'
import type { RegrasAno } from './tipos'

export type { RegrasAno, FaixaIR, ReducaoAnual } from './tipos'

const porAno: Record<number, RegrasAno> = {
  2025: regras2025,
  2026: regras2026,
}

export const anosSuportados = Object.keys(porAno)
  .map(Number)
  .sort((a, b) => a - b)

export function obterRegras(anoCalendario: number): RegrasAno {
  const regras = porAno[anoCalendario]
  if (!regras) {
    throw new Error(`Sem regras para o ano-calendário ${anoCalendario}. Anos suportados: ${anosSuportados.join(', ')}`)
  }
  return regras
}
