# Preço Certo — demonstração de portfólio
Aplicativo PWA de listas, orçamento e comparação entre prateleira e caixa; somente dados fictícios. Não usa servidor de contas nem sincronização.

## Leitura de produtos e preços
- No Modo Mercado (V7+), use **Escanear código** para ler EAN/UPC (GTIN validado) em tempo real com a câmera traseira ou por uma imagem. Confirme antes de preencher. Produtos conhecidos são pesquisados nas listas e no histórico local; novos produtos exigem nome.
- **Ler preço da etiqueta** fotografa o valor unitário e processa a imagem localmente. Se vários valores forem encontrados, escolha o correto e confirme. Preço em centavos não é inferido de números sem separador. A foto não é armazenada no aplicativo.
- No Modo Mercado, os leitores atualizam prateleira/carrinho após confirmação; na finalização, o leitor preenche o valor do caixa antes de registrar a compra.
- Se câmera, foco ou OCR falhar, use outra foto ou digitação. A leitura pode confundir caracteres, etiquetas promocionais ou preços por kg; confira sempre.
- Após o cache offline da versão terminar, todos os recursos (aprox. 7,2 MB, incluindo OCR) ficam disponíveis localmente sem CDN. Permissões de câmera dependem do navegador e HTTPS.

## Dependências
ZXing Browser 0.1.5 / Library 0.21.3; Tesseract.js 6.0.1 / core 6.1.2; modelo eng best_int da distribuição @tesseract.js-data/eng 1.0.0. Arquivos distribuídos localmente; consulte LICENCAS-LEITOR.txt.

## Testes
24 verificações automatizadas de validação, reconhecimento de formatos de texto, catálogo histórico, aritmética, dados legados e lista de cache.
Em Chromium, imagens sintéticas de EAN-13 (7891234567895) e etiqueta (R$12,99) foram realmente decodificadas, com confirmação manual. Etiqueta com dois preços (R$12,99 e R$10,49) exigiu escolha; histórico calculou diferença de -R$2,50 e preservou compra já existente. Não substitui testes em câmera física, iluminação real e Android/iOS.

## Comparador histórico (v3)
Na aba Comparar, escolha Mercados, Dias ou períodos ou Compras específicas. O gasto efetivamente registrado e a cesta equivalente são exibidos separadamente. A economia usa a menor quantidade disponível nos dois grupos e o preço médio ponderado pago no caixa. Produtos equivalentes exigem mesmo código ou nome normalizado (se ambos não tiverem código) e mesma unidade. Não há conversão de unidades, equivalência por marca/tamanho inferida ou sugestão de preço futuro. Nenhum dado é alterado ou enviado.

## V4 — Guia rápido e navegação
Na primeira abertura da V4 (inclusive para quem já usava o PreçoCerto), após aceitar os termos e carregar os registros com sucesso, um guia opcional explica cinco funções: a lista e o orçamento, os preços de mercado, o leitor de código/etiqueta, o fechamento no caixa e o histórico/comparador. Passe pelas etapas com **Próximo** ou **Voltar**, encerre com **Concluir**, ou selecione **Pular guia**. Toque em **Guia rápido**, no cabeçalho, para rever quando quiser. O guia mostra as seções sem alterar os registros, sem abrir a câmera e sem registrar compras. Uma preferência local registra que já foi visto; cada navegador mantém seu próprio aceite, guia e dados.
As quatro abas numeradas aparecem antes dos controles de orçamento/lista/mercado. Em Histórico e Comparar, esses controles ficam recolhidos para deixar a leitura mais simples.

## Executar o ZIP / publicar
1. Extraia todo o ZIP, preservando arquivos e diretórios.
2. Abra o terminal na pasta que contém `index.html`. Execute `python -m http.server 8080`, ou use Live Server no VS Code. Abra http://localhost:8080 em Chrome/Edge atuais. Não clique diretamente no HTML (os módulos e o PWA exigem servidor HTTP/HTTPS).
3. Para instalação no celular, publique todos os arquivos da aplicação no mesmo endereço HTTPS. Ao atualizar a demo existente, mantenha **o mesmo endereço** e **não apague os dados do navegador**. O ZIP não contém registros pessoais; faça backup exportando na aba Histórico antes de mudar de endereço/aparelho.
4. Os arquivos OCR/câmera estão incluídos; o primeiro cache precisa terminar antes de usar offline. O uso de câmera depende de permissão e disponibilidade do dispositivo.
5. Os arquivos `tests/` no ZIP comprovam os testes de regressão e da máquina de estados do guia (Node.js 22+). Rode, na pasta extraída, `node --test tests/*.mjs` com fuso horário America/Sao_Paulo para o teste de datas.

