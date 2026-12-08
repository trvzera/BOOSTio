from copy import deepcopy

from utils.sockets import normalizar_socket


class CompletarVideoService:
    """Quando a IA deixa a build sem vídeo, troca o processador ou inclui uma placa de vídeo."""

    MAX_PROCESSADORES = 15
    MAX_PLACAS = 30

    def executar(self, build, catalogo, proprias, validar):
        """Devolve a build validada ou None quando não há como completar."""
        if "placa_video" in proprias or any(i["tipo"] == "placa_video" for i in build["componentes"]):
            return None
        for candidata in [*self._com_video_integrado(build, catalogo, proprias),
                          *self._com_placa_de_video(build, catalogo)]:
            try:
                return validar(candidata)
            except ValueError:
                continue
        return None

    def _com_video_integrado(self, build, catalogo, proprias):
        item = next((i for i in build["componentes"] if i["tipo"] == "processador"), None)
        pecas = catalogo.get("processador", [])
        atual = next((p for p in pecas if item and p["id"] == item["id"]), None)
        if "processador" in proprias or atual is None:
            return
        socket = normalizar_socket(atual.get("soquete"))
        opcoes = [p for p in pecas if p.get("videointegrado") is True and p.get("esgotado") is not True
                  and p.get("fabricante") == atual.get("fabricante") and normalizar_socket(p.get("soquete")) == socket]
        for peca in sorted(opcoes, key=lambda p: abs(p["preco"] - atual["preco"]))[:self.MAX_PROCESSADORES]:
            candidata = deepcopy(build)
            next(i for i in candidata["componentes"] if i["tipo"] == "processador")["id"] = peca["id"]
            yield candidata

    def _com_placa_de_video(self, build, catalogo):
        opcoes = [p for p in catalogo.get("placa_video", []) if p.get("esgotado") is not True]
        for peca in sorted(opcoes, key=lambda p: p["preco"])[:self.MAX_PLACAS]:
            candidata = deepcopy(build)
            candidata["componentes"].append({"tipo": "placa_video", "id": peca["id"], "quantidade": 1})
            yield candidata
