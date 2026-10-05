export default defineNuxtConfig({
  compatibilityDate: '2026-10-01',
  devtools: { enabled: false },
  css: ['~/assets/css/main.css'],
  app: {
    head: {
      title: 'Conta Aqui',
      htmlAttrs: { lang: 'pt-BR' },
    },
  },
})
