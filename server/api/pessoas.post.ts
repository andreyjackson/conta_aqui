import { criarPessoa, esquemaNovaPessoa } from '../repositorio/pessoas'

export default rota(async (event) => criarPessoa(useBanco(), await lerCorpo(event, esquemaNovaPessoa)))
