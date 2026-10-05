import { listarPessoas } from '../repositorio/pessoas'

export default rota(() => listarPessoas(useBanco()))
