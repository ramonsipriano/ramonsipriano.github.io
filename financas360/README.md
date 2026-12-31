# Finanças360 V1.3.0 — demonstração
PWA local-first de controle financeiro pessoal, apenas com dados fictícios.
- Receitas e despesas; reserva virtual de 20% ajustável; planejamento 50/30/20; dívidas e metas.
- Importa OFX/CSV/PDF digital e CSV do Motorista360 com revisão e conciliação local.
- Aceite separado de termos e privacidade, recusa e retirada; backup protegido; sem autenticação ou sincronização financeira.
- Teste: em Receitas, registre um recebimento fictício de R$ 1.000,00; partindo de zero, saldo livre R$ 800,00 e reserva virtual R$ 200,00.
- O aplicativo não movimenta dinheiro. Não use extratos reais nesta demo.
- Dados permanecem no navegador sem criptografia do banco local. O PIN é bloqueio de interface. Backups podem ser criptografados. Código de demonstração e ativos locais; PDF.js licença Apache-2.0.

## V1.2.0 — início simplificado
- Um guia opcional de cinco etapas após aceite/desbloqueio: contas, receitas, despesas, poupança e planejamento. Botões Próximo, Voltar, Pular e Concluir; veja novamente em Guia rápido (ou ?).
- Painel Minhas finanças com cinco ações iniciais; todos os módulos anteriores continuam no menu, agrupados, e os indicadores adicionais estão em uma seção recolhível.
- Nenhuma alteração nos formatos de backup, na identidade de instalação, nos termos de serviço ou nos registros financeiros.

## V1.3.0 — revisão mensal e histórico
- Em Planejamento, selecione o mês: contabilização efetiva, saldos registrados, reserva virtual e pendências pelo vencimento (não confundidas com renda).
- Comparação de receitas, despesas, reserva, saldo livre, dívidas pagas e categorias; percentual indisponível quando a base é zero.
- Fechamento local do mês vencido com confirmação, observação, fotografia versionada e reabertura. Correções posteriores são sinalizadas; histórico anterior fica intacto. A fotografia não congela o livro, nem movimenta dinheiro. Patrimônio mostrado no fechamento é o informado na data de registro, não avaliação retrospectiva.
- Mesmo IndexedDB, esquema, consentimentos, identidade PWA e dados do usuário. Novos comandos de fechamento são lidos nesta versão e incluídos no backup criptografado; mantenha uma cópia anterior ao atualizar, pois versões antigas não reconhecem os novos comandos.
- Sem integração bancária, OCR de PDF digitalizado, sincronização entre aparelhos ou autenticação real nesta versão. Demonstração apenas com dados fictícios.

- Na restauração, o histórico atual é exportado como arquivo de segurança criptografado com a senha informada, antes da substituição confirmada; confirme se o download foi salvo. A restauração verifica alterações em outra aba.
