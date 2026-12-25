export const METRICS=[['revenue','Receita gerada'],['economic','Resultado econômico estimado'],['cash','Fluxo de caixa registrado'],['km','KM profissionais'],['economicKm','Custo econômico por KM (histórico)'],['financialKm','Custo financeiro por KM (planejado)'],['journeys','Jornadas encerradas'],['fuel','Total de abastecimentos']];
export const SHORTCUTS=['Jornada','Veículos','Calculadora','Combustíveis','Financeiro','Abastecimentos','Custo por KM','Plataformas','Manutenções','Metas','Reservas','Relatórios','Planejamento','Backup','Privacidade'];
export const defaultHome=()=>({metrics:['revenue','economic','cash','km','economicKm','financialKm'],shortcuts:['Jornada','Calculadora','Combustíveis','Financeiro','Custo por KM'],recent:true});
export function sanitizeHome(raw){
 const d=defaultHome(),sanitize=(input,allowed,fallback)=>Array.isArray(input)?[...new Set(input.filter(v=>allowed.includes(v)))]:fallback;
 return {metrics:sanitize(raw?.metrics,METRICS.map(([k])=>k),d.metrics),shortcuts:sanitize(raw?.shortcuts,SHORTCUTS,d.shortcuts),recent:typeof raw?.recent==='boolean'?raw.recent:d.recent};
}
