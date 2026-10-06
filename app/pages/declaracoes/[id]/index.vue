<script setup lang="ts">
import type { DeclaracaoCompleta } from '~~/server/repositorio/declaracoes'
import { formatarReais } from '~~/shared/fiscal'
import { centavosParaTexto, formularios, resumirLancamento, textoParaCentavos } from '~~/shared/fiscal/formularios'
import { PARENTESCO, STATUS_DECLARACAO } from '~~/shared/fiscal/rotulos'

const id = Number(useRoute().params.id)
const base = `/api/declaracoes/${id}`
const { data: declaracao, refresh, error } = await useFetch<DeclaracaoCompleta>(base)
if (error.value) {
  throw createError({
    statusCode: error.value.statusCode ?? 404,
    message: (error.value.data as { message?: string } | undefined)?.message ?? 'Declaração não encontrada.',
    fatal: true,
  })
}
const { data: pessoas } = await useFetch('/api/pessoas')

// Cada seção mostra o próprio erro, perto do formulário que o causou.
const erros = reactive({ status: '', dependentes: '', lancamentos: '', bens: '' })
const ocupado = ref(false)

async function chamar(secao: keyof typeof erros, acao: () => Promise<unknown>) {
  if (ocupado.value) return
  ocupado.value = true
  erros[secao] = ''
  try {
    await acao()
    await refresh()
  } catch (e) {
    erros[secao] = mensagemDeErro(e)
  } finally {
    ocupado.value = false
  }
}

const confirmarRemocao = (oQue: string) => confirm(`Remover ${oQue}?`)

// Status
const status = computed({
  get: () => declaracao.value?.status ?? 'rascunho',
  set: (novo) => chamar('status', () => enviar(base, 'PATCH', { status: novo })),
})

// Dependentes
const novoDependente = reactive({ pessoaId: null as number | null, parentesco: 'filho_ate_21' as keyof typeof PARENTESCO })
const candidatos = computed(() => {
  const ocupados = new Set([declaracao.value?.pessoaId, ...(declaracao.value?.dependentes.map((d) => d.pessoa.id) ?? [])])
  return (pessoas.value ?? []).filter((p) => !ocupados.has(p.id))
})
const adicionarDependente = () =>
  chamar('dependentes', async () => {
    if (novoDependente.pessoaId === null) throw new Error('Escolha a pessoa.')
    await enviar(`${base}/dependentes`, 'POST', novoDependente)
    novoDependente.pessoaId = null
  })
const removerDependente = (depId: number, nome: string) => {
  if (confirmarRemocao(`${nome} dos dependentes`)) chamar('dependentes', () => enviar(`${base}/dependentes/${depId}`, 'DELETE'))
}

// Lançamentos
const tipoNovo = ref(formularios[0]!.tipo)
const formularioNovo = computed(() => formularios.find((f) => f.tipo === tipoNovo.value)!)
const pessoasDaDeclaracao = computed(() =>
  declaracao.value ? [declaracao.value.titular, ...declaracao.value.dependentes.map((d) => d.pessoa)] : [],
)
const removerLancamento = (lancId: number, titulo: string) => {
  if (confirmarRemocao(`o lançamento "${titulo}"`)) chamar('lancamentos', () => enviar(`${base}/lancamentos/${lancId}`, 'DELETE'))
}

// Bens
const novoBem = reactive({ grupo: '', codigo: '', descricao: '', saldoAnterior: '', saldoAtual: '' })
const saldosEditados = reactive<Record<number, string>>({})
function saldo(texto: string): number {
  const centavos = textoParaCentavos(texto)
  if (Number.isNaN(centavos)) throw new Error(`Saldo inválido: "${texto}". Use o formato 1.234,56.`)
  if (centavos < 0) throw new Error('O saldo de um bem não pode ser negativo.')
  return centavos
}
const corpoBem = (b: typeof novoBem) => ({
  ...b,
  saldoAnterior: saldo(b.saldoAnterior),
  saldoAtual: saldo(b.saldoAtual),
})
const adicionarBem = () =>
  chamar('bens', async () => {
    await enviar(`${base}/bens`, 'POST', corpoBem(novoBem))
    Object.assign(novoBem, { grupo: '', codigo: '', descricao: '', saldoAnterior: '', saldoAtual: '' })
  })
function salvarSaldo(bem: DeclaracaoCompleta['bens'][number]) {
  return chamar('bens', async () => {
    const saldoAtual = saldo(saldosEditados[bem.id] ?? centavosParaTexto(bem.saldoAtual))
    await enviar(`${base}/bens/${bem.id}`, 'PUT', { ...bem, saldoAtual })
    delete saldosEditados[bem.id]
  })
}
const removerBem = (bemId: number, descricao: string) => {
  if (confirmarRemocao(`o bem "${descricao}"`)) chamar('bens', () => enviar(`${base}/bens/${bemId}`, 'DELETE'))
}
</script>

