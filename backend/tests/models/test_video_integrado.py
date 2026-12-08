import pytest

from models.processador import SEM_VIDEO_INTEGRADO


@pytest.mark.parametrize('modelo', [
    'Core i3-10100f 3.6ghz', 'Core I5 14400f 14ª Geração', 'Core i7-14700KF', 'Core Ultra 5 225f, 3.3 Ghz',
    'Ryzen 5 5500 3.6ghz Cache 16mb Am4 Sem Vídeo', 'Ryzen 5 8400f, 4.2ghz', 'Ryzen 7 5700 Sem video'])
def test_modelos_sem_video_integrado(modelo):
    assert SEM_VIDEO_INTEGRADO.search(modelo)


@pytest.mark.parametrize('modelo', [
    'Ryzen 5 5500GT', 'Ryzen 5 5600GT', 'Ryzen 5 5600G', 'Core i5-14600K', 'Core i9-14900K', 'Core i3 6100',
    'Ryzen 9 9950X3D', 'A8-9600', 'Core Ultra 7 265K'])
def test_modelos_com_video_integrado_continuam_como_estao(modelo):
    assert not SEM_VIDEO_INTEGRADO.search(modelo)
