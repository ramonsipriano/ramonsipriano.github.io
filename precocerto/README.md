# Preço Certo — demonstração de portfólio
Aplicativo PWA de listas, orçamento e comparação entre prateleira e caixa; somente dados fictícios. Não usa servidor de contas nem sincronização.

## Leitura de produtos e preços
- Na Lista, use **Escanear código** para ler EAN/UPC (GTIN validado) em tempo real com a câmera traseira ou por uma imagem. Confirme antes de preencher. Produtos conhecidos são pesquisados nas listas e no histórico local; novos produtos exigem nome.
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
