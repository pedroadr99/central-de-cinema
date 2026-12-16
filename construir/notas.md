## Novidades da 2.0.0

A 2.0 fecha a fase 1: o app foi revisado aba por aba, com textos e tutoriais reescritos, a aba Entrada incorporada ao Organizar e a subaba Quero ver completa.

- **Quero ver**:
  - clicar em qualquer filme abre a ficha (pôster, sinopse, diretor, país), com **Ver no Letterboxd**, **Minha atividade no Letterboxd** (todas as suas reviews e registros do filme; precisa importar o export de novo uma vez) e os botões de busca;
  - **Corrigir correspondência** com o TMDB, como na Biblioteca. A correção fica guardada e vale nas próximas importações;
  - o casamento automático com o TMDB ficou mais rigoroso (título parecido e ano a no máximo 1 de distância) e é refeito uma vez: filmes de título curto como Days, River ou Phoenix não caem mais em outro filme;
  - lista suspensa no lugar dos botões de listas, filtros **Tenho / Não tenho** e **Vi / Não vi**, cartões alinhados e bitsearch e RuTracker do mesmo tamanho, lado a lado.
- **Aba Entrada incorporada**: o que está na pasta Entrada, os arquivos antigos de Downloads e os últimos movimentos (com Devolver para Downloads) agora ficam num bloco do **Organizar**. Ligar e desligar a vigia foi para **Configurações**.
- **Organizar**: "Arquivos novos - Filmes e Legendas" e botão **Abrir a pasta Entrada** no topo.
- **Configurações**: índice no topo para ir direto a cada seção, e a nova seção Vigia da pasta Downloads.
- **Biblioteca**: "Filmes com pendência" no lugar de "Filmes que precisam de você"; as subabas ficam abaixo dos botões do topo.
- **Listas suspensas** com o visual do app em todas as abas e temas (inclusive a sugestão de idioma em Legendar e Sincronizar).
- **Configuração inicial**: um **?** explica cada programa; qBittorrent e Plex deixam de ser opcionais; links para criar as contas e chaves do TMDB, OpenSubtitles e Azure; orientação para quem nunca organizou uma biblioteca; a pasta de legendas virou "Legendas de trabalho", com a explicação; o país nacional e o passo do Plex (como ver na TV) foram reescritos.
- **Tutoriais**: revisados em todas as abas. Os balões ficam presos ao elemento certo (antes alguns apareciam soltos no canto) e todos têm a mesma borda; o caminho da biblioteca e a estrutura de pastas aparecem como estão no seu app; Sincronizar e Baixar vídeo explicam melhor cada opção; Legendar tem texto próprio no Mac (chip da Apple); sem exemplos de filmes soviéticos.
- **Baixar vídeo**: as legendas baixadas seguem os seus idiomas aceitos (antes eram sempre português e inglês).
- **Temas**: no Giallo o sangue escorre pela borda entre o menu e o conteúdo, sem cobrir nada; no Technicolor saíram as faixas de cor acima do logo.
- **Instalador**: fecha o Kinoglaz sozinho e espera os arquivos ficarem livres antes de instalar por cima (corrige o erro "msvcp140.dll, acesso negado" ao instalar com o app aberto).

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