40 verificações automatizadas aprovadas nesta versão (24 de regressão de leitura/dados/cache, 9 de comparação, 7 do guia e integração estática). O Chromium local desta sessão não estava disponível; o teste de renderização e interação na página publicada e o teste físico no Android são etapas separadas.

## V5 — Leitura de etiquetas mais rápida
Abra o leitor de preço, aproxime a câmera e coloque todos os dígitos de um único preço dentro da faixa dourada. A leitura processa somente essa região; para uma foto já existente, escolha ler a faixa ou a foto inteira. O leitor local é preparado ao abrir o diálogo, reutilizado entre leituras e liberado após 90 segundos sem uso. A imagem é redimensionada e tem contraste ajustado. Uma segunda tentativa automática usa outra configuração de reconhecimento quando faltam centavos. Um preço sugerido preenche o campo, mas precisa de confirmação explícita; preços múltiplos precisam de seleção manual. Não adivinha centavos quando o separador não foi reconhecido. Nenhuma foto é enviada ou armazenada; o modelo OCR pode ficar no cache local. Se falhar, digite manualmente.

## V5.2 — Aceite individual
Os dois documentos permanecem acessíveis; o botão de continuar só é liberado quando ambas as caixas forem marcadas. O aceite antigo é renovado uma única vez, preservando histórico, listas e orçamento. Recusar mantém o acesso bloqueado sem apagar registros.

## V6 — Etiqueta completa e modo offline
No Modo Mercado (V7+), toque em **Ler etiqueta completa**. Enquadre a etiqueta inteira, ou selecione uma foto JPG/PNG (a leitura começa automaticamente). O leitor recorta destaques amarelos quando encontra uma região adequada e tenta corrigir pequenas inclinações. Distingue o preço da embalagem do preço de referência por kg/litro, interpreta peso/volume e valida EAN/UPC antes de sugerir o código. Para um pacote de 5 kg comprado por unidade, mantenha quantidade 1 e unidade un. Tenha atenção a etiquetas promocionais, diferentes embalagens, múltiplos preços e códigos inválidos. Confira e edite os campos sugeridos antes de adicionar o produto; não há gravação automática. **Testar etiqueta fictícia** executa o reconhecimento de uma imagem gerada no próprio aparelho (e não devolve valores pré-programados).
Abra uma vez com internet estável e aguarde **Offline pronto**. O PWA guarda a página, modelo OCR e dependências no aparelho; após preparar, abrir e ler etiquetas não requer internet (sujeito à retenção do cache pelo navegador). O OCR permanece em memória por dois minutos entre leituras. O primeiro carregamento do motor ainda depende do hardware e pode demorar; a interface permite cancelar e digitar manualmente.

## V6.1 — Comparação por supermercado e tela mais livre
O resultado mostra os nomes reais dos mercados (ou datas e identificação de compras), a economia na cesta equivalente e cartões individuais com preço pago por unidade e total para a mesma quantidade. O menor preço é sinalizado em verde e por texto, com economia em reais e percentual; empate fica neutro. Totais históricos de cestas diferentes ficam em seção expansível. O botão Excluir usa as mesmas cores do botão Editar. Cabeçalho não acompanha a rolagem e Tema fica disponível apenas na Lista inicial. Leitor de etiquetas V6, cache offline, histórico e consentimento permanecem.

V6.1.1: a página inicial passa a ser armazenada com identificador de versão no cache para evitar que uma página antiga permaneça após atualização.

