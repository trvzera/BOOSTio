import re

from . import db
from . import Peca
from .benchmark import BenchmarkMixin

# Modelos que não têm vídeo integrado, mesmo quando a importação marcou o contrário.
SEM_VIDEO_INTEGRADO = re.compile(
    r"sem v[ií]deo|\bi[3579][- ]?\d{4,5}k?f\b|\bultra [3579] \d{3}k?f\b|\bryzen [3579] \d{4}f\b|\bryzen 5 5500\b",
    re.IGNORECASE)


class Processador(BenchmarkMixin, Peca):
    __tablename__ = "processador"
    BENCHMARK_CAMPO = "benchmark_multi_core"
    BENCHMARK_TESTE = "PassMark CPU Mark / Single Thread"

    soquete = db.Column(db.String(100), nullable=True)
    nucleo = db.Column(db.Integer(), nullable=False)
    thread = db.Column(db.Integer(), nullable=True)
    clockbase = db.Column(db.Numeric(), nullable=False)
    clockmax = db.Column(db.Numeric(), nullable=True)
    videointegrado = db.Column(db.Boolean(), default=False)
    modelo_videointegrado = db.Column(db.String(100))
    cooler = db.Column(db.Boolean(), default=False)
    modelo_cooler = db.Column(db.String(100))
    benchmark_multi_core = db.Column(db.Numeric(14, 2), nullable=True)
    benchmark_single_thread = db.Column(db.Numeric(14, 2), nullable=True)

    def to_catalogo(self):
        dados = super().to_catalogo()
        if SEM_VIDEO_INTEGRADO.search(self.modelo or ""):
            dados.update(videointegrado=False, modelo_videointegrado=None)
        return dados
