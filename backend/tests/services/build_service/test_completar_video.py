from services.build_service.completar_video_service import CompletarVideoService


def catalogo():
    return {
        'processador': [{'id': 1, 'preco': 600, 'fabricante': 'AMD', 'soquete': 'AM4', 'videointegrado': False},
                        {'id': 2, 'preco': 700, 'fabricante': 'AMD', 'soquete': 'AM4', 'videointegrado': True},
                        {'id': 3, 'preco': 650, 'fabricante': 'AMD', 'soquete': 'AM5', 'videointegrado': True},
                        {'id': 4, 'preco': 620, 'fabricante': 'Intel', 'soquete': 'AM4', 'videointegrado': True}],
        'placa_video': [{'id': 10, 'preco': 900}, {'id': 11, 'preco': 500}, {'id': 12, 'preco': 100, 'esgotado': True}],
    }


def build():
    return {'componentes': [{'tipo': 'processador', 'id': 1, 'quantidade': 1}]}


def itens(resultado):
    return {i['tipo']: i['id'] for i in resultado['componentes']}


def test_prefere_processador_com_video_do_mesmo_soquete_e_marca():
    assert itens(CompletarVideoService().executar(build(), catalogo(), {}, lambda c: c)) == {'processador': 2}


def test_sem_processador_valido_inclui_a_placa_mais_barata_disponivel():
    def exige_placa(candidata):
        if 'placa_video' not in itens(candidata):
            raise ValueError('placa_video dedicada')
        return candidata
    assert itens(CompletarVideoService().executar(build(), catalogo(), {}, exige_placa)) == {'processador': 1, 'placa_video': 11}


def test_nao_mexe_com_placa_propria_ou_ja_presente():
    servico = CompletarVideoService()
    assert servico.executar(build(), catalogo(), {'placa_video': 'minha'}, lambda c: c) is None
    com_placa = {'componentes': [*build()['componentes'], {'tipo': 'placa_video', 'id': 10, 'quantidade': 1}]}
    assert servico.executar(com_placa, catalogo(), {}, lambda c: c) is None


def test_sem_opcao_valida_devolve_none():
    def recusa(candidata):
        raise ValueError('incompatível')
    assert CompletarVideoService().executar(build(), catalogo(), {}, recusa) is None


def test_so_completa_quando_o_erro_e_de_video(mocker):
    from services.build_service.gerar_candidata_service import completar_video
    servico = mocker.patch('services.build_service.gerar_candidata_service.CompletarVideoService.executar')
    assert completar_video(build(), {'proprias': {}}, catalogo(), ValueError('orçamento estourado')) is None
    servico.assert_not_called()
