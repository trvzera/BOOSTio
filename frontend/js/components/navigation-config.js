import { idCompartilhamentoPublico } from './sessao-publica.js';
import { nomePagina } from './page-routes.js';

export const linksVisitante = [
  {pagina:"login.html",rotulo:"Entrar",icone:"login"},
  {pagina:"signin.html",rotulo:"Criar conta",icone:"signup"},
];
export const linksAutenticado = [
  {pagina:"index.html",rotulo:"Início",icone:"build"},
  {pagina:"builds.html",rotulo:"Minhas builds",icone:"build",autenticado:true},
  {pagina:"index.html#build-page",rotulo:"Monte o seu",icone:"plus"},
  {pagina:"termos.html",rotulo:"Termos e condições",icone:"download"},
  {pagina:"sobre.html",rotulo:"Sobre nós",icone:"user"},
];
export const paginasPublicas = new Set([
  "", "index.html", "termos.html", "sobre.html", "contato.html",
  "login.html", "signin.html", "esqueci-senha.html", "reset-senha.html", "verificar-email.html", "erro.html",
]);
export function paginaPrivada(pagina,busca = '') {
  pagina = nomePagina(pagina);
  return !(pagina === 'configuracao-build.html' && idCompartilhamentoPublico(busca)) && !paginasPublicas.has(pagina);
}
export function redirecionamentoSessao(pagina,autenticado,busca = '') {
  pagina = nomePagina(pagina);
  if (autenticado && ["login.html","signin.html"].includes(pagina)) return "index.html";
  if (!autenticado && paginaPrivada(pagina,busca)) return "login.html";
  return null;
}
