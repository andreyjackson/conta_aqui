import { readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { BancoDeDados } from '../db/cliente'

/** Gera uma cópia consistente do banco, mesmo com o app aberto, e devolve os bytes. */
export function exportarBackup(db: BancoDeDados): Buffer {
  const destino = join(tmpdir(), `conta-aqui-backup-${process.pid}-${Date.now()}.sqlite`)
  try {
    db.$client.prepare('VACUUM INTO ?').run(destino)
    return readFileSync(destino)
  } finally {
    rmSync(destino, { force: true })
  }
}