<template>
  <template v-if="declaracao">
    <div class="linha">
      <h1>{{ declaracao.titular.nome }}, ano-calendário {{ declaracao.anoCalendario }}</h1>
    </div>
    <div class="linha">
      <label>Status
        <select v-model="status" :disabled="ocupado">
          <option v-for="(rotulo, valor) in STATUS_DECLARACAO" :key="valor" :value="valor">{{ rotulo }}</option>
        </select>
      </label>
      <NuxtLink class="botao" :to="`/declaracoes/${id}/resultado`">Ver resultado e roteiro</NuxtLink>
    </div>
    <p v-if="erros.status" class="erro">{{ erros.status }}</p>

    <section class="cartao">
      <h2>Dependentes</h2>
      <table v-if="declaracao.dependentes.length">
        <tbody>
          <tr v-for="d in declaracao.dependentes" :key="d.id">
            <td>{{ d.pessoa.nome }}</td>
            <td>{{ PARENTESCO[d.parentesco] }}</td>
            <td class="valor">
              <button class="secundario" :aria-label="`Remover ${d.pessoa.nome} dos dependentes`" :disabled="ocupado" @click="removerDependente(d.id, d.pessoa.nome)">
                Remover
              </button>
            </td>
          </tr>
        </tbody>
      </table>
      <form v-if="candidatos.length" class="grade" @submit.prevent="adicionarDependente">
        <label>Pessoa
          <select v-model.number="novoDependente.pessoaId" required>
            <option :value="null" disabled>Escolha</option>
            <option v-for="p in candidatos" :key="p.id" :value="p.id">{{ p.nome }}</option>
          </select>
        </label>
        <label>Tipo de dependência
          <select v-model="novoDependente.parentesco">
            <option v-for="(rotulo, valor) in PARENTESCO" :key="valor" :value="valor">{{ rotulo }}</option>
          </select>
        </label>
        <button type="submit" :disabled="ocupado">Adicionar dependente</button>
      </form>
      <p v-if="erros.dependentes" class="erro">{{ erros.dependentes }}</p>
    </section>

    <section class="cartao">
      <h2>Lançamentos</h2>
      <table v-if="declaracao.lancamentos.length">
        <tbody>
          <tr v-for="l in declaracao.lancamentos" :key="l.id">
            <td>
              {{ resumirLancamento(l.dados).titulo }}<br>
              <span class="suave">{{ resumirLancamento(l.dados).detalhe }}</span>
            </td>
            <td class="valor">{{ formatarReais(resumirLancamento(l.dados).valor) }}</td>
            <td class="valor">
              <button
                class="secundario"
                :aria-label="`Remover ${resumirLancamento(l.dados).detalhe}`"
                :disabled="ocupado"
                @click="removerLancamento(l.id, resumirLancamento(l.dados).detalhe)"
              >
                Remover
              </button>
            </td>
          </tr>
        </tbody>
      </table>
      <p v-if="erros.lancamentos" class="erro">{{ erros.lancamentos }}</p>
      <h3>Novo lançamento</h3>
      <label>Documento
        <select v-model="tipoNovo">
          <option v-for="f in formularios" :key="f.tipo" :value="f.tipo">{{ f.titulo }}</option>
        </select>
      </label>
      <FormularioLancamento
        :declaracao-id="id"
        :formulario="formularioNovo"
        :pessoas="pessoasDaDeclaracao"
        @salvo="refresh"
      />
    </section>

    <section class="cartao">
      <h2>Bens e direitos</h2>
      <table v-if="declaracao.bens.length">
        <thead>
          <tr>
            <th>Bem</th>
            <th class="valor">31/12/{{ declaracao.anoCalendario - 1 }}</th>
            <th class="valor">31/12/{{ declaracao.anoCalendario }}</th>
            <th />
          </tr>
        </thead>
        <tbody>
          <tr v-for="b in declaracao.bens" :key="b.id">
            <td>{{ b.descricao }}<br><span class="suave">Grupo {{ b.grupo }}, código {{ b.codigo }}</span></td>
            <td class="valor">{{ formatarReais(b.saldoAnterior) }}</td>
            <td class="valor">
              <input
                :value="saldosEditados[b.id] ?? centavosParaTexto(b.saldoAtual)"
                :aria-label="`Saldo de ${b.descricao} em 31/12/${declaracao.anoCalendario}`"
                inputmode="decimal"
                size="10"
                @input="saldosEditados[b.id] = ($event.target as HTMLInputElement).value"
              >
            </td>
            <td class="valor linha">
              <button class="secundario" :aria-label="`Salvar saldo de ${b.descricao}`" :disabled="ocupado" @click="salvarSaldo(b)">
                {{ saldosEditados[b.id] === undefined ? 'Salvar' : 'Salvar alteração' }}
              </button>
              <button class="secundario" :aria-label="`Remover ${b.descricao}`" :disabled="ocupado" @click="removerBem(b.id, b.descricao)">
                Remover
              </button>
            </td>
          </tr>
        </tbody>
      </table>
      <form class="grade" @submit.prevent="adicionarBem">
        <label>Grupo <input v-model="novoBem.grupo" inputmode="numeric" maxlength="2" required><small>Ex.: 01 imóveis</small></label>
        <label>Código <input v-model="novoBem.codigo" inputmode="numeric" maxlength="2" required><small>Veja a tabela do programa</small></label>
        <label>Descrição <input v-model="novoBem.descricao" required></label>
        <label>Saldo em 31/12/{{ declaracao.anoCalendario - 1 }} <input v-model="novoBem.saldoAnterior" inputmode="decimal" placeholder="0,00"></label>
        <label>Saldo em 31/12/{{ declaracao.anoCalendario }} <input v-model="novoBem.saldoAtual" inputmode="decimal" placeholder="0,00"></label>
        <button type="submit" :disabled="ocupado">Adicionar bem</button>
      </form>
      <p v-if="erros.bens" class="erro">{{ erros.bens }}</p>
    </section>
  </template>
</template>