## V7.1 — Lista por setores e compras flexíveis (25/12/2026)
- Lista de casa sem obrigar preço: nome, quantidade (inclusive decimal), unidade/pacote, kg ou litro; setores padrão expansíveis e recolhíveis, criação de setores personalizados e ocultação de setores vazios. Exemplo fictício com oito produtos fornecidos para validar o fluxo.
- Modo Mercado trabalha com a mesma lista. Marque somente os produtos no carrinho; preços e fotos são opcionais. Edite/inclua/exclua itens sem finalizar. A leitura offline de etiquetas completas, preços e códigos continua disponível.
- Finalize com nome do mercado, data/hora e preços conhecidos; preços em branco são desconhecidos, não R$0. Total parcial é sinalizado. Somente itens marcados são registrados; pendências continuam na lista. O histórico registra a lista planejada na finalização e pode originar uma nova lista sem preços. Excluir a lista não apaga compras já registradas.
- Comparação usa valores confirmados; itens sem valor não são apresentados como gratuitos. CSV deixa valores desconhecidos em branco. Dados, aceite, chave de armazenamento e identidade de instalação preservados. Backup é local; a restauração explícita substitui os dados. Fotos analisadas localmente e não salvas.
- Testes: 41 testes Node e 24 verificações de regressão. O teste no aparelho físico segue a cargo do usuário.

V7.1: nome exclusivo para o exemplo de oito produtos, confirmação adicional de etiqueta com nome diferente e aviso de preço provisório no formulário ao escanear.

## V7.2 — Lista compacta e quantidade no mercado (31/12/2026)

Base: V7.1 já existente, preservando as chaves de armazenamento local e consentimento, IndexedDB, listas, setores personalizados, histórico, comparador, exportação, leitor de etiquetas e código de barras.

- **Em casa:** somente setor e produto são necessários. "Mais opções" abre/recolhe quantidade, unidade e preço unitário previsto. O preço previsto é separado do preço observado no mercado. Sem quantidade ou unidade preenchida, o mercado começa com 1 unidade/pacote como valor operacional ajustável; a lista não exibe essa quantidade como se tivesse sido informada. Mesmo itens antigos mantêm seus valores; seus detalhes ficam dentro do menu de cada produto.
- **Setores:** somente setores que contêm produtos aparecem na lista; todos os setores continuam selecionáveis, inclusive personalizados. Criar setor não o torna visível até inserir um produto; remover o último item oculta o setor sem excluir sua configuração.
- **No mercado:** setas ▲ e ▼ ajustam a quantidade em 1 unidade/pacote ou 0,1 kg/L (100 g/ml); também há campo digitável com até três casas decimais. O mínimo é positivo. Subtotal e total do carrinho são recalculados de imediato; alterar a unidade pode limpar os preços incompatíveis, após confirmação.
- O leitor de etiqueta permanece visível. Código de barras e conferência de valores da nota fiscal ficam em “Mais opções do mercado”, recolhidas por padrão. Conferência de nota fiscal reutiliza a tela manual de conferência de valores no caixa; esta versão **não** implementa importação, foto/OCR ou consulta automática de NF-e.
- Cabeçalho compacto, menu expansível, lista ativa compacta, demonstração e gerenciamento de listas recolhidos. Guia rápido atualizado. Cache do service worker alterado para V7.2 sem mudar a chave de dados.
- A versão não foi publicada no GitHub. A validação visual em navegador real e Android físico da V7.2 está pendente; o navegador disponível não abriu o servidor local. Os testes em Node incluem execução do entrypoint de interface com DOM simulado; não são homologação visual ou da câmera.

Para validar localmente: extraia todos os arquivos, abra o terminal na pasta e execute `python -m http.server 8765`; entre em `http://localhost:8765/` no Chrome. O acesso local não contém automaticamente os dados já guardados em outro domínio. Antes de substituir a versão hospedada, exporte o backup pela aba Histórico. 

