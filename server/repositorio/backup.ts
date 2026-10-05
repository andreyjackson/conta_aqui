import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { BancoDeDados } from '../db/cliente'

/**
 * Gera uma cópia consistente do banco, mesmo com o app aberto, e devolve os bytes.
 * A cópia passa por uma pasta temporária privada (permissão 0700), porque tem CPFs e rendimentos.
 */
export function exportarBackup(db: BancoDeDados): Buffer {
  const pasta = mkdtempSync(join(tmpdir(), 'conta-aqui-backup-'))
  try {
    const destino = join(pasta, 'backup.sqlite')
    db.$client.prepare('VACUUM INTO ?').run(destino)
    return readFileSync(destino)
  } finally {
    rmSync(pasta, { recursive: true, force: true })
  }
}
