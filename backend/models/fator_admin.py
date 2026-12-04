import hashlib
import hmac

from . import db


class FatorAdmin(db.Model):
    __tablename__ = "fator_admin"
    usuario_id = db.Column(db.Integer, db.ForeignKey("usuario.id"), primary_key=True)
    segredo_cifrado = db.Column(db.LargeBinary, nullable=False)
    sessao_hash = db.Column(db.String(64), nullable=True)
    ultimo_intervalo = db.Column(db.BigInteger, nullable=False)

    @staticmethod
    def hash_sessao(token):
        return hashlib.sha256(token.encode("ascii")).hexdigest()

    @classmethod
    def buscar_por_usuario(cls, usuario_id):
        return db.session.get(cls, usuario_id)

    @classmethod
    def cadastrar(cls, usuario_id, segredo_cifrado, intervalo):
        db.session.merge(cls(usuario_id=usuario_id, segredo_cifrado=segredo_cifrado,
                             ultimo_intervalo=intervalo, sessao_hash=None))

    @classmethod
    def registrar_uso(cls, usuario_id, intervalo, segredo_cifrado, token):
        return cls.query.filter(
            cls.usuario_id == usuario_id,
            cls.ultimo_intervalo < intervalo,
            cls.segredo_cifrado == segredo_cifrado,
        ).update({cls.ultimo_intervalo: intervalo, cls.sessao_hash: cls.hash_sessao(token)}, synchronize_session=False)

    @classmethod
    def encerrar_sessao(cls, usuario_id, token):
        cls.query.filter_by(usuario_id=usuario_id, sessao_hash=cls.hash_sessao(token)).update(
            {cls.sessao_hash: None}, synchronize_session=False)

    @classmethod
    def sessao_valida(cls, usuario_id, token):
        if not isinstance(token, str) or len(token) != 64 or not token.isascii():
            return False
        fator = db.session.get(cls, usuario_id)
        return bool(fator and fator.sessao_hash and hmac.compare_digest(fator.sessao_hash, cls.hash_sessao(token)))
