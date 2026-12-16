## Novidades da 2.1.0

- **Quero ver revisado**:
  - a ficha abria outro filme. A causa: na comparação com a Biblioteca, títulos escritos só em outro alfabeto (chinês, russo, árabe...) viravam um texto vazio, e todo filme com título assim "batia" com qualquer outro do mesmo ano (Live Your Strength abria Hinterland, Come and See abria Phenomena). Isso fazia 84 filmes aparecerem como "Já tenho" sem ter. Agora só conta como "Já tenho" quando o código do TMDB é o mesmo;
  - o filme certo vem do próprio Letterboxd: o app lê a página de cada filme (pelo link do export) e pega o código do TMDB que o Letterboxd mostra, em vez de adivinhar pelo título. Quando a página não informa, o filme é achado por título e ano e ganha o selo **Conferir**. Suas correções manuais continuam valendo por cima;
  - a ficha usa o mesmo pôster e o mesmo título do cartão, e os dois seguem o idioma de títulos e de pôsteres das Configurações (antes a ficha vinha com título e pôster em português). Para os filmes que você já tem, o cartão mostra o título e o pôster da Biblioteca;
  - uma resposta atrasada do TMDB não cai mais na ficha de outro filme.
- **Temas**: a bolinha do botão de tema e as amostras na lista de temas têm 1, 2 ou 3 faixas, nas proporções de cada tema: The Swan preto e verde, The Black Lodge branco, preto e bordô, Mosfilm vermelho (80%) e amarelo, Noir preto, cinza e branco.
- **The Swan**: a caixa dos números parece um terminal antigo, com letras de pixel em verde fósforo, linhas de varredura e cursor de bloco piscando. Ao errar, o relógio mostra 108:00 parado por um instante e as plaquinhas giram mais rápido.

Depois de instalar, abra o Quero ver uma vez: o app confere todos os filmes pela página do Letterboxd em segundo plano (leva alguns minutos).

Versões anteriores: veja o [histórico completo](https://github.com/pedroadr99/central-de-cinema/blob/main/CHANGELOG.md).

## Windows 10 ou 11

1. Em **Assets**, logo abaixo, baixe o arquivo `Instalar-Kinoglaz` e abra.
2. Se o Windows avisar "O Windows protegeu o computador", clique em **Mais informações** > **Executar assim mesmo**. O aviso aparece porque o instalador não tem assinatura digital paga.
3. Siga o instalador. Quem já usa o app pode instalar por cima: as configurações, as chaves e o modelo continuam lá.

## Mac com Apple Silicon (M1 ou mais novo, macOS 14 ou mais novo)

1. Em **Assets**, baixe o arquivo que termina em `Mac.dmg`, abra e arraste o Kinoglaz para **Aplicativos**.
2. Abra o app e feche o aviso do macOS, sem mover o app para o Lixo.
3. Vá em **Ajustes do Sistema > Privacidade e Segurança**, desça até Segurança e clique em **Abrir Mesmo Assim**. Só na primeira vez de cada versão.

Na primeira abertura, o assistente de configuração guia o resto. O modelo de transcrição (cerca de 1,5 GB, ou 2,7 GB com placa NVIDIA) é baixado na primeira transcrição.
