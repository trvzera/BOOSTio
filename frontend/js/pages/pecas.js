import "../header.js";
import "../auth/auth.js";
import { carregarCatalogo, categoriaCatalogo, moeda, htmlSeguro as h, nomePeca, imagemPeca, fichaTecnica } from "../build/catalogo.js";
import { abrirBuild, guardarRascunho, motivoSelecao, itensCategoria, categoriasMultiplas } from "../build/estado.js";
import { selecionarPecaCompativel } from "../build/compatibilidade.js";
import { filtrarPecasCatalogo, motivosCatalogoHtml } from "../build/catalogo-filtros.js";
import { avisar, mostrarFalha } from "../build/interface.js";
import { iconeAnimado, iniciarIcones } from "../components/ui.js";
import { navegarPara } from "../components/page-loading.js";
import { salvarAlteracaoLocal } from "../build/autosalvar.js";
import { carregarCatalogoConta, carregarBuildConta, salvarBuildConta } from "../build/conta.js";
import { ajudaCategorias } from "../build/uso-formulario.js";

document.addEventListener("DOMContentLoaded", async () => {
  const main = document.querySelector("#catalog-main");
  try {
    const parametros = new URLSearchParams(location.search);
    const categoria = categoriaCatalogo(parametros.get("categoria") || "processador");
    if (!categoria) throw new Error("Categoria não encontrada.");
    const conta = parametros.get("build")?.startsWith("s-");
    const catalogo = conta ? await carregarCatalogoConta() : await carregarCatalogo();
    let build = conta ? await carregarBuildConta(parametros.get("build")) : abrirBuild(new URLSearchParams({ id: parametros.get("build") || "" }));
    if (!conta) guardarRascunho(build);
    let pagina = 1;
    const tamanhoPagina = 12;
    const temPecas = Object.keys(build.componentes).length > 0;
    const produtos = catalogo.filter((p) => (categoria.tipos || [categoria.id]).includes(p.categoria));
    main.innerHTML = '<header class="builder-heading"><div><a class="builder-back font-1-xs" data-page-back data-back-destination href="./configuracao-build.html?' + new URLSearchParams({[conta ? "build_id" : "id"]:build.id}) + '" aria-label="Voltar à build">' + iconeAnimado("arrow","back") + '<span data-back-label>Voltar à build</span></a><h1 class="font-1-xl">' + categoria.nome +
      '</h1><p class="font-2-s">' + h(ajudaCategorias[categoria.id]||"Compare os modelos e selecione a peça para seu computador.") + '</p></div><span class="builder-demo font-1-xs">' + (conta ? "Catálogo da conta" : "Catálogo demonstrativo") + '</span></header>' +
      '<div class="catalog-toolbar glass-card"><label class="catalog-search font-1-xs">Buscar peça<input class="input-text" id="component-search" type="search" placeholder="Marca, modelo ou código"></label>' +
      '<label class="font-1-xs"><span id="brand-filter-label">Marca</span><select id="brand-filter" class="input-text" aria-labelledby="brand-filter-label"><option value="">Todas</option>' + [...new Set(produtos.map((p) => p.fabricante).filter(Boolean))].sort((a,b) => a.localeCompare(b,"pt-BR")).map((marca) => '<option>' + h(marca) + '</option>').join("") + '</select></label>' +
      '<label class="font-1-xs"><span id="component-sort-label">Ordenar</span><select id="component-sort" class="input-text" aria-labelledby="component-sort-label"><option value="preco-asc">Menor preço</option><option value="preco-desc">Maior preço</option><option value="nome">Nome</option></select></label>' +
      '<button type="button" id="reset-catalog-filters" class="btn-ghost catalog-reset" aria-label="Limpar filtros">Limpar filtros</button>' +
      '</div><p class="catalog-context">' + (temPecas ? 'Mostrando peças sem problemas identificados com as que você já escolheu. Quando faltam informações, ainda é preciso conferir.' : 'Escolha a primeira peça. Vamos conferir as próximas opções com base no que você selecionar.') + '</p>' +
      '<p id="catalog-count" class="font-2-xs summary-note" role="status"></p><section id="catalog-results" class="catalog-grid" aria-label="Peças da categoria"></section><div id="catalog-exclusions"></div><nav class="catalog-pagination" aria-label="Páginas do catálogo"><button type="button" id="previous-products" class="btn-ghost" aria-label="Página anterior do catálogo">Anterior</button><span id="catalog-page" class="font-2-xs"></span><button type="button" id="next-products" class="btn-ghost" aria-label="Próxima página do catálogo">Próxima</button></nav>';
    const campoBusca = main.querySelector("#component-search");
    const marca = main.querySelector("#brand-filter"), ordem = main.querySelector("#component-sort");
    let filtrados = [];
    function renderizar() {
      const consulta = filtrarPecasCatalogo(build,produtos,catalogo,{busca:campoBusca.value,marca:marca.value});
      filtrados = consulta.incluidas;
      filtrados.sort((a,b) => ordem.value === "nome" ? nomePeca(a).localeCompare(nomePeca(b))
        : ordem.value === "preco-desc" ? b.preco-a.preco : a.preco-b.preco);
      const paginas = Math.max(1, Math.ceil(filtrados.length / tamanhoPagina));
      pagina = Math.min(pagina, paginas);
      main.querySelector("#catalog-count").textContent = filtrados.length + (conta ? " opções encontradas · preços cadastrados no banco." : " opções encontradas · preços demonstrativos, sem atualização em tempo real.");
      main.querySelector("#catalog-results").innerHTML = filtrados.slice((pagina-1)*tamanhoPagina, pagina*tamanhoPagina).map((peca) => {
        const detalhes = "./peca.html?" + new URLSearchParams({ id: peca.id, build: build.id });
        const selecionada = itensCategoria(build,peca.categoria).some(r => r.id === peca.id);
        const motivo = motivoSelecao(build,peca,catalogo);
        const destaques = peca.categoria === "placa_mae"
          ? [["Slots de RAM",peca.quantidade_slots_ram],["Slots M.2",peca.quantidade_slots_m2],["Portas SATA",peca.quantidade_portas_sata]].filter(([,valor]) => valor != null)
          : peca.categoria === "gabinete" ? [["Fans inclusas",peca.fans_inclusos ?? "Não informado"],["Posições de fans (total)",peca.quantidade_max_fans ?? "Não informado"],["Diâmetros (mm)",peca.tamanhos_fan_suportados_mm?.join(" / ") || "Não informado"]]
          : fichaTecnica(peca).slice(3,6);
        return '<article class="product-card glass-card"><a class="product-visual" href="' + detalhes + '" aria-label="Ver detalhes de ' + h(nomePeca(peca)) + '">' + imagemPeca(peca) +
          '</a><div class="product-card-body"><span class="component-category font-1-xs">' + h(peca.fabricante) + '</span><h2 class="font-1-m-b"><a href="' + detalhes + '" aria-label="Ver detalhes de ' + h(nomePeca(peca)) + '">' + h(peca.modelo) +
          '</a></h2><ul class="product-highlights">' + destaques.map(([rotulo,valor]) => '<li class="font-2-xs">' + h(rotulo) + ': ' + h(valor) + '</li>').join("") +
          '</ul><strong class="product-price font-1-l">' + moeda(peca.preco) + '</strong><div class="product-actions"><a class="btn-ghost" href="' + detalhes +
          '" aria-label="Detalhes de ' + h(nomePeca(peca)) + '">Detalhes</a><button type="button" class="btn-primary" data-add="' + peca.id + '" aria-label="' + (selecionada && categoriasMultiplas.has(peca.categoria) ? "Adicionar mais" : "Adicionar") + ' ' + h(nomePeca(peca)) + ' à build" ' + (motivo ? 'disabled data-disabled-reason="' + h(motivo) + '"' : "") + '>' +
          iconeAnimado("plus") + (selecionada && categoriasMultiplas.has(peca.categoria) ? "Adicionar mais" : "Adicionar") + '</button></div></div></article>';
      }).join("") || '<div class="catalog-empty glass-card"><p class="font-2-s">' + (build.travada ? 'Build trancada: destranque-a antes de escolher componentes.' : !produtos.length ? 'Ainda não há peças cadastradas nesta categoria. Nenhum produto ou preço será presumido.' : !consulta.consideradas ? 'Nenhum modelo corresponde à busca e à marca selecionadas. Ajuste os filtros.' : 'As peças encontradas não podem ser adicionadas à configuração atual. Veja os motivos abaixo.') + '</p></div>';
      main.querySelector("#catalog-exclusions").innerHTML = motivosCatalogoHtml(consulta.excluidas,{aberto:!filtrados.length});
      iniciarIcones(main);
      main.querySelector("#catalog-page").textContent = pagina + " / " + paginas;
      main.querySelector("#previous-products").disabled = pagina <= 1;
      main.querySelector("#next-products").disabled = pagina >= paginas;
    }
    [campoBusca, marca, ordem].forEach((campo) => campo.addEventListener(campo === campoBusca ? "input" : "change", () => { pagina=1; renderizar(); }));
    main.querySelector("#reset-catalog-filters").onclick = () => {
      campoBusca.value = "";
      marca.value = "";
      ordem.value = "preco-asc";
      pagina = 1;
      renderizar();
      campoBusca.focus({preventScroll:true});
    };
    main.querySelector("#previous-products").onclick = () => { pagina--; renderizar(); };
    main.querySelector("#next-products").onclick = () => { pagina++; renderizar(); };
    main.querySelector("#catalog-results").addEventListener("click", async (event) => {
      const botao = event.target.closest("[data-add]");
      if (!botao || botao.disabled) return;
      try {
        build = selecionarPecaCompativel(build, catalogo.find((p) => p.id === botao.dataset.add), catalogo);
        if (conta) await salvarBuildConta(build);
        else {
          const salvo = salvarAlteracaoLocal(build,catalogo);
          if (!salvo.salvo) { avisar(salvo.motivo); return; }
        }
        navegarPara("./configuracao-build.html?" + new URLSearchParams({[conta ? "build_id" : "id"]:build.id}));
      } catch (erro) { avisar(erro.message); }
    });
    renderizar();
  } catch (erro) { mostrarFalha(main, erro); }
});
