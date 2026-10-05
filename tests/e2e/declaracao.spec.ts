import { expect, test, type Page } from '@playwright/test'

// Só interaja depois que o Vue assumir a página, senão o que foi digitado se perde.
async function abrir(page: Page, caminho: string) {
  await page.goto(caminho)
  await page.waitForFunction(() => (window as any).useNuxtApp?.().isHydrating === false)
}

test('cadastra a titular, lança o informe e vê a restituição', async ({ page }) => {
  await abrir(page, '/')

  await page.getByLabel('Nome').fill('Ana Teste')
  await page.getByLabel('CPF').fill('529.982.247-25')
  await page.getByLabel('Data de nascimento').fill('1985-03-10')
  await page.getByRole('button', { name: 'Cadastrar pessoa' }).click()
  await expect(page.getByText('Ana Teste, CPF 529.982.247-25')).toBeVisible()

  await page.getByLabel('Titular').selectOption({ label: 'Ana Teste' })
  await page.getByLabel('Ano-calendário').selectOption('2025')
  await page.getByRole('button', { name: 'Criar declaração' }).click()
  await expect(page.getByRole('heading', { name: 'Ana Teste, ano-calendário 2025' })).toBeVisible()

  await page.getByLabel('Fonte pagadora', { exact: true }).fill('Empresa Exemplo Ltda')
  await page.getByLabel('CNPJ ou CPF (fonte pagadora)').fill('11222333000181')
  await page.getByLabel('Total dos rendimentos').fill('1,2,3')
  await page.getByRole('button', { name: 'Salvar lançamento' }).click()
  await expect(page.getByText('Valor inválido em: Total dos rendimentos')).toBeVisible()

  await page.getByLabel('Total dos rendimentos').fill('100.000,00')
  await page.getByLabel('Contribuição previdenciária oficial').fill('9.000,00')
  await page.getByLabel('Imposto retido na fonte').fill('15.000,00')
  await page.getByRole('button', { name: 'Salvar lançamento' }).click()
  await expect(page.getByText('Empresa Exemplo Ltda')).toBeVisible()

  await page.getByRole('link', { name: 'Ver resultado e roteiro' }).click()
  await expect(page.getByRole('heading', { name: 'Comparação dos modelos' })).toBeVisible()
  await expect(page.getByText('Rendimentos Tributáveis Recebidos de Pessoa Jurídica')).toBeVisible()
  await expect(page.getByText(/A restituir R\$/).first()).toBeVisible()
})

test('mostra a mensagem da API quando o CPF é inválido', async ({ page }) => {
  await abrir(page, '/')
  await page.getByLabel('Nome').fill('Pessoa Errada')
  await page.getByLabel('CPF').fill('111.111.111-11')
  await page.getByLabel('Data de nascimento').fill('1990-01-01')
  await page.getByRole('button', { name: 'Cadastrar pessoa' }).click()
  await expect(page.getByText('CPF inválido')).toBeVisible()
})
