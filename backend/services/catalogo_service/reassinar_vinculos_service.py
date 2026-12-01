from repositories.identificadores_peca_repository import atualizar_vinculo
from utils.codigos_peca import codigo_interno
from utils.identidade_peca import assinatura_peca


def reassinar_vinculos(peca, vinculos, antiga, numero, campos_preenchidos=()):
    nova = assinatura_peca(peca)
    if nova == antiga and not campos_preenchidos:
        return
    for tabela, registro in vinculos:
        if registro['assinatura_peca'] != antiga:
            continue
        valores = {'assinatura_peca': nova}
        for campo in ('especificacoes', 'especificacoes_revisadas'):
            specs = registro.get(campo)
            if isinstance(specs,dict) and any(k in specs and specs[k] is None for k in campos_preenchidos):
                specs = {k:v for k,v in specs.items() if not (k in campos_preenchidos and v is None)}
                valores[campo] = specs
            if isinstance(specs, dict) and codigo_interno(numero) and specs.get('part_number') == numero:
                specs = {k:v for k,v in specs.items() if k != 'part_number'}
                valores[campo] = {**specs, 'referencia_interna': numero}
        atualizar_vinculo(tabela, registro['id'], valores)
