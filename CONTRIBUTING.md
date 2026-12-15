# Como contribuir

## Mensagens de commit

O GitHub mostra, ao lado de cada arquivo, a mensagem do último commit que o alterou. Por isso cada commit deve descrever a mudança de forma curta, clara e no padrão abaixo, inspirado no [Conventional Commits](https://www.conventionalcommits.org/pt-br/v1.0.0/).

```
tipo(área): resumo no infinitivo, sem ponto final

Corpo opcional, explicando o porquê da mudança e o que muda para quem usa.
```

- **Resumo** de até 72 caracteres, em português, começando com letra minúscula e com verbo no infinitivo ("adicionar", "corrigir", "remover").
- **Um assunto por commit.** Mudanças sem relação entre si vão em commits separados.
- **Sem commits vazios** para repetir uma montagem: use o botão **Run workflow** na aba Actions.

### Tipos

| Tipo | Quando usar |
| --- | --- |
| `feat` | Recurso novo ou mudança de comportamento visível |
| `fix` | Correção de erro |
| `style` | Visual, temas e layout, sem mudança de comportamento |
| `refactor` | Reorganização do código sem mudança visível |
| `build` | Instalador, PyInstaller e dependências |
| `ci` | GitHub Actions e Codemagic |
| `docs` | README, CHANGELOG e outros textos |
| `test` | Testes automáticos |
| `chore` | Manutenção geral |
| `release` | Publicação de uma versão (só `VERSAO`, `CHANGELOG.md` e `construir/notas.md`) |

### Áreas

`biblioteca`, `entrada`, `organizar`, `legendas`, `traducao`, `sincronia`, `transcricao`, `download`, `ferramentas`, `temas`, `ingrid`, `vigia`, `instalador`, `windows`, `mac`.

### Exemplos

```
feat(vigia): manter a vigia da Entrada ativa com o app fechado
fix(mac): usar os certificados do certifi nos downloads
style(temas): refazer as cores do Technicolor
ci(mac): tentar a montagem a cada 3 horas enquanto faltar o .dmg
release: 1.3.7
```

## Publicar uma versão

1. Faça os commits das mudanças, cada um com seu tipo.
2. Num commit `release: X.Y.Z`, altere `VERSAO`, acrescente a versão no topo do `CHANGELOG.md` e substitua as novidades em `construir/notas.md` pelas da versão nova.
3. Envie para a branch `main`. O GitHub Actions monta, testa e publica os instaladores na página Releases.

A numeração segue o [Versionamento Semântico](https://semver.org/lang/pt-BR/): o último número sobe em correções, o do meio em recursos novos e o primeiro em mudanças que quebram compatibilidade.
