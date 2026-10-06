<script setup lang="ts">
import { descreverSaldo, formatarReais } from '~~/shared/fiscal'

const id = Number(useRoute().params.id)
const { data: analise, error } = await useFetch(`/api/declaracoes/${id}/analise`)
if (error.value) {
  throw createError({
    statusCode: error.value.statusCode ?? 404,
    message: (error.value.data as { message?: string } | undefined)?.message ?? 'Declaração não encontrada.',
    fatal: true,
  })
}

const linhas = [
  { rotulo: 'Base de cálculo', campo: 'baseCalculo' },
  { rotulo: 'Imposto pela tabela', campo: 'impostoTabela' },
  { rotulo: 'Redução (Lei 15.270/2025)', campo: 'reducao' },
  { rotulo: 'Imposto devido', campo: 'impostoDevido' },
] as const

const deducoes = [
  { rotulo: 'Previdência oficial', campo: 'previdenciaOficial' },
  { rotulo: 'Previdência privada (PGBL)', campo: 'previdenciaPrivada' },
  { rotulo: 'Dependentes', campo: 'dependentes' },
  { rotulo: 'Educação', campo: 'educacao' },
  { rotulo: 'Saúde', campo: 'saude' },
  { rotulo: 'Pensão alimentícia', campo: 'pensaoAlimenticia' },
  { rotulo: 'Total', campo: 'total' },
] as const

</script>

<template>
  <template v-if="analise">
    <NuxtLink :to="`/declaracoes/${id}`">Voltar para a declaração</NuxtLink>
    <h1>Resultado: {{ analise.declaracao.titular }}, {{ analise.declaracao.anoCalendario }}</h1>

    <section class="cartao">
      <h2>Alertas</h2>
      <p v-if="!analise.alertas.length" class="suave">Nenhum alerta.</p>
      <div v-for="a in analise.alertas" :key="a.codigo + a.mensagem" class="alerta" :class="a.nivel">
        <strong>{{ a.nivel === 'bloqueante' ? 'Corrija antes de entregar' : 'Atenção' }}:</strong> {{ a.mensagem }}
      </div>
    </section>

    <section class="cartao">
      <h2>Comparação dos modelos</h2>
      <p v-if="analise.calculo.economia > 0">
        O modelo <strong>{{ analise.calculo.recomendado }}</strong> é o melhor para esta declaração
        e economiza {{ formatarReais(analise.calculo.economia) }}.
      </p>
      <p v-else>Os dois modelos dão o mesmo imposto. O simplificado é mais fácil de preencher.</p>
      <table>
        <thead>
          <tr>
            <th />
            <th class="valor" :class="{ recomendado: analise.calculo.recomendado === 'completo' }">Completo</th>
            <th class="valor" :class="{ recomendado: analise.calculo.recomendado === 'simplificado' }">Simplificado</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td>Rendimentos tributáveis</td>
            <td class="valor">{{ formatarReais(analise.calculo.totais.tributaveis) }}</td>
            <td class="valor">{{ formatarReais(analise.calculo.totais.tributaveis) }}</td>
          </tr>
          <tr>
            <td>Deduções ou desconto</td>
            <td class="valor">{{ formatarReais(analise.calculo.deducoes.total) }}</td>
            <td class="valor">{{ formatarReais(analise.calculo.simplificado.desconto) }}</td>
          </tr>
          <tr v-for="l in linhas" :key="l.campo">
            <td>{{ l.rotulo }}</td>
            <td class="valor">{{ formatarReais(analise.calculo.completo[l.campo]) }}</td>
            <td class="valor">{{ formatarReais(analise.calculo.simplificado[l.campo]) }}</td>
          </tr>
          <tr>
            <td>Imposto já pago</td>
            <td class="valor">{{ formatarReais(analise.calculo.totais.impostoPago) }}</td>
            <td class="valor">{{ formatarReais(analise.calculo.totais.impostoPago) }}</td>
          </tr>
          <tr>
            <td><strong>Resultado</strong></td>
            <td class="valor"><strong>{{ descreverSaldo(analise.calculo.completo.saldo) }}</strong></td>
            <td class="valor"><strong>{{ descreverSaldo(analise.calculo.simplificado.saldo) }}</strong></td>
          </tr>
        </tbody>
      </table>
      <h3>Deduções do modelo completo</h3>
      <dl class="campos">
        <template v-for="d in deducoes" :key="d.campo">
          <dt>{{ d.rotulo }}</dt>
          <dd>{{ formatarReais(analise.calculo.deducoes[d.campo]) }}</dd>
        </template>
      </dl>
    </section>

    <section class="cartao">
      <h2>Roteiro de preenchimento</h2>
      <p class="suave">Siga as fichas na ordem em que aparecem no programa da Receita.</p>
      <article v-for="ficha in analise.roteiro" :key="ficha.ficha">
        <h3>{{ ficha.ficha }}</h3>
        <p v-if="ficha.instrucao" class="suave">{{ ficha.instrucao }}</p>
        <div v-for="item in ficha.itens" :key="item.titulo">
          <strong>{{ item.titulo }}</strong>
          <dl class="campos">
            <template v-for="c in item.campos" :key="c.rotulo">
              <dt>{{ c.rotulo }}</dt>
              <dd>{{ c.valor }}</dd>
            </template>
          </dl>
        </div>
      </article>
    </section>
  </template>
</template>
