<script setup lang="ts">
import { anosSuportados, descreverSaldo, formatarDocumento } from '~~/shared/fiscal'
import { STATUS_DECLARACAO } from '~~/shared/fiscal/rotulos'

const { data: painel, refresh: atualizarPainel } = await useFetch('/api/declaracoes')
const { data: pessoas, refresh: atualizarPessoas } = await useFetch('/api/pessoas')

const novaPessoa = reactive({ nome: '', cpf: '', dataNascimento: '' })
const novaDeclaracao = reactive({ pessoaId: null as number | null, anoCalendario: anosSuportados.at(-1)! })
const erroPessoa = ref('')
const erroDeclaracao = ref('')

async function cadastrarPessoa() {
  erroPessoa.value = ''
  try {
    await enviar('/api/pessoas', 'POST', { ...novaPessoa, cpf: novaPessoa.cpf.replace(/\D/g, '') })
    Object.assign(novaPessoa, { nome: '', cpf: '', dataNascimento: '' })
    await atualizarPessoas()
  } catch (erro) {
    erroPessoa.value = mensagemDeErro(erro)
  }
}

async function criarDeclaracao() {
  erroDeclaracao.value = ''
  if (novaDeclaracao.pessoaId === null) {
    erroDeclaracao.value = 'Escolha o titular.'
    return
  }
  try {
    const criada = await enviar<{ id: number }>('/api/declaracoes', 'POST', novaDeclaracao)
    await atualizarPainel()
    await navigateTo(`/declaracoes/${criada.id}`)
  } catch (erro) {
    erroDeclaracao.value = mensagemDeErro(erro)
  }
}
</script>

<template>
  <h1>Painel da família</h1>

  <section class="cartao">
    <h2>Declarações</h2>
    <p v-if="!painel?.length" class="suave">Nenhuma declaração ainda. Cadastre as pessoas e crie a primeira abaixo.</p>
    <table v-else>
      <thead>
        <tr><th>Titular</th><th>Ano-calendário</th><th>Status</th><th class="valor">Previsão</th><th>Pendências</th></tr>
      </thead>
      <tbody>
        <tr v-for="d in painel" :key="d.id">
          <td><NuxtLink :to="`/declaracoes/${d.id}`">{{ d.titular }}</NuxtLink></td>
          <td>{{ d.anoCalendario }}</td>
          <td>{{ STATUS_DECLARACAO[d.status] }}</td>
          <td class="valor">{{ descreverSaldo(d.saldo) }}</td>
          <td>{{ d.bloqueantes ? `${d.bloqueantes} bloqueante(s)` : 'Nenhuma' }}</td>
        </tr>
      </tbody>
    </table>
  </section>

  <section class="cartao">
    <h2>Nova declaração</h2>
    <form class="grade" @submit.prevent="criarDeclaracao">
      <label>Titular
        <select v-model.number="novaDeclaracao.pessoaId" required>
          <option :value="null" disabled>Escolha</option>
          <option v-for="p in pessoas" :key="p.id" :value="p.id">{{ p.nome }}</option>
        </select>
      </label>
      <label>Ano-calendário
        <select v-model.number="novaDeclaracao.anoCalendario">
          <option v-for="ano in anosSuportados" :key="ano" :value="ano">{{ ano }} (entrega em {{ ano + 1 }})</option>
        </select>
      </label>
      <button type="submit">Criar declaração</button>
    </form>
    <p v-if="erroDeclaracao" class="erro">{{ erroDeclaracao }}</p>
  </section>

  <section class="cartao">
    <h2>Pessoas da família</h2>
    <p class="suave">Cadastre todos, inclusive quem vai ser dependente.</p>
    <ul>
      <li v-for="p in pessoas" :key="p.id">{{ p.nome }}, CPF {{ formatarDocumento(p.cpf) }}</li>
    </ul>
    <form class="grade" @submit.prevent="cadastrarPessoa">
      <label>Nome <input v-model="novaPessoa.nome" required></label>
      <label>CPF <input v-model="novaPessoa.cpf" inputmode="numeric" required></label>
      <label>Data de nascimento <input v-model="novaPessoa.dataNascimento" type="date" required></label>
      <button type="submit">Cadastrar pessoa</button>
    </form>
    <p v-if="erroPessoa" class="erro">{{ erroPessoa }}</p>
  </section>

  <section class="cartao">
    <h2>Backup</h2>
    <p>Baixe uma cópia do banco com todas as declarações. Guarde num lugar seguro: ela contém CPFs e rendimentos.</p>
    <a href="/api/backup" download>Baixar backup</a>
  </section>
</template>
