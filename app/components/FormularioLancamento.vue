<script setup lang="ts">
import { camposInvalidos, montarLancamento, type Formulario } from '~~/shared/fiscal/formularios'

const props = defineProps<{
  declaracaoId: number
  formulario: Formulario
  pessoas: { cpf: string; nome: string }[]
}>()
const emit = defineEmits<{ salvo: [] }>()

const valores = ref<Record<string, string>>({})
const erro = ref('')
const enviando = ref(false)
const MESES = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro']

function limpar() {
  erro.value = ''
  valores.value = Object.fromEntries(
    props.formulario.campos.map((c) => {
      if (c.tipo === 'opcao') return [c.caminho, c.opcoes![0]!.valor]
      if (c.tipo === 'pessoa') return [c.caminho, props.pessoas[0]?.cpf ?? '']
      if (c.tipo === 'sim_nao') return [c.caminho, 'nao']
      if (c.tipo === 'mes') return [c.caminho, '1']
      return [c.caminho, '']
    }),
  )
}
watch(() => props.formulario, limpar, { immediate: true })

async function salvar() {
  // Evita salvar duas vezes com clique duplo, o que dobraria uma dedução.
  if (enviando.value) return
  erro.value = ''
  const invalidos = camposInvalidos(props.formulario, valores.value)
  if (invalidos.length > 0) {
    erro.value = `Valor inválido em: ${invalidos.join(', ')}. Use o formato 1.234,56.`
    return
  }
  enviando.value = true
  try {
    await enviar(`/api/declaracoes/${props.declaracaoId}/lancamentos`, 'POST', montarLancamento(props.formulario, valores.value))
    limpar()
    emit('salvo')
  } catch (e) {
    erro.value = mensagemDeErro(e)
  } finally {
    enviando.value = false
  }
}
</script>

<template>
  <form class="grade" @submit.prevent="salvar">
    <p class="suave" style="grid-column: 1 / -1">{{ formulario.descricao }}</p>
    <label v-for="campo in formulario.campos" :key="campo.caminho">
      {{ campo.rotulo }}
      <select v-if="campo.tipo === 'opcao'" v-model="valores[campo.caminho]">
        <option v-for="o in campo.opcoes" :key="o.valor" :value="o.valor">{{ o.rotulo }}</option>
      </select>
      <select v-else-if="campo.tipo === 'pessoa'" v-model="valores[campo.caminho]">
        <option v-for="p in pessoas" :key="p.cpf" :value="p.cpf">{{ p.nome }}</option>
      </select>
      <select v-else-if="campo.tipo === 'sim_nao'" v-model="valores[campo.caminho]">
        <option value="nao">Não</option>
        <option value="sim">Sim</option>
      </select>
      <select v-else-if="campo.tipo === 'mes'" v-model="valores[campo.caminho]">
        <option v-for="(nome, i) in MESES" :key="nome" :value="String(i + 1)">{{ nome }}</option>
      </select>
      <input v-else-if="campo.tipo === 'data'" v-model="valores[campo.caminho]" type="date" required>
      <input
        v-else-if="campo.tipo === 'dinheiro' || campo.tipo === 'dinheiro_com_sinal'"
        v-model="valores[campo.caminho]"
        inputmode="decimal"
        placeholder="0,00"
      >
      <input v-else-if="campo.tipo === 'documento'" v-model="valores[campo.caminho]" autocapitalize="characters" required>
      <input v-else v-model="valores[campo.caminho]" required>
      <small v-if="campo.dica">{{ campo.dica }}</small>
    </label>
    <button type="submit" :disabled="enviando">Salvar lançamento</button>
    <p v-if="erro" class="erro" style="grid-column: 1 / -1">{{ erro }}</p>
  </form>
</template>
