from types import SimpleNamespace

from sqlalchemy.exc import SQLAlchemyError
from models import db, Oferta, IdentidadeFabricante
from models.modelos_pecas import MODELOS_PECAS
from repositories.identificadores_peca_repository import listar_vinculos
from utils.codigos_peca import codigo_interno
from utils.identidade_peca import assinatura_peca
from .reassinar_vinculos_service import reassinar_vinculos


def separar_identificadores(peca, *, simular=True, ids_ambiguos=None):
    try:
        db.session.refresh(peca, with_for_update=True)
        antiga = assinatura_peca(peca)
        numero = peca.part_number
        referencia = peca.referencia_interna
        vinculos = listar_vinculos(peca)
        if codigo_interno(numero):
            if referencia and referencia != numero:
                raise ValueError('Referências internas divergentes; revisar antes de separar')
            peca.referencia_interna = numero
            peca.part_number = None
        for tabela, registro in vinculos:
            if tabela.name != 'identidade_fabricante' or registro['assinatura_peca'] != antiga:
                continue
            specs = registro['especificacoes']
            anterior = SimpleNamespace(**{c.name: getattr(peca, c.name) for c in peca.__table__.columns})
            anterior.part_number = numero
            if (not codigo_interno(registro['mpn']) and IdentidadeFabricante.conferem(anterior, specs)
                    and (not numero or codigo_interno(numero))):
                peca.part_number = registro['mpn']
        reassinar_vinculos(peca, vinculos, antiga, numero)
        revisao = None
        try:
            oferta = Oferta.registrar_identidade_kabum(peca, simular=simular, ids_ambiguos=ids_ambiguos)
        except ValueError as erro:
            oferta = 'revisao'
            revisao = str(erro)
        mudou = numero != peca.part_number or referencia != peca.referencia_interna
        resultado = dict(peca=f'{peca.__tablename__}:{peca.id}', alterada=mudou,
            part_number=peca.part_number, referencia_interna=peca.referencia_interna,
            oferta=oferta, revisao=revisao)
        if simular:
            db.session.rollback()
        else:
            db.session.commit()
        return resultado
    except Exception:
        db.session.rollback()
        raise


class SepararIdentificadoresService:
    def executar(self, *, simular=True, limite_lote=100):
        if type(limite_lote) is not int or not 1 <= limite_lote <= 500:
            raise ValueError('Lote deve ter entre 1 e 500 peças')
        resumo = dict(simulacao=simular, examinadas=0, alteradas=0, inalteradas=0,
                      ofertas_criadas=0, revisao=0, falhas=0, detalhes=[])
        ambiguos = Oferta.identidades_kabum_ambiguas()
        for modelo in MODELOS_PECAS:
            depois = 0
            while True:
                lote = modelo.lote_para_identificadores(depois, limite_lote)
                if not lote:
                    break
                for peca in lote:
                    depois = peca.id
                    try:
                        r = separar_identificadores(peca, simular=simular, ids_ambiguos=ambiguos)
                        resumo['examinadas'] += 1
                        resumo['alteradas' if r['alterada'] else 'inalteradas'] += 1
                        resumo['ofertas_criadas'] += r['oferta'] == 'criada'
                        resumo['revisao'] += r['oferta'] == 'revisao'
                        resumo['detalhes'].append(r)
                    except (ValueError, SQLAlchemyError):
                        resumo['falhas'] += 1
                        raise ValueError('Separação interrompida; confira esquema e referências antes de repetir') from None
        return resumo
