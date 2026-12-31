# motorista360

Versão de demonstração pública e local, somente com dados fictícios.

V4: comparador de gasolina e etanol no menu Combustíveis. Preços por litro e consumos reais opcionais; sem consumos, hipótese explícita de rendimento relativo de 70%. Exibe economia percentual, preço de equilíbrio e, com consumos, custo por km e economia em reais. Simulação não altera registros.

## V5: guia rápido

- Guia de cinco balões exibido uma única vez após aceitar os termos (também para navegadores que tinham aceitado a versão anterior e ainda não viram o guia).
- Ensinamentos: cadastro e custos do veículo, jornada, financeiro, calculadora de corridas e comparação de gasolina/etanol. O guia não cria registros, altera custos, nem inicia/encerra jornadas.
- Próximo, Voltar, Pular e Concluir; em qualquer tela o botão **Guia rápido** permite rever desde o primeiro passo, mantendo a tela e os campos em edição. Escape fecha o guia como Pular.
- Funciona também em modo offline depois de o cache ser preparado. O aceite, banco local, identidade do PWA e backups continuam com os formatos anteriores.

## Como abrir no computador

1. Extraia todos os arquivos juntos em uma pasta. Não abra `index.html` diretamente.
2. No Windows com Python 3 instalado, execute `INICIAR.cmd` e acesse http://127.0.0.1:8000/. No VS Code, também é possível usar Live Server. Para XAMPP, copie a pasta completa para `htdocs` e abra pelo endereço local do Apache.
3. Deixe o servidor aberto enquanto estiver usando. No celular, abra pelo endereço HTTPS de publicação: https://ramonsipriano.github.io/motorista360/.
4. Para atualização de uma instalação anterior, faça backup primeiro. Abra com internet, clique em Atualizar aplicativo quando oferecido e não apague os dados. Ao mudar de endereço/origem, restaure o backup no novo endereço.

## Testes

`npm test` (Node 22+) executa os 58 testes automatizados, sem instalar pacotes. Inclui cálculos, backup, navegação offline simulada, cache, controlador do guia, sequência, retorno, pular, reapertura, teclado Escape e aceite.

`browser_test.py` é um roteiro opcional de integração via Playwright Chromium em viewport móvel (requer navegador instalado e servidor HTTP local). O arquivo `test-results.txt` contém o resultado dos testes automatizados desta entrega. O Chromium não estava disponível no ambiente de compilação V5, portanto o roteiro de navegador local e o aparelho Android físico não foram homologados antes da publicação.

Demonstração para uso exclusivamente com dados fictícios; não há conta, armazenamento remoto, sincronização nem suporte profissional.

## V5.1 — Layout responsivo
Margens laterais fluidas no desktop, alinhamento entre cabeçalho, aviso e área útil, menu lateral com espaçamento uniforme, distância entre botões de ação, indicadores e campos de backup. Mantém o menu recolhível, os dados locais, o guia e as funções anteriores.

## V6
Jornada, sem veículos: atalho direto de cadastro e retorno à Jornada após salvar. Início: indicadores e atalhos configuráveis, persistidos no navegador. Registros de plataforma têm espaçamento entre nome e ação. Abastecimentos: nome de posto opcional; ranking semanal (segunda a domingo, fuso do aparelho) separado por combustível, menor **preço histórico registrado** por posto e empates. Dados anteriores sem posto permanecem e são excluídos do ranking.
FIPE: consulta opcional por marca/modelo/ano via [FIPE API/Parallelum](https://fipe.api.br/docs/comece-aqui), serviço independente. A FIPE oficial não oferece API. Consulta de placa Alpha tem limite reduzido de 5/mês sem token conforme documentação consultada em 25/12/2026. V6.1: no GitHub Pages oficial e no ZIP executado em localhost, o usuário pode consultar a própria placa após autorização específica, sem armazenar a placa ou resposta bruta. Resultado é sugestão: escolha e confira versão/valor. Offline ou limite atingido: cadastro manual. Não requer chave nem assinatura. O provedor pode registrar consultas.

## V6.2 — Semáforo de ofertas (teste gratuito)
A consulta por placa tornou-se a primeira opção visível do cadastro, com consulta por marca/modelo/ano como alternativa. Limite experimental do fornecedor e consentimento continuam.
No menu Calculadora, o semáforo informa receita por km, hora, minuto, custo econômico estimado, lucro e tempo/distância totais (incluindo busca e adicionais). Critérios editáveis: configure limites aceitável e bom; acrescente/remova até 20 regras com nome, indicador e limites. Vermelho se algum limite aceitável não é cumprido, amarelo se todos são aceitáveis mas algum não atinge a meta boa, verde se todos atingem a meta. Os exemplos são fictícios e não representam garantia de ganhos. Não aceita ou recusa automaticamente.
A entrada manual e o leitor de **texto copiado** de cartão Uber funcionam no navegador. O extrator exige dois trechos e um valor principal, aceita ponto/vírgula e ignora bônus já incluídos. Não armazena texto, nomes ou endereços. Nenhuma imagem recebida é distribuída. A leitura real de outras telas exige um app Android nativo com permissões explícitas e homologação; não está implementada no PWA. 99/Urbano Norte aguardam amostras. Nesta etapa não há publicidade, assinatura ou pagamento.
73 testes automatizados, incluindo três conjuntos numéricos de ofertas Uber, limites verdes/amarelos/vermelhos, custos adicionais e rejeição de formatos ambíguos.

## V6.3 — Relatórios gerenciais e planejamento (31/12/2026)

- A tela **Relatórios** agora oferece atalhos Hoje, Esta semana, Este mês, Este ano e Todo o histórico, além de intervalo personalizado e filtro por veículo. A data usada é o encerramento da jornada no fuso local do navegador; semanas são de segunda a domingo. Jornadas abertas não entram nos totais.
- Os resultados identificam receita gerada, recebimento, custo econômico, caixa registrado antes/depois da retirada pessoal, km totais/profissionais/remunerados/não remunerados, horas e custo/resultado por km. Eficiência e taxas são calculadas sobre os totais, não pela média simples das jornadas.
- Exibe tendência por dia, semana, mês ou ano somente quando há registros e compara com o período imediatamente anterior de mesma duração quando as duas datas estão preenchidas. Exibe metas cadastradas como comparação manual do recorte.
- Relatório detalhado, CSV com metodologia, JSON do mesmo recorte e impressão/Salvar PDF pelo navegador, com assinatura manual. O CSV é compatível com importação no Excel (não é arquivo XLSX). Faltando dados, não inventa números nem exporta relatório vazio.
- A área Planejamento acrescenta simuladores de percentual ideal de combustível, reserva sugerida e caixa simplificado. Nenhum deles cria lançamento, transferência ou movimentação. R$238 e limite de 25% → mínimo R$952; R$750 recebido e reserva de 20% → R$150; caixa simplificado R$750 − R$383 → R$367.
- Mantém o aceite versão 3.0, banco IndexedDB, identificadores e dados de V6.2. Novo Cache V6.3 inclui todos os módulos. Mudanças históricas de parâmetros não recalculam fechamentos já registrados.
- 89 testes automatizados (Node, fuso America/Sao_Paulo), incluindo os 73 de V6.2 e 16 novos cenários de relatório, exportação, projeções e preservação de backup. Validação física em Android, instalação e desconexão em navegador real ainda devem ser confirmadas. Não há autenticação remota, envio para Finanças360, API Android, exportação XLSX nativa ou sincronização com Google. Integrações aguardam homologação e autorização.
