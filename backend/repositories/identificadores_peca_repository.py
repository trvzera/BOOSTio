from sqlalchemy import MetaData, Table, inspect, select, update
from flask import g
from models import db


def listar_vinculos(peca):
    resultado = []
    conexao = db.session.connection()
    if not hasattr(g, '_tabelas_identificadores'):
        g._tabelas_identificadores = [Table(nome, MetaData(), autoload_with=conexao)
            for nome in ('identidade_fabricante', 'vinculo_mercado_livre') if inspect(conexao).has_table(nome)]
    for tabela in g._tabelas_identificadores:
        registro = db.session.execute(select(tabela).where(
            tabela.c.tabela_peca == peca.__tablename__, tabela.c.peca_id == peca.id)).mappings().first()
        if registro:
            resultado.append((tabela, registro))
    return resultado


def atualizar_vinculo(tabela, vinculo_id, valores):
    db.session.execute(update(tabela).where(tabela.c.id == vinculo_id).values(**valores))
