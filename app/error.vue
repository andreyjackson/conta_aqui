<script setup lang="ts">
import type { NuxtError } from '#app'

defineProps<{ error: NuxtError }>()
</script>

<template>
  <main>
    <h1>{{ error.statusCode === 404 ? 'Não encontrado' : 'Algo deu errado' }}</h1>
    <p>{{ error.message }}</p>
    <button type="button" @click="clearError({ redirect: '/' })">Voltar ao painel</button>
  </main>
</template>
