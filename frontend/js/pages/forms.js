import "../header.js";
import "../auth/auth.js";
import { normalizarRede, vincularRede } from "../build/rede.js";
import { normalizarAparencia, aparenciaHtml, atualizarGuiaPorteGabinete } from "../build/aparencia.js";
import { prioridadesUso, orientacoesEtapas } from "../build/uso-formulario.js";
import { perguntas, exemplosPecas } from "../build/perguntas-formulario.js";
import { perfisUso, minimoUso } from "../build/perfis-uso.js";
import { comprimentosCabosCatalogo, validarCaboFormulario } from "../build/cabos-formulario.js";
import { ajustarGuiasConhecimento } from "../conta/preferencias-uso.js";
import { iniciarImagens } from "../build/imagens-produtos.js";
import { planejamentoLocal } from "../build/planejamento.js";
import { orcamentoValido, dividirOrcamento, avaliarOrcamentoGeracao, faixasOrcamentoFormulario, FAIXA_ORCAMENTO_PADRAO } from "../build/orcamento-formulario.js";
import { feedbackGeracao } from "../build/generation-feedback.js";
import { camposPreferenciasHtml, preferenciaProcessadorValida, prioridadeMontagemValida } from "../build/generation-priority.js";
import { carregarPerfil } from "../conta/perfil.js";
import { acompanharCarregamento } from "../components/page-loading.js";
import { criarBuild, verificarEspacoBuild, catalogoBuilds } from "../api/build/builds.js";
import { pecasPropriasFormulario, reconhecerPecaPropria, categoriaPecaPropria } from "../build/pecas-proprias.js";
import { buscarUsuarioLogado } from "../api/usuario/buscarUsuarioLogado.js";
import { iconeAnimado, iconeEstatico, iniciarIcones } from "../components/ui.js";
import { iniciarDetalhesAnimados } from "../components/animated-details.js";
import { iniciarControlesNumericos } from "../components/number-stepper.js";
import { atualizarValor } from "../components/value-transition.js";
import { anunciarStatus, cancelarAnuncioStatus } from "../components/status-messages.js";
import { criarSonsFormulario } from "../components/form-sounds.js";
import { criarFundoFormulario } from "../components/form-background.js";
import {
  registrarAnimacao,
  destruirAnimacao,
} from "../components/lottie-controller.js";