## V7.3 — conferência, histórico e recuperação (31/12/2026)
Atualização incremental da V7.2, sem substituir os dados ou exigir novo cadastro. O número V2.1 do prompt é a revisão da especificação, não uma regressão de versão.
- Em **Histórico**, pesquisar por produto, mercado, lista ou setor, combinar com intervalo de datas, estabelecimento e situação da conferência. Os totais e CSV correspondem aos resultados filtrados; backup inclui todos os registros.
- Na finalização e no histórico, separar divergências **a maior** e **a menor**, sem compensar uma pela outra. Ex.: dois itens com diferenças de +R$ 2 e −R$ 2 não viram “tudo certo”: exibem R$ 2 a maior e R$ 2 a menor. Preço desconhecido fica **não conferido**, não equivale a zero. Subtotais arredondados em centavos inteiros.
- Cada compra possui relatório para imprimir/salvar PDF pelo diálogo nativo do navegador e gerar CSV. Não é documento fiscal e não prova restituição; conferência de valores da nota continua manual. 
- **Backup e recuperação**: exportação integral JSON envelope versionado, data e SHA-256 do conteúdo (integridade, não autenticação ou criptografia). Backups antigos compatíveis são aceitos após validação e aviso. Revisão mostra contagens antes de substituir; dados inválidos, duplicidades e totais históricos divergentes são rejeitados. Cópia local anterior permanece disponível para recuperar, inclusive antes da primeira atualização V7.3 quando houver espaço. Se a cópia automática não couber, a restauração não substitui dados. Guarde arquivos fora do navegador.
- Dados e OCR permanecem locais. A cópia anterior usa armazenamento do navegador, não impede perda por exclusão total no navegador. Não há nuvem/sincronização familiar, OCR de NF-e, emissão fiscal nem recuperação automática de dinheiro. Leituras reais da câmera e impressão PDF física dependem do navegador/aparelho.
- O service worker usa cache V7.3 e inclui os módulos novos. Atualizações não removem os dados e aceites. O fluxo compacto V7.2, setores ativos, preços/quantidades opcionais em casa, setas no mercado e opções avançadas recolhidas permanecem.

## V7.4 — edição compacta no mercado (02/01/2027)

- Cada produto inicia recolhido, pode ser aberto/recolhido individualmente com +/−. Nome e seleção ficam visíveis; os valores, setas e leitor reaparecem ao expandir.
- Preço unitário aceita vírgula ou ponto, mostra duas casas decimais e começa em 0,00 (sem registrar preço enquanto não editado). Ao começar a escrever no início, substitui o preço anterior. Ex.: 2 → 2,00; 2,2 → 2,20; 2,29 → 2,29. Selecione e apague para remover o preço.
- Totais, estado do carrinho, valores previstos e histórico continuam locais. A atualização do cache não limpa dados.

## V7.5 — quantidade compacta (02/01/2027)

- No mercado, o controle de quantidade agora é horizontal: − [quantidade] +. Continua digitável e aceita frações. Os botões mantêm a mesma lógica de incremento/decremento por unidade, kg e litro.
- As duas colunas priorizam o preço unitário; em telas muito estreitas, os campos empilham para evitar cortes. Os controles individuais de expansão, a máscara monetária V7.4, a câmera, os totais e os dados locais são preservados.
- Cache V7.5 e instruções do guia rápido atualizados.

## V7.6 — centavos automáticos (02/01/2027)
- No campo de preço unitário do mercado, digite apenas os números. Exemplo: 9 → 0,09; 92 → 0,92; 922 → 9,22; 9223 → 92,23. A vírgula permanece antes dos dois últimos dígitos. O total é atualizado a cada dígito.
- Ao editar um preço existente, o primeiro dígito inicia um novo valor; tocar sem digitar não altera o registro. Backspace remove o último dígito; selecionar tudo e apagar volta a sem preço. Colar valor já formatado, como 6,29, conserva esse valor.
- O controle de quantidade compacto e o recolhimento individual da V7.5 continuam; nenhum dado existente é apagado. A máscara se aplica ao preço unitário no mercado, não à previsão em casa ou conferência no caixa.

## V0.1 — versão pública (02/01/2027)

Nome público escolhido pelo responsável: V0.1. É a continuação da revisão técnica V7.6, com todas as melhorias já realizadas (centavos automáticos, controles compactos e histórico). Não é retorno ao código antigo. A identificação única de cache V0.1-r1 evita reutilização da página anterior; as chaves dos dados, os aceites e os backups permanecem compatíveis.
