// Erro "esperado" com status HTTP: as rotas fazem `throw new ErroHttp(400, 'mensagem')` e o
// tratador central (server.js) transforma em resposta JSON { erro }.
export class ErroHttp extends Error {
  constructor(status, mensagem) {
    super(mensagem);
    this.status = status;
  }
}
