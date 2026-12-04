import { htmlSeguro as h, moeda, nomePeca, imagemPeca, categorias as categoriasCatalogo, perifericos, acessoriosRede } from "./catalogo.js";
import { itensCategoria, informacoesRam, informacoesArmazenamento } from "./estado.js";
import { avaliarBuild, selecionarPecaCompativel } from "./compatibilidade.js";
import { planejamentoLocal } from "./planejamento.js";
import { abrirDialogoBuild } from "./acoes-build.js";
import { iconeAnimado, iniciarIcones } from "../components/ui.js";
import { iniciarDetalhesAnimados, definirDetalheAberto } from "../components/animated-details.js";
import { avaliarTrocaMelhoria, exigirTrocaMelhoria, resumoGanhoMelhoria } from "./validar-melhoria.js";
import { AVISO_DUAL_CHANNEL, contextoMelhoriaRam, planejarMelhoriaRam } from './melhorias-ram.js';
import { planejarMelhoriaDisco } from './melhorias-discos.js';
import { atualizarValor, capturarValores, transicionarValores } from "../components/value-transition.js";
import { anunciarStatus } from "../components/status-messages.js";
import { resumirCompatibilidade } from "./resumo-compatibilidade.js";
import { normalizarBuscaCatalogo } from "./catalogo-filtros.js";

const CATEGORIAS = categoriasCatalogo;
const MOTIVO_TRAVA = "Destranque a build para buscar e aplicar melhorias.";
const MOTIVO_BUDGET = "Informe um budget entre R$ 0,01 e R$ 1.000.000 para as novas peças.";
const centavos = valor => valor == null || String(valor).trim() === "" || !["number","string"].includes(typeof valor)
  || !Number.isFinite(Number(valor)) || Number(valor) < 0 ? null : Math.round(Number(valor) * 100);
const valorMonetario = valor => moeda(valor / 100);
const numeroBenchmark = new Intl.NumberFormat("pt-BR",{maximumFractionDigits:2});
const percentualBenchmark = new Intl.NumberFormat("pt-BR",{style:"percent",maximumFractionDigits:1,signDisplay:"exceptZero"});
const rotulosBenchmark = {
  benchmark_multi_core:"CPU Mark · vários núcleos",
  benchmark_single_thread:"Single Thread · um núcleo",
  benchmark_g3d:"G3D Mark · gráficos 3D",
};

function benchmarkTrocaHtml(comparacao,id = "") {
  if (!comparacao?.permitida || !comparacao.benchmarks?.length) return "";
  return '<span class="upgrade-benchmark"' + (id ? ' id="' + h(id) + '"' : '') + '>'
    + '<span class="upgrade-benchmark-heading">Pontuação no PassMark</span>'
    + comparacao.benchmarks.map(({campo,antes,depois}) => {
      const variacao = (depois - antes) / antes;
      const delta = variacao === 0 ? "Sem mudança" : variacao < .0005 ? "Menos de +0,1%" : percentualBenchmark.format(variacao);
      return '<span class="upgrade-benchmark-row"><span class="upgrade-benchmark-metric">' + rotulosBenchmark[campo] + '</span>'
        + '<span><span>Atual</span><strong>' + numeroBenchmark.format(antes) + '</strong></span>'
        + '<span><span>Sugerida</span><strong>' + numeroBenchmark.format(depois) + '</strong></span>'
        + '<span><span>Diferença</span><strong data-increase="' + (variacao > 0) + '">' + delta + '</strong></span></span>';
    }).join("") + '</span>';
}