document.addEventListener("DOMContentLoaded", async () => {
  const conteudo = document.querySelector("#question-content");
  const painel = document.querySelector("#question-info");
  const telaCompacta = window.matchMedia("(max-width: 850px)");
  const telaComSeletor = window.matchMedia("(max-width: 600px)");
  const seletorEtapas = document.querySelector(".form-steps");
  const botaoEtapas = document.querySelector("#form-steps-toggle");
  const etapaVisivel = document.querySelector("#form-steps-current");
  const botoesEtapas = [...seletorEtapas.querySelectorAll(".form-step")];
  const tocarSom = criarSonsFormulario();
  const reproduzirFundo = criarFundoFormulario(document.querySelector("[data-form-background]"));
  await acompanharCarregamento(carregarPerfil().catch(() => null));
  const planejamento = planejamentoLocal();
  const respostas = {preferenciaProcessador:"sem-preferencia",rede:normalizarRede(),aparencia:normalizarAparencia(),orcamento:FAIXA_ORCAMENTO_PADRAO};
  let cabosDisponiveis = [];
  let catalogoProprio;
  const carregarPecasProprias=()=>catalogoProprio??=catalogoBuilds().then(r=>r.pecas).catch(e=>{catalogoProprio=null;throw e;});
  if (planejamento.usarBudget && planejamento.budget != null) {
    respostas.orcamento = "personalizado";
    respostas.orcamentoPersonalizado = planejamento.budget;
  }
  let indiceAtual = 0;
  let geracaoPergunta = 0;
  const animacoesCheckbox = new Map();
  const estadosCheckbox = new Map();
  const paginaConfiguracaoBuild = "./configuracao-build.html";
  const linkMontagemManual = `<a href="${paginaConfiguracaoBuild}" class="btn-ghost manual-build-link" aria-label="Montar manualmente no editor de build">Montar manualmente ${iconeAnimado("arrow")}</a>`;
  const moeda = new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
    maximumFractionDigits: 2,
  });
  const moedaFaixa = new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
    maximumFractionDigits: 0,
  });

  function escaparHtml(valor = "") {
    return String(valor)
      .replaceAll("&", "&amp;")
      .replaceAll('"', "&quot;")
      .replaceAll("'", "&#039;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;");
  }

  function atualizarMenu() {
    const etapa = `Etapa ${indiceAtual + 1} de ${perguntas.length} · ${perguntas[indiceAtual].etapa}`;
    etapaVisivel.textContent = etapa;
    botaoEtapas.setAttribute("aria-label", "Etapas do formulário. " + etapa);
    botoesEtapas.forEach((item, indice) => {
      item.classList.toggle("active", indice === indiceAtual);
      item.classList.toggle("completed", indice < indiceAtual);
      if (indice === indiceAtual) item.setAttribute("aria-current", "step");
      else item.removeAttribute("aria-current");
      item.disabled = perguntas.slice(0,indice).some((_,i) => !etapaRespondida(i));
      item.querySelector(".form-step-number").innerHTML =
        indice < indiceAtual
          ? '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="m5 12 4 4L19 6"/></svg>'
          : String(indice + 1).padStart(2, "0");
    });
    document
      .querySelectorAll(".form-bar")
      .forEach((bar, indice) =>
        bar.classList.toggle("completed", indice < indiceAtual),
      );
  }

  function renderizarPainel(pergunta) {
    painel.classList.remove("question-enter");
    void painel.offsetWidth;
    painel.classList.add("question-enter");
    const acesso = pergunta.chave === "pecas" ? "" : `<div class="manual-build">${linkMontagemManual}</div>`;
    painel.innerHTML = `<div class="question-intro"><span class="question-tag font-1-xs">Montagem inteligente · ${pergunta.tag}</span><h1 class="font-1-xl">${pergunta.titulo}</h1><p class="font-2-s">${pergunta.descricao}</p></div>${acesso}`;
  }

  function ajudaEtapaHtml(pergunta) {
    const titulo = pergunta.chave === "objetivo" ? "O que vamos priorizar" : "Como essa escolha ajuda";
    const texto = pergunta.chave === "objetivo" ? prioridadesUso[respostas.objetivo] || "Escolha um uso para entender como vamos selecionar as peças, respeitando seu limite de gasto." : orientacoesEtapas[pergunta.chave];
    return texto ? `<details class="usage-priority" data-knowledge-guide data-knowledge-beginner open><summary class="font-1-xs">${titulo}</summary><p${pergunta.chave === "objetivo" ? ' id="usage-priority-copy" aria-live="polite"' : ""} class="font-2-xs">${texto}</p></details>` : "";
  }

  function posicionarComplementos() {
    const opcoes = conteudo.querySelector(".question-options-scroll");
    const acesso = painel.querySelector(".manual-build") || opcoes?.querySelector(".manual-build");
    const guia = conteudo.querySelector("[data-knowledge-guide]") || painel.querySelector("[data-knowledge-guide]");
    const destinoAcesso = telaCompacta.matches ? opcoes : painel;
    const destinoGuia = telaCompacta.matches ? opcoes : painel.querySelector(".question-intro");
    if (guia && destinoGuia && guia.parentElement !== destinoGuia) destinoGuia.append(guia);
    if (acesso && destinoAcesso && acesso.parentElement !== destinoAcesso) destinoAcesso.append(acesso);
  }
  telaCompacta.addEventListener("change", posicionarComplementos);

  function opcoesHtml(pergunta) {
    const selecionadas = pergunta.multipla
      ? respostas.pecas || []
      : [respostas[pergunta.chave]];
    const tipo = pergunta.multipla ? "checkbox" : "radio";
    const opcoes = pergunta.chave === "orcamento"
      ? Object.entries(faixasOrcamentoFormulario(respostas.objetivo)).map(([faixa, valor]) => [
        faixa, `${faixa === "orcamento-minimo" ? "Mínimo" : "Até"} ${moedaFaixa.format(valor)}`,
      ])
      : pergunta.opcoes;
    return opcoes
      .map(([valor, titulo, descricao]) => {
        const selecionada = selecionadas.includes(valor);
        const atributosPeca = pergunta.chave === "pecas"
          ? ` data-piece="${valor}"`
          : "";
        const detalhe = pergunta.chave === "pecas" && selecionada
          ? detalhePecaHtml(valor, titulo)
          : "";

        const checkbox = pergunta.multipla ? `<span class="choice-control choice-control-lottie" id="check-${valor}" aria-hidden="true">${iconeEstatico("checkbox")}</span>`
          : '<span class="choice-control" aria-hidden="true"></span>';
        return `<div class="option-card${detalhe ? " has-piece-detail" : ""}"${atributosPeca}><input type="${tipo}" name="${pergunta.chave}" id="${valor}" value="${valor}" ${selecionada ? "checked" : ""}><label for="${valor}">${checkbox}<span><span class="option-title font-1-m-b">${titulo}</span>${descricao ? `<span class="option-desc font-2-xs"${pergunta.chave === "pecas" ? " data-knowledge-beginner" : ""}>${descricao}</span>` : ""}</span></label>${detalhe}</div>`;
      })
      .join("");
  }

  function detalhePecaHtml(valor, titulo, visivel = true) {
    if (valor === "nenhuma") return "";

    const detalhe = respostas.pecasDetalhes?.[valor] || "";
    const placeholder = exemplosPecas[valor] || "Informe a marca e o modelo";

    const opcional = listaPerifericos.some(([tipo]) => tipo === valor);
    const rotulo = opcional ? "Modelo (opcional)" : "Informe o modelo";
    const ajuda = opcional ? "Se deixar em branco, vamos reaproveitar este item sem verificar o modelo." : "Informe marca e modelo para verificarmos se as peças funcionam juntas.";
    return `<div class="piece-detail${visivel ? " is-visible" : ""}"><label class="font-1-xs" for="detalhe-${valor}">${rotulo}: ${titulo.toLowerCase()}</label><input class="piece-model-input font-2-xs" type="text" id="detalhe-${valor}" data-piece-detail="${valor}" value="${escaparHtml(detalhe)}" placeholder="${placeholder}" maxlength="120" autocomplete="off" list="modelos-${valor}" ${opcional ? "" : "required"} aria-describedby="ajuda-${valor}"><datalist id="modelos-${valor}"></datalist><span class="piece-detail-help font-2-xs" id="ajuda-${valor}" role="status" aria-live="polite">${ajuda}</span></div>`;
  }

  function rangeHtml() {
    const recebido = valorOrcamento();
    const valor = Number.isFinite(recebido) ? recebido : "";
    const maximo = Math.max(20000,valor);
    const isActive = respostas.orcamento === "personalizado" ? "active" : "";
    return `<div class="budget-range ${isActive}"><div><label class="font-1-m-b" for="budget-input">Orçamento personalizado (R$)</label><strong class="font-2-xs value-transition" id="budget-value"${valor === "" ? "" : ` data-value-number="${valor}"`}>${valor === "" ? "Informe um valor" : moeda.format(valor)}</strong></div><input id="budget-input" type="number" inputmode="decimal" min="${minimoUso(respostas.objetivo)}" max="1000000" step="0.01" data-number-step="100" value="${valor}" aria-describedby="budget-help budget-validation"><input type="range" id="budget-range" min="${minimoUso(respostas.objetivo)}" max="${Math.ceil(maximo / 100) * 100}" step="100" value="${Math.max(minimoUso(respostas.objetivo),Math.round(valor / 100) * 100)}" style="--range-progress: ${progressoRange(valor)}%" aria-label="Ajustar orçamento de cem em cem reais"><p id="budget-help" class="font-2-xs">Mínimo de ${moeda.format(minimoUso(respostas.objetivo))} para o PC, depois da reserva dos periféricos. Controle e setas de R$ 100 em R$ 100. Digite para usar outro valor.</p><p id="budget-validation" class="form-budget-validation font-2-xs" role="status" aria-live="polite"></p></div>
      `;
  }

  const listaPerifericos = [["monitor","Monitor"],["teclado","Teclado"],["mouse","Mouse"],["headset","Headset / Fone"],["webcam","Webcam"],["microfone","Microfone"]];
  function atualizarPreferenciaPerifericos() {
    const proprios = respostas.perifericos === "alguns-perifericos" ? respostas.perifericosProprios || [] : [];
    const faltam = ["monitor","teclado","mouse","headset"].some(tipo => !proprios.includes(tipo));
    respostas.incluirPerifericos = respostas.perifericos === "todos-perifericos" || respostas.perifericos === "alguns-perifericos" && faltam;
    respostas.percentualPerifericos ??= 20;
  }
  function renderizarCamposPerifericos() {
    atualizarPreferenciaPerifericos();
    const alvo = conteudo.querySelector("#perifericos-fields");
    if (!alvo) return;
    if (!respostas.perifericos || respostas.perifericos === "sem-perifericos") { alvo.replaceChildren(); return; }
    const proprios = respostas.perifericosProprios || [];
    alvo.innerHTML = (respostas.perifericos === "alguns-perifericos" ? '<fieldset class="peripheral-owned-list"><legend>Quais periféricos você já possui?</legend>' +
      listaPerifericos.map(([tipo,nome]) => '<div class="peripheral-owned" data-owned="' + tipo + '"><label class="ui-check"><input type="checkbox" data-owned-peripheral="' + tipo + '" ' + (proprios.includes(tipo) ? 'checked' : '') + '>' + iconeAnimado("checkbox") + '<span>' + nome + '</span></label>' + (proprios.includes(tipo) ? detalhePecaHtml(tipo,nome) : '') + '</div>').join("") + '</fieldset>' : '') +
      '<div class="peripheral-budget" id="peripheral-allocation" ' + (respostas.incluirPerifericos ? '' : 'hidden') + '><label for="peripheral-percent">Quanto reservar para monitor, teclado, mouse e fone?</label><div class="peripheral-percent-field"><input type="number" id="peripheral-percent" min="10" max="40" step="1" inputmode="numeric" aria-describedby="peripheral-budget-summary peripheral-budget-help" value="' + respostas.percentualPerifericos + '"><span aria-hidden="true">%</span></div><p id="peripheral-budget-summary" class="font-2-xs"></p><p id="peripheral-budget-help" class="font-2-xs">Reserve pelo menos R$ 500 para os periféricos novos; o catálogo pode exigir mais. Escolha de 10% a 40% do orçamento total. Essa é a parte máxima do seu dinheiro para esses itens. Não é preciso gastar tudo. Se sobrar, o dinheiro fica com você e não aumenta o limite das peças do computador.</p><p id="peripheral-budget-validation" class="form-budget-validation font-2-xs" role="status" aria-live="polite"></p></div>';
    if (perfisUso[respostas.objetivo]?.webcam) alvo.insertAdjacentHTML("afterbegin",'<p class="planning-help font-2-xs">Para reuniões, considere uma webcam e um fone com microfone. Ainda não temos webcam disponível para compra no catálogo; esse item fica para compra separada e não entra no total da build.</p>');
    alvo.querySelectorAll("[data-owned-peripheral]").forEach(input => input.addEventListener("change",() => {
      const escolhidos = new Set(respostas.perifericosProprios || []), tipo = input.dataset.ownedPeripheral;
      if (input.checked) escolhidos.add(tipo); else escolhidos.delete(tipo);
      respostas.perifericosProprios = [...escolhidos];
      const item = input.closest(".peripheral-owned");
      if (input.checked && !item.querySelector(".piece-detail")) item.insertAdjacentHTML("beforeend",detalhePecaHtml(tipo,listaPerifericos.find(p=>p[0] === tipo)[1]));
      else if (!input.checked) { item.querySelector(".piece-detail")?.remove(); delete respostas.pecasDetalhes?.[tipo]; }
      atualizarPreferenciaPerifericos();
      alvo.querySelector("#peripheral-allocation").hidden = !respostas.incluirPerifericos;
      vincularCamposDetalhesPecas(); atualizarReserva(); atualizarMenu();
    }));
    alvo.querySelector("#peripheral-percent")?.addEventListener("input",evento => {
      respostas.percentualPerifericos = evento.target.valueAsNumber;
      atualizarReserva(true); atualizarMenu();
    });
    vincularCamposDetalhesPecas();
    iniciarControlesNumericos(alvo); iniciarIcones(alvo); atualizarReserva();
  }

  const valorOrcamento = () => respostas.orcamento === "personalizado"
    ? respostas.orcamentoPersonalizado
    : faixasOrcamentoFormulario(respostas.objetivo)[respostas.orcamento];
  function atualizarReserva(anunciar = false) {
    const valor = valorOrcamento() || 0;
    const percentual = respostas.incluirPerifericos ? respostas.percentualPerifericos ?? 20 : 0;
    const divisao = dividirOrcamento(valor,percentual);
    const resumo = conteudo.querySelector("#peripheral-budget-summary");
    if (resumo) resumo.textContent = divisao
      ? `Até ${moeda.format(divisao.perifericos)} para monitor, teclado, mouse e fone · até ${moeda.format(divisao.pc)} para as peças do computador e a conexão com a internet.` : "Informe quanto pode gastar e uma porcentagem inteira entre 10% e 40%.";
    const validacao = avaliarOrcamentoGeracao(valor,percentual,respostas.objetivo);
    const aviso = conteudo.querySelector("#peripheral-budget-validation, #budget-validation");
    if (aviso) aviso.textContent = validacao.valido ? "" : validacao.mensagem;
    const numero = conteudo.querySelector("#budget-input");
    if (numero) numero.setAttribute("aria-invalid",String(!orcamentoValido(valor) || valor < minimoUso(respostas.objetivo)));
    if (anunciar && resumo) anunciarStatus(resumo.textContent);
    conteudo.querySelector("#next-question").disabled = !podeAvancar();
  }

  function progressoRange(valor) {
    return Number.isFinite(valor) ? Math.min(100,Math.max(0,(valor - minimoUso(respostas.objetivo)) / (Math.max(20000,valor) - minimoUso(respostas.objetivo)) * 100)) : 0;
  }

  function renderizarPergunta() {
    cancelarAnuncioStatus();
    limparCheckboxesLottie();
    const geracao = geracaoPergunta;
    const pergunta = perguntas[indiceAtual];
    delete document.querySelector("#questions").dataset.formState;
    conteudo.dataset.question = pergunta.chave;
    renderizarPainel(pergunta);
    conteudo.classList.remove("question-enter");
    void conteudo.offsetWidth;
    conteudo.classList.add("question-enter");
    conteudo.classList.toggle("pieces-question-content", pergunta.chave === "pecas");
    const rotuloAvancar = indiceAtual === perguntas.length - 1 ? "Gerar build" : "Avançar";
    let campos;
    if (pergunta.chave === "preferencias") {
      campos = `<div class="generation-priority-form" data-generation-preferences>${camposPreferenciasHtml(respostas.prioridadeMontagem, respostas.preferenciaProcessador)}</div>`;
    } else if (pergunta.chave === "aparencia") {
      campos = '<div id="form-appearance" aria-busy="true"><p class="font-2-xs">Carregando referências do catálogo…</p></div>';
    } else if (pergunta.chave === "rede") {
      campos = '<div id="form-network"></div>';
    } else {
      campos = `<fieldset class="question-options ${pergunta.multipla ? "pieces-grid" : ""}"><legend class="sr-only">${pergunta.titulo}</legend>${opcoesHtml(pergunta)}</fieldset>`;
    }
    conteudo.innerHTML = `
      <div class="options-heading">
        <p class="font-1-m-b">${pergunta.chave === "aparencia" ? "Personalize o visual" : pergunta.chave === "preferencias" ? "Marca e prioridade" : pergunta.chave === "rede" ? "Planeje sua conexão" : pergunta.multipla ? "Selecione as opções aplicáveis" : "Escolha uma opção"}</p>
        <span class="font-2-xs">${indiceAtual + 1} de ${perguntas.length}</span>
      </div>
      ${pergunta.chave === "aparencia" ? '<p class="question-scroll-cue font-2-xs" id="appearance-scroll-help"><span aria-hidden="true">↓</span> Role para ver as opções de cor, tamanho e estilo.</p>' : ""}
      <div class="question-options-scroll" role="region" aria-label="Respostas da etapa ${indiceAtual + 1}"${pergunta.chave === "aparencia" ? ' aria-describedby="appearance-scroll-help"' : ""} tabindex="0">
      ${pergunta.chave === "pecas" ? `<details class="owned-build-tip" data-animated-details>
        <summary class="font-1-s">Já tenho todas as peças ${iconeAnimado("chevron")}</summary>
        <div class="owned-build-tip-content">
          <p class="font-2-xs">Registre suas peças e confira a compatibilidade no editor.</p>
          ${linkMontagemManual}
        </div>
      </details>` : ""}
      ${pergunta.chave === "orcamento" ? `<div class="budget-fields">${campos}${rangeHtml()}</div>` : campos}
      ${pergunta.chave === "perifericos" ? '<div id="perifericos-fields"></div>' : ""}
      ${ajudaEtapaHtml(pergunta)}
      </div>
      <div id="form-navigation">
        <button type="button" class="btn-ghost" id="previous-question" aria-label="Voltar à etapa anterior" ${indiceAtual === 0 ? 'disabled data-disabled-reason="Você está na primeira etapa do formulário."' : ""}>${iconeAnimado("arrow","back")}<span>Voltar</span></button>
        <button type="button" class="btn-primary-form" id="next-question" aria-label="${rotuloAvancar}" ${podeAvancar() ? "" : "disabled"}><span>${rotuloAvancar}</span>${iconeAnimado("arrow")}</button>
      </div>`;
    if (pergunta.chave === "rede") void renderizarRedeFormulario();
    if (pergunta.chave === "aparencia") void renderizarAparencia();
    if (pergunta.chave === "preferencias") {
      const preferencias = conteudo.querySelector("[data-generation-preferences]");
      preferencias.addEventListener("change", () => {
        respostas.preferenciaProcessador = preferencias.querySelector('[name="preferencia_processador"]:checked').value;
        respostas.prioridadeMontagem = preferencias.querySelector('[name="prioridade_montagem"]:checked')?.value;
        conteudo.querySelector("#next-question").disabled = !podeAvancar();
      });
    }
    if(pergunta.chave === "objetivo") atualizarPrioridadeUso();
    conteudo
      .querySelector("#previous-question")
      .addEventListener("click", () => navegarPara(indiceAtual - 1));
    conteudo
      .querySelectorAll(`.question-options input[name="${pergunta.chave}"]`)
      .forEach((input) =>
        input.addEventListener("change", () => tratarSelecao(pergunta, input)),
      );
    conteudo
      .querySelector("#budget-range")
      ?.addEventListener("input", atualizarRange);
    conteudo.querySelector("#budget-input")?.addEventListener("input", atualizarRange);
    if (pergunta.chave === "perifericos") renderizarCamposPerifericos();
    conteudo.querySelector("#next-question").addEventListener("click", avancar);
    if (pergunta.chave === "orcamento") atualizarReserva();
    if (pergunta.multipla) {
      vincularCamposDetalhesPecas();
      iniciarCheckboxesLottie(geracao).catch(() => {});
    }
    iniciarControlesNumericos(conteudo);
    iniciarDetalhesAnimados(conteudo);
    iniciarIcones(conteudo);
    iniciarIcones(painel);
    ajustarGuiasConhecimento(conteudo);
    posicionarComplementos();
  }

  function atualizarPrioridadeUso() {
    const texto=document.getElementById("usage-priority-copy");
    if(texto)texto.textContent=prioridadesUso[respostas.objetivo]||"Escolha um uso para entender como vamos selecionar as peças, respeitando seu limite de gasto.";
  }

  async function renderizarAparencia() {
    const campo=conteudo.querySelector("#form-appearance");
    campo.innerHTML=aparenciaHtml(respostas.aparencia,[],{possuiGabinete:respostas.pecas?.includes("gabinete")});
    campo.setAttribute("aria-busy","false");
    iniciarImagens(campo);
    const sincronizar=()=>{
      respostas.aparencia=normalizarAparencia({
        estilo:campo.querySelector('input[name="appearance-style"]:checked')?.value,
        porte:campo.querySelector('input[name="appearance-size"]:checked')?.value,
        cor:campo.querySelector('input[name="appearance-color"]:checked')?.value,
        gabinete_id:null,
      });
      atualizarGuiaPorteGabinete(campo,respostas.aparencia.porte);
    };
    sincronizar();campo.addEventListener("change",sincronizar);
  }

  async function renderizarRedeFormulario() {
    const campo=conteudo.querySelector("#form-network");
    const desenhar=()=>{
      if (!campo.isConnected) return;
      vincularRede(campo,respostas.rede,{prefixo:"form-rede",comprimentosCabo:cabosDisponiveis,
        aoRenderizar:raiz=>{iniciarControlesNumericos(raiz);ajustarGuiasConhecimento(raiz);},
        aoAlterar:rede=>{respostas.rede=rede;atualizarAviso();}});
      atualizarAviso();
    };
    const atualizarAviso=()=>{
      const aviso=campo.querySelector("[data-cable-feedback]");
      if (aviso) aviso.textContent=validarCaboFormulario(respostas.rede,cabosDisponiveis);
      conteudo.querySelector("#next-question").disabled=!podeAvancar();
      atualizarMenu();
    };
    desenhar();
    try { cabosDisponiveis=comprimentosCabosCatalogo(await carregarPecasProprias());desenhar(); }
    catch {if(campo.isConnected){const aviso=campo.querySelector("[data-cable-feedback]");if(aviso)aviso.textContent="Não conseguimos consultar os cabos. Tente novamente ou escolha comprar esse acessório separadamente.";}}
  }

  function vincularCamposDetalhesPecas() {
    conteudo.querySelectorAll(".piece-model-input").forEach((input) => {
      if (input.dataset.listener === "true") return;
      input.dataset.listener = "true";
      const ajudar=async()=>{
        const valor=input.value,tipo=input.dataset.pieceDetail;
        const ajuda=conteudo.querySelector("#ajuda-"+tipo);
        try {
          const catalogo=await carregarPecasProprias();
          if(!input.isConnected||input.value!==valor)return;
          const lista=conteudo.querySelector("#modelos-"+tipo);
          if(lista&&!lista.childElementCount)lista.innerHTML=catalogo.filter(p=>p.categoria===categoriaPecaPropria(tipo))
            .map(p=>'<option value="'+escaparHtml([p.fabricante,p.modelo].filter(Boolean).join(" "))+'"></option>').join("");
          const r=reconhecerPecaPropria(catalogo,tipo,valor);
          const texto=r.estado==="encontrada"?"Modelo encontrado no catálogo. Usaremos a ficha cadastrada para verificar a compatibilidade."
            :r.estado==="ambigua"?"Há mais de uma variante com esse nome. As especificações precisam ser confirmadas."
            :r.estado==="vazio"?(input.required ? "Digite ou escolha um modelo cadastrado." : "Você pode continuar sem informar o modelo.")
            :["processador","placa_video","fonte"].includes(categoriaPecaPropria(tipo))?"Modelo não encontrado. Para processador, placa de vídeo e fonte precisamos do modelo exato do catálogo para calcular o consumo; escolha um da lista."
            :"Modelo não encontrado. Você pode continuar, mas as especificações e a compatibilidade ficarão a confirmar.";
          if(ajuda.textContent!==texto)ajuda.textContent=texto;
        }catch(erro){if(!input.required && !valor.trim())return;if(input.isConnected)ajuda.textContent=["offline","conexao","timeout"].includes(erro.codigo)?erro.message:"Não conseguimos consultar a lista de peças. Informe o modelo; vamos avisar sobre as informações que ainda precisam ser confirmadas.";}
      };
      input.addEventListener("focus",ajudar,{once:true});
      input.addEventListener("input", () => {
        respostas.pecasDetalhes ??= {};
        respostas.pecasDetalhes[input.dataset.pieceDetail] = input.value;
        input.classList.toggle("invalid", input.required && !input.value.trim());
        conteudo.querySelector("#next-question").disabled = !podeAvancar();
        void ajudar();
      });
      if(input.value.trim())void ajudar();
    });
  }

  function sincronizarCamposDetalhesPecas() {
    const escolhidas = new Set(respostas.pecas || []);

    conteudo.querySelectorAll(".option-card[data-piece]").forEach((card) => {
      const valor = card.dataset.piece;
      const deveExibir = valor !== "nenhuma" && escolhidas.has(valor);
      const detalheAtual = card.querySelector(".piece-detail");

      if (deveExibir && !detalheAtual) {
        const titulo = card.querySelector(".option-title").textContent;
        card.insertAdjacentHTML(
          "beforeend",
          detalhePecaHtml(valor, titulo, false),
        );
        card.classList.add("has-piece-detail");
        const novoDetalhe = card.querySelector(".piece-detail");
        requestAnimationFrame(() => novoDetalhe.classList.add("is-visible"));
      } else if (deveExibir && detalheAtual) {
        detalheAtual.classList.add("is-visible");
        card.classList.add("has-piece-detail");
      } else if (!deveExibir && detalheAtual) {
        detalheAtual.classList.remove("is-visible");
        const removerDepoisDaTransicao = (evento) => {
          if (evento.propertyName !== "max-height") return;
          detalheAtual.removeEventListener(
            "transitionend",
            removerDepoisDaTransicao,
          );
          const checkbox = card.querySelector(':scope > input[name="pecas"]');
          if (checkbox?.checked) return;
          detalheAtual.remove();
          card.classList.remove("has-piece-detail");
        };
        detalheAtual.addEventListener(
          "transitionend",
          removerDepoisDaTransicao,
        );
      }
    });

    vincularCamposDetalhesPecas();
  }

  function limparCheckboxesLottie() {
    geracaoPergunta += 1;
    animacoesCheckbox.forEach((animacao, id) => destruirAnimacao(id, animacao));
    animacoesCheckbox.clear();
    estadosCheckbox.clear();
  }

  function iniciarCheckboxesLottie(geracao) {
    const checkboxes = [...conteudo.querySelectorAll('input[name="pecas"]')];
    return Promise.all(checkboxes.map(async (input) => {
      const id = `check-${input.value}`;
      estadosCheckbox.set(id, input.checked);
      const animacao = await registrarAnimacao(id, "../lottie/checkbox.json");
      if (!animacao) return;
      if (geracao !== geracaoPergunta) {
        destruirAnimacao(id, animacao);
        return;
      }
      animacoesCheckbox.set(id, animacao);
      const pronto = () => {
        if (geracao !== geracaoPergunta) return;
        animacao.goToAndStop(input.checked ? animacao.totalFrames - 1 : 0, true);
        input.nextElementSibling.querySelector(".choice-control").classList.add("lottie-ready");
      };
      if (animacao.isLoaded) pronto();
      else animacao.addEventListener("DOMLoaded", pronto);
    }));
  }

  function sincronizarCheckboxesLottie() {
    conteudo.querySelectorAll('input[name="pecas"]').forEach((input) => {
      const id = `check-${input.value}`;
      if (estadosCheckbox.get(id) === input.checked) return;
      estadosCheckbox.set(id, input.checked);
      const animacao = animacoesCheckbox.get(id);
      if (!animacao || !animacao.isLoaded) return;
      if (input.checked) {
        animacao.goToAndStop(0, true);
        animacao.setDirection(1);
      } else {
        animacao.goToAndStop(animacao.totalFrames - 1, true);
        animacao.setDirection(-1);
      }
      animacao.play();
    });
  }

  function etapaRespondida(indice) {
    if (perguntas[indice].chave === "aparencia") return true;
    if (perguntas[indice].chave === "preferencias") return prioridadeMontagemValida(respostas.prioridadeMontagem) && preferenciaProcessadorValida(respostas.preferenciaProcessador);
    if (perguntas[indice].chave === "rede") return !validarCaboFormulario(respostas.rede,cabosDisponiveis);
    if (perguntas[indice].chave === "orcamento") return avaliarOrcamentoGeracao(valorOrcamento(),respostas.incluirPerifericos ? respostas.percentualPerifericos : 0,respostas.objetivo).valido;
    if (perguntas[indice].chave === "perifericos") {
      if (!respostas.perifericos) return false;
      if (respostas.perifericos === "alguns-perifericos" && !respostas.perifericosProprios?.length) return false;
      return avaliarOrcamentoGeracao(valorOrcamento(),respostas.incluirPerifericos ? respostas.percentualPerifericos : 0,respostas.objetivo).valido;
    }
    const resposta = respostas[perguntas[indice].chave];
    if (!Array.isArray(resposta)) return Boolean(resposta);
    if (resposta.length === 0) return false;
    if (resposta.includes("nenhuma")) return true;

    return resposta.every(
      (peca) => respostas.pecasDetalhes?.[peca]?.trim().length > 0,
    );
  }
  function podeAvancar() {
    return etapaRespondida(indiceAtual) && ![...conteudo.querySelectorAll("#form-network input")].some(input => !input.checkValidity());
  }

  function tratarSelecao(pergunta, input) {
    if (!pergunta.multipla && input.checked)
      respostas[pergunta.chave] = input.value;
    else if (pergunta.multipla) {
      const escolhidas = new Set(respostas.pecas || []);
      if (input.value === "nenhuma") {
        escolhidas.clear();
        if (input.checked) {
          escolhidas.add("nenhuma");
          for (const [tipo] of pergunta.opcoes) delete respostas.pecasDetalhes?.[tipo];
        }
      } else {
        escolhidas.delete("nenhuma");
        if (input.checked) {
          escolhidas.add(input.value);
        } else {
          escolhidas.delete(input.value);
          delete respostas.pecasDetalhes?.[input.value];
        }
      }
      respostas.pecas = [...escolhidas];
      conteudo.querySelectorAll('input[name="pecas"]').forEach((item) => {
        item.checked = escolhidas.has(item.value);
      });
      sincronizarCheckboxesLottie();
      sincronizarCamposDetalhesPecas();
    }
    if (pergunta.chave === "objetivo") {
      atualizarPrioridadeUso();
    }
    if (pergunta.chave === "perifericos") renderizarCamposPerifericos();
    if (pergunta.chave === "orcamento") {
      const valor = valorOrcamento();
      const slider = conteudo.querySelector("#budget-range");
      conteudo.querySelector("#budget-input").value = valor;
      conteudo.querySelector("#budget-input").dispatchEvent(new Event("change",{bubbles:true}));
      slider.max = 20000;
      slider.value = valor;
      slider.style.setProperty("--range-progress", `${progressoRange(valor)}%`);
      atualizarValor(conteudo.querySelector("#budget-value"),moeda.format(valor),valor);
      const budgetRange = conteudo.querySelector(".budget-range");
      if (budgetRange) budgetRange.classList.remove("active");
      atualizarReserva();
    }
    conteudo.querySelector("#next-question").disabled = !podeAvancar();
    atualizarMenu();
  }

  function atualizarRange(evento) {
    respostas.orcamentoPersonalizado = evento.target.valueAsNumber;
    respostas.orcamento = "personalizado";
    atualizarValor(conteudo.querySelector("#budget-value"),Number.isFinite(respostas.orcamentoPersonalizado) ? moeda.format(respostas.orcamentoPersonalizado) : "Informe um valor",respostas.orcamentoPersonalizado);
    evento.target.setAttribute("aria-invalid",String(!orcamentoValido(respostas.orcamentoPersonalizado)));
    const slider = conteudo.querySelector("#budget-range"), numero = conteudo.querySelector("#budget-input");
    if (evento.target === slider) {
      numero.value = slider.value;
      numero.dispatchEvent(new Event("change",{bubbles:true}));
    }
    else if (orcamentoValido(respostas.orcamentoPersonalizado)) {
      slider.max = Math.ceil(Math.max(20000,respostas.orcamentoPersonalizado) / 100) * 100;
      slider.value = Math.round(respostas.orcamentoPersonalizado / 100) * 100;
    }
    slider.style.setProperty(
      "--range-progress",
      `${progressoRange(respostas.orcamentoPersonalizado)}%`,
    );
    conteudo.querySelectorAll('input[name="orcamento"]').forEach((input) => {
      input.checked = false;
    });
    const budgetRange = conteudo.querySelector(".budget-range");
    if (budgetRange) budgetRange.classList.add("active");
    atualizarReserva();
    atualizarMenu();
  }

  let gerando = false;
  let mensagensGeracao;
  const pararMensagens = () => clearInterval(mensagensGeracao);
  window.addEventListener("pagehide",pararMensagens);
  function avancar() {
    if (gerando || !podeAvancar()) return;
    if (indiceAtual === perguntas.length - 1) {
      void mostrarGerando();
      return;
    }
    tocarSom("avancar");
    reproduzirFundo();
    navegarPara(indiceAtual + 1);
  }

  function navegarPara(indice) {
    alternarSeletor(false);
    indiceAtual = indice;
    atualizarMenu();
    renderizarPergunta();
    document.querySelector("#questions").scrollTop = 0;
    painel.scrollTop = 0;
    if (telaCompacta.matches && window.scrollY > 0) window.scrollTo({top:0,behavior:"instant"});
    const titulo = painel.querySelector("h1");
    titulo?.setAttribute("tabindex", "-1");
    titulo?.focus({preventScroll:true});
  }

  async function mostrarGerando() {
    if (gerando) return;
    if (!prioridadeMontagemValida(respostas.prioridadeMontagem)) return navegarPara(perguntas.length - 1);
    gerando = true;
    document.querySelector("#questions").dataset.formState = "loading";
    conteudo.querySelectorAll("#form-navigation button, #tentar-gerar-build").forEach(botao => botao.disabled = true);
    document.querySelectorAll(".form-step").forEach(botao => botao.disabled = true);
    limparCheckboxesLottie();
    try {
      const validacao = avaliarOrcamentoGeracao(valorOrcamento(),respostas.incluirPerifericos ? respostas.percentualPerifericos : 0,respostas.objetivo);
      if (!validacao.valido) throw Object.assign(new Error(validacao.mensagem),{status:400,geracao:{motivo:validacao.motivo,
        titulo:"Ajuste o orçamento antes de gerar",etapa:validacao.motivo === "perifericos" ? "perifericos" : "orcamento",orcamentoSugerido:validacao.minimoTotal}});
      tocarSom("finalizar");
      reproduzirFundo();
      const sessao = await buscarUsuarioLogado();
      if (!sessao.auth) throw Object.assign(new Error("Entre na sua conta para salvar a build."),{status:401});
      await verificarEspacoBuild();
      painel.innerHTML = `<div class="question-intro"><span class="question-tag font-1-xs">Última etapa</span><h1 class="font-1-xl">Gerando sua build</h1><p class="font-2-s">Vamos selecionar peças compatíveis dentro do seu orçamento.</p></div>`;
      conteudo.innerHTML = `<div class="build-loading"><span class="build-loader" aria-hidden="true"></span><h2 class="font-1-m" id="generation-message">Analisando seu perfil</h2><p class="font-2-xs" id="generation-elapsed" aria-live="off">A seleção pode incluir uma revisão automática. Aguarde nesta página.</p></div>`;
      document.querySelector("#questions").scrollTop = 0;
      anunciarStatus("Gerando sua build. A seleção pode levar alguns instantes. Aguarde nesta página.",{atraso:150});
      const frases = ["Analisando seu perfil", "Buscando peças para o seu orçamento", "Pensando no equilíbrio da configuração", "Escolhendo as melhores peças para o seu uso"];
      let frase = 0;
      const inicio=Date.now();
      pararMensagens();
      mensagensGeracao = setInterval(() => {
        const mensagem = conteudo.querySelector("#generation-message");
        if (!mensagem) return pararMensagens();
        mensagem.textContent = frases[++frase % frases.length];
        conteudo.querySelector("#generation-elapsed").textContent=`${Math.floor((Date.now()-inicio)/1000)} s decorridos · A seleção pode incluir uma revisão automática. Não é necessário reenviar.`;
      },4000);
      const orcamento = valorOrcamento();
      const utilidade = perguntas[0].opcoes.find(opcao => opcao[0] === respostas.objetivo)?.[1] || respostas.objetivo;

      const resposta = await criarBuild({nome: `PC para ${utilidade}`, descricao: `Montagem para ${utilidade}.`, utilidade, orcamento,
        prioridade_montagem:respostas.prioridadeMontagem,
        preferencia_processador:respostas.preferenciaProcessador,
        percentual_perifericos:respostas.incluirPerifericos ? respostas.percentualPerifericos : 0,
        pecas_proprias:pecasPropriasFormulario(respostas),rede:respostas.rede,aparencia:respostas.aparencia});
      window.location.href = `${paginaConfiguracaoBuild}?build_id=${encodeURIComponent(resposta.build.id)}`;
    } catch (erro) {
      cancelarAnuncioStatus();
      gerando = false;
      document.querySelector("#questions").dataset.formState = "error";
      atualizarMenu();
      conteudo.innerHTML = feedbackGeracao(erro,{total:valorOrcamento(),percentual:respostas.incluirPerifericos ? respostas.percentualPerifericos : 0,aparencia:respostas.aparencia,objetivo:respostas.objetivo}).html;
      conteudo.querySelector("#tentar-gerar-build")?.addEventListener("click", mostrarGerando);
      conteudo.querySelector("#revisar-orcamento").addEventListener("click",() => navegarPara(1));
      conteudo.querySelectorAll("[data-generation-step]").forEach(botao => botao.addEventListener("click",() => {
        const indice = perguntas.findIndex(pergunta => pergunta.chave === botao.dataset.generationStep);
        if (indice >= 0) navegarPara(indice);
      }));
      conteudo.querySelector("#generation-budget-form")?.addEventListener("submit",evento => {
        evento.preventDefault();
        const input = conteudo.querySelector("#generation-budget"), valor = input.valueAsNumber;
        if (!input.reportValidity()) return;
        const validacao = avaliarOrcamentoGeracao(valor,respostas.incluirPerifericos ? respostas.percentualPerifericos : 0,respostas.objetivo);
        if (!validacao.valido) { conteudo.querySelector("#generation-budget-feedback").textContent = validacao.mensagem; return; }
        respostas.orcamento = "personalizado"; respostas.orcamentoPersonalizado = valor;
        mostrarGerando();
      });
      conteudo.querySelector("#generation-without-color")?.addEventListener("click",() => {
        respostas.aparencia = {...respostas.aparencia,cor:"sem-preferencia"}; mostrarGerando();
      });
      conteudo.querySelector("#generation-without-appearance")?.addEventListener("click",() => {
        respostas.aparencia = normalizarAparencia(); mostrarGerando();
      });
      iniciarControlesNumericos(conteudo); iniciarIcones(conteudo);
      conteudo.querySelector("h1").focus({preventScroll:true});
    } finally { pararMensagens(); }
  }

  function alternarSeletor(aberto) {
    botaoEtapas.setAttribute("aria-expanded", String(aberto));
  }

  botaoEtapas.insertAdjacentHTML("beforeend",iconeAnimado("chevron"));
  botaoEtapas.addEventListener("click", () => {
    const aberto = botaoEtapas.getAttribute("aria-expanded") === "true";
    alternarSeletor(!aberto);
    if (!aberto) iniciarIcones(seletorEtapas);
  });
  seletorEtapas.addEventListener("keydown", evento => {
    if (evento.key !== "Escape" || botaoEtapas.getAttribute("aria-expanded") !== "true") return;
    evento.preventDefault();
    alternarSeletor(false);
    botaoEtapas.focus();
  });
  seletorEtapas.addEventListener("focusout", evento => {
    if (!seletorEtapas.contains(evento.relatedTarget)) alternarSeletor(false);
  });
  document.addEventListener("click", evento => {
    if (!seletorEtapas.contains(evento.target)) alternarSeletor(false);
  });
  telaComSeletor.addEventListener("change", () => alternarSeletor(false));
  botoesEtapas.forEach(botao => botao.addEventListener("click", () => {
    const indice = Number(botao.dataset.step);
    if (indice !== indiceAtual) navegarPara(indice);
    else if (telaComSeletor.matches) {
      alternarSeletor(false);
      botaoEtapas.focus();
    }
  }));
  document.addEventListener("boostio:experience-changed", () => ajustarGuiasConhecimento(conteudo));
  atualizarMenu();
  renderizarPergunta();
});
