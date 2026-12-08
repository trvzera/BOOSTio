const tipos = {
  "placa-mae":"placa_mae", "placa-video":"placa_video", memoria:"memoria_ram",
  cooler:"air_cooler", "water-cooler":"water_cooler", fans:"fan", headset:"fone",
};
export const categoriaPecaPropria=tipo=>tipos[tipo]||tipo;
export function reconhecerPecaPropria(catalogo,tipo,nome) {
  const normalizar=v=>String(v||"").trim().replace(/\s+/g," ").toLocaleLowerCase("pt-BR");
  const valor=normalizar(nome),categoria=categoriaPecaPropria(tipo);
  if(!valor)return {estado:"vazio",peca:null};
  const exatas=catalogo.filter(p=>p.categoria===categoria&&[p.modelo,[p.fabricante,p.modelo].filter(Boolean).join(" ")].some(n=>normalizar(n)===valor));
  return {estado:exatas.length===1?"encontrada":exatas.length>1?"ambigua":"nao_encontrada",peca:exatas.length===1?exatas[0]:null};
}

export function pecasPropriasFormulario(respostas) {
  const modelos = {};
  for (const tipo of respostas.pecas || []) {
    const modelo = respostas.pecasDetalhes?.[tipo]?.trim();
    if (tipo !== "nenhuma" && modelo) modelos[categoriaPecaPropria(tipo)] = modelo;
  }
  if (respostas.perifericos === "alguns-perifericos") {
    for (const tipo of respostas.perifericosProprios || []) {
      modelos[categoriaPecaPropria(tipo)] = respostas.pecasDetalhes?.[tipo]?.trim() || "Modelo não informado";
    }
  }
  return modelos;
}
