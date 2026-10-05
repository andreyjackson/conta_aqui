/** Erro esperado de regra de negócio. As rotas da API o transformam na resposta HTTP com o mesmo status. */
export class ErroNegocio extends Error {
  constructor(
    public status: 400 | 404 | 409,
    mensagem: string,
  ) {
    super(mensagem)
  }
}