export function abrirMelhorias(build,catalogo,aoAplicar) {
  if (build?.travada) throw new Error(MOTIVO_TRAVA);
  if (!build?.componentes || !Array.isArray(catalogo) || typeof aoAplicar !== "function")
    throw new Error("Informe uma build, o catálogo e o callback para aplicar as alterações.");

  const original = structuredClone(build);
  const categorias = new Set(["processador","placa_video","memoria_ram","ssd","hd"].filter(id => itensCategoria(build,id).length));
  if (!categorias.size) categorias.add("memoria_ram");
  const gruposAbertos = new Set();
  let trocas = new Map(), aplicando = false, aplicada = false, totalExibido;
  let memorias = new Map(), modoRam = 'adicionar';
  const modosDiscos = new Map([["ssd","adicionar"],["hd","adicionar"]]);
  const quantidadesDiscos = new Map([["ssd",1],["hd",1]]);
  const modoTroca = categoria => modosDiscos.get(categoria) || "substituir";
  const quantidadeTroca = categoria => modoTroca(categoria)==="adicionar" ? quantidadesDiscos.get(categoria) || 1 : 1;
  const selecoes = () => trocas.size + memorias.size;
  const propostaRam = (itens = memorias) => ({modo:modoRam,itens:[...itens].map(([id,quantidade])=>({id,quantidade}))});
  const budgetInicial = planejamentoLocal().budget ?? build.orcamento;
  const dialogo = abrirDialogoBuild("Buscar melhorias",'<div class="upgrade-real-panel">'
    + '<div class="upgrade-real-tabs" role="tablist" aria-label="Etapas da busca de melhorias" hidden>'
    + '<button type="button" id="upgrade-tab-search" role="tab" aria-selected="true" aria-controls="upgrade-search" data-upgrade-tab="search" aria-label="Escolher peças para trocar">Escolher peças</button>'
    + '<button type="button" id="upgrade-tab-preview" role="tab" aria-selected="false" aria-controls="upgrade-preview" data-upgrade-tab="preview" tabindex="-1" aria-label="Revisar trocas selecionadas">Revisar trocas <span id="upgrade-real-count">0</span></button></div>'
    + '<div class="upgrade-real-workspace"><section class="upgrade-real-browser" id="upgrade-search" aria-label="Escolher peças para trocar">'
    + '<div class="upgrade-real-pane-heading"><h3>O próximo passo do seu PC</h3><span>Menor preço primeiro</span></div>'
    + '<div class="upgrade-real-browser-scroll upgrade-real-scroll" tabindex="0" role="region" aria-label="Orçamento, categorias e peças sugeridas">'
    + '<label class="planning-field upgrade-real-budget" for="upgrade-real-budget"><span>Quanto deseja investir nas trocas?</span>'
    + '<input id="upgrade-real-budget" type="number" min="0.01" max="1000000" step="0.01" inputmode="decimal" value="'
    + h(budgetInicial ?? "") + '" placeholder="Ex.: 1500" aria-label="Orçamento para novas peças em reais" aria-describedby="upgrade-real-budget-help"><small id="upgrade-real-budget-help">Limite para a soma das peças novas. Não descontamos a venda das antigas. Frete à parte.</small></label>'
    + '<ul class="upgrade-real-criteria" aria-label="Critérios das recomendações"><li>Ganho verificável</li><li>Soma dentro do orçamento</li><li>Conflitos conhecidos bloqueados</li></ul>'
    + '<details class="upgrade-real-filters" data-animated-details><summary><span>Peças que deseja melhorar</span><strong id="upgrade-real-category-count">3 selecionadas</strong><span class="upgrade-real-chevron" aria-hidden="true"></span></summary>'
    + '<fieldset class="upgrade-real-categories"><legend class="sr-only">Selecione uma ou mais categorias</legend>'
    + CATEGORIAS.map(categoria => '<label class="ui-check"><input type="checkbox" name="upgrade-real-category" value="' + categoria.id
      + '" ' + (categorias.has(categoria.id) ? 'checked' : '') + '>' + iconeAnimado("checkbox") + '<span>' + categoria.nome + '</span></label>').join("") + '</fieldset></details>'
    + '<details class="upgrade-real-help" data-animated-details><summary>Como escolhemos as melhorias'+iconeAnimado("chevron")+'</summary><p class="planning-help">As sugestões são ordenadas por preço, não por ganho de desempenho medido em jogos. CPU e GPU exigem pontuações superiores em benchmarks da mesma fonte, teste, versão e data de referência. RAM e discos precisam oferecer um ganho verificável sem reduzir os demais critérios. Expandir armazenamento aumenta a capacidade, não garante mais velocidade. Outras categorias sem critérios comparáveis não são sugeridas. BIOS, conectores ou medidas ausentes continuam como conferências pendentes na prévia; não são uma confirmação de compatibilidade.</p></details>'
    + '<label class="planning-field upgrade-real-search-field" for="upgrade-real-query"><span>Buscar nas sugestões</span>'
    + '<input id="upgrade-real-query" class="input-text" type="search" maxlength="100" placeholder="Marca, modelo ou código da peça" aria-controls="upgrade-real-results" aria-describedby="upgrade-real-query-status"></label>'
    + '<p class="planning-help" id="upgrade-real-query-status" hidden></p>'
    + '<div class="upgrade-real-results" id="upgrade-real-results"></div></div></section>'
    + '<section class="upgrade-real-preview" id="upgrade-preview" aria-labelledby="upgrade-real-preview-title"><div class="upgrade-real-pane-heading"><h3 id="upgrade-real-preview-title" tabindex="-1">Sua prévia</h3><span>Antes de salvar</span></div>'
    + '<div class="upgrade-real-preview-scroll upgrade-real-scroll" tabindex="0" role="region" aria-label="Revisão das trocas e dos valores"><div id="upgrade-real-differences"></div><p class="planning-help" id="upgrade-real-apply-reason"></p></div></section></div>'
    + '<div class="upgrade-real-footer" role="group" aria-label="Confirmar trocas"><div class="upgrade-real-selection"><span id="upgrade-real-selection-label">Nenhuma troca selecionada</span><strong id="upgrade-real-selection-total">Escolha uma peça para começar</strong></div>'
    + '<div class="build-action-actions"><button type="button" class="upgrade-real-button" data-upgrade-action="cancelar" aria-label="Cancelar alterações e fechar">Cancelar</button>'
    + '<button type="button" class="upgrade-real-button upgrade-real-primary" data-upgrade-action="aplicar" aria-label="Aplicar alterações" aria-describedby="upgrade-real-apply-reason">Aplicar trocas</button></div>'
    + '<p class="planning-help" id="upgrade-real-feedback"></p></div></div>');
  dialogo.classList.add("upgrade-dialog");
  const cabecalho = dialogo.querySelector(".build-action-heading"), titulo = cabecalho.querySelector("h2");
  const contexto = document.createElement("div"); contexto.className = "upgrade-real-heading-copy";
  titulo.before(contexto); contexto.append(titulo);
  contexto.insertAdjacentHTML("beforeend",'<p class="upgrade-real-build-name" title="' + h(build.titulo) + '">' + h(build.titulo) + '</p>');
  const campoBudget = dialogo.querySelector("#upgrade-real-budget");
  const campoBusca = dialogo.querySelector("#upgrade-real-query");
  const statusBusca = dialogo.querySelector("#upgrade-real-query-status");
  const resultados = dialogo.querySelector("#upgrade-real-results");
  const previa = dialogo.querySelector("#upgrade-real-differences");
  const feedback = dialogo.querySelector("#upgrade-real-feedback");
  const motivoAplicar = dialogo.querySelector("#upgrade-real-apply-reason");
  const aplicar = dialogo.querySelector('[data-upgrade-action="aplicar"]');
  const fechar = dialogo.querySelector(".build-action-close");
  fechar.setAttribute("aria-label","Fechar janela de melhorias");
  const compacta = matchMedia("(max-width: 900px)");
  let aba = "search", frameViewport = 0;
  const abas = [...dialogo.querySelectorAll("[data-upgrade-tab]")];
  function mostrarAba(valor,{focar = false} = {}) {
    aba = valor;
    dialogo.querySelector(".upgrade-real-tabs").hidden = !compacta.matches;
    for (const controle of abas) {
      const ativa = controle.dataset.upgradeTab === aba;
      controle.setAttribute("aria-selected",String(ativa)); controle.tabIndex = ativa ? 0 : -1;
      const painel = dialogo.querySelector("#" + controle.getAttribute("aria-controls"));
      painel.hidden = compacta.matches && !ativa;
      if (compacta.matches) { painel.setAttribute("role","tabpanel"); painel.setAttribute("aria-labelledby",controle.id); }
      else { painel.removeAttribute("role"); if (painel.id === "upgrade-search") painel.removeAttribute("aria-labelledby"); else painel.setAttribute("aria-labelledby","upgrade-real-preview-title"); }
      if (ativa && focar) controle.focus({preventScroll:true});
    }
    programarViewport();
  }
  const ajustarCompacta = () => {
    const foco = document.activeElement;
    if (dialogo.querySelector("#upgrade-preview").contains(foco)) aba = "preview";
    else if (dialogo.querySelector("#upgrade-search").contains(foco)) aba = "search";
    mostrarAba(aba);
    if (foco && foco.closest("[hidden]")) abas.find(botao => botao.dataset.upgradeTab === aba)?.focus({preventScroll:true});
  };
  compacta.addEventListener("change",ajustarCompacta);
  dialogo.querySelector(".upgrade-real-tabs").addEventListener("keydown",evento => {
    if (!['ArrowLeft','ArrowRight','Home','End'].includes(evento.key) || aplicando) return;
    evento.preventDefault(); mostrarAba(evento.key === 'Home' ? 'search' : evento.key === 'End' ? 'preview' : aba === 'search' ? 'preview' : 'search',{focar:true});
  });
  function ajustarViewport() {
    if (!dialogo.open) return;
    const altura = window.visualViewport?.scale === 1 ? window.visualViewport.height : innerHeight;
    const topo = window.visualViewport?.scale === 1 ? window.visualViewport.offsetTop : 0;
    const definir = (chave,valor) => { if (dialogo.style.getPropertyValue(chave) !== valor) dialogo.style.setProperty(chave,valor); };
    definir("--upgrade-viewport-height",Math.round(altura) + "px");
    definir("--upgrade-dialog-top",Math.max(0,topo + (altura - dialogo.getBoundingClientRect().height) / 2) + "px");
    const estilo = getComputedStyle(dialogo), painel = dialogo.querySelector(".upgrade-real-panel");
    const reserva = cabecalho.getBoundingClientRect().height + parseFloat(getComputedStyle(cabecalho).marginBottom || 0)
      + parseFloat(estilo.paddingTop) + parseFloat(estilo.paddingBottom)
      + dialogo.querySelector(".upgrade-real-footer").getBoundingClientRect().height
      + (compacta.matches ? dialogo.querySelector(".upgrade-real-tabs").getBoundingClientRect().height : 0)
      + (parseFloat(getComputedStyle(painel).gap) || 0) * 2;
    dialogo.classList.toggle("upgrade-dialog-flow",dialogo.clientHeight - reserva < 96);
    if (feedback.scrollHeight > feedback.clientHeight + 1) feedback.tabIndex = 0;
    else feedback.removeAttribute("tabindex");
  }
  function programarViewport() { cancelAnimationFrame(frameViewport); frameViewport = requestAnimationFrame(ajustarViewport); }
  const observarViewport = typeof ResizeObserver === "function" ? new ResizeObserver(programarViewport) : null;
  [dialogo,cabecalho,dialogo.querySelector(".upgrade-real-footer")].forEach(elemento => observarViewport?.observe(elemento));
  window.addEventListener("resize",programarViewport);
  window.visualViewport?.addEventListener("resize",programarViewport);
  window.visualViewport?.addEventListener("scroll",programarViewport);
  mostrarAba(aba);

  const pecaPorId = (categoria,id) => catalogo.find(peca => peca.categoria === categoria && peca.id === id);
  const atual = (base,categoria) => pecaPorId(categoria,itensCategoria(base,categoria)[0]?.id);
  const nome = peca => nomePeca(peca) || "Modelo sem nome";
  function nomeAtual(base,categoria) {
    const itens = itensCategoria(base,categoria);
    if (itens.length) return itens.map(item => {
      const peca = pecaPorId(categoria,item.id);
      const modelo = peca ? nome(peca) : item.proprio ? item.proprio + " (peça própria)" : "Modelo não encontrado no catálogo";
      return (item.quantidade > 1 ? item.quantidade + " × " : "") + modelo;
    }).join(" · ");
    const cpu = atual(base,"processador");
    return categoria === "placa_video" && cpu?.videointegrado
      ? "Vídeo integrado · " + (cpu.modelo_videointegrado || "modelo a confirmar") : "Nenhuma peça selecionada";
  }
  function budget() {
    const valor = centavos(campoBudget.value);
    return campoBudget.checkValidity() && valor > 0 && valor <= 100000000 ? valor : null;
  }
  function informar(texto,tom = "info",opcoes = {}) {
    if (feedback.textContent !== texto) feedback.textContent = texto;
    feedback.dataset.tone = tom;
    const resumo = selecoes() ? " Prévia: " + dialogo.querySelector("#upgrade-real-selection-total").textContent + "." : "";
    anunciarStatus(texto + resumo,{urgente:tom === "error",...opcoes});
    programarViewport();
  }
  function escolhidas(escolhas) {
    return CATEGORIAS.filter(({id}) => escolhas.has(id)).map(({id,nome:rotulo}) => {
      if (!categorias.has(id)) throw new Error("Selecione a categoria de " + rotulo + ".");
      const peca = pecaPorId(id,escolhas.get(id));
      if (!peca || peca.esgotado) throw new Error(rotulo + ": a peça escolhida está indisponível no catálogo.");
      if (centavos(peca.preco) == null || centavos(peca.preco) <= 0) throw new Error(rotulo + ": a peça escolhida não tem preço válido.");
      exigirTrocaMelhoria(original,peca,catalogo,{modo:modoTroca(id)});
      return peca;
    });
  }
  function simular(escolhas,base = {...build,componentes:original.componentes},rams = memorias,{exigirBudget = true} = {}) {
    if (build.travada || base.travada) throw new Error(MOTIVO_TRAVA);
    const limite = budget();
    if (exigirBudget && limite == null) throw new Error(MOTIVO_BUDGET);
    const pecas = escolhidas(escolhas);
    if (rams.size && !categorias.has('memoria_ram')) throw new Error('Selecione a categoria de Memória RAM.');
    const ram = planejarMelhoriaRam(base,catalogo,propostaRam(rams));
    const gasto = pecas.reduce((total,peca) => total + centavos(peca.preco)*quantidadeTroca(peca.categoria),ram.gastoCentavos);
    if (limite != null && gasto > limite) throw new Error("As peças escolhidas juntas ultrapassam o budget em " + valorMonetario(gasto - limite) + ". Remova uma troca, escolha outra peça ou ajuste o budget.");
    const proxima = ram.build;

    for (const peca of pecas) if (!modosDiscos.has(peca.categoria)) delete proxima.componentes[peca.categoria];
    for (const peca of pecas) {
      const validada = ["ssd","hd"].includes(peca.categoria)
        ? planejarMelhoriaDisco(proxima,peca,catalogo,{modo:modoTroca(peca.categoria),quantidade:quantidadeTroca(peca.categoria)})
        : selecionarPecaCompativel(proxima,peca,catalogo);

      proxima.componentes[peca.categoria] = validada.componentes[peca.categoria];
      if (validada.compatibilidade) proxima.compatibilidade = validada.compatibilidade;
    }
    if (pecas.some(peca => perifericos.includes(peca.categoria))) proxima.incluirPerifericos = true;
    if (pecas.some(peca => acessoriosRede.includes(peca.categoria))) proxima.incluirRede = true;
    const avaliacao = avaliarBuild(proxima,catalogo);
    if (avaliacao.erros.length) throw new Error(avaliacao.erros.join(" "));
    return {build:proxima,avaliacao,gasto};
  }

  function renderizarResultados() {

    resultados.querySelectorAll("[data-upgrade-group]").forEach(grupo => {
      const categoria = grupo.dataset.upgradeGroup;
      const aberto = grupo.hasAttribute("data-animating")
        ? grupo.querySelector(":scope > summary").getAttribute("aria-expanded") === "true" : grupo.open;
      if (categorias.has(categoria) && aberto) gruposAbertos.add(categoria);
      else gruposAbertos.delete(categoria);
    });
    if (build.travada) { resultados.innerHTML = '<p class="planning-help">' + MOTIVO_TRAVA + '</p>'; return; }
    if (!categorias.size) { resultados.innerHTML = '<p class="planning-help">Selecione uma ou mais categorias para consultar as peças.</p>'; return; }
    const limite = budget();
    if (limite == null) { resultados.innerHTML = '<div class="upgrade-real-empty"><strong>Defina quanto pode investir</strong><p>Com esse valor, mostramos apenas melhorias que cabem no seu orçamento.</p></div>'; return; }
    resultados.innerHTML = CATEGORIAS.filter(({id}) => categorias.has(id)).map(categoria => {
      const candidatas = [], conflitos = new Set(), comparacoesPendentes = new Set();
      const detalhes = new Map();
      let foraDoBudget = 0, indisponiveis = 0, inferiores = 0, semComparacao = 0, equivalentes = 0;
      for (const peca of catalogo) {
        if (peca.categoria !== categoria.id || categoria.id !== 'memoria_ram' && modoTroca(categoria.id) !== "adicionar" && peca.id === atual(original,categoria.id)?.id) continue;
        const preco = centavos(peca.preco);
        if (peca.esgotado || preco == null || preco <= 0) { indisponiveis++; continue; }
        const comparacao = categoria.id === 'memoria_ram' ? {permitida:true} : avaliarTrocaMelhoria(original,peca,catalogo,{modo:modoTroca(categoria.id)});
        if (!comparacao.permitida) {
          if (comparacao.codigo === "regressao") inferiores++;
          else if (comparacao.codigo === "sem-ganho") equivalentes++;
          else if (comparacao.codigo !== "mesma-peca") { semComparacao++; comparacoesPendentes.add(comparacao.motivo); }
          continue;
        }
        const propostas = new Map(trocas);
        const rams = new Map(memorias);
        if (categoria.id === 'memoria_ram') rams.set(peca.id,rams.get(peca.id) || 1);
        else propostas.set(categoria.id,peca.id);
        try {
          const outras = escolhidas(propostas);
          const ram = planejarMelhoriaRam(original,catalogo,propostaRam(rams));
          if (limite != null && outras.reduce((total,outra) => total + centavos(outra.preco)*quantidadeTroca(outra.categoria),ram.gastoCentavos) > limite) { foraDoBudget++; continue; }
          const simulacao = simular(propostas,undefined,rams);
          const antesRam = categoria.id === "memoria_ram" ? informacoesRam(original,catalogo).capacidade : null;
          const depoisRam = categoria.id === "memoria_ram" ? informacoesRam(simulacao.build,catalogo).capacidade : null;
          detalhes.set(peca.id,{ganho:categoria.id === "memoria_ram"
            ? depoisRam > antesRam ? "RAM total: de " + antesRam + " GB para " + depoisRam + " GB." : "Maior frequência ou menor latência, sem reduzir a capacidade."
            : resumoGanhoMelhoria(comparacao),comparacao,pendentes:resumirCompatibilidade(simulacao.avaliacao).grupos.length});
          candidatas.push(peca);
        } catch (erro) { conflitos.add(erro.message); }
      }
      candidatas.sort((a,b) => centavos(a.preco) - centavos(b.preco) || nome(a).localeCompare(nome(b),"pt-BR"));
      const exclusoes = [foraDoBudget ? foraDoBudget + " opções excedem o budget combinado." : "",
        indisponiveis ? indisponiveis + " opções indisponíveis ou sem preço válido." : "",
        inferiores ? inferiores + " opções inferiores nos dados comparados foram ocultadas." : "",
        equivalentes ? equivalentes + " opções equivalentes, sem ganho verificável, foram ocultadas." : "",
        semComparacao ? semComparacao + " opções sem comparação segura não são sugeridas." : ""].filter(Boolean).join(" ");
      const selecionada = categoria.id === 'memoria_ram' ? memorias.size > 0 : pecaPorId(categoria.id,trocas.get(categoria.id));
      const precoSelecionado = centavos(selecionada?.preco);
      const conexoesDisco = modosDiscos.has(categoria.id) ? informacoesArmazenamento(original,catalogo) : null;
      let motivoVazio = [...comparacoesPendentes][0] || [...conflitos][0]
        || (foraDoBudget ? 'As opções compatíveis excedem o budget disponível para as trocas. Ajuste o valor ou remova outra seleção.'
          : 'Nenhuma troca sem regressão verificável e compatível disponível no catálogo.');
      let contextoRam = '';
      if (categoria.id === 'memoria_ram') {
        try {
          const {placa,slots,slotsProvisorios,maximoGb,padrao} = contextoMelhoriaRam(original,catalogo);
          contextoRam = '<p class="planning-help">Placa-mãe atual: ' + h(nome(placa)) + ' · ' + h(padrao) + ' · ' + (slotsProvisorios ? 'limite provisório de ' + slots + ' pentes (slots não confirmados)' : slots + ' slots') + ' · até ' + maximoGb + ' GB.</p>';
          if (!candidatas.length && modoRam === 'adicionar' && informacoesRam(original,catalogo).usados >= slots)
            motivoVazio = 'Todos os slots disponíveis de RAM estão ocupados. Escolha “Substituir todas as memórias” para procurar kits de maior capacidade sem acrescentar pentes.';
        } catch(erro) { motivoVazio = erro.message; }
        contextoRam += '<label class="planning-field upgrade-ram-mode" for="upgrade-ram-mode"><span>Como melhorar a RAM?</span><select id="upgrade-ram-mode"><option value="adicionar"' + (modoRam === 'adicionar' ? ' selected' : '') + '>Adicionar sem remover as atuais</option><option value="substituir"' + (modoRam === 'substituir' ? ' selected' : '') + '>Substituir todas as memórias</option></select></label><p class="planning-help">' + h(AVISO_DUAL_CHANNEL) + '</p>';
      }
      const contextoDisco = modosDiscos.has(categoria.id)
        ? '<label class="planning-field upgrade-ram-mode" for="upgrade-disk-mode-' + categoria.id + '"><span>Como melhorar o armazenamento?</span><select id="upgrade-disk-mode-' + categoria.id + '" data-upgrade-disk-mode="' + categoria.id + '"><option value="adicionar"' + (modoTroca(categoria.id) === 'adicionar' ? ' selected' : '') + '>Adicionar sem remover os atuais</option><option value="substituir"' + (modoTroca(categoria.id) === 'substituir' ? ' selected' : '') + '>Substituir todos os ' + categoria.nome + '</option></select></label><p class="planning-help">Na expansão, seus discos são mantidos. Mais capacidade não significa mais velocidade. Na build atual: M.2 '+conexoesDisco.m2+' / '+(conexoesDisco.limites.m2??'confirmar')+' · SATA '+conexoesDisco.sata+' / '+(conexoesDisco.limites.sata??'confirmar')+'. Baias/formatos ausentes ainda exigem conferência; não são espaço garantido.</p>' : '';
      return '<details class="upgrade-real-group" data-upgrade-group="' + categoria.id + '" data-selected="' + Boolean(selecionada) + '" data-animated-details' + (gruposAbertos.has(categoria.id) ? ' open' : '') + '>'
        + '<summary class="upgrade-real-group-heading" aria-controls="upgrade-parts-' + categoria.id + '"><h3>' + categoria.nome + '</h3><span class="upgrade-real-group-value">'
        + (selecionada ? categoria.id === 'memoria_ram' ? memorias.size + (memorias.size === 1 ? ' modelo na prévia' : ' modelos na prévia') : quantidadeTroca(categoria.id)+' × '+h(nome(selecionada)) + '<span class="upgrade-real-group-price">' + h(precoSelecionado != null ? valorMonetario(precoSelecionado*quantidadeTroca(categoria.id)) : "Preço indisponível") + '</span>'
          : candidatas.length ? 'Escolha uma peça' : 'Sem opções disponíveis')
        + '</span><span class="upgrade-real-group-meta"><span data-upgrade-result-count>' + candidatas.length + (candidatas.length === 1 ? ' opção' : ' opções') + '</span>' + iconeAnimado("chevron") + '</span></summary>'
        + '<div class="upgrade-real-group-body" id="upgrade-parts-' + categoria.id + '"><p class="upgrade-real-current"><span>Na build</span> '
        + h(nomeAtual(original,categoria.id)) + '</p>' + contextoRam + contextoDisco
        + (candidatas.length ? '<div class="upgrade-real-candidates">' + candidatas.map(peca => {
          const selecionada = categoria.id === 'memoria_ram' ? memorias.has(peca.id) : trocas.get(categoria.id) === peca.id;
          const acao = selecionada ? "Selecionada" : "Selecionar", preco = valorMonetario(centavos(peca.preco));
          const detalhe = detalhes.get(peca.id);
          const benchmarkId = "upgrade-benchmark-" + encodeURIComponent(peca.id);
          const benchmark = benchmarkTrocaHtml(detalhe.comparacao,benchmarkId);
          return '<button type="button" class="upgrade-real-candidate" data-upgrade-pick="' + h(peca.id)
            + '" data-upgrade-find="' + h(normalizarBuscaCatalogo([nome(peca),peca.part_number].filter(Boolean).join(" ")))
            + '" data-upgrade-category="' + categoria.id + '" aria-pressed="' + selecionada
            + '" aria-label="' + h(nome(peca) + " · " + preco + " · " + (selecionada ? "Na prévia" : "Adicionar à prévia")) + '"'
            + (benchmark ? ' aria-describedby="' + h(benchmarkId) + '"' : '')
            + '><span class="upgrade-real-candidate-image">' + imagemPeca(peca) + '</span><span class="upgrade-real-candidate-copy"><strong>' + h(nome(peca))
            + '</strong>' + (benchmark ? '' : '<span class="upgrade-real-gain">' + h(detalhe.ganho) + '</span>')
            + (categoria.id === 'memoria_ram' ? '<span class="planning-help">' + h(peca.capacidade_gb) + ' GB · ' + h(peca.quantidade_pentes) + (Number(peca.quantidade_pentes) === 1 ? ' pente' : ' pentes') + ' · ' + h(peca.ddr) + ' · ' + h(peca.frequencia_mhz) + ' MHz</span>' : '')
            + '<span class="upgrade-real-candidate-price">' + h(preco) + '</span>'
            + (detalhe.pendentes ? '<span class="upgrade-real-pending">Compatibilidade parcial · confira a prévia</span>' : '')
            + '</span>' + benchmark + '<span class="upgrade-real-candidate-action">' + acao + '</span></button>';
        }).join("") + '</div>' : '<p class="planning-help">' + h(motivoVazio) + '</p>')
        + (exclusoes ? '<p class="planning-help">' + h(exclusoes) + '</p>' : '')
        + (conflitos.size ? '<details class="upgrade-real-conflicts"><summary>Por que algumas opções não aparecem?</summary><ul>'
          + [...conflitos].map(motivo => '<li>' + h(motivo) + '</li>').join("") + '</ul></details>' : '') + '</div></details>';
    }).join("");
  }

  function filtrarSugestoes({abrirGrupos = false} = {}) {
    const termos = normalizarBuscaCatalogo(campoBusca.value).trim().split(/\s+/).filter(Boolean);
    const buscando = termos.length > 0;
    let total = 0;
    const grupos = resultados.querySelectorAll("[data-upgrade-group]");
    for (const grupo of grupos) {
      const candidatas = grupo.querySelectorAll("[data-upgrade-find]");
      let quantidade = 0;
      for (const candidata of candidatas) {
        candidata.hidden = !termos.every(termo => candidata.dataset.upgradeFind.includes(termo));
        if (!candidata.hidden) quantidade++;
      }
      grupo.hidden = buscando && quantidade === 0;
      if (buscando && abrirGrupos && quantidade > 0 && !grupo.open)
        definirDetalheAberto(grupo,true,{animar:false});
      grupo.querySelector("[data-upgrade-result-count]").textContent = quantidade + (quantidade === 1 ? " opção" : " opções");
      total += quantidade;
    }
    statusBusca.hidden = !buscando || grupos.length === 0;
    statusBusca.textContent = statusBusca.hidden ? "" : total === 0
      ? "Nenhuma sugestão corresponde à busca."
      : total + (total === 1 ? " sugestão encontrada." : " sugestões encontradas.");
  }

  function renderizarPrevia() {
    const valoresAnteriores = capturarValores(previa);
    const valorHtml = (chave,texto,numero) => '<span data-value-key="' + chave + '"' + (Number.isFinite(numero) ? ' data-value-number="' + numero + '"' : '') + '>' + h(texto) + '</span>';
    const base = {...build,componentes:original.componentes};
    let proxima = structuredClone(base), ram, erroRam = '';
    const limite = budget();
    let gasto = 0, precoConhecido = true;
    if (memorias.size) {
      try { ram = planejarMelhoriaRam(base,catalogo,propostaRam()); proxima = ram.build; }
      catch(erro) { erroRam = erro.message; }
      for (const [id,quantidade] of memorias) {
        const preco = centavos(pecaPorId('memoria_ram',id)?.preco);
        if (preco == null) precoConhecido = false; else gasto += preco * quantidade;
      }
    }
    const linhas = CATEGORIAS.filter(({id}) => trocas.has(id)).map(categoria => {
      const peca = pecaPorId(categoria.id,trocas.get(categoria.id)), preco = centavos(peca?.preco);
      const benchmark = categoria.id === "processador" || categoria.id === "placa_video"
        ? benchmarkTrocaHtml(avaliarTrocaMelhoria(original,peca,catalogo))
        : "";
      if (modosDiscos.has(categoria.id)) {
        try { proxima = planejarMelhoriaDisco(proxima,peca,catalogo,{modo:modoTroca(categoria.id),quantidade:quantidadeTroca(categoria.id)}); }
        catch {   }
      } else proxima.componentes[categoria.id] = {id:trocas.get(categoria.id),quantidade:1};
      if (preco == null) precoConhecido = false; else gasto += preco*quantidadeTroca(categoria.id);
      const itensAntigos = itensCategoria(original,categoria.id);
      const precosAntigos = itensAntigos.map(item => { const valor = centavos(pecaPorId(categoria.id,item.id)?.preco); return valor == null ? null : valor * item.quantidade; });
      const precoAntigo = precosAntigos.length && precosAntigos.every(valor => valor != null) ? precosAntigos.reduce((soma,valor) => soma + valor,0) : null;
      let limiteAumentar='';
      if (modosDiscos.has(categoria.id)&&modoTroca(categoria.id)==="adicionar") {
        const quantidade=quantidadeTroca(categoria.id);
        try {quantidadesDiscos.set(categoria.id,quantidade+1);simular(trocas,undefined,memorias,{exigirBudget:false});}
        catch(erro){limiteAumentar=erro.message;}
        finally{quantidadesDiscos.set(categoria.id,quantidade);}
      }
      return '<article class="upgrade-real-difference"><div class="upgrade-real-difference-heading"><h4>' + categoria.nome + '</h4><button type="button" class="upgrade-real-remove" data-upgrade-remove="' + categoria.id + '" aria-label="Remover ' + h(categoria.nome) + ' da prévia">' + iconeAnimado("trash") + '</button></div><dl><div><dt>Antes</dt><dd>'
        + h(nomeAtual(original,categoria.id)) + (precoAntigo != null ? ' · ' + h(valorMonetario(precoAntigo)) : '')
        + '</dd></div><div class="upgrade-real-after"><dt>' + (modoTroca(categoria.id) === "adicionar" ? 'Acrescentar · atuais mantidos' : 'Substituir · 1 unidade/kit') + '</dt><dd>' + h(peca ? nome(peca) : "Modelo não encontrado no catálogo")
        + ' · '+quantidadeTroca(categoria.id)+' unidade(s) · ' + h(preco != null ? valorMonetario(preco*quantidadeTroca(categoria.id)) : "Preço indisponível") + '</dd></div></dl>' + benchmark
        +(modosDiscos.has(categoria.id)&&modoTroca(categoria.id)==="adicionar"?'<div class="upgrade-ram-quantity"><button type="button" class="upgrade-real-remove" data-upgrade-disk-quantity="'+categoria.id+'" data-step="-1" data-upgrade-disk-limit="'+(quantidadeTroca(categoria.id)<=1?'Use remover para cancelar a seleção.':'')+'" aria-label="Diminuir quantidade de novos '+categoria.nome+'">−</button><span>'+quantidadeTroca(categoria.id)+' novo(s)</span><button type="button" class="upgrade-real-remove" data-upgrade-disk-quantity="'+categoria.id+'" data-step="1" data-upgrade-disk-limit="'+h(limiteAumentar)+'" aria-label="Adicionar mais uma unidade de '+h(nome(peca))+'">'+iconeAnimado('plus')+'</button></div>':'')
        + '</article>';
    }).join("");
    const linhasRam = memorias.size ? '<article class="upgrade-real-difference"><h4>Memória RAM · ' + (modoRam === 'adicionar' ? 'acrescentar' : 'substituir todas') + '</h4><p class="planning-help">Antes: ' + h(nomeAtual(original,'memoria_ram')) + '</p>'
      + [...memorias].map(([id,quantidade])=>'<div class="upgrade-ram-selection"><strong>' + h(nome(pecaPorId('memoria_ram',id))) + '</strong><span>' + quantidade + (quantidade === 1 ? ' unidade/kit · ' : ' unidades/kits · ') + h(valorMonetario((centavos(pecaPorId('memoria_ram',id)?.preco) || 0) * quantidade))
        + '</span><div class="upgrade-ram-quantity"><button type="button" class="upgrade-real-remove" data-upgrade-ram-quantity="' + h(id) + '" data-step="-1" aria-label="Diminuir quantidade de ' + h(nome(pecaPorId('memoria_ram',id))) + '">−</button><span aria-label="Quantidade de unidades ou kits">' + quantidade + '</span><button type="button" class="upgrade-real-remove" data-upgrade-ram-quantity="' + h(id) + '" data-step="1" aria-label="Adicionar mais uma unidade ou kit de ' + h(nome(pecaPorId('memoria_ram',id))) + '">' + iconeAnimado('plus') + '</button><button type="button" class="upgrade-real-remove" data-upgrade-ram-remove="' + h(id) + '" aria-label="Remover ' + h(nome(pecaPorId('memoria_ram',id))) + ' da prévia">' + iconeAnimado('trash') + '</button></div></div>').join('')
      + '<p class="planning-help"' + (erroRam ? ' data-tone="error"' : '') + '>' + h(erroRam || 'Depois: ' + ram.capacidadeGb + ' GB · ' + ram.pentes + ' de ' + ram.slots + (ram.slotsProvisorios ? ' pentes no limite provisório. ' : ' slots ocupados. ') + (modoRam === 'adicionar' ? 'As memórias atuais serão mantidas.' : 'As memórias atuais serão removidas da build.')) + '</p></article>' : '';
    const antes = avaliarBuild(base,catalogo), depois = avaliarBuild(proxima,catalogo);
    const resumo = resumirCompatibilidade(depois);
    totalExibido = depois.preco;
    const delta = centavos(depois.preco) - centavos(antes.preco);
    const avisos = [...depois.avisos,...(depois.faltam.length ? ["Ainda faltam na build: " + depois.faltam.join(", ") + "."] : [])];
    const verificacoes = (rotulo,textos,tom) => textos.length ? '<details class="upgrade-real-validation" data-tone="' + tom + '"><summary>' + h(rotulo) + ' <span>' + new Set(textos).size + '</span></summary><ul>' + [...new Set(textos)].map(texto => '<li>' + h(texto) + '</li>').join("") + '</ul></details>' : '';
    previa.innerHTML = '<dl class="upgrade-real-totals"><div><dt>Novas peças</dt><dd>' + valorHtml("novas-pecas",precoConhecido ? valorMonetario(gasto) : "Parcial: " + valorMonetario(gasto),gasto)
      + '</dd></div><div data-tone="' + (limite != null && gasto > limite ? 'error' : 'info') + '"><dt>Budget restante</dt><dd>' + valorHtml("saldo",limite != null && precoConhecido ? valorMonetario(limite - gasto) : "Não definido",limite != null && precoConhecido ? limite - gasto : null)
      + '</dd></div></dl>'
      + (linhas + linhasRam || '<div class="upgrade-real-empty"><strong>Sua prévia aparece aqui</strong><p>Selecione peças para conferir o antes e depois. A build só muda quando você aplicar as trocas.</p></div>')
      + '<details class="upgrade-real-cost-details"><summary>Comparar o total da build<span class="upgrade-real-chevron" aria-hidden="true"></span></summary><dl><div><dt>Total cadastrado antes</dt><dd>' + h(moeda(antes.preco))
      + '</dd></div><div><dt>Total cadastrado da build na prévia</dt><dd>' + valorHtml("total",moeda(depois.preco),depois.preco)
      + '</dd></div><div><dt>Diferença no total</dt><dd>' + valorHtml("diferenca",(delta > 0 ? "+" : delta < 0 ? "−" : "") + valorMonetario(Math.abs(delta)),delta)
      + '</dd></div></dl><p class="planning-help">Quantidades são consideradas nos totais. Peças próprias ou sem cotação deixam o valor parcial. Economia não significa ganho de desempenho.</p></details>'
      + verificacoes("Conflitos encontrados",depois.erros,"error") + verificacoes("Pontos de atenção",avisos,"warning")
      + verificacoes("O que ainda precisa ser confirmado",resumo.grupos.map(grupo => grupo.titulo + ": " + grupo.mensagens.join(" ")),"warning")
      + verificacoes("Dicas e conferências",resumo.dicas,"info")
      + (!depois.erros.length && !avisos.length ? '<p class="planning-help">Sem conflitos nas regras disponíveis. Dados ausentes não confirmam compatibilidade.</p>' : '');
    let motivo = build.travada ? MOTIVO_TRAVA : aplicando ? "Aguarde a aplicação das alterações." : !selecoes() ? "Adicione pelo menos uma candidata à prévia." : "";
    if (!motivo) { try { simular(trocas); } catch (erro) { motivo = erro.message; } }
    aplicar.disabled = Boolean(motivo);
    if (motivo) aplicar.dataset.disabledReason = motivo; else delete aplicar.dataset.disabledReason;
    motivoAplicar.textContent = motivo || "Confira as diferenças antes de aplicar as trocas.";
    const quantidade = selecoes();
    atualizarValor(dialogo.querySelector("#upgrade-real-count"),quantidade,quantidade);
    dialogo.querySelector("#upgrade-real-category-count").textContent = categorias.size + (categorias.size === 1 ? " selecionada" : " selecionadas");
    dialogo.querySelector("#upgrade-real-selection-label").textContent = quantidade ? quantidade + (quantidade === 1 ? " seleção na prévia" : " seleções na prévia") : "Nenhuma alteração selecionada";
    dialogo.querySelector("#upgrade-real-selection-total").textContent = quantidade ? valorMonetario(gasto) + " em novas peças" : "Escolha uma peça para começar";
    aplicar.textContent = quantidade ? "Aplicar " + quantidade + (quantidade === 1 ? " alteração" : " alterações") : "Aplicar alterações";
    aplicar.setAttribute("aria-label",aplicar.textContent + " na build");
    transicionarValores(previa,valoresAnteriores);
  }

  function renderizar() {
    const foco = document.activeElement;
    const focoNaPrevia = previa.contains(foco);
    const restaurar = resultados.contains(foco) || focoNaPrevia;
    const idFoco = foco?.dataset?.upgradePick, categoriaFoco = foco?.dataset?.upgradeCategory;
    const removerFoco = foco?.dataset?.upgradeRemove;
    const quantidadeRamFoco = foco?.dataset?.upgradeRamQuantity, passoRamFoco = foco?.dataset?.step;
    const modoDiscoFoco = foco?.dataset?.upgradeDiskMode;
    const quantidadeDiscoFoco = foco?.dataset?.upgradeDiskQuantity;
    const grupoFoco = foco?.closest("[data-upgrade-group]")?.dataset.upgradeGroup;
    renderizarResultados();
    filtrarSugestoes();
    renderizarPrevia();
    dialogo.querySelectorAll("button,input,select").forEach(controle => {
      if (controle === aplicar) return;
      controle.disabled = aplicando || Boolean(controle.dataset.upgradeDiskLimit) || (build.travada && controle !== fechar && controle.dataset.upgradeAction !== "cancelar");
      if (controle.disabled) controle.dataset.disabledReason = aplicando ? "Aguarde a aplicação das alterações." : build.travada ? MOTIVO_TRAVA : controle.dataset.upgradeDiskLimit;
      else delete controle.dataset.disabledReason;
    });
    if (restaurar && dialogo.open) {
      const controles = [...dialogo.querySelectorAll("button")];
      const proximoFoco = (foco?.id === 'upgrade-ram-mode' && dialogo.querySelector('#upgrade-ram-mode'))
        || (modoDiscoFoco && dialogo.querySelector('[data-upgrade-disk-mode="' + modoDiscoFoco + '"]'))
        || controles.find(controle=>quantidadeDiscoFoco&&controle.dataset.upgradeDiskQuantity===quantidadeDiscoFoco&&controle.dataset.step===passoRamFoco)
        || controles.find(controle => quantidadeRamFoco && controle.dataset.upgradeRamQuantity === quantidadeRamFoco && controle.dataset.step === passoRamFoco)
        || controles.find(controle => idFoco && controle.dataset.upgradePick === idFoco && controle.dataset.upgradeCategory === categoriaFoco)
        || controles.find(controle => removerFoco && controle.dataset.upgradeRemove === removerFoco)
        || (grupoFoco && resultados.querySelector('[data-upgrade-group="' + grupoFoco + '"] > summary'))
        || (focoNaPrevia ? dialogo.querySelector(".upgrade-real-preview-scroll") : dialogo.querySelector(".upgrade-real-browser-scroll"));
      proximoFoco.focus({preventScroll:true});
    }
    iniciarDetalhesAnimados(dialogo); iniciarIcones(dialogo); programarViewport();
  }

  campoBudget.addEventListener("input",() => {
    if (aplicando) return;
    renderizar();
    campoBudget.setAttribute("aria-invalid",String(budget() == null));
    informar(budget() == null ? MOTIVO_BUDGET : "Budget atualizado para " + valorMonetario(budget()) + ". O total das trocas será validado junto.",budget() == null ? "error" : "info",{urgente:false,atraso:700});
  });
  campoBusca.addEventListener("input",() => {
    if (aplicando) return;
    filtrarSugestoes({abrirGrupos:true});
    anunciarStatus(statusBusca.textContent,{atraso:350});
    programarViewport();
  });
  dialogo.addEventListener("change",evento => {
    // O orçamento já atualiza no input. Refazer o DOM no blur descartava o clique no dropdown seguinte.
    if (aplicando || evento.target === campoBudget) return;
    const caixa = evento.target;
    if (caixa.name === "upgrade-real-category") {
      if (caixa.checked) categorias.add(caixa.value);
      else { categorias.delete(caixa.value); trocas.delete(caixa.value); gruposAbertos.delete(caixa.value); quantidadesDiscos.set(caixa.value,1); if (caixa.value === 'memoria_ram') memorias.clear(); }
      informar("Categorias atualizadas. Desmarcar uma categoria descarta a troca dela.");
    } else if (caixa.id === 'upgrade-ram-mode') {
      modoRam = caixa.value; memorias.clear();
      informar('Modo de RAM atualizado. Selecione novamente as memórias; as demais alterações foram preservadas.');
    } else if (caixa.dataset.upgradeDiskMode && modosDiscos.has(caixa.dataset.upgradeDiskMode)) {
      const categoria = caixa.dataset.upgradeDiskMode;
      modosDiscos.set(categoria,caixa.value); trocas.delete(categoria);quantidadesDiscos.set(categoria,1);
      informar('Modo de armazenamento atualizado. Selecione novamente o disco; as demais alterações foram preservadas.');
    } else return;
    renderizar();
  });
  dialogo.addEventListener("click",async evento => {
    const botao = evento.target.closest("button");
    if (!botao || botao.disabled || aplicando || aplicada || !dialogo.open) return;
    if (botao.dataset.upgradeTab) { mostrarAba(botao.dataset.upgradeTab,{focar:true}); return; }
    if (botao.dataset.upgradeAction === "cancelar") { dialogo.close("cancelar"); return; }
    try {
      if (build.travada) throw new Error(MOTIVO_TRAVA);
      if (botao.dataset.upgradePick) {
        const categoria = botao.dataset.upgradeCategory;
        if (!categorias.has(categoria)) throw new Error("Selecione a categoria antes de escolher uma candidata.");
        const propostas = new Map(trocas);
        const rams = new Map(memorias);
        if (categoria === 'memoria_ram') rams.set(botao.dataset.upgradePick,rams.get(botao.dataset.upgradePick) || 1);
        else propostas.set(categoria,botao.dataset.upgradePick);
        simular(propostas,undefined,rams,{exigirBudget:false});
        memorias = rams;
        trocas = propostas;
        renderizar();
        const grupo = resultados.querySelector('[data-upgrade-group="' + categoria + '"]');
        if (grupo) {
          gruposAbertos.delete(categoria);
          definirDetalheAberto(grupo,false);
          const resumo = grupo.querySelector(":scope > summary");
          resumo.focus({preventScroll:true});
          resumo.scrollIntoView({block:"nearest",inline:"nearest",behavior:"instant"});
        }
        informar("Peça adicionada à prévia. Revise as trocas antes de aplicar.");
      } else if (botao.dataset.upgradeDiskQuantity) {
        const categoria=botao.dataset.upgradeDiskQuantity,anterior=quantidadeTroca(categoria),quantidade=anterior+Number(botao.dataset.step);
        if (!modosDiscos.has(categoria)||modoTroca(categoria)!=="adicionar"||quantidade<1||quantidade>64) throw new Error('A quantidade mínima é uma unidade; use remover para cancelar a seleção.');
        quantidadesDiscos.set(categoria,quantidade);
        try {simular(trocas,undefined,memorias,{exigirBudget:false});}
        catch(erro){quantidadesDiscos.set(categoria,anterior);throw erro;}
        renderizar();informar('Quantidade de novas unidades atualizada. Os discos atuais continuam na build.');
      } else if (botao.dataset.upgradeRamQuantity || botao.dataset.upgradeRamRemove) {
        const id = botao.dataset.upgradeRamQuantity || botao.dataset.upgradeRamRemove;
        const rams = new Map(memorias), quantidade = (rams.get(id) || 0) + Number(botao.dataset.step || 0);
        if (botao.dataset.upgradeRamRemove || quantidade < 1) rams.delete(id);
        else rams.set(id,quantidade);
        if (Number(botao.dataset.step) > 0) simular(trocas,undefined,rams,{exigirBudget:false});
        memorias = rams;
        renderizar(); informar('Quantidade de RAM atualizada na prévia. A build ainda não foi alterada.');
      } else if (botao.dataset.upgradeRemove) {
        trocas.delete(botao.dataset.upgradeRemove);
        quantidadesDiscos.set(botao.dataset.upgradeRemove,1);
        renderizar();
        informar("Troca removida da prévia.");
      } else if (botao.dataset.upgradeAction === "aplicar") {
        if (!selecoes()) throw new Error("Adicione pelo menos uma candidata à prévia.");
        if (JSON.stringify(build.componentes) !== JSON.stringify(original.componentes))
          throw new Error("Os componentes da build mudaram enquanto o diálogo estava aberto. Cancele e abra as melhorias novamente para revisar a base atual.");
        const confirmada = simular(trocas,build);
        if (confirmada.avaliacao.preco !== totalExibido)
          throw new Error("O total mudou desde a última prévia. Confira os valores atualizados antes de aplicar novamente.");
        aplicando = true;
        renderizar();
        informar("Aplicando alterações confirmadas…");
        await aoAplicar(confirmada.build);
        aplicada = true;
        dialogo.close("aplicar");
      }
    } catch (erro) {
      aplicando = false;
      renderizar();
      informar("Não foi possível aplicar esta combinação: " + (erro?.message || "Tente novamente."),"error");
    }
  });
  dialogo.addEventListener("cancel",evento => {
    evento.preventDefault();
    if (!aplicando) dialogo.close("cancelar");
  });
  dialogo.addEventListener("click",evento => { if (aplicando && evento.target === dialogo) evento.stopImmediatePropagation(); },true);
  dialogo.addEventListener("close",() => {
    trocas.clear(); gruposAbertos.clear(); memorias.clear(); observarViewport?.disconnect(); cancelAnimationFrame(frameViewport);
    compacta.removeEventListener("change",ajustarCompacta); window.removeEventListener("resize",programarViewport);
    window.visualViewport?.removeEventListener("resize",programarViewport); window.visualViewport?.removeEventListener("scroll",programarViewport);
  },{once:true});
  renderizar();
  titulo.focus({preventScroll:true});
  return dialogo;
}
