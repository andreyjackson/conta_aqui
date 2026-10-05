import { analisar } from '../../../repositorio/analise'

export default rota((event) => analisar(useBanco(), parametroId(event)))
