import { opcoesUso } from "./uso-formulario.js";

export const perguntas = [
  {
    chave: "objetivo",
    etapa: "Objetivo",
    tag: "Etapa 01",
    titulo: "Para que você vai usar o computador?",
    descricao:
      "Escolha o uso principal para direcionar a montagem ao que você mais precisa.",
    opcoes: opcoesUso,
  },
  {
    chave: "orcamento",
    etapa: "Orçamento",
    tag: "Etapa 02",
    titulo: "Quanto você pode gastar no computador?",
    descricao:
      "Escolha uma das faixas ou digite seu limite total. Se incluir periféricos, a reserva deles sai desse mesmo valor.",
  },
  {
    chave: "pecas",
    etapa: "Suas peças",
    tag: "Etapa 03",
    titulo: "O que você já possui?",
    descricao:
      "Marque as peças que já tem e informe os modelos. Começando do zero? Escolha “Ainda não tenho peças”.",
    multipla: true,
    opcoes: [
      ["nenhuma", "Ainda não tenho peças"],
      ["processador", "Processador", "Executa os programas e as tarefas."],
      ["placa-mae", "Placa-mãe", "Conecta e organiza as peças do computador."],
      [
        "placa-video",
        "Placa de vídeo",
        "Gera as imagens de jogos e programas.",
      ],
      ["memoria", "Memória RAM", "Mantém os programas abertos em uso."],
      ["ssd", "SSD", "Guarda arquivos e abre programas com rapidez."],
      ["hd", "HD", "Guarda seus arquivos e programas."],
      ["fonte", "Fonte", "Fornece energia às peças."],
      ["gabinete", "Gabinete", "A caixa onde as peças ficam instaladas."],
      [
        "cooler",
        "Air cooler",
        "Resfria o processador com um dissipador e uma ventoinha.",
      ],
      [
        "water-cooler",
        "Water cooler",
        "Resfria o processador com líquido e um radiador.",
      ],
      ["fans", "Ventoinhas (fans)", "Fazem o ar circular dentro do gabinete."],
    ],
  },
  {
    chave: "perifericos",
    etapa: "Periféricos",
    tag: "Etapa 04",
    titulo: "Quer incluir periféricos na montagem?",
    descricao:
      "Além da caixa do computador, você pode precisar de monitor, teclado, mouse e fone. Informe o que já possui e quanto reservar para o que faltar.",
    opcoes: [
      [
        "sem-perifericos",
        "Não incluir periféricos novos",
        "Vou montar apenas o computador.",
      ],
      [
        "todos-perifericos",
        "Preciso de todos",
        "Incluir monitor, teclado, mouse e headset.",
      ],
      [
        "alguns-perifericos",
        "Já possuo alguns ou todos",
        "Informe o que vai reaproveitar; incluímos somente o que faltar.",
      ],
    ],
  },
  {
    chave: "rede",
    etapa: "Conexão",
    tag: "Etapa 05",
    titulo: "Como seu PC vai se conectar à internet?",
    descricao:
      "Escolha Wi-Fi, cabo de internet ou os dois. Depois, diga se quer incluir os acessórios na montagem.",
    opcoes: [],
  },
  {
    chave: "aparencia",
    etapa: "Aparência",
    tag: "Etapa 06",
    titulo: "Como você prefere o visual do computador?",
    descricao: "Escolha a cor, o tamanho e o estilo do gabinete. Podemos adaptar o visual ao seu orçamento e ao espaço que as peças precisam.",
    opcoes: [],
  },
  {
    chave: "preferencias",
    etapa: "Preferências",
    tag: "Etapa 07",
    titulo: "O que você quer priorizar na montagem?",
    descricao:
      "Escolha entre desempenho e custo-benefício. Se tiver uma marca de processador em mente, indique Intel ou AMD.",
    opcoes: [],
  },
];

export const exemplosPecas = {
  processador: "Ex.: AMD Ryzen 5 5600",
  "placa-mae": "Ex.: ASUS TUF Gaming B550M-Plus",
  "placa-video": "Ex.: GeForce RTX 4060 8 GB",
  memoria: "Ex.: Kingston Fury 16 GB DDR4 3200 MHz",
  ssd: "Ex.: Kingston NV2 1 TB NVMe",
  hd: "Ex.: Seagate Barracuda 2 TB",
  fonte: "Ex.: Corsair CV650 650 W",
  gabinete: "Ex.: Montech Air 100",
  cooler: "Ex.: DeepCool AK400",
  "water-cooler": "Ex.: Corsair H100i",
  fans: "Ex.: Kit 3 fans Rise Mode 120 mm",
  monitor: "Ex.: LG UltraGear 24GN60R-B",
  teclado: "Ex.: Redragon Kumara K552",
  mouse: "Ex.: Logitech G203",
  headset: "Ex.: HyperX Cloud II",
  webcam: "Ex.: Logitech C920",
  microfone: "Ex.: HyperX SoloCast",
};
