import { mkdtempSync, readdirSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import Database from 'better-sqlite3'
import { afterEach, describe, expect, it } from 'vitest'
import { criarBanco } from '../../server/db/cliente'
import { exportarBackup } from '../../server/repositorio/backup'
import { criarPessoa } from '../../server/repositorio/pessoas'
import { CPF_TITULAR } from '../fiscal/fixtures'

const pastas: string[] = []
afterEach(() => {
  for (const p of pastas.splice(0)) rmSync(p, { recursive: true, force: true })
})

const restosDeBackup = () => readdirSync(tmpdir()).filter((n) => n.startsWith('conta-aqui-backup-'))

describe('backup', () => {
  it('exporta uma cópia do banco aberto em disco e não deixa arquivos temporários', () => {
    const pasta = mkdtempSync(join(tmpdir(), 'conta-aqui-teste-'))
    pastas.push(pasta)
    const db = criarBanco(join(pasta, 'banco.sqlite'))
    criarPessoa(db, { nome: 'Ana', cpf: CPF_TITULAR, dataNascimento: '1985-03-10' })
    const antes = restosDeBackup()

    const copia = new Database(exportarBackup(db))
    expect(copia.prepare('select nome from pessoas').get()).toEqual({ nome: 'Ana' })
    copia.close()
    db.$client.close()

    expect(restosDeBackup()).toEqual(antes)
  })
})
