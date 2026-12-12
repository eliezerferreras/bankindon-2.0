import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { FormEvent, ReactNode } from 'react';
import { api, apiFile, setUnauthorizedHandler } from './api';
import type { AdvisorAction, AdvisorResponse, Client, ClientProfile, Loan, LoanDetail, Metrics, Movement, PortfolioReport, SessionUser, Settings, PaymentReceiptData, CurrentCycleInterestOption, PayoffOptionsData } from './api';
import { t } from './i18n';
import type { Language, MessageKey } from './i18n';

type Page = 'overview'|'loans'|'clients'|'payments'|'banki'|'reports'|'settings';
type Product = Loan['product'];
type Frequency = 'day'|'week'|'fortnight'|'month';
type SimulationInstallment = {number:number;periodStart:string;dueDate:string;principal:string;interest:string;total:string};
type SimulationPreview = {currency:string;baseCurrency?:string;exchangeRate?:string;exchangeRateMode?:'loan_per_base'|'base_per_loan';basePrincipal?:string;baseTotalToPay?:string;product:Product;monthlyRate:number;principal:string;installmentCount:number;frequency:Frequency;graceDays:number;firstDueDate:string;lastDueDate?:string;totalPrincipal:string;totalInterest:string;totalToPay:string;schedule:SimulationInstallment[]};
const nav: Array<{id:Page;key:MessageKey;icon:string;group:'work'|'manage'}> = [
  {id:'overview',key:'navOverview',icon:'grid',group:'work'}, {id:'loans',key:'navLoans',icon:'loan',group:'work'},
  {id:'clients',key:'navClients',icon:'people',group:'work'}, {id:'payments',key:'navPayments',icon:'payments',group:'work'},
  {id:'banki',key:'navBanki',icon:'bank',group:'manage'}, {id:'reports',key:'navReports',icon:'report',group:'manage'}, {id:'settings',key:'navSettings',icon:'settings',group:'manage'},
];
const words = {
  es:{hello:'Hola',today:'Hoy',goodMorning:'Buenos días',goodAfternoon:'Buenas tardes',goodEvening:'Buenas noches',overviewLead:'Este es el estado real de tu operación.',quickActions:'Accesos directos',newClient:'Nuevo cliente',newLoan:'Nuevo préstamo',registerPayment:'Registrar pago',recentActivity:'Actividad reciente',seeAll:'Ver todos',cash:'Efectivo en caja',capital:'Capital aportado',portfolio:'Capital pendiente',income:'Ingresos cobrados',pendingIncome:'Ingresos devengados',expenses:'Gastos',net:'Beneficio neto cobrado',activeLoans:'Préstamos activos',pausedLoans:'En pausa',clients:'Clientes activos',search:'Buscar en Bankindon',appearance:'Apariencia',light:'Claro',dark:'Oscuro',logout:'Cerrar sesión',loading:'Cargando…',error:'No se pudo completar la operación.',retry:'Intentar de nuevo',all:'Todos',active:'Activos',paid:'Pagados',paused:'En pausa',cancelled:'Anulados',product:'Modalidad',allProducts:'Todas las modalidades',traditional:'Tradicional',periodic:'Interés periódico',fixed:'Interés periódico fijo',client:'Cliente',loan:'Préstamo',name:'Nombre',document:'Documento',phone:'Teléfono',email:'Correo',address:'Dirección',status:'Estado',date:'Fecha',amount:'Importe',balance:'Saldo pendiente',due:'Próximo vencimiento',accrued:'Devengado pendiente',searchClient:'Nombre, documento o teléfono',searchLoan:'Cliente, documento o número de préstamo',noClients:'Todavía no hay clientes',noLoans:'Todavía no hay préstamos',noMatch:'No hay resultados con estos filtros.',create:'Crear',cancel:'Cancelar',save:'Guardar',details:'Ver ficha',guarantor:'Garante',guarantees:'Garantías',activeLoanList:'Préstamos activos',paidLoanList:'Préstamos pagados',birthDate:'Fecha de nacimiento',country:'País del documento',countryDO:'República Dominicana',countryES:'España',countryUS:'Estados Unidos',countryOT:'Otro',documentType:'Tipo de documento',documentNumber:'Número de documento',firstName:'Nombre',lastName:'Apellidos',note:'Notas',documents:'Fotos del documento',front:'Frente',back:'Reverso',selectFile:'Elegir imagen',imageHelp:'JPEG, PNG o WebP · hasta 5 MB por imagen',privacy:'Las imágenes se guardan cifradas en MySQL.',loanDetails:'Detalle del préstamo',installments:'Calendario de cuotas',installment:'Cuota',installmentPlural:'cuotas',dueDate:'Vencimiento',total:'Total',lastDue:'Último vencimiento',simulationHelp:'Revisa este calendario completo con el cliente antes de confirmar el préstamo.',payments:'Historial de pagos',dailyCounter:'Interés generado en el ciclo',cycleGoal:'Interés esperado del ciclo',cycleLeft:'Falta para completar',estimatedDaily:'Referencia diaria',currentRate:'Tasa mensual',grace:'Días de gracia',totalPaid:'Total pagado',principal:'Capital',interest:'Interés',lateInterest:'Interés atrasado',penalty:'Mora',periodStart:'Inicio del ciclo',loanProduct:'Tipo de préstamo',frequency:'Frecuencia',monthly:'Mensual',fortnightly:'Quincenal',weekly:'Semanal',daily:'Diaria',firstDue:'Primer vencimiento',installmentCount:'Cantidad de cuotas',simulate:'Simular condiciones',confirmLoan:'Confirmar y desembolsar',simulation:'Resumen de simulación',totalToPay:'Total a pagar',next:'Continuar',payMode:'Forma de pago',byAmount:'Por monto',byInstallments:'Por cantidad de cuotas',payoff:'Liquidación completa',method:'Método de pago',cashMethod:'Efectivo',transfer:'Transferencia',card:'Tarjeta',check:'Cheque',other:'Otro',reference:'Referencia',preview:'Vista previa de distribución',confirmPayment:'Confirmar pago',allocation:'Distribución del pago',record:'Registrar',amountRequired:'Introduce un importe válido.',cashbook:'Libro de caja',movement:'Movimiento',type:'Tipo',description:'Descripción',capitalIn:'Registrar aporte',expense:'Registrar gasto',category:'Categoría',cashShort:'La caja no cubre este desembolso.',reportsLead:'Resumen generado desde los movimientos de MySQL.',company:'Empresa',currency:'Moneda principal',language:'Idioma',timezone:'Zona horaria',graceDefault:'Días de gracia predeterminados',saveSettings:'Guardar configuración',preferences:'Preferencias personales',companySettings:'Datos de empresa',access:'Rol de acceso',users:'Usuarios y permisos',newUser:'Crear usuario',password:'Contraseña inicial',minimumPassword:'Mínimo 12 caracteres.',success:'Cambios guardados.',noData:'Sin movimientos registrados todavía.',paidAt:'Fecha de pago',receivedBy:'Recibido por',remaining:'Restante',interestCurrent:'Interés corriente',paidInstallments:'Cuotas pagadas',openInstallments:'Cuotas pendientes',endCycle:'Ciclo actual',reason:'Motivo',pause:'Pausar préstamo',resume:'Reanudar préstamo',condone:'Condonar mora/interés atrasado',selectClient:'Seleccionar cliente',selectProduct:'Seleccionar modalidad',searchAll:'Buscar cliente o préstamo',filters:'Filtros',clear:'Limpiar',import:'Importar CSV',export:'Descargar CSV',review:'Revisar',valid:'Válidos',duplicates:'Duplicados',invalid:'Con errores',confirmImport:'Importar válidos',role:'Rol',administrator:'Administrador',supervisor:'Supervisor',collector:'Cobrador',cashIn:'Entrada',cashOut:'Salida',edit:'Editar',delete:'Eliminar',editClient:'Editar cliente',deleteClient:'Eliminar cliente',confirmDelete:'Sí, eliminar',deleteWarning:'Esta acción es permanente: se eliminarán también los documentos y garantías del cliente. No debe tener préstamos ni pagos registrados.',deleteBlocked:'No se puede eliminar el cliente porque tiene préstamos registrados. Anula o elimina primero sus préstamos.',openCalendar:'Abrir calendario',previousMonth:'Mes anterior',nextMonth:'Mes siguiente',invalidDate:'Usa el formato dd/mm/aaaa.',selectDate:'Selecciona una fecha.',changeTheme:'Cambiar tema',selectLanguage:'Cambiar idioma',statusPaid:'Pagada',statusOpen:'Pendiente',statusDue:'Por vencer',statusOverdue:'En mora',statusScheduled:'Programada',statusWaived:'Condonada',viewReceipt:'Ver recibo',paymentReceipt:'Recibo de pago',printReceipt:'Imprimir / PDF',shareWhatsApp:'WhatsApp',copyReceipt:'Copiar recibo',receiptCopied:'¡Copiado!',pendingTab:'Pendientes',paidTab:'Pagadas',allTab:'Todas',receiptFolio:'Comprobante #',paymentSuccess:'¡Pago registrado exitosamente!',averageRate:'Tasa promedio',weightedRate:'Ponderada por saldo',capitalReduction:'Abono a capital',loanCurrency:'Moneda del préstamo',exchangeRate:'Tasa de cambio',baseEquivalent:'Equivalente en caja',frozenRate:'Tasa congelada'},
  en:{hello:'Hello',today:'Today',goodMorning:'Good morning',goodAfternoon:'Good afternoon',goodEvening:'Good evening',overviewLead:'Here is the current state of your operation.',quickActions:'Quick actions',newClient:'New client',newLoan:'New loan',registerPayment:'Record payment',recentActivity:'Recent activity',seeAll:'See all',cash:'Cash on hand',capital:'Capital contributed',portfolio:'Principal outstanding',income:'Income collected',pendingIncome:'Accrued income',expenses:'Expenses',net:'Net profit collected',activeLoans:'Active loans',pausedLoans:'Paused',clients:'Active clients',search:'Search Bankindon',appearance:'Appearance',light:'Light',dark:'Dark',logout:'Sign out',loading:'Loading…',error:'Could not complete the operation.',retry:'Try again',all:'All',active:'Active',paid:'Paid',paused:'Paused',cancelled:'Cancelled',product:'Product',allProducts:'All products',traditional:'Traditional',periodic:'Periodic interest',fixed:'Fixed periodic interest',client:'Client',document:'Document',phone:'Phone',email:'Email',address:'Address',status:'Status',date:'Date',amount:'Amount',balance:'Outstanding',due:'Next due',accrued:'Accrued pending',searchClient:'Name, document or phone',searchLoan:'Client, document or loan number',noClients:'No clients yet',noLoans:'No loans yet',noMatch:'No results for these filters.',create:'Create',cancel:'Cancel',save:'Save',details:'Open profile',guarantor:'Guarantor',guarantees:'Guarantees',activeLoanList:'Active loans',paidLoanList:'Paid loans',birthDate:'Date of birth',country:'Document country',countryDO:'Dominican Republic',countryES:'Spain',countryUS:'United States',countryOT:'Other',documentType:'Document type',documentNumber:'Document number',firstName:'First name',lastName:'Last name',note:'Notes',documents:'Document photos',front:'Front',back:'Back',selectFile:'Choose image',imageHelp:'JPEG, PNG or WebP · up to 5 MB each',privacy:'Images are encrypted in MySQL.',loanDetails:'Loan details',installments:'Installment schedule',installment:'Installment',installmentPlural:'installments',dueDate:'Due date',total:'Total',lastDue:'Last due date',simulationHelp:'Review this full schedule with the client before confirming the loan.',payments:'Payment history',dailyCounter:'Interest accrued this cycle',cycleGoal:'Expected cycle interest',cycleLeft:'Left to complete',estimatedDaily:'Daily reference',currentRate:'Monthly rate',grace:'Grace days',totalPaid:'Total paid',principal:'Principal',interest:'Interest',lateInterest:'Late interest',penalty:'Late fee',periodStart:'Cycle start',loanProduct:'Loan type',frequency:'Frequency',monthly:'Monthly',fortnightly:'Fortnightly',weekly:'Weekly',daily:'Daily',firstDue:'First due date',installmentCount:'Installment count',simulate:'Review terms',confirmLoan:'Confirm and disburse',simulation:'Simulation summary',totalToPay:'Total due',next:'Continue',payMode:'Payment method',byAmount:'By amount',byInstallments:'By installment count',payoff:'Payoff',method:'Payment method',cashMethod:'Cash',transfer:'Bank transfer',card:'Card',check:'Check',other:'Other',reference:'Reference',preview:'Allocation preview',confirmPayment:'Confirm payment',allocation:'Payment allocation',record:'Record',amountRequired:'Enter a valid amount.',cashbook:'Cash ledger',movement:'Movement',type:'Type',description:'Description',capitalIn:'Record capital',expense:'Record expense',category:'Category',cashShort:'Cash does not cover this disbursement.',reportsLead:'Summary generated from MySQL movements.',company:'Company',currency:'Primary currency',language:'Language',timezone:'Timezone',graceDefault:'Default grace days',saveSettings:'Save settings',preferences:'Personal preferences',companySettings:'Company details',access:'Access role',users:'Users and permissions',newUser:'Create user',password:'Initial password',minimumPassword:'At least 12 characters.',success:'Changes saved.',noData:'No movements recorded yet.',paidAt:'Paid on',receivedBy:'Received by',remaining:'Remaining',interestCurrent:'Current interest',paidInstallments:'Paid installments',openInstallments:'Pending installments',endCycle:'Current cycle',reason:'Reason',pause:'Pause loan',resume:'Resume loan',condone:'Waive late charges',selectClient:'Choose client',selectProduct:'Choose product',searchAll:'Search client or loan',filters:'Filters',clear:'Clear',import:'Import CSV',export:'Download CSV',review:'Review',valid:'Valid',duplicates:'Duplicates',invalid:'Invalid',confirmImport:'Import valid rows',role:'Role',administrator:'Administrator',supervisor:'Supervisor',collector:'Collector',cashIn:'Inflow',cashOut:'Outflow',edit:'Edit',delete:'Delete',editClient:'Edit client',deleteClient:'Delete client',confirmDelete:'Yes, delete',deleteWarning:'This action is permanent: the client documents and guarantees will also be deleted. The client must have no loans or payments.',deleteBlocked:'The client cannot be deleted because it has registered loans. Cancel or delete its loans first.',openCalendar:'Open calendar',previousMonth:'Previous month',nextMonth:'Next month',invalidDate:'Use dd/mm/yyyy format.',selectDate:'Select a date.',changeTheme:'Change theme',selectLanguage:'Change language',statusPaid:'Paid',statusOpen:'Pending',statusDue:'Due',statusOverdue:'Overdue',statusScheduled:'Scheduled',statusWaived:'Waived',viewReceipt:'View receipt',paymentReceipt:'Payment receipt',printReceipt:'Print / PDF',shareWhatsApp:'WhatsApp',copyReceipt:'Copy receipt',receiptCopied:'Copied!',pendingTab:'Pending',paidTab:'Paid',allTab:'All',receiptFolio:'Receipt #',paymentSuccess:'Payment recorded successfully!',averageRate:'Average rate',weightedRate:'Weighted by balance',capitalReduction:'Principal reduction',loanCurrency:'Loan currency',exchangeRate:'Exchange rate',baseEquivalent:'Base equivalent',frozenRate:'Frozen rate'},
  fr:{hello:'Bonjour',today:'Aujourd’hui',goodMorning:'Bonjour',goodAfternoon:'Bon après-midi',goodEvening:'Bonsoir',overviewLead:'Voici la situation de votre activité.',quickActions:'Actions rapides',newClient:'Nouveau client',newLoan:'Nouveau prêt',registerPayment:'Enregistrer un paiement',recentActivity:'Activité récente',seeAll:'Tout voir',cash:'Trésorerie',capital:'Capital apporté',portfolio:'Capital restant',income:'Revenus encaissés',pendingIncome:'Revenus courus',expenses:'Dépenses',net:'Bénéfice net encaissé',activeLoans:'Prêts actifs',pausedLoans:'En pause',clients:'Clients actifs',search:'Rechercher dans Bankindon',appearance:'Apparence',light:'Clair',dark:'Sombre',logout:'Déconnexion',loading:'Chargement…',error:'Opération impossible.',retry:'Réessayer',all:'Tous',active:'Actifs',paid:'Remboursés',paused:'En pause',cancelled:'Annulés',product:'Produit',allProducts:'Tous les produits',traditional:'Traditionnel',periodic:'Intérêt périodique',fixed:'Intérêt périodique fixe',client:'Client',document:'Document',phone:'Téléphone',email:'E-mail',address:'Adresse',status:'État',date:'Date',amount:'Montant',balance:'Solde restant',due:'Prochaine échéance',accrued:'Couru en attente',searchClient:'Nom, document ou téléphone',searchLoan:'Client, document ou prêt',noClients:'Aucun client',noLoans:'Aucun prêt',noMatch:'Aucun résultat pour ces filtres.',create:'Créer',cancel:'Annuler',save:'Enregistrer',details:'Voir le profil',guarantor:'Garant',guarantees:'Garanties',activeLoanList:'Prêts actifs',paidLoanList:'Prêts remboursés',birthDate:'Date de naissance',country:'Pays du document',countryDO:'République dominicaine',countryES:'Espagne',countryUS:'États-Unis',countryOT:'Autre',documentType:'Type de document',documentNumber:'Numéro du document',firstName:'Prénom',lastName:'Nom',note:'Notes',documents:'Photos du document',front:'Recto',back:'Verso',selectFile:'Choisir une image',imageHelp:'JPEG, PNG ou WebP · 5 Mo maximum',privacy:'Images chiffrées dans MySQL.',loanDetails:'Détails du prêt',installments:'Échéancier',installment:'Échéance',installmentPlural:'échéances',dueDate:'Échéance',total:'Total',lastDue:'Dernière échéance',simulationHelp:'Vérifiez cet échéancier complet avec le client avant de confirmer le prêt.',payments:'Historique des paiements',dailyCounter:'Intérêt couru du cycle',cycleGoal:'Intérêt prévu',cycleLeft:'Reste à compléter',estimatedDaily:'Référence journalière',currentRate:'Taux mensuel',grace:'Jours de grâce',totalPaid:'Total payé',principal:'Capital',interest:'Intérêt',lateInterest:'Intérêt en retard',penalty:'Pénalité',periodStart:'Début du cycle',loanProduct:'Type de prêt',frequency:'Fréquence',monthly:'Mensuelle',fortnightly:'Toutes les deux semaines',weekly:'Hebdomadaire',daily:'Quotidienne',firstDue:'Première échéance',installmentCount:'Nombre d’échéances',simulate:'Vérifier les conditions',confirmLoan:'Confirmer le décaissement',simulation:'Simulation',totalToPay:'Total à payer',next:'Continuer',payMode:'Mode de paiement',byAmount:'Par montant',byInstallments:'Par échéances',payoff:'Remboursement total',method:'Moyen de paiement',cashMethod:'Espèces',transfer:'Virement',card:'Carte',check:'Chèque',other:'Autre',reference:'Référence',preview:'Aperçu de répartition',confirmPayment:'Confirmer le paiement',allocation:'Répartition du paiement',record:'Enregistrer',amountRequired:'Indiquez un montant valide.',cashbook:'Livre de caisse',movement:'Mouvement',type:'Type',description:'Description',capitalIn:'Ajouter du capital',expense:'Enregistrer une dépense',category:'Catégorie',cashShort:'La caisse ne couvre pas ce décaissement.',reportsLead:'Résumé issu des mouvements MySQL.',company:'Entreprise',currency:'Devise principale',language:'Langue',timezone:'Fuseau horaire',graceDefault:'Délai de grâce par défaut',saveSettings:'Enregistrer',preferences:'Préférences personnelles',companySettings:'Données de l’entreprise',access:'Rôle d’accès',users:'Utilisateurs et rôles',newUser:'Créer un utilisateur',password:'Mot de passe initial',minimumPassword:'12 caractères minimum.',success:'Modifications enregistrées.',noData:'Aucun mouvement enregistré.',paidAt:'Date du paiement',receivedBy:'Reçu par',remaining:'Restant',interestCurrent:'Intérêt courant',paidInstallments:'Échéances payées',openInstallments:'Échéances ouvertes',endCycle:'Cycle actuel',reason:'Motif',pause:'Mettre en pause',resume:'Reprendre le prêt',condone:'Remettre les frais de retard',selectClient:'Choisir un client',selectProduct:'Choisir un produit',searchAll:'Rechercher un client ou prêt',filters:'Filtres',clear:'Effacer',import:'Importer CSV',export:'Télécharger CSV',review:'Vérifier',valid:'Valides',duplicates:'Doublons',invalid:'Invalides',confirmImport:'Importer les lignes valides',role:'Rôle',administrator:'Administrateur',supervisor:'Superviseur',collector:'Agent de recouvrement',cashIn:'Entrée',cashOut:'Sortie',edit:'Modifier',delete:'Supprimer',editClient:'Modifier le client',deleteClient:'Supprimer le client',confirmDelete:'Oui, supprimer',deleteWarning:'Cette action est définitive : les documents et garanties du client seront aussi supprimés. Le client ne doit avoir ni prêt ni paiement.',deleteBlocked:'Le client ne peut pas être supprimé car il a des prêts enregistrés. Annulez ou supprimez d’abord ses prêts.',openCalendar:'Ouvrir le calendrier',previousMonth:'Mois précédent',nextMonth:'Mois suivant',invalidDate:'Utilisez le format jj/mm/aaaa.',selectDate:'Sélectionnez une date.',changeTheme:'Changer le thème',selectLanguage:'Changer la langue',statusPaid:'Payée',statusOpen:'En attente',statusDue:'À échéance',statusOverdue:'En retard',statusScheduled:'Planifiée',statusWaived:'Annulée',viewReceipt:'Voir le reçu',paymentReceipt:'Reçu de paiement',printReceipt:'Imprimer / PDF',shareWhatsApp:'WhatsApp',copyReceipt:'Copier le reçu',receiptCopied:'Copié !',pendingTab:'En attente',paidTab:'Payées',allTab:'Toutes',receiptFolio:'Reçu #',paymentSuccess:'Paiement enregistré avec succès !',averageRate:'Taux moyen',weightedRate:'Pondéré par solde',capitalReduction:'Remboursement de capital',loanCurrency:'Devise du prêt',exchangeRate:'Taux de change',baseEquivalent:'Équivalent caisse',frozenRate:'Taux figé'}
} as const;
type Word=keyof typeof words.es;
const tx=(language:Language,key:Word)=>(words[language] as Record<Word,string>)[key]??words.es[key];
const msg=(language:Language,key:MessageKey)=>t(language,key);
const CURRENCY_STRENGTH:Record<'EUR'|'USD'|'DOP',number>={EUR:3,USD:2,DOP:1};
function getFxDirection(baseCurrency:string,loanCurrency:string):'loan_per_base'|'base_per_loan'{
  const baseRank=CURRENCY_STRENGTH[baseCurrency as 'EUR'|'USD'|'DOP']??0;
  const loanRank=CURRENCY_STRENGTH[loanCurrency as 'EUR'|'USD'|'DOP']??0;
  return baseRank>=loanRank?'loan_per_base':'base_per_loan';
}
function formatFxRateLabel(loanCurrency:string,baseCurrency:string,exchangeRate?:string|null,mode?:'loan_per_base'|'base_per_loan'|null):string{
  if(!exchangeRate||loanCurrency===baseCurrency)return '';
  const trimmed=String(exchangeRate).replace(/\.?0+$/,'');
  return (mode??getFxDirection(baseCurrency,loanCurrency))==='loan_per_base'
    ?`1 ${baseCurrency} = ${trimmed} ${loanCurrency}`
    :`1 ${loanCurrency} = ${trimmed} ${baseCurrency}`;
}
function previewBaseAmount(amountStr:string,baseCurrency:string,loanCurrency:string,rateStr:string):number|null{
  const amount=Number(amountStr);
  const rate=Number(rateStr);
  if(!Number.isFinite(amount)||amount<=0||!Number.isFinite(rate)||rate<=0)return null;
  return getFxDirection(baseCurrency,loanCurrency)==='loan_per_base'?amount/rate:amount*rate;
}
const money=(value:number|string,currency:string,language:Language)=>new Intl.NumberFormat(language==='es'?'es-DO':language==='fr'?'fr-FR':'en-US',{style:'currency',currency,maximumFractionDigits:2}).format(Number(value||0));
const date=(value:string,language:Language)=>new Intl.DateTimeFormat(language==='es'?'es-DO':language==='fr'?'fr-FR':'en-US',{day:'2-digit',month:'short',year:'numeric'}).format(new Date(/^\d{4}-\d{2}-\d{2}$/.test(value)?`${value}T12:00:00`:value));
function installmentStatusText(status:string,language:Language):string{switch(status){case 'paid':return tx(language,'statusPaid');case 'open':return tx(language,'statusOpen');case 'due':return tx(language,'statusDue');case 'overdue':return tx(language,'statusOverdue');case 'scheduled':return tx(language,'statusScheduled');case 'waived':return tx(language,'statusWaived');default:return status;}}
function paymentMethodText(method:string,language:Language):string{switch(method){case 'cash':return tx(language,'cashMethod');case 'bank_transfer':return tx(language,'transfer');case 'card':return tx(language,'card');case 'check':return tx(language,'check');case 'other':return tx(language,'other');default:return method;}}
const todayInBusinessTimezone=()=>{const parts=Object.fromEntries(new Intl.DateTimeFormat('en-US',{timeZone:'America/Santo_Domingo',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date()).map(part=>[part.type,part.value]));return `${parts.year}-${parts.month}-${parts.day}`};
const padDatePart=(value:number)=>String(value).padStart(2,'0');
const isoDate=(year:number,month:number,day:number)=>`${year}-${padDatePart(month)}-${padDatePart(day)}`;
const localTodayIso=()=>{const now=new Date();return isoDate(now.getFullYear(),now.getMonth()+1,now.getDate());};
const addDaysIso=(iso:string,days:number)=>{const [year,month,day]=iso.split('-').map(Number);const next=new Date(Date.UTC(year,month-1,day+days));return isoDate(next.getUTCFullYear(),next.getUTCMonth()+1,next.getUTCDate());};
const displayIsoDate=(iso:string)=>{const match=/^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);return match?`${match[3]}/${match[2]}/${match[1]}`:'';};
const parseDateText=(input:string):string|null=>{
  const value=input.trim();if(!value)return null;
  const latin=/^(\d{1,2})[/\-.](\d{1,2})[/\-.](\d{4})$/.exec(value);
  const iso=/^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(value);
  let year:number,month:number,day:number;
  if(latin){day=Number(latin[1]);month=Number(latin[2]);year=Number(latin[3]);}
  else if(iso){year=Number(iso[1]);month=Number(iso[2]);day=Number(iso[3]);}
  else return null;
  const parsed=new Date(Date.UTC(year,month-1,day));
  if(parsed.getUTCFullYear()!==year||parsed.getUTCMonth()!==month-1||parsed.getUTCDate()!==day)return null;
  return isoDate(year,month,day);
};
const initials=(value:string)=>value.trim().split(/\s+/).slice(0,2).map(part=>part[0]?.toUpperCase()).join('');
const errorText=(error:unknown,fallback:string)=>error instanceof Error?error.message:fallback;
const productName=(product:Product,language:Language)=>tx(language,product==='traditional'?'traditional':product==='periodic_interest'?'periodic':'fixed');
const roleName=(role:SessionUser['role'],language:Language)=>tx(language,role==='admin'?'administrator':role==='supervisor'?'supervisor':'collector');
const clientDocumentOptions=(country:string):Array<[string,string]>=>country==='ES'?[['DNI','DNI'],['NIE','NIE'],['TIE','TIE / tarjeta de residencia'],['Passport','Pasaporte']]:country==='US'?[['State ID','Identificación estatal'],['Driver license','Licencia de conducir'],['Green card','Tarjeta de residente'],['Passport','Pasaporte']]:[['Cédula','Cédula'],['Pasaporte','Pasaporte'],['Licencia','Licencia de conducir'],['Otro','Otro']];
const COMMON_TIMEZONES: Array<[string, string]> = [
  ['Europe/Madrid', 'Europe/Madrid · España (Península)'],
  ['Atlantic/Canary', 'Atlantic/Canary · España (Canarias)'],
  ['America/Santo_Domingo', 'America/Santo_Domingo · República Dominicana'],
  ['America/New_York', 'America/New_York · EE. UU. (Este)'],
  ['America/Chicago', 'America/Chicago · EE. UU. (Centro)'],
  ['America/Denver', 'America/Denver · EE. UU. (Montaña)'],
  ['America/Los_Angeles', 'America/Los_Angeles · EE. UU. (Pacífico)'],
  ['America/Puerto_Rico', 'America/Puerto_Rico · Puerto Rico'],
  ['America/Mexico_City', 'America/Mexico_City · México'],
  ['America/Bogota', 'America/Bogota · Colombia'],
  ['America/Panama', 'America/Panama · Panamá'],
  ['America/Lima', 'America/Lima · Perú'],
  ['America/Caracas', 'America/Caracas · Venezuela'],
  ['America/Santiago', 'America/Santiago · Chile'],
  ['America/Argentina/Buenos_Aires', 'America/Argentina/Buenos_Aires · Argentina'],
  ['Europe/London', 'Europe/London · Reino Unido'],
  ['Europe/Paris', 'Europe/Paris · Francia'],
  ['UTC', 'UTC'],
];
const ALL_OTHER_TIMEZONES: string[] = (() => {
  const commonSet = new Set(COMMON_TIMEZONES.map(([value]) => value));
  const supported = (Intl as unknown as { supportedValuesOf?: (key: string) => string[] }).supportedValuesOf?.('timeZone') ?? [];
  return supported.filter((zone) => !commonSet.has(zone));
})();

export default function App(){
  const [user,setUser]=useState<SessionUser|null>(null);const [settings,setSettings]=useState<Settings|null>(null);const [metrics,setMetrics]=useState<Metrics|null>(null);const [page,setPage]=useState<Page>('overview');const [booting,setBooting]=useState(true);const [notice,setNotice]=useState('');const [query,setQuery]=useState('');const [mobileMoreOpen,setMobileMoreOpen]=useState(false);const [mobileSearchOpen,setMobileSearchOpen]=useState(false);const searchRef=useRef<HTMLInputElement>(null);const [advisorLoan,setAdvisorLoan]=useState<Loan|null>(null);const [advisorPayLoan,setAdvisorPayLoan]=useState<Loan|null>(null);const [advisorReceipt,setAdvisorReceipt]=useState<PaymentReceiptData|null>(null);
  const language=user?.language??'es';const theme=user?.theme??'dark';const tr=(key:Word)=>tx(language,key);
  const reloadWorkspace=useCallback(async()=>{const [setting,dashboard]=await Promise.all([api<Settings>('/api/settings'),api<{metrics:Metrics}>('/api/dashboard')]);setSettings(setting);setMetrics(dashboard.metrics);},[]);
  useEffect(()=>{document.documentElement.lang=language;document.documentElement.dataset.theme=theme;},[language,theme]);
  useEffect(()=>{if(mobileSearchOpen)searchRef.current?.focus();},[mobileSearchOpen]);
  useEffect(()=>{let active=true;api<{user:SessionUser}>('/api/auth/me').then(async({user:current})=>{if(!active)return;setUser(current);const [setting,dashboard]=await Promise.all([api<Settings>('/api/settings'),api<{metrics:Metrics}>('/api/dashboard')]);if(active){setSettings(setting);setMetrics(dashboard.metrics);}}).catch(()=>{}).finally(()=>{if(active)setBooting(false);});return()=>{active=false;};},[]);
  const onError=useCallback((message:string)=>setNotice(message),[]);
  const updatePreference=async(data:{language?:Language;theme?:'dark'|'light'})=>{if(!user)return;try{const result=await api<{user:SessionUser}>('/api/auth/preferences',{method:'PATCH',body:JSON.stringify(data)});setUser(result.user);}catch(error){onError(errorText(error,tr('error')));}};
  // Si cualquier petición recibe 401 (sesión caducada a mitad de trabajo), se
// devuelve al usuario a la pantalla de acceso con un aviso claro, en lugar de
// dejar cada pantalla mostrando su propio error genérico.
useEffect(()=>setUnauthorizedHandler(()=>{setUser(null);setSettings(null);setMetrics(null);setNotice(language==='es'?'Tu sesión expiró. Inicia sesión de nuevo.':language==='fr'?'Votre session a expiré. Reconnectez-vous.':'Your session expired. Please sign in again.');}),[language]);
const signOut=async()=>{try{await api('/api/auth/logout',{method:'POST'});}finally{setUser(null);setSettings(null);setMetrics(null);setPage('overview');}};
  if(booting)return <div className="startup"><div className="brand-icon">B</div><span>{tr('loading')}</span></div>;
  if(!user)return <Login language={language} onLogin={async current=>{setUser(current);setNotice('');try{await reloadWorkspace();}catch(error){onError(errorText(error,tr('error')));}}} error={notice}/>;
  const choosePage=(next:Page)=>{setPage(next);setQuery('');setMobileMoreOpen(false);};
  const handleAdvisorAction=async(action:AdvisorAction)=>{
    if(action.kind==='page'&&action.page){
      choosePage(action.page);
      if(action.prefillQuery)setQuery(action.prefillQuery);
      return;
    }
    if(action.kind==='client'){
      choosePage('clients');
      if(action.prefillQuery)setQuery(action.prefillQuery);
      return;
    }
    if((action.kind==='loan'||action.kind==='pay')&&action.loanId){
      try{
        const result=await api<{items:Loan[]}>(`/api/loans?status=all&search=&limit=100`);
        let found=result.items.find(item=>item.id===action.loanId);
        if(!found){
          const detail=await api<LoanDetail>(`/api/loans/${action.loanId}`);
          found={...detail.loan,principal_outstanding:detail.loan.principalOutstanding,installmentCount:detail.installments.length,incomePending:'0.00'};
        }
        if(action.kind==='pay')setAdvisorPayLoan(found);
        else setAdvisorLoan(found);
      }catch(error){
        onError(errorText(error,tr('error')));
      }
    }
  };
  return <div className={`bankindon-app theme-${theme}`}>
    <aside className="side-rail"><div className="brand"><div className="brand-icon">B</div><div><strong>bankindon</strong><small>{msg(language,'brandTag')}</small></div></div>
      <div className="workspace-switch"><span className="workspace-mark">{initials(settings?.companyName??'BK')}</span><span><small>{tr('company')}</small><strong>{settings?.companyName??'Bankindon'}</strong></span><i>⌄</i></div>
      <div className="nav-caption">{language==='es'?'ESPACIO DE TRABAJO':language==='fr'?'ESPACE DE TRAVAIL':'WORKSPACE'}</div><nav className="side-nav">{nav.filter(item=>item.group==='work').map(item=><NavButton key={item.id} item={item} active={page===item.id} language={language} onClick={()=>choosePage(item.id)}/>)}</nav>
      <div className="nav-caption nav-caption-lower">{language==='es'?'CONTROL DEL NEGOCIO':language==='fr'?'GESTION':'BUSINESS'}</div><nav className="side-nav">{nav.filter(item=>item.group==='manage').map(item=><NavButton key={item.id} item={item} active={page===item.id} language={language} onClick={()=>choosePage(item.id)}/>)}</nav>
      <div className="side-rail-spacer"/><div className="sidebar-cash"><span className="cash-pulse"/><div><small>{tr('cash')}</small><strong>{money(metrics?.cashAvailable??0,settings?.currency??'DOP',language)}</strong></div><Icon name="bank"/></div>
      <div className="account-row"><div className="avatar">{initials(user.name)}</div><div className="account-details"><strong>{user.name}</strong><small>{roleName(user.role,language)}</small></div><button className="icon-control" title={tr('logout')} onClick={()=>void signOut()}><Icon name="logout"/></button></div>
    </aside>
    <main className="main-area"><header className="app-header"><button className="mobile-brand" onClick={()=>choosePage('overview')}><span className="brand-icon">B</span><strong>bankindon</strong></button><div className="header-context"><span>{settings?.companyName??'Bankindon'}</span><i>/</i><strong>{msg(language,nav.find(item=>item.id===page)!.key)}</strong></div><div className="header-tools"><div className={`global-search ${mobileSearchOpen?'search-open':''}`}><button className="search-toggle" type="button" aria-label={tr('search')} onClick={()=>setMobileSearchOpen(open=>!open)}><Icon name="search"/></button><input ref={searchRef} value={query} onChange={event=>setQuery(event.target.value)} onKeyDown={event=>{if(event.key==='Escape')setMobileSearchOpen(false);}} placeholder={tr('search')}/><kbd>⌘ K</kbd></div><span className="header-divider"/><label className="select-control language-control" title={tr('selectLanguage')}><Icon name="globe"/><select value={language} onChange={event=>void updatePreference({language:event.target.value as Language})}><option value="es">ES</option><option value="en">EN</option><option value="fr">FR</option></select></label><button className="theme-control" title={tr('changeTheme')} aria-label={tr('changeTheme')} onClick={()=>void updatePreference({theme:theme==='dark'?'light':'dark'})}><Icon name={theme==='dark'?'sun':'moon'}/></button><div className="header-avatar avatar">{initials(user.name)}</div></div></header>
      {notice&&<div className="notice-bar" role="alert"><span><Icon name="alert"/>{notice}</span><button onClick={()=>setNotice('')}>×</button></div>}
      <div className="page-frame">{page==='overview'&&<Overview language={language} settings={settings} metrics={metrics} userName={user.name} onPage={choosePage} onError={onError}/>}{page==='clients'&&<ClientsPage language={language} role={user.role} currency={settings?.currency??'DOP'} settings={settings} query={query} onChanged={()=>void reloadWorkspace()} onError={onError}/ >}{page==='loans'&&<LoansPage language={language} currency={settings?.currency??'DOP'} settings={settings} role={user.role} query={query} onError={onError}/ >}{page==='payments'&&<PaymentsPage language={language} currency={settings?.currency??'DOP'} companyName={settings?.companyName??'Bankindon'} query={query} onError={onError} onChanged={()=>void reloadWorkspace()}/ >}{page==='banki'&&<BankiPage language={language} currency={settings?.currency??'DOP'} metrics={metrics} role={user.role} onError={onError} onChanged={()=>void reloadWorkspace()}/ >}{page==='reports'&&<ReportsPage language={language} currency={settings?.currency??'DOP'} metrics={metrics} onError={onError}/ >}{page==='settings'&&<SettingsPage language={language} settings={settings} user={user} onSave={setSettings} onError={onError}/ >}</div>
    </main><nav className="mobile-dock" aria-label={language==='es'?'Navegación principal':language==='fr'?'Navigation principale':'Main navigation'}>{nav.filter(item=>item.group==='work').map(item=><button key={item.id} className={page===item.id?'active':''} onClick={()=>choosePage(item.id)}><Icon name={item.icon}/><span>{msg(language,item.key)}</span></button>)}<button className={nav.some(item=>item.group==='manage'&&item.id===page)?'active':''} aria-expanded={mobileMoreOpen} onClick={()=>setMobileMoreOpen(open=>!open)}><span className="more-dots" aria-hidden="true">···</span><span>{language==='es'?'Más':language==='fr'?'Plus':'More'}</span></button>{mobileMoreOpen&&<div className="mobile-more-menu" role="menu">{nav.filter(item=>item.group==='manage').map(item=><button role="menuitem" key={item.id} className={page===item.id?'active':''} onClick={()=>choosePage(item.id)}><Icon name={item.icon}/><span>{msg(language,item.key)}</span></button>)}</div>}</nav>
    <BankiVoiceAdvisor userName={user.name} role={user.role} language={language} onAction={action=>void handleAdvisorAction(action)} onError={onError}/>
    {advisorLoan&&<LoanProfile loan={advisorLoan} language={language} currency={settings?.currency??'DOP'} role={user.role} companyName={settings?.companyName??'Bankindon'} onClose={()=>setAdvisorLoan(null)} onError={onError} onChanged={()=>void reloadWorkspace()}/>}
    {advisorPayLoan&&<PaymentModal loan={advisorPayLoan} language={language} currency={settings?.currency??'DOP'} onClose={()=>setAdvisorPayLoan(null)} onCompleted={receipt=>{setAdvisorPayLoan(null);setAdvisorReceipt(receipt);void reloadWorkspace();}}/>}
    {advisorReceipt&&<PaymentReceiptModal receipt={advisorReceipt} companyName={settings?.companyName??'Bankindon'} language={language} onSelectLoanForPayment={nextLoan=>{setAdvisorReceipt(null);setAdvisorPayLoan(nextLoan);}} onClose={()=>setAdvisorReceipt(null)}/>}
  </div>;
}

function NavButton({item,active,language,onClick}:{item:(typeof nav)[number];active:boolean;language:Language;onClick:()=>void}){return <button className={`nav-item ${active?'active':''}`} onClick={onClick}><Icon name={item.icon}/><span>{msg(language,item.key)}</span>{active&&<i/>}</button>}
function Icon({name}:{name:string}){const paths:Record<string,ReactNode>={grid:<><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/></>,loan:<><path d="M4 19V5.5A1.5 1.5 0 0 1 5.5 4H20v16H5.5A1.5 1.5 0 0 1 4 18.5"/><path d="M8 8h8M8 12h8M8 16h4"/></>,people:<><path d="M16 21v-2a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v2"/><circle cx="9.5" cy="7" r="4"/><path d="M20 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/></>,payments:<><path d="M4 7h16M4 12h16M4 17h10"/><circle cx="18" cy="17" r="3"/></>,bank:<><path d="m3 9 9-6 9 6"/><path d="M4 10h16M5 10v8m4-8v8m6-8v8m4-8v8M3 21h18"/></>,report:<><path d="M4 19V5M4 19h17"/><path d="m7 15 4-4 3 2 6-7"/></>,settings:<><circle cx="12" cy="12" r="3"/><path d="m19.4 15 .1.1 1.4 1.1-1.4 2.4-1.7-.6a8 8 0 0 1-1.6.9l-.3 1.8h-2.8l-.3-1.8a8 8 0 0 1-1.6-.9l-1.7.6-1.4-2.4L7.5 15a7 7 0 0 1 0-1.9l-1.4-1.2 1.4-2.4 1.7.6a8 8 0 0 1 1.6-.9l.3-1.8h2.8l.3 1.8a8 8 0 0 1 1.6.9l1.7-.6 1.4 2.4-1.4 1.2a7 7 0 0 1-.1 1.9Z" transform="translate(-1 -1)"/></>,search:<><circle cx="10.8" cy="10.8" r="6.8"/><path d="m16 16 4.5 4.5"/></>,globe:<><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/></>,sun:<><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M4.9 4.9l1.4 1.4m11.4 11.4 1.4 1.4M2 12h2m16 0h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></>,moon:<path d="M20.6 15.3A8.5 8.5 0 0 1 8.7 3.4 8.5 8.5 0 1 0 20.6 15.3Z"/>,logout:<><path d="M10 17l5-5-5-5M15 12H3"/><path d="M12 3h6a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-6"/></>,alert:<><circle cx="12" cy="12" r="9"/><path d="M12 8v5m0 3h.01"/></>,arrow:<><path d="M5 12h14M13 6l6 6-6 6"/></>,plus:<><path d="M12 5v14M5 12h14"/></>,clock:<><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></>,check:<path d="m5 12 4 4L19 6"/>,calendar:<><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18"/></>,percent:<><line x1="19" y1="5" x2="5" y2="19"/><circle cx="6.5" cy="6.5" r="2.5"/><circle cx="17.5" cy="17.5" r="2.5"/></>,mic:<><path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><path d="M12 19v3M8 22h8"/></>,volume:<><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/><path d="M19 5a10 10 0 0 1 0 14"/></>};return <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">{paths[name]??paths.grid}</svg>}

function PageHeading({eyebrow,title,description,action}:{eyebrow?:string;title:string;description?:string;action?:ReactNode}){return <div className="page-heading"><div>{eyebrow&&<div className="page-eyebrow">{eyebrow}</div>}<h1>{title}</h1>{description&&<p>{description}</p>}</div>{action&&<div className="page-heading-action">{action}</div>}</div>}
function Button({children,onClick,kind='secondary',disabled=false,type='button'}:{children:ReactNode;onClick?:()=>void;kind?:'primary'|'secondary'|'quiet'|'danger';disabled?:boolean;type?:'button'|'submit'}){return <button type={type} disabled={disabled} onClick={onClick} className={`button button-${kind}`}>{children}</button>}
function Card({children,className=''}:{children:ReactNode;className?:string}){return <section className={`surface-card ${className}`}>{children}</section>}
function MetricCard({label,value,note,icon,tone='blue'}:{label:string;value:string;note:string;icon:string;tone?:string}){return <article className={`summary-card tone-${tone}`}><div className="summary-card-top"><span>{label}</span><i><Icon name={icon}/></i></div><strong>{value}</strong><small>{note}</small></article>}
function Empty({title,description,action}:{title:string;description:string;action?:ReactNode}){return <div className="empty-block"><span className="empty-icon"><Icon name="grid"/></span><strong>{title}</strong><p>{description}</p>{action}</div>}
function Field({label,name,type='text',required=false,placeholder='',min,max,step,minLength,maxLength,defaultValue,value,onChange,help,autoFocus}:{label:string;name:string;type?:string;required?:boolean;placeholder?:string;min?:string;max?:string;step?:string;minLength?:number;maxLength?:number;defaultValue?:string;value?:string;onChange?:(event:React.ChangeEvent<HTMLInputElement>)=>void;help?:string;autoFocus?:boolean}){return <label className="form-field"><span>{label}{required&&<i> *</i>}</span><input name={name} type={type} required={required} placeholder={placeholder} min={min} max={max} step={step} minLength={minLength} maxLength={maxLength} defaultValue={defaultValue} value={value} onChange={onChange} autoFocus={autoFocus}/>{help&&<small>{help}</small>}</label>}
function SelectField({label,name,children,defaultValue,value,onChange}:{label:string;name:string;children:ReactNode;defaultValue?:string;value?:string;onChange?:(event:React.ChangeEvent<HTMLSelectElement>)=>void}){return <label className="form-field"><span>{label}</span><select name={name} defaultValue={defaultValue} value={value} onChange={onChange}>{children}</select></label>}
function DateField({label,name,defaultValue='',required=false,min,max,language,help,onValueChange}:{label:string;name:string;defaultValue?:string;required?:boolean;min?:string;max?:string;language:Language;help?:string;onValueChange?:()=>void}){
  const tr=(key:Word)=>tx(language,key);
  const initial=parseDateText(defaultValue)??'';
  const [value,setValue]=useState(initial);
  const [text,setText]=useState(displayIsoDate(initial));
  const [open,setOpen]=useState(false);
  const [position,setPosition]=useState({top:0,left:0,width:300});
  const [view,setView]=useState(()=>{const base=initial||localTodayIso();const [year,month]=base.split('-').map(Number);return {year,month:month-1};});
  const rootRef=useRef<HTMLDivElement>(null);
  const inputRef=useRef<HTMLInputElement>(null);
  const triggerRef=useRef<HTMLButtonElement>(null);
  const locale=language==='es'?'es-ES':language==='fr'?'fr-FR':'en-US';
  useEffect(()=>{
    if(!open)return;
    const close=(event:MouseEvent)=>{if(!rootRef.current?.contains(event.target as Node))setOpen(false);};
    document.addEventListener('mousedown',close);
    return()=>document.removeEventListener('mousedown',close);
  },[open]);
  useEffect(()=>{
    if(!open)return;
    const close=()=>setOpen(false);
    window.addEventListener('resize',close);
    document.addEventListener('scroll',close,true);
    return()=>{window.removeEventListener('resize',close);document.removeEventListener('scroll',close,true);};
  },[open]);
  const applyDate=(iso:string)=>{setValue(iso);setText(displayIsoDate(iso));inputRef.current?.setCustomValidity('');const [year,month]=iso.split('-').map(Number);setView({year,month:month-1});onValueChange?.();};
  const toggleCalendar=()=>{
    if(open){setOpen(false);return;}
    const trigger=triggerRef.current;const base=value||localTodayIso();const [year,month]=base.split('-').map(Number);setView({year,month:month-1});
    if(trigger){const rect=trigger.getBoundingClientRect();const width=Math.min(300,window.innerWidth-16);const height=338;const left=Math.max(8,Math.min(rect.right-width,window.innerWidth-width-8));const top=rect.bottom+8+height>window.innerHeight?Math.max(8,rect.top-height-8):rect.bottom+8;setPosition({top,left,width});}
    setOpen(true);
  };
  const changeText=(raw:string)=>{setText(raw);const parsed=parseDateText(raw);setValue(parsed??'');if(!parsed&&raw.trim())inputRef.current?.setCustomValidity(tr('invalidDate'));else if(!raw.trim()&&required)inputRef.current?.setCustomValidity(tr('selectDate'));else inputRef.current?.setCustomValidity('');};
  const blurText=()=>{const parsed=parseDateText(text);if(parsed)applyDate(parsed);else if(!text.trim()&&required)inputRef.current?.setCustomValidity(tr('selectDate'));};
  const shiftMonth=(delta:number)=>{const next=new Date(Date.UTC(view.year,view.month+delta,1));setView({year:next.getUTCFullYear(),month:next.getUTCMonth()});};
  const monthLabel=new Intl.DateTimeFormat(locale,{month:'long',year:'numeric',timeZone:'UTC'}).format(new Date(Date.UTC(view.year,view.month,1)));
  const weekdays=Array.from({length:7},(_,index)=>new Intl.DateTimeFormat(locale,{weekday:'narrow',timeZone:'UTC'}).format(new Date(Date.UTC(2024,0,1+index))));
  const offset=(new Date(Date.UTC(view.year,view.month,1)).getUTCDay()+6)%7;
  const daysInMonth=new Date(Date.UTC(view.year,view.month+1,0)).getUTCDate();
  const today=localTodayIso();
  return <div className="form-field" ref={rootRef}>
    <span>{label}{required&&<i> *</i>}</span>
    <div className="date-field">
      <input ref={inputRef} type="text" inputMode="numeric" autoComplete="off" placeholder="dd/mm/aaaa" value={text} required={required} aria-label={label} onChange={event=>changeText(event.target.value)} onBlur={blurText} onKeyDown={event=>{if(event.key==='Escape'&&open){event.stopPropagation();setOpen(false);}}}/>
      <button ref={triggerRef} type="button" className="date-calendar-button" title={tr('openCalendar')} aria-label={tr('openCalendar')} aria-expanded={open} onClick={toggleCalendar}><Icon name="calendar"/></button>
      <input type="hidden" name={name} value={value}/>
      {open&&<div className="date-popover" role="dialog" aria-label={label} style={{top:position.top,left:position.left,width:position.width}}>
        <div className="date-popover-head"><button type="button" title={tr('previousMonth')} onClick={()=>shiftMonth(-1)} aria-label={tr('previousMonth')}>‹</button><strong>{monthLabel}</strong><button type="button" title={tr('nextMonth')} onClick={()=>shiftMonth(1)} aria-label={tr('nextMonth')}>›</button></div>
        <div className="date-weekdays">{weekdays.map((day,index)=><span key={`${day}-${index}`}>{day}</span>)}</div>
        <div className="date-grid">
          {Array.from({length:offset}).map((_,index)=><span key={`blank-${index}`}/>)}
          {Array.from({length:daysInMonth},(_,index)=>{const day=index+1;const iso=isoDate(view.year,view.month+1,day);const disabled=(!!min&&iso<min)||(!!max&&iso>max);return <button key={iso} type="button" disabled={disabled} className={`${iso===value?'is-selected ':''}${iso===today?'is-today':''}`} onClick={()=>{applyDate(iso);setOpen(false);}}>{day}</button>;})}
        </div>
      </div>}
    </div>
    {help&&<small>{help}</small>}
  </div>;
}
function Modal({title,children,onClose,wide=false}:{title:string;children:ReactNode;onClose:()=>void;wide?:boolean}){useEffect(()=>{const handler=(event:KeyboardEvent)=>{if(event.key==='Escape'){event.stopImmediatePropagation();onClose();}};document.addEventListener('keydown',handler);return()=>document.removeEventListener('keydown',handler);},[onClose]);return <div className="modal-scrim" onMouseDown={event=>{if(event.target===event.currentTarget)onClose();}}><section className={`modal-window ${wide?'modal-wide':''}`} role="dialog" aria-modal="true" aria-label={title}><header className="modal-header"><div><span className="page-eyebrow">BANKINDON</span><h2>{title}</h2></div><button className="modal-close" aria-label="Close" onClick={onClose}>×</button></header><div className="modal-body">{children}</div></section></div>}
function FormError({children}:{children:string}){return children?<div className="form-alert" role="alert">{children}</div>:null}

function Login({language,onLogin,error}:{language:Language;onLogin:(user:SessionUser)=>void;error:string}){const [loginError,setLoginError]=useState('');const [busy,setBusy]=useState(false);const [lang,setLang]=useState<Language>(language);const copy=(key:Word)=>tx(lang,key);const submit=async(event:FormEvent<HTMLFormElement>)=>{event.preventDefault();setBusy(true);setLoginError('');const form=new FormData(event.currentTarget);try{const result=await api<{user:SessionUser}>('/api/auth/login',{method:'POST',body:JSON.stringify({email:form.get('email'),password:form.get('password')})});onLogin(result.user);}catch(error){setLoginError(errorText(error,copy('error')));}finally{setBusy(false);}};return <main className="login-view"><div className="login-art"><div className="login-brand"><span className="brand-icon">B</span><span><b>bankindon</b><small>{msg(lang,'brandTag')}</small></span></div><div className="login-art-copy"><span className="page-eyebrow">FINANZAS CON CLARIDAD</span><h1>Tu cartera,<br/><em>bajo control.</em></h1><p>Una operación ordenada empieza con información que puedes leer, entender y comprobar.</p></div><div className="login-art-footer">GESTIÓN FINANCIERA · {new Date().getFullYear()}</div></div><section className="login-card"><label className="login-language"><span>{copy('language')}</span><select value={lang} onChange={event=>setLang(event.target.value as Language)}><option value="es">Español</option><option value="en">English</option><option value="fr">Français</option></select></label><div className="login-card-content"><div className="login-monogram">B</div><span className="page-eyebrow">TU ESPACIO DE TRABAJO</span><h2>{msg(lang,'welcome')}</h2><p>Accede al centro de control de tu negocio.</p><form onSubmit={submit} className="login-form"><Field label={msg(lang,'email')} name="email" type="email" required placeholder="nombre@empresa.com"/><Field label={msg(lang,'password')} name="password" type="password" required placeholder="••••••••••••"/><FormError>{loginError||error}</FormError><Button kind="primary" type="submit" disabled={busy}>{busy?copy('loading'):msg(lang,'login')} <Icon name="arrow"/></Button></form><div className="login-secure"><Icon name="check"/> Sesión protegida · Datos guardados en MySQL</div></div><footer>© {new Date().getFullYear()} BANKINDON</footer></section></main>}

function Overview({language,settings,metrics,userName,onPage,onError}:{language:Language;settings:Settings|null;metrics:Metrics|null;userName:string;onPage:(page:Page)=>void;onError:(message:string)=>void}){const [movements,setMovements]=useState<Movement[]>([]);const [loans,setLoans]=useState<Loan[]>([]);const tr=(key:Word)=>tx(language,key);useEffect(()=>{let active=true;Promise.all([api<Movement[]>('/api/cash/movements?limit=5'),api<{items:Loan[]}>('/api/loans?status=active&limit=5')]).then(([cash,book])=>{if(active){setMovements(cash);setLoans(book.items);}}).catch(error=>onError(errorText(error,tr('error'))));return()=>{active=false;};},[language,onError]);const hello=useMemo(()=>{const hour=new Date().getHours();return hour<12?tr('goodMorning'):hour<19?tr('goodAfternoon'):tr('goodEvening');},[language]);const currency=settings?.currency??'DOP';if(!metrics)return <div className="page-loading">{tr('loading')}</div>;return <div className="page-content"><PageHeading eyebrow={`${date(new Date().toISOString(),language).toLocaleUpperCase(language)} · ${settings?.companyName??'BANKINDON'}`} title={`${hello}, ${userName}`} description={tr('overviewLead')} action={<Button kind="primary" onClick={()=>onPage('loans')}><Icon name="plus"/>{tr('newLoan')}</Button>}/><div className="metric-grid-new"><MetricCard label={tr('cash')} value={money(metrics.cashAvailable,currency,language)} note={`${tr('capital')}: ${money(metrics.contributedCapital,currency,language)}`} icon="bank" tone="navy"/><MetricCard label={tr('portfolio')} value={money(metrics.principalOutstanding,currency,language)} note={`${metrics.activeLoans} ${tr('activeLoans').toLowerCase()}`} icon="loan" tone="blue"/><MetricCard label={tr('income')} value={money(metrics.collectedIncome,currency,language)} note={`${tr('net')}: ${money(metrics.netProfitCollected,currency,language)}`} icon="report" tone="green"/><MetricCard label={tr('pendingIncome')} value={money(metrics.accruedPending,currency,language)} note={`${tr('expenses')}: ${money(metrics.expenses,currency,language)}`} icon="clock" tone="gold"/><MetricCard label={tr('averageRate')} value={`${(metrics.averageInterestRate??0).toFixed(2)}%`} note={metrics.activeLoans>0?`${tr('weightedRate')}: ${(metrics.weightedInterestRate??0).toFixed(2)}%`:tr('noLoans')} icon="percent" tone="blue"/></div>
    <div className="quick-actions"><span className="quick-label">{tr('quickActions')}</span><button onClick={()=>onPage('clients')}><i className="quick-icon quick-blue"><Icon name="people"/></i><span><b>{tr('newClient')}</b><small>Registrar perfil y documentación</small></span><Icon name="arrow"/></button><button onClick={()=>onPage('payments')}><i className="quick-icon quick-green"><Icon name="payments"/></i><span><b>{tr('registerPayment')}</b><small>Vista previa antes de confirmar</small></span><Icon name="arrow"/></button><button onClick={()=>onPage('banki')}><i className="quick-icon quick-gold"><Icon name="bank"/></i><span><b>{tr('cashbook')}</b><small>Capital, caja y gastos del negocio</small></span><Icon name="arrow"/></button></div>
    <div className="dashboard-columns"><Card className="activity-card"><div className="section-title"><div><span className="page-eyebrow">BANKINDON · CAJA ÚNICA</span><h2>{tr('recentActivity')}</h2></div><Button kind="quiet" onClick={()=>onPage('banki')}>{tr('seeAll')} <Icon name="arrow"/></Button></div>{movements.length?movements.map(item=><MovementRow key={item.id} item={item} currency={currency} language={language}/>):<Empty title={tr('noData')} description={tr('reportsLead')}/>}</Card><Card className="loans-preview-card"><div className="section-title"><div><span className="page-eyebrow">CARTERA</span><h2>{tr('activeLoans')}</h2></div><Button kind="quiet" onClick={()=>onPage('loans')}>{tr('seeAll')} <Icon name="arrow"/></Button></div>{loans.length?loans.map(loan=><button className="mini-loan-row" key={loan.id} onClick={()=>onPage('loans')}><span className="mini-avatar">{initials(`${loan.firstName} ${loan.lastName}`)}</span><span className="mini-loan-name"><b>{loan.firstName} {loan.lastName}</b><small>#{loan.id} · {productName(loan.product,language)}{loan.currency!==currency?` · ${loan.currency}`:''}</small></span><span className="mini-loan-amount"><b>{money(loan.principal_outstanding,loan.currency,language)}</b><small>{loan.baseCurrency&&loan.currency!==loan.baseCurrency&&loan.basePrincipalOutstanding?`≈ ${money(loan.basePrincipalOutstanding,loan.baseCurrency,language)}`:tr('balance')}</small></span></button>):<Empty title={tr('noLoans')} description={msg(language,'loansIntro')}/>}</Card></div>
  </div>}
function MovementRow({item,currency,language}:{item:Movement;currency:string;language:Language}){const fxOriginal=item.originalCurrency&&item.originalAmount&&item.originalCurrency!==currency?` · ${money(item.originalAmount,item.originalCurrency,language)}`:'';return <div className="movement-entry"><span className={`movement-sign ${item.direction}`}>{item.direction==='in'?'+':'−'}</span><span className="movement-copy"><b>{item.description}</b><small>{date(item.occurredAt,language)} · {item.type.replaceAll('_',' ')}{fxOriginal}</small></span><strong className={item.direction}>{item.direction==='in'?'+':'−'}{money(item.amount,currency,language)}</strong></div>}

function ClientsPage({language,role,currency,settings,query,onChanged,onError}:{language:Language;role:SessionUser['role'];currency:string;settings:Settings|null;query:string;onChanged:()=>void;onError:(message:string)=>void}){const tr=(key:Word)=>tx(language,key);const [items,setItems]=useState<Client[]>([]);const [total,setTotal]=useState(0);const [search,setSearch]=useState(query);const [dialog,setDialog]=useState<'create'|'import'|null>(null);const [selected,setSelected]=useState<Client|null>(null);const reload=useCallback(async()=>{try{const result=await api<{items:Client[];total:number}>(`/api/clients?limit=100&search=${encodeURIComponent(search)}`);setItems(result.items);setTotal(result.total);}catch(error){onError(errorText(error,tr('error')));}},[search,language,onError]);useEffect(()=>{const timer=setTimeout(()=>void reload(),160);return()=>clearTimeout(timer);},[reload]);useEffect(()=>setSearch(query),[query]);const collector=role==='collector';return <div className="page-content"><PageHeading eyebrow="RELACIONES · CARTERA" title={msg(language,'navClients')} description={msg(language,'profilesDescription')} action={<div className="button-row">{!collector&&<Button onClick={()=>setDialog('import')}>{tr('import')}</Button>}<Button kind="primary" onClick={()=>setDialog('create')}><Icon name="plus"/>{tr('newClient')}</Button></div>}/><Card className="list-surface"><div className="list-toolbar"><div className="list-heading"><strong>{total.toLocaleString(language==='es'?'es-DO':language==='fr'?'fr-FR':'en-US')} <span>{tr('clients').toLowerCase()}</span></strong><small>{language==='es'?'Abre una ficha para ver garantías y préstamos.':language==='fr'?'Ouvrez un profil pour voir les garanties et les prêts.':'Open a profile to see guarantees and loans.'}</small></div><label className="list-search"><Icon name="search"/><input value={search} onChange={event=>setSearch(event.target.value)} placeholder={tr('searchClient')}/>{search&&<button onClick={()=>setSearch('')} aria-label={tr('clear')}>×</button>}</label></div>{items.length?<><div className="client-card-list">{items.map(client=><button className="client-list-card" key={client.id} onClick={()=>setSelected(client)}><span className="client-avatar-large">{initials(`${client.firstName} ${client.lastName}`)}</span><span className="client-card-main"><strong>{client.firstName} {client.lastName}</strong><small>{client.documentType} · {client.documentNumber}</small><span>{client.phone}{client.email?` · ${client.email}`:''}</span></span><span className={`state-tag ${client.status==='active'?'state-active':'state-muted'}`}>{client.status==='active'?tr('active'):msg(language,'inactive')}</span><Icon name="arrow"/></button>)}</div><div className="list-footer">{language==='es'?`Mostrando ${items.length} de ${total} registros`:`Showing ${items.length} of ${total}`}</div></>:<Empty title={search?tr('noMatch'):tr('noClients')} description={msg(language,'emptyClientsHint')} action={!search&&<Button kind="primary" onClick={()=>setDialog('create')}><Icon name="plus"/>{tr('newClient')}</Button>}/>}</Card>{dialog==='create'&&<ClientCreate language={language} onClose={()=>setDialog(null)} onCreated={()=>{setDialog(null);void reload();onChanged();}} onError={onError}/ >}{dialog==='import'&&<ClientImport language={language} onClose={()=>setDialog(null)} onCreated={()=>{setDialog(null);void reload();onChanged();}} onError={onError}/ >}{selected&&<ClientProfileView client={selected} language={language} currency={currency} settings={settings} role={role} onClose={()=>setSelected(null)} onChanged={()=>{void reload();onChanged();}} onError={onError}/>}</div>}

function ClientCreate({language,onClose,onCreated,onError}:{language:Language;onClose:()=>void;onCreated:()=>void;onError:(message:string)=>void}){const tr=(key:Word)=>tx(language,key);const[busy,setBusy]=useState(false);const[error,setError]=useState('');const[front,setFront]=useState<File|null>(null);const[back,setBack]=useState<File|null>(null);const read=async(file:File,side:'front'|'back')=>new Promise<{side:'front'|'back';fileName:string;dataUrl:string}>((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve({side,fileName:file.name,dataUrl:String(reader.result)});reader.onerror=()=>reject(new Error(tr('error')));reader.readAsDataURL(file);});const submit=async(event:FormEvent<HTMLFormElement>)=>{event.preventDefault();const form=new FormData(event.currentTarget);const clientName=`${String(form.get('firstName')??'')} ${String(form.get('lastName')??'')}`.trim();const message=language==='es'?`Vas a crear el cliente ${clientName}, documento ${String(form.get('documentNumber')??'')}, teléfono ${String(form.get('phone')??'')}. ¿Confirmas guardar estos datos?`:language==='fr'?`Vous allez créer le client ${clientName}, document ${String(form.get('documentNumber')??'')}, téléphone ${String(form.get('phone')??'')}. Confirmer l’enregistrement ?`:`You are about to create client ${clientName}, document ${String(form.get('documentNumber')??'')}, phone ${String(form.get('phone')??'')}. Confirm saving these details?`;if(!window.confirm(message))return;setBusy(true);setError('');try{const documents=await Promise.all([front&&read(front,'front'),back&&read(back,'back')].filter(Boolean) as Array<Promise<{side:'front'|'back';fileName:string;dataUrl:string}>>);await api('/api/clients',{method:'POST',body:JSON.stringify({firstName:form.get('firstName'),lastName:form.get('lastName'),countryCode:form.get('countryCode'),documentType:form.get('documentType'),documentNumber:form.get('documentNumber'),phone:form.get('phone'),email:form.get('email'),address:form.get('address'),documents})});onCreated();}catch(error){const text=errorText(error,tr('error'));setError(text);onError(text);}finally{setBusy(false);}};const docOptions=clientDocumentOptions;const[country,setCountry]=useState('DO');return <Modal title={tr('newClient')} onClose={onClose} wide><form className="form-layout" onSubmit={submit}><div className="form-grid"><Field label={tr('firstName')} name="firstName" required/><Field label={tr('lastName')} name="lastName" required/><label className="form-field"><span>{tr('country')}</span><select name="countryCode" value={country} onChange={event=>setCountry(event.target.value)}><option value="DO">{tr('countryDO')}</option><option value="ES">{tr('countryES')}</option><option value="US">{tr('countryUS')}</option><option value="OT">{tr('countryOT')}</option></select></label><label className="form-field"><span>{tr('documentType')}</span><select name="documentType">{docOptions(country).map(([value,label])=><option key={value} value={value}>{label}</option>)}</select></label><Field label={tr('documentNumber')} name="documentNumber" required/><Field label={tr('phone')} name="phone" required/><Field label={tr('email')} name="email" type="email"/><Field label={tr('address')} name="address"/></div><section className="document-upload"><div><strong>{tr('documents')}</strong><small>{tr('imageHelp')}</small></div><div className="upload-pair"><label className="upload-slot"><span>{tr('front')}</span><input type="file" accept="image/jpeg,image/png,image/webp" onChange={event=>setFront(event.target.files?.[0]??null)}/>{front&&<small>{front.name}</small>}</label><label className="upload-slot"><span>{tr('back')}</span><input type="file" accept="image/jpeg,image/png,image/webp" onChange={event=>setBack(event.target.files?.[0]??null)}/>{back&&<small>{back.name}</small>}</label></div><small className="privacy-note">{tr('privacy')}</small></section><FormError>{error}</FormError><div className="modal-actions"><Button onClick={onClose}>{tr('cancel')}</Button><Button kind="primary" type="submit" disabled={busy}>{busy?tr('loading'):tr('create')} <Icon name="arrow"/></Button></div></form></Modal>}

function ClientImport({language,onClose,onCreated,onError}:{language:Language;onClose:()=>void;onCreated:()=>void;onError:(message:string)=>void}){const tr=(key:Word)=>tx(language,key);const[csv,setCsv]=useState('');const[report,setReport]=useState<Record<string,unknown>|null>(null);const[error,setError]=useState('');const[busy,setBusy]=useState(false);const preview=async()=>{setBusy(true);try{setReport(await api<Record<string,unknown>>('/api/clients/import/preview',{method:'POST',body:JSON.stringify({csv})}));}catch(error){const text=errorText(error,tr('error'));setError(text);onError(text);}finally{setBusy(false);}};const submit=async()=>{setBusy(true);try{await api('/api/clients/import',{method:'POST',body:JSON.stringify({csv})});onCreated();}catch(error){const text=errorText(error,tr('error'));setError(text);onError(text);}finally{setBusy(false);}};return <Modal title={tr('import')} onClose={onClose} wide><div className="form-layout"><p className="form-intro">{msg(language,'importClientsHelp')}</p><label className="form-field"><span>CSV</span><textarea rows={8} value={csv} onChange={event=>{setCsv(event.target.value);setReport(null);}} placeholder="nombre,apellidos,tipo_documento,identificacion,telefono"/></label><FormError>{error}</FormError>{report&&<div className="simulation-panel"><strong>{tr('review')}</strong><span>{tr('valid')}: {String(report.valid??0)} · {tr('duplicates')}: {String(report.duplicates??0)} · {tr('invalid')}: {String(report.invalid??0)}</span></div>}<div className="modal-actions"><Button onClick={onClose}>{tr('cancel')}</Button>{report?<Button kind="primary" onClick={()=>void submit()} disabled={busy||Number(report.valid)===0}>{busy?tr('loading'):tr('confirmImport')}</Button>:<Button kind="primary" onClick={()=>void preview()} disabled={busy||!csv}>{busy?tr('loading'):tr('review')}</Button>}</div></div></Modal>}

function ClientProfileView({client,language,currency,settings,role,onClose,onChanged,onError}:{client:Client;language:Language;currency:string;settings:Settings|null;role:SessionUser['role'];onClose:()=>void;onChanged:()=>void;onError:(message:string)=>void}){
  const tr=(key:Word)=>tx(language,key);
  const [profile,setProfile]=useState<ClientProfile|null>(null);
  const [tab,setTab]=useState<'active'|'paid'>('active');
  const [guarantee,setGuarantee]=useState(false);
  const [showDocuments,setShowDocuments]=useState(false);
  const [loanDetail,setLoanDetail]=useState<Loan|null>(null);
  const [creatingLoan,setCreatingLoan]=useState(false);
  const [payingLoan,setPayingLoan]=useState<Loan|null>(null);
  const [pickLoanToPay,setPickLoanToPay]=useState(false);
  const [completedReceipt,setCompletedReceipt]=useState<PaymentReceiptData|null>(null);
  const [editing,setEditing]=useState(false);
  const [deleting,setDeleting]=useState(false);
  const loadProfile=useCallback(()=>api<ClientProfile>(`/api/clients/${client.id}`).then(setProfile).catch(error=>onError(errorText(error,tr('error')))),[client.id,language,onError]);
  useEffect(()=>{void loadProfile();},[loadProfile]);
  if(!profile)return <Modal title={tr('details')} onClose={onClose}><div className="page-loading">{tr('loading')}</div></Modal>;
  const person=profile.client;
  const activeLoans=profile.loans.filter(loan=>loan.status==='active');
  const loanList=profile.loans.filter(loan=>tab==='active'?loan.status==='active'||loan.status==='paused':loan.status==='paid');
  const canManage=role!=='collector';
  return <Modal title={`${person.firstName} ${person.lastName}`} onClose={onClose} wide>
    <div className="profile-layout">
      <div className="profile-lead">
        <span className="client-avatar-large profile-avatar">{initials(`${person.firstName} ${person.lastName}`)}</span>
        <div>
          <span className={`state-tag ${person.status==='active'?'state-active':'state-muted'}`}>{person.status==='active'?tr('active'):msg(language,'inactive')}</span>
          <h3>{person.documentType} · {person.documentNumber}</h3>
          <p>{person.phone}{person.email?` · ${person.email}`:''}</p>
          <div className="button-row">
            {canManage&&person.status==='active'&&<Button kind="primary" onClick={()=>setCreatingLoan(true)}><Icon name="plus"/>{tr('newLoan')}</Button>}
            {activeLoans.length>0&&<Button kind={canManage?'secondary':'primary'} onClick={()=>activeLoans.length===1?setPayingLoan(activeLoans[0]):setPickLoanToPay(true)}>{tr('registerPayment')} <Icon name="arrow"/></Button>}
            {canManage&&<Button kind="quiet" onClick={()=>setShowDocuments(true)}>{tr('documents')}</Button>}
            {canManage&&<Button kind="quiet" onClick={()=>setEditing(true)}>{tr('edit')}</Button>}
            {canManage&&<Button kind="danger" onClick={()=>setDeleting(true)}>{tr('delete')}</Button>}
          </div>
        </div>
      </div>
      <div className="profile-facts">
        <Fact label={tr('phone')} value={person.phone}/>
        <Fact label={tr('email')} value={person.email??'—'}/>
        <Fact label={tr('address')} value={person.address??'—'}/>
        <Fact label={tr('birthDate')} value={person.birthDate?date(person.birthDate,language):'—'}/>
        <Fact label={tr('guarantor')} value={person.guarantor?`${person.guarantor.firstName} ${person.guarantor.lastName} · ${person.guarantor.documentNumber}`:'—'}/>
      </div>
      <Card>
        <div className="section-title">
          <div><span className="page-eyebrow">RELACIÓN DE GARANTÍA</span><h2>{tr('guarantees')} <small>({profile.guarantees.length})</small></h2></div>
          {canManage&&<Button onClick={()=>setGuarantee(true)}><Icon name="plus"/>{tr('create')}</Button>}
        </div>
        {profile.guarantees.length?<div className="guarantee-list">{profile.guarantees.map(item=><div key={item.id}><b>{item.guaranteeType}</b><span>{item.description}</span><small>{item.loanId?`Préstamo #${item.loanId}`:'Garantía del cliente'} · {item.status}</small>{item.estimatedValue&&<strong>{money(item.estimatedValue,currency,language)}</strong>}</div>)}</div>:<p className="subtle-copy">{msg(language,'noGuarantees')}</p>}
      </Card>
      <Card>
        <div className="segmented-control">
          <button className={tab==='active'?'selected':''} onClick={()=>setTab('active')}>{tr('activeLoanList')} <b>{profile.loanCounts.active}</b></button>
          <button className={tab==='paid'?'selected':''} onClick={()=>setTab('paid')}>{tr('paidLoanList')} <b>{profile.loanCounts.paid}</b></button>
        </div>
        {loanList.length?loanList.map(loan=><div className="profile-loan-row" key={loan.id}><button type="button" className="profile-loan-main" onClick={()=>setLoanDetail(loan)}><div><b>#{loan.id} · {productName(loan.product,language)}{loan.currency!==currency?` · ${loan.currency}`:''}</b><small>{tr('currentRate')}: {loan.monthlyRate}% · {loan.nextDueDate?`${tr('due')}: ${date(loan.nextDueDate,language)}`:`${tr('firstDue')}: ${date(loan.firstDueDate,language)}`}{loan.baseCurrency&&loan.currency!==loan.baseCurrency&&loan.basePrincipalOutstanding?` · ≈ ${money(loan.basePrincipalOutstanding,loan.baseCurrency,language)}`:''}</small></div><strong>{money(loan.principal_outstanding,loan.currency,language)}</strong></button>{loan.status==='active'&&<Button kind="quiet" onClick={()=>setPayingLoan(loan)}>{tr('registerPayment')}</Button>}</div>):<p className="subtle-copy">{tab==='active'?msg(language,'noActiveLoans'):tr('noLoans')}</p>}
      </Card>
      <Button kind="quiet" onClick={()=>onClose()}>{tr('cancel')}</Button>
      {showDocuments&&<ClientDocuments clientId={person.id} language={language} onClose={()=>setShowDocuments(false)} onError={onError}/>}
      {loanDetail&&<LoanProfile loan={loanDetail} language={language} currency={currency} role={role} companyName={settings?.companyName??'Bankindon'} onClose={()=>setLoanDetail(null)} onError={onError} onChanged={()=>{setLoanDetail(null);onChanged();void loadProfile();}}/>}
      {creatingLoan&&<LoanCreate language={language} currency={currency} settings={settings} initialClientId={person.id} onClose={()=>setCreatingLoan(false)} onCreated={()=>{setCreatingLoan(false);onChanged();void loadProfile();}} onError={onError}/>}
      {pickLoanToPay&&<ClientActiveLoansModal clientName={`${person.firstName} ${person.lastName}`} loans={activeLoans} language={language} currency={currency} onSelect={loan=>{setPickLoanToPay(false);setPayingLoan(loan);}} onClose={()=>setPickLoanToPay(false)}/>}
      {payingLoan&&<PaymentModal loan={payingLoan} language={language} currency={currency} onClose={()=>setPayingLoan(null)} onCompleted={receipt=>{setPayingLoan(null);setCompletedReceipt(receipt);onChanged();void loadProfile();}}/>}
      {completedReceipt&&<PaymentReceiptModal receipt={completedReceipt} companyName={settings?.companyName??'Bankindon'} language={language} onSelectLoanForPayment={nextLoan=>{setCompletedReceipt(null);setPayingLoan(nextLoan);}} onClose={()=>setCompletedReceipt(null)}/>}
      {guarantee&&<GuaranteeCreate clientId={person.id} loans={profile.loans} language={language} onClose={()=>setGuarantee(false)} onCreated={()=>{setGuarantee(false);void loadProfile();}} onError={onError}/>}
      {editing&&<ClientEdit client={person} language={language} onClose={()=>setEditing(false)} onSaved={()=>{setEditing(false);onChanged();void loadProfile();}} onError={onError}/>}
      {deleting&&<ClientDeleteDialog client={person} loanCount={profile.loanCounts.all} language={language} onClose={()=>setDeleting(false)} onDeleted={()=>{onChanged();onClose();}} onError={onError}/>}
    </div>
  </Modal>
}

function ClientEdit({client,language,onClose,onSaved,onError}:{client:ClientProfile['client'];language:Language;onClose:()=>void;onSaved:()=>void;onError:(message:string)=>void}){
  const tr=(key:Word)=>tx(language,key);
  const initialCountry=client.countryCode||'DO';
  const initialOptions=clientDocumentOptions(initialCountry);
  const [country,setCountry]=useState(initialCountry);
  const [documentType,setDocumentType]=useState(initialOptions.some(([value])=>value===client.documentType)?client.documentType:initialOptions[0][0]);
  const [status,setStatus]=useState(client.status==='inactive'?'inactive':'active');
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const documentOptions=clientDocumentOptions(country);
  const changeCountry=(value:string)=>{setCountry(value);const options=clientDocumentOptions(value);if(!options.some(([option])=>option===documentType))setDocumentType(options[0][0]);};
  const submit=async(event:FormEvent<HTMLFormElement>)=>{
    event.preventDefault();setBusy(true);setError('');
    const form=new FormData(event.currentTarget);
    try{
      await api(`/api/clients/${client.id}`,{method:'PATCH',body:JSON.stringify({firstName:form.get('firstName'),lastName:form.get('lastName'),countryCode:country,documentType,documentNumber:form.get('documentNumber'),phone:form.get('phone'),email:form.get('email'),address:form.get('address'),birthDate:form.get('birthDate'),status})});
      onSaved();
    }catch(error){const message=errorText(error,tr('error'));setError(message);onError(message);}
    finally{setBusy(false);}
  };
  return <Modal title={tr('editClient')} onClose={onClose} wide>
    <form className="form-layout" onSubmit={submit}>
      <div className="form-grid">
        <Field label={tr('firstName')} name="firstName" defaultValue={client.firstName} required/>
        <Field label={tr('lastName')} name="lastName" defaultValue={client.lastName} required/>
        <label className="form-field"><span>{tr('country')}</span><select name="countryCode" value={country} onChange={event=>changeCountry(event.target.value)}><option value="DO">{tr('countryDO')}</option><option value="ES">{tr('countryES')}</option><option value="US">{tr('countryUS')}</option><option value="OT">{tr('countryOT')}</option></select></label>
        <label className="form-field"><span>{tr('documentType')}</span><select name="documentType" value={documentType} onChange={event=>setDocumentType(event.target.value)}>{documentOptions.map(([value,label])=><option key={value} value={value}>{label}</option>)}</select></label>
        <Field label={tr('documentNumber')} name="documentNumber" defaultValue={client.documentNumber} required/>
        <Field label={tr('phone')} name="phone" defaultValue={client.phone} required/>
        <Field label={tr('email')} name="email" type="email" defaultValue={client.email??''}/>
        <Field label={tr('address')} name="address" defaultValue={client.address??''}/>
        <DateField label={tr('birthDate')} name="birthDate" defaultValue={client.birthDate??''} language={language} max={localTodayIso()}/>
        <label className="form-field"><span>{tr('status')}</span><select name="status" value={status} onChange={event=>setStatus(event.target.value==='inactive'?'inactive':'active')}><option value="active">{tr('active')}</option><option value="inactive">{msg(language,'inactive')}</option></select></label>
      </div>
      <FormError>{error}</FormError>
      <div className="modal-actions"><Button onClick={onClose}>{tr('cancel')}</Button><Button kind="primary" type="submit" disabled={busy}>{busy?tr('loading'):tr('save')}</Button></div>
    </form>
  </Modal>
}

function ClientDeleteDialog({client,loanCount,language,onClose,onDeleted,onError}:{client:ClientProfile['client'];loanCount:number;language:Language;onClose:()=>void;onDeleted:()=>void;onError:(message:string)=>void}){
  const tr=(key:Word)=>tx(language,key);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const blocked=loanCount>0;
  const submit=async()=>{
    setBusy(true);setError('');
    try{await api(`/api/clients/${client.id}`,{method:'DELETE'});onDeleted();}
    catch(error){const message=errorText(error,tr('error'));setError(message);onError(message);}
    finally{setBusy(false);}
  };
  return <Modal title={tr('deleteClient')} onClose={onClose}>
    <div className="form-layout">
      <p className="subtle-copy">{blocked?tr('deleteBlocked'):tr('deleteWarning')}</p>
      <div className="profile-facts">
        <Fact label={tr('client')} value={`${client.firstName} ${client.lastName}`}/>
        <Fact label={tr('document')} value={`${client.documentType} ${client.documentNumber}`}/>
        <Fact label={tr('loan')} value={String(loanCount)}/>
      </div>
      <FormError>{error}</FormError>
      <div className="modal-actions"><Button onClick={onClose}>{tr('cancel')}</Button>{!blocked&&<Button kind="danger" onClick={()=>void submit()} disabled={busy}>{busy?tr('loading'):tr('confirmDelete')}</Button>}</div>
    </div>
  </Modal>
}
function Fact({label,value}:{label:string;value:string}){return <div className="fact-item"><small>{label}</small><strong>{value}</strong></div>}
function GuaranteeCreate({clientId,loans,language,onClose,onCreated,onError}:{clientId:string;loans:Loan[];language:Language;onClose:()=>void;onCreated:()=>void;onError:(message:string)=>void}){const tr=(key:Word)=>tx(language,key);const[error,setError]=useState('');const[busy,setBusy]=useState(false);const submit=async(event:FormEvent<HTMLFormElement>)=>{event.preventDefault();setBusy(true);const form=new FormData(event.currentTarget);try{await api(`/api/clients/${clientId}/guarantees`,{method:'POST',body:JSON.stringify({guaranteeType:form.get('guaranteeType'),description:form.get('description'),estimatedValue:form.get('estimatedValue')||'',loanId:form.get('loanId')?Number(form.get('loanId')):null,notes:form.get('notes')||''})});onCreated();}catch(error){setError(errorText(error,tr('error')));onError(errorText(error,tr('error')));}finally{setBusy(false);}};return <Modal title={tr('guarantees')} onClose={onClose}><form className="form-layout" onSubmit={submit}><Field label={msg(language,'guaranteeType')} name="guaranteeType" required/><Field label={msg(language,'guaranteeDescription')} name="description" required/><Field label={msg(language,'estimatedValue')} name="estimatedValue" type="number" min="0" step="0.01"/><SelectField label={tr('loan')} name="loanId"><option value="">Garantía general de este cliente</option>{loans.map(loan=><option key={loan.id} value={loan.id}>#{loan.id} · {productName(loan.product,language)}</option>)}</SelectField><Field label={tr('note')} name="notes"/><FormError>{error}</FormError><div className="modal-actions"><Button onClick={onClose}>{tr('cancel')}</Button><Button kind="primary" type="submit" disabled={busy}>{busy?tr('loading'):tr('save')}</Button></div></form></Modal>}

function LoansPage({language,currency,settings,role,query,onError}:{language:Language;currency:string;settings:Settings|null;role:SessionUser['role'];query:string;onError:(message:string)=>void}){const tr=(key:Word)=>tx(language,key);const[items,setItems]=useState<Loan[]>([]);const[total,setTotal]=useState(0);const[search,setSearch]=useState('');const[status,setStatus]=useState('all');const[product,setProduct]=useState('all');const[sort,setSort]=useState('recent');const[create,setCreate]=useState(false);const[detail,setDetail]=useState<Loan|null>(null);const reload=useCallback(async()=>{try{const result=await api<{items:Loan[];total:number}>(`/api/loans?status=all&search=${encodeURIComponent(search)}&limit=100&offset=0`);setItems(result.items);setTotal(result.total);}catch(error){onError(errorText(error,tr('error')));}},[search,language,onError]);const loadMore=async()=>{try{const result=await api<{items:Loan[];total:number}>(`/api/loans?status=all&search=${encodeURIComponent(search)}&limit=100&offset=${items.length}`);setItems(previous=>[...previous,...result.items]);setTotal(result.total);}catch(error){onError(errorText(error,tr('error')));}};useEffect(()=>{const timer=setTimeout(()=>void reload(),150);return()=>clearTimeout(timer);},[reload]);useEffect(()=>setSearch(query),[query]);const statusItems=items.filter(item=>status==='all'?item.status!=='cancelled':item.status===status);const filtered=statusItems.filter(item=>(product==='all'||item.product===product)&&(!search||`${item.firstName} ${item.lastName} ${item.documentNumber} ${item.id}`.toLocaleLowerCase(language).includes(search.toLocaleLowerCase(language))));const sorted=[...filtered].sort((a,b)=>sort==='name'?`${a.firstName} ${a.lastName}`.localeCompare(`${b.firstName} ${b.lastName}`,language):sort==='balance'?Number(b.principal_outstanding)-Number(a.principal_outstanding):sort==='due'?(a.nextDueDate??a.firstDueDate).localeCompare(b.nextDueDate??b.firstDueDate):new Date(b.createdAt).getTime()-new Date(a.createdAt).getTime());const canCreate=role!=='collector';const statuses=['all','active','paused','paid'];const products:['all'|Product,string][]=[['all','allProducts'],['traditional','traditional'],['periodic_interest','periodic'],['fixed_periodic_interest','fixed']];return <div className="page-content"><PageHeading eyebrow="CARTERA · CRÉDITO" title={msg(language,'navLoans')} description={msg(language,'loansIntro')} action={canCreate&&<Button kind="primary" onClick={()=>setCreate(true)}><Icon name="plus"/>{tr('newLoan')}</Button>}/><Card className="loan-workspace"><div className="loan-toolbar-new"><div><span className="page-eyebrow">{tr('filters')}</span><strong>{sorted.length} <small>/ {total}</small></strong></div><label className="list-search"><Icon name="search"/><input value={search} onChange={event=>setSearch(event.target.value)} placeholder={tr('searchLoan')}/>{search&&<button onClick={()=>setSearch('')}>×</button>}</label></div><div className="filter-bar"><span>{tr('status')}</span>{statuses.map(value=><button key={value} className={status===value?'selected':''} onClick={()=>setStatus(value)}>{value==='all'?tr('all'):tr(value as Word)} <b>{items.filter(item=>value==='all'?item.status!=='cancelled':item.status===value).length}</b></button>)}</div><div className="filter-bar product-bar"><span>{tr('product')}</span>{products.map(([value,key])=><button key={value} className={product===value?'selected':''} onClick={()=>setProduct(value)}>{tr(key as Word)} <b>{value==='all'?statusItems.length:statusItems.filter(item=>item.product===value).length}</b></button>)}</div><div className="loan-sort-row"><span>{sorted.length} {language==='es'?'préstamos encontrados':'loans found'}</span><label>{language==='es'?'Ordenar':'Sort'}<select value={sort} onChange={event=>setSort(event.target.value)}><option value="recent">{msg(language,'sortRecent')}</option><option value="name">{msg(language,'sortName')}</option><option value="due">{msg(language,'sortDue')}</option><option value="balance">{msg(language,'sortBalance')}</option></select></label></div>{sorted.length?<><div className="loan-results">{sorted.map(loan=><button className={`loan-result-card ${Number(loan.overdueCount??0)>0?'loan-result-overdue':''}`} key={loan.id} onClick={()=>setDetail(loan)}><div className="loan-result-head"><span className="client-avatar-large">{initials(`${loan.firstName} ${loan.lastName}`)}</span><span className="loan-client-copy"><strong>{loan.firstName} {loan.lastName}</strong><small>{tr('document')} · {loan.documentNumber}</small></span><span className={`state-tag ${loan.status==='active'?'state-active':loan.status==='paused'?'state-paused':'state-muted'}`}>{tr(loan.status as Word)}</span>{Number(loan.overdueCount??0)>0&&<span className="state-tag state-danger">{language==='es'?`EN MORA · ${loan.overdueCount}`:language==='fr'?`EN RETARD · ${loan.overdueCount}`:`OVERDUE · ${loan.overdueCount}`}</span>}</div><div className="loan-result-product"><span>{productName(loan.product,language)} <i>·</i> #{loan.id}{loan.currency!==currency?` · ${loan.currency}`:''}</span><strong>{money(loan.principal_outstanding,loan.currency,language)}<small>{loan.baseCurrency&&loan.currency!==loan.baseCurrency&&loan.basePrincipalOutstanding?`≈ ${money(loan.basePrincipalOutstanding,loan.baseCurrency,language)}`:tr('balance')}</small></strong></div><div className="loan-result-foot"><span>{tr('due')}: {loan.nextDueDate?date(loan.nextDueDate,language):loan.status==='paid'?'—':date(loan.firstDueDate,language)}</span><span>{tr('accrued')}: {money(loan.incomePending,loan.currency,language)}</span><b>{tr('details')} <Icon name="arrow"/></b></div></button>)}</div>{items.length<total&&<div className="load-more-row"><Button onClick={()=>void loadMore()}>{language==='es'?'Cargar más préstamos':language==='fr'?'Charger plus de prêts':'Load more loans'} · {items.length}/{total}</Button></div>}</>:<Empty title={items.length?tr('noMatch'):tr('noLoans')} description={tr('searchLoan')}/>}</Card>{create&&<LoanCreate language={language} currency={currency} settings={settings} onClose={()=>setCreate(false)} onCreated={()=>{setCreate(false);void reload();}} onError={onError}/ >}{detail&&<LoanProfile loan={detail} language={language} currency={currency} role={role} companyName={settings?.companyName??'Bankindon'} onClose={()=>setDetail(null)} onError={onError} onChanged={()=>void reload()}/>}</div>}

function LoanCreate({language,currency,settings,initialClientId='',onClose,onCreated,onError}:{language:Language;currency:string;settings:Settings|null;initialClientId?:string;onClose:()=>void;onCreated:()=>void;onError:(message:string)=>void}){const tr=(key:Word)=>tx(language,key);const baseCurrency=(settings?.currency??currency) as 'DOP'|'USD'|'EUR';const[clients,setClients]=useState<Client[]>([]);const[clientId,setClientId]=useState(initialClientId);const[product,setProduct]=useState<Product>('traditional');const[loanCurrency,setLoanCurrency]=useState<'DOP'|'USD'|'EUR'>(baseCurrency);const[exchangeRate,setExchangeRate]=useState('');const[principalInput,setPrincipalInput]=useState('');const[preview,setPreview]=useState<SimulationPreview|null>(null);const[error,setError]=useState('');const[busy,setBusy]=useState(false);useEffect(()=>{api<{items:Client[]}>('/api/clients?limit=100').then(result=>setClients(result.items)).catch(error=>setError(errorText(error,tr('error'))));},[language]);const selectedClient=clients.find(client=>String(client.id)===clientId);const fxMode=getFxDirection(baseCurrency,loanCurrency);const liveBasePreview=loanCurrency!==baseCurrency?previewBaseAmount(principalInput,baseCurrency,loanCurrency,exchangeRate):null;const makePayload=(form:HTMLFormElement)=>{const data=new FormData(form);const disbursement=String(data.get('disbursementDate')||'');return{clientId:Number(data.get('clientId')),product,currency:loanCurrency,exchangeRate:loanCurrency===baseCurrency?undefined:String(data.get('exchangeRate')??exchangeRate),principal:String(data.get('principal')),monthlyRate:String(data.get('monthlyRate')),installmentCount:product==='traditional'?Number(data.get('installmentCount')):undefined,frequency:product==='traditional'?String(data.get('frequency')):undefined,firstDueDate:String(data.get('firstDueDate')),graceDays:Number(data.get('graceDays')??settings?.graceDaysDefault??0),notes:String(data.get('notes')??''),disbursementDate:disbursement||undefined};};const submit=async(event:FormEvent<HTMLFormElement>)=>{event.preventDefault();setBusy(true);setError('');try{const payload=makePayload(event.currentTarget);if(!preview){setPreview(await api<SimulationPreview>('/api/loans/preview',{method:'POST',body:JSON.stringify(payload)}));return;}if(!window.confirm(language==='es'?`Vas a crear y desembolsar un préstamo ${productName(product,language)} para ${selectedClient?`${selectedClient.firstName} ${selectedClient.lastName}`:'el cliente seleccionado'}, por ${money(payload.principal,loanCurrency,language)}. Se registrarán las condiciones y el calendario mostrado y se descontará el capital de caja. ¿Confirmas el desembolso?`:language==='fr'?`Vous allez créer et décaisser un prêt ${productName(product,language)} pour ${selectedClient?`${selectedClient.firstName} ${selectedClient.lastName}`:'le client sélectionné'}, de ${money(payload.principal,loanCurrency,language)}. Les conditions et l’échéancier affichés seront enregistrés et le capital sera déduit de la caisse. Confirmer ?`:`You are about to create and disburse a ${productName(product,language)} loan for ${selectedClient?`${selectedClient.firstName} ${selectedClient.lastName}`:'the selected client'}, for ${money(payload.principal,loanCurrency,language)}. The displayed terms and schedule will be saved and principal deducted from cash. Confirm disbursement?`))return;await api('/api/loans',{method:'POST',body:JSON.stringify(payload)});onCreated();}catch(error){const text=errorText(error,tr('error'));setError(text);onError(text);}finally{setBusy(false);}};const freq:Record<string,Word>={month:'monthly',fortnight:'fortnightly',week:'weekly',day:'daily'};return <Modal title={tr('newLoan')} onClose={onClose} wide><form className="form-layout" onSubmit={submit} onChange={()=>setPreview(null)}><div className="form-grid"><SelectField label={tr('client')} name="clientId" value={clientId} onChange={event=>setClientId(event.target.value)}><option value="">{tr('selectClient')}</option>{clients.map(client=><option key={client.id} value={client.id}>{client.firstName} {client.lastName} · {client.documentNumber}</option>)}</SelectField><label className="form-field"><span>{tr('loanProduct')}</span><select value={product} onChange={event=>{setProduct(event.target.value as Product);setPreview(null);}}><option value="traditional">{tr('traditional')}</option><option value="periodic_interest">{tr('periodic')}</option><option value="fixed_periodic_interest">{tr('fixed')}</option></select></label><SelectField label={tr('loanCurrency')} name="currency" value={loanCurrency} onChange={event=>{setLoanCurrency(event.target.value as 'DOP'|'USD'|'EUR');setExchangeRate('');setPreview(null);}}><option value="DOP">DOP · RD$</option><option value="USD">USD · $</option><option value="EUR">EUR · €</option></SelectField>{loanCurrency!==baseCurrency&&<Field label={`${tr('exchangeRate')} (${fxMode==='loan_per_base'?`1 ${baseCurrency} = ? ${loanCurrency}`:`1 ${loanCurrency} = ? ${baseCurrency}`})`} name="exchangeRate" type="number" min="0.000001" step="0.000001" required value={exchangeRate} onChange={event=>{setExchangeRate(event.target.value);setPreview(null);}} help={liveBasePreview!==null?`${tr('baseEquivalent')}: ${money(liveBasePreview,baseCurrency,language)}`:language==='es'?`Esta tasa quedará congelada en el préstamo para mantener la caja en ${baseCurrency}.`:language==='fr'?`Ce taux est figé sur le prêt pour garder la caisse en ${baseCurrency}.`:`This rate is frozen on the loan to keep cash accounting in ${baseCurrency}.`}/>}<Field label={`${tr('principal')} · ${loanCurrency}`} name="principal" type="number" min="0.01" step="0.01" required value={principalInput} onChange={event=>{setPrincipalInput(event.target.value);setPreview(null);}}/><Field label={`${tr('currentRate')} (%)`} name="monthlyRate" type="number" min="0.00001" step="0.00001" required/>{product==='traditional'&&<><Field label={tr('installmentCount')} name="installmentCount" type="number" min="1" step="1" required/><SelectField label={tr('frequency')} name="frequency" defaultValue="month">{Object.entries(freq).map(([value,key])=><option key={value} value={value}>{tr(key)}</option>)}</SelectField></>}<DateField label={tr('firstDue')} name="firstDueDate" required language={language} onValueChange={()=>setPreview(null)}/><DateField label={language==='es'?'Fecha de desembolso (opcional)':language==='fr'?'Date de décaissement (optionnel)':'Disbursement date (optional)'} name="disbursementDate" language={language} max={localTodayIso()} help={language==='es'?'Obligatoria si el primer vencimiento es hoy o anterior.':language==='fr'?'Obligatoire si la première échéance est aujourd’hui ou antérieure.':'Required if the first due date is today or earlier.'} onValueChange={()=>setPreview(null)}/><Field label={tr('grace')} name="graceDays" type="number" min="0" defaultValue={String(settings?.graceDaysDefault??0)}/><Field label={tr('note')} name="notes"/></div>{preview&&<SimulationPanel preview={preview} client={selectedClient?{name:`${selectedClient.firstName} ${selectedClient.lastName}`,document:selectedClient.documentNumber}:undefined} language={language} currency={preview.currency}/>}<FormError>{error}</FormError><div className="modal-actions"><Button onClick={onClose}>{tr('cancel')}</Button><Button kind="primary" type="submit" disabled={busy||clients.length===0}>{busy?tr('loading'):preview?tr('confirmLoan'):tr('simulate')} <Icon name="arrow"/></Button></div></form></Modal>}

function ClientDocuments({clientId,language,onClose,onError}:{clientId:string;language:Language;onClose:()=>void;onError:(message:string)=>void}){const tr=(key:Word)=>tx(language,key);const[items,setItems]=useState<Array<{id:string;side:string;mimeType:string;originalName:string;fileSize:number;url?:string}>>([]);const[loading,setLoading]=useState(true);useEffect(()=>{let alive=true;const urls:string[]=[];void(async()=>{try{const docs=await api<Array<{id:string;side:string;mimeType:string;originalName:string;fileSize:number}>>(`/api/clients/${clientId}/documents`);const resolved=[] as Array<{id:string;side:string;mimeType:string;originalName:string;fileSize:number;url:string}>;for(const doc of docs){const url=URL.createObjectURL(await apiFile(`/api/client-documents/${doc.id}/file`));urls.push(url);resolved.push({...doc,url});if(!alive){urls.forEach(URL.revokeObjectURL);return;}}if(alive)setItems(resolved);}catch(error){onError(errorText(error,tr('error')));}finally{if(alive)setLoading(false);}})();return()=>{alive=false;urls.forEach(URL.revokeObjectURL);};},[clientId,language,onError]);return <Modal title={tr('documents')} onClose={onClose}><div className="document-gallery">{loading?<div className="page-loading">{tr('loading')}</div>:items.length?items.map(item=><figure key={item.id}><img src={item.url} alt={`${item.side==='front'?tr('front'):tr('back')} · ${item.originalName}`}/><figcaption>{item.side==='front'?tr('front'):tr('back')} · {item.originalName}</figcaption></figure>):<Empty title={tr('documents')} description={tr('noData')}/>}</div><div className="modal-actions"><Button onClick={onClose}>{tr('cancel')}</Button></div></Modal>}

function SimulationPanel({preview,client,language,currency}:{preview:SimulationPreview;client?:{name:string;document:string};language:Language;currency:string}){
  const tr=(key:Word)=>tx(language,key);
  const loanCurrency=preview.currency||currency;
  const isForeign=Boolean(preview.baseCurrency&&loanCurrency!==preview.baseCurrency);
  const fxLabel=isForeign?formatFxRateLabel(loanCurrency,preview.baseCurrency!,preview.exchangeRate,preview.exchangeRateMode):'';
  const frequencyWord:Record<string,Word>={day:'daily',week:'weekly',fortnight:'fortnightly',month:'monthly'};
  const schedule=Array.isArray(preview.schedule)?preview.schedule:[];
  const amountCents=(value:string|number)=>Math.round(Number(value||0)*100);
  let balanceCents=amountCents(preview.totalPrincipal);
  const rows=schedule.map(item=>{balanceCents-=amountCents(item.principal);return {...item,balanceAfter:(balanceCents/100).toFixed(2)};});
  const finalBalance=rows.at(-1)?.balanceAfter??preview.totalPrincipal;
  const frequency=preview.frequency??'month';
  return <div className="simulation-panel">
    <div className="section-title">
      <div><span className="page-eyebrow">{tr('simulation')}</span><h2>{productName(preview.product,language)}</h2></div>
      <span className="state-tag state-active">{preview.installmentCount} {tr(preview.installmentCount===1?'installment':'installmentPlural')}</span>
    </div>
    <div className="simulation-terms">
      {client&&<div className="simulation-client"><small>{tr('client')}</small><strong>{client.name}</strong><span>{client.document}</span></div>}
      <div><small>{tr('currentRate')}</small><strong>{preview.monthlyRate}%</strong></div>
      <div><small>{tr('frequency')}</small><strong>{tr(frequencyWord[frequency]??'monthly')}</strong></div>
      <div><small>{tr('grace')}</small><strong>{preview.graceDays??0}</strong></div>
      <div><small>{tr('lastDue')}</small><strong>{preview.lastDueDate?date(preview.lastDueDate,language):'—'}</strong></div>
    </div>
    <div className="simulation-stats">
      <Fact label={tr('principal')} value={money(preview.totalPrincipal,loanCurrency,language)}/>
      <Fact label={tr('interest')} value={money(preview.totalInterest,loanCurrency,language)}/>
      <Fact label={tr('totalToPay')} value={money(preview.totalToPay,loanCurrency,language)}/>
      <Fact label={tr('firstDue')} value={date(preview.firstDueDate,language)}/>
      {isForeign&&preview.baseCurrency&&preview.basePrincipal&&<>
        <Fact label={tr('frozenRate')} value={fxLabel}/>
        <Fact label={tr('baseEquivalent')} value={money(preview.basePrincipal,preview.baseCurrency,language)}/>
      </>}
    </div>
    <div className="schedule-block">
      <div className="schedule-caption"><strong>{tr('installments')}</strong><span>{preview.installmentCount} {tr(preview.installmentCount===1?'installment':'installmentPlural')}</span></div>
      <div className="schedule-scroll">
        <table className="schedule-table" aria-label={tr('installments')}>
          <thead><tr><th>{tr('installment')}</th><th>{tr('dueDate')}</th><th className="numeric">{tr('principal')}</th><th className="numeric">{tr('interest')}</th><th className="numeric">{tr('total')}</th><th className="numeric">{tr('remaining')}</th></tr></thead>
          <tbody>{rows.map(item=><tr key={item.number}><td><b>#{item.number}</b></td><td>{date(item.dueDate,language)}</td><td className="numeric">{money(item.principal,loanCurrency,language)}</td><td className="numeric">{money(item.interest,loanCurrency,language)}</td><td className="numeric"><strong>{money(item.total,loanCurrency,language)}</strong></td><td className="numeric">{money(item.balanceAfter,loanCurrency,language)}</td></tr>)}</tbody>
          <tfoot><tr><td colSpan={2}>{tr('total')}</td><td className="numeric">{money(preview.totalPrincipal,loanCurrency,language)}</td><td className="numeric">{money(preview.totalInterest,loanCurrency,language)}</td><td className="numeric"><strong>{money(preview.totalToPay,loanCurrency,language)}</strong></td><td className="numeric">{money(finalBalance,loanCurrency,language)}</td></tr></tfoot>
        </table>
      </div>
    </div>
    <p className="simulation-help"><Icon name="alert"/><span>{tr('simulationHelp')}</span></p>
  </div>;
}

function LoanEditDialog({loan,language,onClose,onSaved,onError}:{loan:LoanDetail['loan'];language:Language;onClose:()=>void;onSaved:()=>void;onError:(message:string)=>void}){const tr=(key:Word)=>tx(language,key);const[error,setError]=useState('');const[preview,setPreview]=useState<SimulationPreview|null>(null);const[busy,setBusy]=useState(false);const submit=async(event:FormEvent<HTMLFormElement>)=>{event.preventDefault();setBusy(true);setError('');const form=new FormData(event.currentTarget);const payload={clientId:Number(loan.clientId),product:'traditional',currency:loan.currency,exchangeRate:loan.baseCurrency&&loan.currency!==loan.baseCurrency?loan.exchangeRate:undefined,principal:String(form.get('principal')),monthlyRate:String(form.get('monthlyRate')),installmentCount:Number(form.get('installmentCount')),frequency:String(form.get('frequency')),firstDueDate:String(form.get('firstDueDate')),graceDays:Number(form.get('graceDays')),notes:String(form.get('notes')??'')};try{if(!preview){setPreview(await api<SimulationPreview>('/api/loans/preview',{method:'POST',body:JSON.stringify(payload)}));return;}if(!window.confirm(language==='es'?`Vas a cambiar las condiciones del préstamo #${loan.id} de ${loan.firstName} ${loan.lastName} y recalcular todas sus cuotas. Revisa el calendario simulado antes de continuar. ¿Confirmas los cambios?`:language==='fr'?`Vous allez modifier les conditions du prêt #${loan.id} de ${loan.firstName} ${loan.lastName} et recalculer toutes les échéances. Vérifiez la simulation. Confirmer ?`:`You are about to change loan #${loan.id} for ${loan.firstName} ${loan.lastName} and recalculate all installments. Review the schedule preview. Confirm changes?`))return;await api(`/api/loans/${loan.id}`,{method:'PATCH',body:JSON.stringify({...payload,reason:form.get('reason')})});onSaved();}catch(error){const message=errorText(error,tr('error'));setError(message);onError(message);}finally{setBusy(false);}};return <Modal title={language==='es'?'Editar préstamo tradicional':language==='fr'?'Modifier le prêt traditionnel':'Edit traditional loan'} onClose={onClose} wide><form className="form-layout" onSubmit={submit} onChange={()=>setPreview(null)}><p className="subtle-copy">{language==='es'?'Solo puede editarse antes del primer vencimiento y mientras no existan pagos. El cambio recalcula todas las cuotas y deja un registro de auditoría.':language==='fr'?'Modification possible avant la première échéance et sans paiement. Toutes les échéances seront recalculées et le changement audité.':'Edits are allowed before the first due date and before any payment. All installments will be recalculated and the change audited.'}</p><div className="form-grid"><Field label={`${tr('principal')} · ${loan.currency}`} name="principal" type="number" min="0.01" step="0.01" required defaultValue={loan.principal}/><Field label={`${tr('currentRate')} (%)`} name="monthlyRate" type="number" min="0.00001" step="0.00001" required defaultValue={loan.monthlyRate}/><Field label={tr('installmentCount')} name="installmentCount" type="number" min="1" max="120" required defaultValue={String(loan.installmentCount??1)}/><SelectField label={tr('frequency')} name="frequency" defaultValue={loan.frequency??'month'}><option value="month">{tr('monthly')}</option><option value="fortnight">{tr('fortnightly')}</option><option value="week">{tr('weekly')}</option><option value="day">{tr('daily')}</option></SelectField><DateField label={tr('firstDue')} name="firstDueDate" required defaultValue={loan.firstDueDate.slice(0,10)} language={language} min={addDaysIso(localTodayIso(),1)} onValueChange={()=>setPreview(null)}/><Field label={tr('grace')} name="graceDays" type="number" min="0" max="365" required defaultValue={String(loan.graceDays)}/><Field label={tr('note')} name="notes" defaultValue={loan.notes??''}/><Field label={tr('reason')} name="reason" required minLength={5} maxLength={500}/></div>{preview&&<SimulationPanel preview={preview} client={{name:`${loan.firstName} ${loan.lastName}`,document:loan.documentNumber}} language={language} currency={loan.currency}/>}<FormError>{error}</FormError><div className="modal-actions"><Button onClick={onClose}>{tr('cancel')}</Button><Button kind="primary" type="submit" disabled={busy}>{busy?tr('loading'):preview?(language==='es'?'Guardar cambios':language==='fr'?'Enregistrer les modifications':'Save changes'):tr('simulate')} <Icon name="arrow"/></Button></div></form></Modal>}

function PeriodicCapitalEditDialog({loan,originalStartDate,language,onClose,onSaved,onError}:{loan:LoanDetail['loan'];originalStartDate:string;language:Language;onClose:()=>void;onSaved:()=>void;onError:(message:string)=>void}){
  const[error,setError]=useState('');
  const[busy,setBusy]=useState(false);
  const[confirmValue,setConfirmValue]=useState('');
  const submit=async(event:FormEvent<HTMLFormElement>)=>{
    event.preventDefault();
    setError('');
    const form=new FormData(event.currentTarget);
    const principal=String(form.get('principal')??'');
    if(Number(principal)<=Number(loan.principal)){setError(language==='es'?'El nuevo capital debe ser mayor que el actual.':'New principal must be greater than the current amount.');return;}
    if(confirmValue!==principal){setConfirmValue(principal);return;}
    setBusy(true);
    const payload={clientId:Number(loan.clientId),product:loan.product,principal,monthlyRate:loan.monthlyRate,firstDueDate:loan.firstDueDate.slice(0,10),graceDays:loan.graceDays,notes:loan.notes??'',currency:loan.currency,exchangeRate:loan.baseCurrency&&loan.currency!==loan.baseCurrency?loan.exchangeRate:undefined,reason:String(form.get('reason')??'')};
    try{await api(`/api/loans/${loan.id}`,{method:'PATCH',body:JSON.stringify(payload)});onSaved();}
    catch(reason){const message=errorText(reason,language==='es'?'No se pudo aumentar el capital.':'Could not increase principal.');setError(message);onError(message);}
    finally{setBusy(false);}
  };
  const copy=language==='es'
    ?{title:'Aumentar capital del préstamo',help:'Escribe el capital total nuevo. Ejemplo: si el préstamo es de EUR 100 y vas a entregar EUR 50 más, escribe EUR 150. Solo se permite antes de registrar pagos. El interés se recalcula desde la fecha original del préstamo.',reason:'Motivo del aumento',confirm:'Se agregarán',from:'al capital actual',to:'El nuevo capital será',recalc:'Se conservarán la tasa y el vencimiento. Las cuotas e intereses se recalcularán desde'}
    :language==='fr'
    ?{title:'Augmenter le capital du prêt',help:'Saisissez le nouveau capital total. Exemple : pour passer de 100 EUR à 150 EUR, saisissez 150. Possible avant tout paiement. Les intérêts seront recalculés depuis la date initiale du prêt.',reason:'Motif de l’augmentation',confirm:'Seront ajoutés',from:'au capital actuel',to:'Le nouveau capital sera',recalc:'Le taux et l’échéance seront conservés. Les échéances et intérêts seront recalculés depuis'}
    :{title:'Increase loan principal',help:'Enter the new total principal. Example: to increase EUR 100 by EUR 50, enter EUR 150. Available before any payment is recorded. Interest is recalculated from the loan’s original start date.',reason:'Reason for increase',confirm:'This adds',from:'to the current principal',to:'The new principal will be',recalc:'The rate and due date stay the same. Installments and interest are recalculated from'};
  const added=confirmValue?Math.max(0,Number(confirmValue)-Number(loan.principal)):0;
  return <Modal title={copy.title} onClose={onClose} wide><form className="form-layout" onSubmit={submit} onChange={()=>setConfirmValue('')}>
    <p className="subtle-copy">{copy.help}</p>
    <div className="form-grid"><Field label={`${language==='es'?'Capital total nuevo':language==='fr'?'Nouveau capital total':'New total principal'} · ${loan.currency}`} name="principal" type="number" min={(Number(loan.principal)+0.01).toFixed(2)} step="0.01" required defaultValue={loan.principal}/><Field label={copy.reason} name="reason" required minLength={5} maxLength={500}/></div>
    {confirmValue&&<div className="form-alert">{copy.confirm} <b>{money(added,loan.currency,language)}</b> {copy.from}: {money(loan.principal,loan.currency,language)}. {copy.to}: <b>{money(confirmValue,loan.currency,language)}</b>. {copy.recalc} {date(originalStartDate,language)}.</div>}
    <FormError>{error}</FormError><div className="modal-actions"><Button onClick={onClose}>{tx(language,'cancel')}</Button><Button kind="primary" type="submit" disabled={busy}>{busy?tx(language,'loading'):confirmValue?(language==='es'?'Confirmar aumento':language==='fr'?'Confirmer l’augmentation':'Confirm increase'):(language==='es'?'Revisar aumento':language==='fr'?'Vérifier l’augmentation':'Review increase')} <Icon name="arrow"/></Button></div>
  </form></Modal>;
}

function ReasonDialog({title,language,onClose,onSubmit}:{title:string;language:Language;onClose:()=>void;onSubmit:(reason:string)=>Promise<boolean>}){const tr=(key:Word)=>tx(language,key);const[busy,setBusy]=useState(false);const[error,setError]=useState('');const submit=async(event:FormEvent<HTMLFormElement>)=>{event.preventDefault();const reason=String(new FormData(event.currentTarget).get('reason')??'');setBusy(true);setError('');try{if(await onSubmit(reason))onClose();else setError(tr('error'));}finally{setBusy(false);}};return <Modal title={title} onClose={onClose}><form className="form-layout" onSubmit={submit}><Field label={tr('reason')} name="reason" required minLength={5} maxLength={500} autoFocus/><FormError>{error}</FormError><div className="modal-actions"><Button onClick={onClose}>{tr('cancel')}</Button><Button kind="primary" type="submit" disabled={busy}>{busy?tr('loading'):tr('save')} <Icon name="arrow"/></Button></div></form></Modal>}

function CancelLoanDialog({loanId,currency,principal,baseCurrency,basePrincipal,language,onClose,onCancelled}:{loanId:string;currency:string;principal:string;baseCurrency?:string;basePrincipal?:string;language:Language;onClose:()=>void;onCancelled:()=>void}){const[reason,setReason]=useState('');const[confirmed,setConfirmed]=useState(false);const[error,setError]=useState('');const[busy,setBusy]=useState(false);const submit=async(event:FormEvent<HTMLFormElement>)=>{event.preventDefault();if(!confirmed)return;setBusy(true);setError('');try{await api(`/api/loans/${loanId}/cancel`,{method:'POST',body:JSON.stringify({reason,capitalReturned:true})});onCancelled();}catch(error){setError(errorText(error,language==='es'?'No se pudo anular el préstamo.':'Could not cancel the loan.'));}finally{setBusy(false);}};const copy=language==='es'?{title:'Anular préstamo',warning:'Esta operación cierra el préstamo, condona sus cuotas pendientes y registra la devolución del capital a la caja.',capital:'Capital que debe devolverse',confirm:'Confirmo que el capital fue devuelto físicamente a la caja.',reason:'Motivo de anulación'}:language==='fr'?{title:'Annuler le prêt',warning:'Cette opération clôt le prêt, annule les échéances restantes et enregistre le retour du capital en caisse.',capital:'Capital à restituer',confirm:'Je confirme que le capital a été physiquement rendu à la caisse.',reason:'Motif de l’annulation'}:{title:'Cancel loan',warning:'This closes the loan, waives its remaining installments, and records the principal returned to cash.',capital:'Principal to return',confirm:'I confirm the principal was physically returned to cash.',reason:'Cancellation reason'};return <Modal title={copy.title} onClose={onClose}><form className="form-layout" onSubmit={submit}><div className="form-alert">{copy.warning}<br/><b>{copy.capital}: {money(principal,currency,language)}{baseCurrency&&baseCurrency!==currency&&basePrincipal?` (≈ ${money(basePrincipal,baseCurrency,language)})`:''}</b></div><label className="confirmation-field"><input type="checkbox" checked={confirmed} onChange={event=>setConfirmed(event.target.checked)}/><span>{copy.confirm}</span></label><label className="form-field"><span>{copy.reason} *</span><textarea value={reason} onChange={event=>setReason(event.target.value)} minLength={5} maxLength={500} required rows={3}/></label><FormError>{error}</FormError><div className="modal-actions"><Button onClick={onClose}>{tx(language,'cancel')}</Button><Button kind="primary" type="submit" disabled={busy||!confirmed}>{busy?tx(language,'loading'):copy.title} <Icon name="arrow"/></Button></div></form></Modal>}

function ClientActiveLoansModal({clientName,loans,language,currency,onSelect,onClose}:{clientName:string;loans:Loan[];language:Language;currency:string;onSelect:(loan:Loan)=>void;onClose:()=>void}){
  const tr=(key:Word)=>tx(language,key);
  return <Modal title={`${tr('activeLoans')} · ${clientName}`} onClose={onClose} wide>
    <div className="form-layout">
      <p className="subtle-copy">{language==='es'?'Selecciona el préstamo al que deseas registrarle un pago:':language==='fr'?'Sélectionnez le prêt pour enregistrer un paiement :':'Select the loan to record a payment:'}</p>
      <div className="client-active-loans-list">
        {loans.map(loan=>(
          <div className="client-active-loan-item" key={loan.id}>
            <div>
              <b>#{loan.id} · {productName(loan.product,language)}{loan.currency!==currency?` · ${loan.currency}`:''}</b>
              <small>{tr('currentRate')}: {loan.monthlyRate}% · {tr('due')}: {date(loan.nextDueDate??loan.firstDueDate,language)} · {tr('accrued')}: {money(loan.incomePending,loan.currency,language)}</small>
            </div>
            <strong>{money(loan.principal_outstanding,loan.currency,language)}{loan.baseCurrency&&loan.currency!==loan.baseCurrency&&loan.basePrincipalOutstanding?<small> ≈ {money(loan.basePrincipalOutstanding,loan.baseCurrency,language)}</small>:null}</strong>
            <Button kind="primary" onClick={()=>onSelect(loan)}>{tr('registerPayment')} <Icon name="arrow"/></Button>
          </div>
        ))}
      </div>
      <div className="modal-actions"><Button onClick={onClose}>{tr('cancel')}</Button></div>
    </div>
  </Modal>;
}

function PaymentReceiptModal({receipt,companyName,language,onSelectLoanForPayment,onClose}:{receipt:PaymentReceiptData;companyName:string;language:Language;onSelectLoanForPayment?:(loan:Loan)=>void;onClose:()=>void}){
  const tr=(key:Word)=>tx(language,key);
  const [copied,setCopied]=useState(false);
  const [clientLoans,setClientLoans]=useState<Loan[]>([]);
  const [loadingLoans,setLoadingLoans]=useState(Boolean(onSelectLoanForPayment && receipt.clientId));
  useEffect(()=>{
    if(!onSelectLoanForPayment||!receipt.clientId){setClientLoans([]);setLoadingLoans(false);return;}
    let alive=true;
    setLoadingLoans(true);
    api<ClientProfile>(`/api/clients/${receipt.clientId}`).then(profile=>{
      if(alive)setClientLoans(profile.loans.filter(item=>item.status==='active'));
    }).catch(()=>{
      if(alive)setClientLoans([]);
    }).finally(()=>{
      if(alive)setLoadingLoans(false);
    });
    return()=>{alive=false;};
  },[receipt.clientId,receipt.id,onSelectLoanForPayment]);
  const breakdown=receipt.breakdown??{capital:'0.00',currentInterest:'0.00',lateInterest:'0.00',penalty:'0.00'};
  const shareText=`🧾 *COMPROBANTE DE PAGO*
🏛️ *${companyName}*
━━━━━━━━━━━━━━━━━━━━
📄 *Recibo:* #${receipt.id}
🔢 *Préstamo:* #${receipt.loanId}
👤 *Cliente:* ${receipt.clientName}
📅 *Fecha:* ${receipt.paidAt}
━━━━━━━━━━━━━━━━━━━━
💵 *MONTO PAGADO:* ${money(receipt.amount,receipt.currency,language)}
💳 *Método:* ${paymentMethodText(receipt.paymentMethod,language)}${receipt.reference?`\n🔖 *Referencia:* ${receipt.reference}`:''}${receipt.payoffDetails?`\n\n💡 *Liquidación:* ${receipt.payoffDetails.optionLabel}\n📝 ${receipt.payoffDetails.explanation}`:receipt.description?`\n\n📝 *Concepto:* ${receipt.description}`:''}

📊 *Desglose:*
• Capital: ${money(breakdown.capital,receipt.currency,language)}
• Interés: ${money(breakdown.currentInterest,receipt.currency,language)}${Number(breakdown.lateInterest)>0?`\n• Int. atrasado: ${money(breakdown.lateInterest,receipt.currency,language)}`:''}${Number(breakdown.penalty)>0?`\n• Mora: ${money(breakdown.penalty,receipt.currency,language)}`:''}
━━━━━━━━━━━━━━━━━━━━
📉 *Saldo restante:* ${money(receipt.remainingBalance,receipt.currency,language)}
✍️ *Atendido por:* ${receipt.receivedBy}
━━━━━━━━━━━━━━━━━━━━
¡Gracias por su pago!`;

  const copyToClipboard=async()=>{
    try{
      await navigator.clipboard.writeText(shareText);
      setCopied(true);
      setTimeout(()=>setCopied(false),2500);
    }catch{}
  };

  const sendWhatsApp=()=>{
    let phoneDigits=(receipt.clientPhone||'').replace(/\D/g,'');
    if(phoneDigits.length===10&&(phoneDigits.startsWith('809')||phoneDigits.startsWith('829')||phoneDigits.startsWith('849'))){
      phoneDigits='1'+phoneDigits;
    }
    const url=phoneDigits?`https://wa.me/${phoneDigits}?text=${encodeURIComponent(shareText)}`:`https://wa.me/?text=${encodeURIComponent(shareText)}`;
    window.open(url,'_blank');
  };

  const showClientLoans = Boolean(onSelectLoanForPayment && receipt.clientId);
  const clientLoansPanel = showClientLoans && (
    <aside className="client-followup-panel">
      <div className="section-title">
        <div>
          <span className="page-eyebrow">{language==='es'?'SEGUIR COBRANDO':language==='fr'?'CONTINUER L’ENCAISSEMENT':'CONTINUE COLLECTING'}</span>
          <h3>{language==='es'?'Préstamos activos del cliente':language==='fr'?'Prêts actifs du client':'Client active loans'} <small>({clientLoans.length})</small></h3>
        </div>
      </div>
      {loadingLoans ? (
        <div className="page-loading">{tr('loading')}</div>
      ) : clientLoans.length ? (
        <div className="client-active-loans-list">
          {clientLoans.map(loan=>(
            <div className="client-active-loan-item" key={loan.id}>
              <div>
                <b>#{loan.id} · {productName(loan.product,language)}{loan.baseCurrency&&loan.currency!==loan.baseCurrency?` · ${loan.currency}`:''}</b>
                <small>{tr('due')}: {date(loan.nextDueDate??loan.firstDueDate,language)} · {tr('accrued')}: {money(loan.incomePending,loan.currency,language)}</small>
              </div>
              <strong>{money(loan.principal_outstanding,loan.currency,language)}</strong>
              <Button kind="primary" onClick={()=>onSelectLoanForPayment?.(loan)}>{tr('registerPayment')} <Icon name="arrow"/></Button>
            </div>
          ))}
        </div>
      ) : (
        <p className="subtle-copy">{language==='es'?'Este cliente no tiene más préstamos activos.':language==='fr'?'Ce client n’a plus de prêts actifs.':'This client has no remaining active loans.'}</p>
      )}
    </aside>
  );

  const fxReceiptLabel=receipt.baseCurrency&&receipt.currency!==receipt.baseCurrency?formatFxRateLabel(receipt.currency,receipt.baseCurrency,receipt.exchangeRate,receipt.exchangeRateMode):'';
  return <Modal title={tr('paymentReceipt')} onClose={onClose} wide={showClientLoans}><div className={showClientLoans?'receipt-followup-layout':'receipt-container'}><div className="receipt-container"><div className="receipt-ticket" id="printable-receipt"><div className="receipt-header"><span className="receipt-company">{companyName}</span><strong className="receipt-title">{tr('paymentReceipt')}</strong><small className="receipt-meta">{tr('receiptFolio')}{receipt.id} · {receipt.paidAt}</small></div><div className="receipt-divider"/><div className="receipt-section"><div className="receipt-row"><span>{tr('client')}</span><b>{receipt.clientName}</b></div>{receipt.clientDocument&&<div className="receipt-row"><span>{tr('document')}</span><span>{receipt.clientDocument}</span></div>}<div className="receipt-row"><span>{tr('loan')}</span><b>#{receipt.loanId}</b></div></div><div className="receipt-divider"/><div className="receipt-amount-block"><small>{tr('amount')}</small><strong className="receipt-big-amount">{money(receipt.amount,receipt.currency,language)}</strong><span className="receipt-method">{paymentMethodText(receipt.paymentMethod,language)}{receipt.reference?` · ${receipt.reference}`:''}</span>{fxReceiptLabel&&receipt.baseCurrency&&receipt.baseAmount&&<small className="receipt-meta">{tr('baseEquivalent')}: {money(receipt.baseAmount,receipt.baseCurrency,language)} ({fxReceiptLabel})</small>}</div>{(receipt.payoffDetails||receipt.description)&&<><div className="receipt-divider dashed"/><div className="receipt-section receipt-payoff-info"><span className="receipt-subtitle">{language==='es'?'Condición de liquidación':'Payoff condition'}</span>{receipt.payoffDetails?<> <div className="receipt-row"><span>{language==='es'?'Interés de ciclo':'Cycle interest'}</span><b>{receipt.payoffDetails.optionLabel}</b></div><p className="receipt-payoff-note">{receipt.payoffDetails.explanation}</p></>:<p className="receipt-payoff-note">{receipt.description}</p>}</div></>}<div className="receipt-divider dashed"/><div className="receipt-section receipt-breakdown"><span className="receipt-subtitle">{tr('allocation')}</span><div className="receipt-row"><span>{tr('principal')}</span><span>{money(breakdown.capital,receipt.currency,language)}</span></div><div className="receipt-row"><span>{tr('interestCurrent')}</span><span>{money(breakdown.currentInterest,receipt.currency,language)}</span></div>{Number(breakdown.lateInterest)>0&&<div className="receipt-row"><span>{tr('lateInterest')}</span><span>{money(breakdown.lateInterest,receipt.currency,language)}</span></div>}{Number(breakdown.penalty)>0&&<div className="receipt-row"><span>{tr('penalty')}</span><span>{money(breakdown.penalty,receipt.currency,language)}</span></div>}</div><div className="receipt-divider"/><div className="receipt-section"><div className="receipt-row highlight"><span>{tr('balance')}</span><b>{money(receipt.remainingBalance,receipt.currency,language)}</b></div><div className="receipt-row"><span>{tr('receivedBy')}</span><span>{receipt.receivedBy}</span></div></div><div className="receipt-footer"><p>¡Gracias por su pago!</p></div></div><div className="receipt-actions-grid"><Button kind="primary" onClick={sendWhatsApp}>💬 {tr('shareWhatsApp')}</Button><Button onClick={()=>window.print()}>🖨️ {tr('printReceipt')}</Button><Button kind="quiet" onClick={copyToClipboard}>{copied?`✓ ${tr('receiptCopied')}`:`📋 ${tr('copyReceipt')}`}</Button></div>{!showClientLoans&&<div className="modal-actions"><Button onClick={onClose}>{tr('cancel')}</Button></div>}</div>{clientLoansPanel&&<div className="receipt-followup-side">{clientLoansPanel}<div className="modal-actions"><Button onClick={onClose}>{tr('cancel')}</Button></div></div>}</div></Modal>;
}

function LoanProfile({loan:listed,language,currency,role,companyName,onClose,onError,onChanged}:{loan:Loan;language:Language;currency:string;role:SessionUser['role'];companyName?:string;onClose:()=>void;onError:(message:string)=>void;onChanged:()=>void}){const tr=(key:Word)=>tx(language,key);const[data,setData]=useState<LoanDetail|null>(null);const[error,setError]=useState('');const[busy,setBusy]=useState(false);const[editing,setEditing]=useState(false);const[cancelling,setCancelling]=useState(false);const[reasonTarget,setReasonTarget]=useState<{path:string;title:string}|null>(null);const[installmentTab,setInstallmentTab]=useState<'pending'|'paid'|'all'>('pending');const[viewingReceipt,setViewingReceipt]=useState<PaymentReceiptData|null>(null);useEffect(()=>{api<LoanDetail>(`/api/loans/${listed.id}`).then(setData).catch(error=>{const text=errorText(error,tr('error'));setError(text);onError(text);});},[listed.id,language,onError]);if(!data)return <Modal title={tr('loanDetails')} onClose={onClose} wide><div className="page-loading">{error||tr('loading')}</div></Modal>;const current=data.loan;const loanCurrency=current.currency||currency;const isForeign=Boolean(current.baseCurrency&&loanCurrency!==current.baseCurrency);const fxLabel=isForeign?formatFxRateLabel(loanCurrency,current.baseCurrency!,current.exchangeRate,current.exchangeRateMode):'';const periodic=current.product!=='traditional';const businessToday=data.businessToday??todayInBusinessTimezone();const openCycles=data.installments.filter(item=>item.status!=='paid'&&item.status!=='waived');const cycle=openCycles.find(item=>item.periodStart<=businessToday&&item.dueDate>=businessToday)??openCycles.find(item=>item.dueDate>=businessToday)??openCycles.at(-1);const accrued=cycle?Number(cycle.interestAccrued??0):0;const goal=cycle?Number(cycle.interestTarget??0):0;const remaining=Math.max(0,goal-accrued);const daily=cycle&&Number(cycle.daysInCycle)>0?Math.max(0,goal-Number(cycle.interestPaid))/Number(cycle.daysInCycle):0;const action=async(path:string,payload:Record<string,string>)=>{setBusy(true);setError('');try{await api(`/api/loans/${current.id}/${path}`,{method:'POST',body:JSON.stringify(payload)});const result=await api<LoanDetail>(`/api/loans/${current.id}`);setData(result);onChanged();return true;}catch(error){const text=errorText(error,tr('error'));setError(text);onError(text);return false;}finally{setBusy(false);}};const pendingInstallments=data.installments.filter(item=>item.status!=='paid'&&item.status!=='waived');const paidInstallments=data.installments.filter(item=>item.status==='paid');const displayedInstallments=installmentTab==='pending'?pendingInstallments:installmentTab==='paid'?paidInstallments:data.installments;const nextDue=pendingInstallments[0]?.dueDate??null;return <Modal title={`${tr('loanDetails')} · #${current.id}`} onClose={onClose} wide><div className="loan-profile"><div className="loan-profile-hero"><div><span className={`state-tag state-${current.status==='active'?'active':current.status==='paused'?'paused':'muted'}`}>{tr(current.status as Word)}</span><h3>{current.firstName} {current.lastName}</h3><p>{current.documentType} · {current.documentNumber} · {productName(current.product,language)}{isForeign?` · ${loanCurrency}`:''}</p></div><strong>{money(current.principalOutstanding,loanCurrency,language)}<small>{isForeign&&current.baseCurrency&&current.basePrincipalOutstanding?`≈ ${money(current.basePrincipalOutstanding,current.baseCurrency,language)}`:tr('balance')}</small></strong></div><div className="loan-profile-stats"><Fact label={tr('principal')} value={money(current.principal,loanCurrency,language)}/><Fact label={tr('currentRate')} value={`${current.monthlyRate}%`}/><Fact label={tr('totalPaid')} value={money(data.totalPaid,loanCurrency,language)}/><Fact label={tr('grace')} value={`${current.graceDays} ${language==='es'?'días':'days'}`}/><Fact label={tr('due')} value={nextDue?date(nextDue,language):'—'}/><Fact label={tr('openInstallments')} value={String(pendingInstallments.length)}/>{isForeign&&current.baseCurrency&&<><Fact label={tr('frozenRate')} value={fxLabel}/><Fact label={tr('baseEquivalent')} value={money(current.basePrincipal??'0',current.baseCurrency,language)}/></>}</div>{role!=='collector'&&current.status==='active'&&data.payments.length===0&&(periodic||current.firstDueDate>businessToday)&&<Button kind="quiet" disabled={busy} onClick={()=>setEditing(true)}>{periodic?(language==='es'?'Aumentar capital sin pagos':language==='fr'?'Augmenter le capital sans paiement':'Increase principal before payment'):(language==='es'?'Editar antes del vencimiento':language==='fr'?'Modifier avant échéance':'Edit before due date')}</Button>}{role!=='collector'&&['active','paused'].includes(current.status)&&data.payments.length===0&&data.installments.every(item=>item.dueDate>businessToday)&&<Button kind="quiet" onClick={()=>setCancelling(true)}>{language==='es'?'Anular préstamo':language==='fr'?'Annuler le prêt':'Cancel loan'}</Button>}{periodic&&cycle&&<section className="daily-counter"><div className="daily-counter-head"><span className="counter-glyph"><Icon name="clock"/></span><div><span className="page-eyebrow">{tr('endCycle')} · {tr('installment')} #{cycle.number} ({date(cycle.periodStart,language)} – {date(cycle.dueDate,language)} · {cycle.daysInCycle} {cycle.daysInCycle===1?(language==='es'?'día':language==='fr'?'jour':'day'):(language==='es'?'días':language==='fr'?'jours':'days')})</span><h3>{tr('dailyCounter')}</h3></div><strong>{money(accrued,loanCurrency,language)}</strong></div><div className="counter-track"><i style={{width:`${goal>0?Math.min(100,accrued/goal*100):0}%`}}/></div><div className="counter-metrics"><Fact label={tr('cycleGoal')} value={money(goal,loanCurrency,language)}/><Fact label={tr('cycleLeft')} value={money(remaining,loanCurrency,language)}/><Fact label={tr('estimatedDaily')} value={`${money(daily,loanCurrency,language)} / ${language==='es'?'día':language==='fr'?'jour':'day'}`}/></div><p>El acumulado se lee de MySQL. La referencia diaria muestra el interés pendiente dividido entre los días reales del ciclo.</p></section>}<section><div className="section-title"><div><span className="page-eyebrow">CALENDARIO DEL CRÉDITO</span><h2>{tr('installments')} <small>({data.installments.length})</small></h2></div></div><div className="installment-tabs"><button type="button" className={installmentTab==='pending'?'selected':''} onClick={()=>setInstallmentTab('pending')}>{tr('pendingTab')} <b>({pendingInstallments.length})</b></button><button type="button" className={installmentTab==='paid'?'selected':''} onClick={()=>setInstallmentTab('paid')}>{tr('paidTab')} <b>({paidInstallments.length})</b></button><button type="button" className={installmentTab==='all'?'selected':''} onClick={()=>setInstallmentTab('all')}>{tr('allTab')} <b>({data.installments.length})</b></button></div>{displayedInstallments.length?<div className="installment-list">{displayedInstallments.map(item=><article className={`installment-row ${item.status==='paid'?'installment-paid':item.status==='overdue'?'installment-overdue':''}`} key={item.id}><div className="installment-row-head"><span className={`state-tag ${item.status==='paid'?'state-active':item.status==='overdue'?'state-danger':'state-muted'}`}>{item.status==='paid'?'✓ ':''}{installmentStatusText(item.status,language)}</span><b>#{item.number} · {date(item.dueDate,language)}</b><strong>{money(Number(item.principalDue)+Number(item.interestTarget)+Number(item.lateAccrued)+Number(item.penaltyAccrued),loanCurrency,language)}</strong></div><div className="installment-components"><Fact label={tr('principal')} value={`${money(item.principalPaid,loanCurrency,language)} / ${money(item.principalDue,loanCurrency,language)}`}/><Fact label={tr('interest')} value={`${money(item.interestPaid,loanCurrency,language)} / ${money(item.interestAccrued,loanCurrency,language)}`}/><Fact label={tr('lateInterest')} value={money(item.lateAccrued,loanCurrency,language)}/><Fact label={tr('penalty')} value={money(item.penaltyAccrued,loanCurrency,language)}/></div>{role!=='collector'&&item.status==='overdue'&&<Button kind="quiet" onClick={()=>setReasonTarget({path:`installments/${item.id}/waive`,title:tr('condone')})}>{tr('condone')}</Button>}</article>)}</div>:<div className="empty-tab-notice"><small>{installmentTab==='paid'?(language==='es'?'No hay cuotas pagadas todavía.':'No paid installments yet.'):(language==='es'?'¡Todas las cuotas están al día!':'All installments up to date!')}</small></div>}</section><section><div className="section-title"><div><span className="page-eyebrow">REGISTRO</span><h2>{tr('payments')} <small>({data.payments.length})</small></h2></div></div>{data.payments.length?<div className="payment-history-list">{data.payments.map(payment=>{const payCurrency=payment.currency??loanCurrency;const payBase=payment.baseAmount&&payment.baseCurrency&&payCurrency!==payment.baseCurrency?` · ≈ ${money(payment.baseAmount,payment.baseCurrency,language)}`:'';return <div className="payment-history-row" key={payment.id}><div><b>{money(payment.amount,payCurrency,language)}</b><small>{payment.paidAt} · {paymentMethodText(payment.paymentMethod,language)} · {payment.receivedBy}{payBase}</small></div><div className="payment-history-actions"><span>#{payment.id}</span><Button kind="quiet" onClick={()=>setViewingReceipt({id:payment.id,loanId:String(current.id),clientName:`${current.firstName} ${current.lastName}`,clientPhone:current.phone,clientDocument:`${current.documentType}: ${current.documentNumber}`,product:current.product,amount:payment.amount,currency:payCurrency,baseAmount:payment.baseAmount,baseCurrency:payment.baseCurrency,exchangeRate:payment.exchangeRate,exchangeRateMode:payment.exchangeRateMode,status:'posted',paymentMethod:payment.paymentMethod,reference:payment.reference,paidAt:payment.paidAt,receivedBy:payment.receivedBy,remainingBalance:current.principalOutstanding,description:payment.description,breakdown:payment.breakdown})}>🧾 {tr('viewReceipt')}</Button></div></div>;})}</div>:<p className="subtle-copy">{msg(language,'noPaymentHistory')}</p>}</section>{role!=='collector'&&current.product==='traditional'&&(current.status==='active'||current.status==='paused')&&<div className="action-strip">{current.status==='active'?<Button disabled={busy} onClick={()=>setReasonTarget({path:'pause',title:tr('pause')})}>{tr('pause')}</Button>:<Button disabled={busy} onClick={()=>setReasonTarget({path:'resume',title:tr('resume')})}>{tr('resume')}</Button>}<span>{language==='es'?'La pausa requiere todas las cuotas pendientes vencidas.':language==='fr'?'La pause exige que toutes les échéances soient échues.':'Pausing requires all pending installments to be overdue.'}</span></div>}<FormError>{error}</FormError></div>{editing&&(periodic?<PeriodicCapitalEditDialog loan={current} originalStartDate={data.installments[0]?.periodStart??current.firstDueDate} language={language} onClose={()=>setEditing(false)} onError={onError} onSaved={()=>{setEditing(false);void api<LoanDetail>(`/api/loans/${current.id}`).then(setData);onChanged();}}/>:<LoanEditDialog loan={current} language={language} onClose={()=>setEditing(false)} onError={onError} onSaved={()=>{setEditing(false);void api<LoanDetail>(`/api/loans/${current.id}`).then(setData);onChanged();}}/>)}{reasonTarget&&<ReasonDialog title={reasonTarget.title} language={language} onClose={()=>setReasonTarget(null)} onSubmit={reason=>action(reasonTarget.path,{reason})}/ >}{cancelling&&<CancelLoanDialog loanId={current.id} currency={loanCurrency} principal={current.principalOutstanding} baseCurrency={current.baseCurrency} basePrincipal={current.basePrincipalOutstanding} language={language} onClose={()=>setCancelling(false)} onCancelled={()=>{setCancelling(false);onChanged();onClose();}}/>}{viewingReceipt&&<PaymentReceiptModal receipt={viewingReceipt} companyName={companyName??'Bankindon'} language={language} onClose={()=>setViewingReceipt(null)}/>}</Modal>}

function PaymentModal({loan,language,currency,onClose,onCompleted}:{loan:Loan;language:Language;currency:string;onClose:()=>void;onCompleted:(receipt:PaymentReceiptData)=>void}){
  const tr=(key:Word)=>tx(language,key);
  const loanCurrency=loan.currency||currency;
  const isForeign=Boolean(loan.baseCurrency&&loanCurrency!==loan.baseCurrency);
  const fxLabel=isForeign?formatFxRateLabel(loanCurrency,loan.baseCurrency!,loan.exchangeRate,loan.exchangeRateMode):'';
  const[preview,setPreview]=useState<Record<string,unknown>|null>(null);
  const[mode,setMode]=useState<'amount'|'installments'|'payoff'|'capital'>('amount');
  const[payoffOption,setPayoffOption]=useState<CurrentCycleInterestOption>('exact_days');
  const[error,setError]=useState('');
  const[busy,setBusy]=useState(false);

  const fetchPreviewFor=useCallback(async(targetMode:string,opt:CurrentCycleInterestOption,amountVal?:string,countVal?:number)=>{
    setBusy(true);
    setError('');
    const body={
      mode:targetMode,
      amount:(targetMode==='amount'||targetMode==='capital')?amountVal:undefined,
      installmentCount:targetMode==='installments'?countVal:undefined,
      currentCycleInterestOption:targetMode==='payoff'&&loan.product!=='traditional'?opt:undefined,
    };
    try{
      const res=await api<Record<string,unknown>>(`/api/loans/${loan.id}/payments/preview`,{method:'POST',body:JSON.stringify(body)});
      setPreview(res);
      return res;
    }catch(err){
      setError(errorText(err,tr('error')));
      return null;
    }finally{
      setBusy(false);
    }
  },[loan.id,loan.product,language,tr]);

  const handleModeChange=async(newMode:'amount'|'installments'|'payoff'|'capital')=>{
    setMode(newMode);
    setPreview(null);
    if(newMode==='payoff'){
      await fetchPreviewFor('payoff',payoffOption);
    }
  };

  const handlePayoffOptionSelect=async(opt:CurrentCycleInterestOption)=>{
    setPayoffOption(opt);
    await fetchPreviewFor('payoff',opt);
  };

  const submit=async(event:FormEvent<HTMLFormElement>)=>{
    event.preventDefault();
    setBusy(true);
    setError('');
    const form=new FormData(event.currentTarget);
    const formMode=String(form.get('mode'));
    const body={
      mode:formMode,
      amount:(formMode==='amount'||formMode==='capital')?String(form.get('amount')):undefined,
      installmentCount:formMode==='installments'?Number(form.get('installmentCount')):undefined,
      currentCycleInterestOption:formMode==='payoff'&&loan.product!=='traditional'?payoffOption:undefined,
      paymentMethod:String(form.get('paymentMethod')),
      reference:String(form.get('reference')??'')
    };
    try{
      if(!preview){
        const res=await api<Record<string,unknown>>(`/api/loans/${loan.id}/payments/preview`,{method:'POST',body:JSON.stringify(body)});
        setPreview(res);
        return;
      }
      if(!window.confirm(language==='es'?`Vas a registrar un pago de ${money(String(preview.amount),loanCurrency,language)} para ${loan.firstName} ${loan.lastName}, préstamo #${loan.id}. El saldo quedará en ${money(String(preview.remainingBalance),loanCurrency,language)}. ¿Confirmas registrar el pago?`:language==='fr'?`Vous allez enregistrer un paiement de ${money(String(preview.amount),loanCurrency,language)} pour ${loan.firstName} ${loan.lastName}, prêt #${loan.id}. Le solde restant sera ${money(String(preview.remainingBalance),loanCurrency,language)}. Confirmer ?`:`You are about to record a payment of ${money(String(preview.amount),loanCurrency,language)} for ${loan.firstName} ${loan.lastName}, loan #${loan.id}. The remaining balance will be ${money(String(preview.remainingBalance),loanCurrency,language)}. Confirm payment?`))return;const res=await api<PaymentReceiptData>(`/api/loans/${loan.id}/payments`,{
        method:'POST',
        headers:{'Idempotency-Key':crypto.randomUUID()},
        body:JSON.stringify(body)
      });
      onCompleted(res);
    }catch(error){
      setError(errorText(error,tr('error')));
    }finally{
      setBusy(false);
    }
  };

  return <Modal title={`${tr('registerPayment')} · ${loan.firstName} ${loan.lastName}`} onClose={onClose}>
    <form className="form-layout" onSubmit={submit} onChange={()=>{ if(mode!=='payoff') setPreview(null); }}>
      <div className="payee-strip">
        <span className="client-avatar-large">{initials(`${loan.firstName} ${loan.lastName}`)}</span>
        <div>
          <b>#{loan.id} · {productName(loan.product,language)}{isForeign?` · ${loanCurrency}`:''}</b>
          <small>{tr('balance')}: {money(loan.principal_outstanding,loanCurrency,language)}{fxLabel?` · ${fxLabel}`:''}</small>
        </div>
      </div>

      <SelectField label={tr('payMode')} name="mode" value={mode} onChange={event=>void handleModeChange(event.target.value as 'amount'|'installments'|'payoff'|'capital')}>
        <option value="amount">{tr('byAmount')}</option>
        {loan.product!=='traditional'&&<option value="capital">{tr('capitalReduction')}</option>}
        <option value="installments">{tr('byInstallments')}</option>
        <option value="payoff">{tr('payoff')}</option>
      </SelectField>

      {(mode==='amount'||mode==='capital') && (
        <Field label={`${tr('amount')} · ${loanCurrency}`} name="amount" type="number" min="0.01" step="0.01" required help={mode==='capital'?(language==='es'?'Cubre primero cuotas ya vencidas o del día y aplica el resto directo al capital.':language==='fr'?'Couvre d’abord les échéances échues puis applique le reste directement au capital.':'Covers due/overdue installments first and applies the rest directly to principal.'):undefined}/>
      )}

      {mode==='installments' && (
        <Field label={tr('installmentCount')} name="installmentCount" type="number" min="1" step="1" required/>
      )}

      {mode==='payoff' && loan.product!=='traditional' && (
        <div className="payoff-selector-card">
          <div className="payoff-selector-header">
            <span className="payoff-selector-eyebrow">
              {language==='es'?'Liquidación · Interés del ciclo en curso':'Payoff · Current cycle interest'}
            </span>
            <h4>{language==='es'?'Opciones para el interés flotante':'Floating interest options'}</h4>
            <p>
              {language==='es'
                ?'Se liquidará primero la mora y los intereses vencidos. Para los días transcurridos del ciclo en curso, elige la opción deseada:'
                :'Overdue fees and interest are covered first. Select how to compute current cycle interest:'}
            </p>
          </div>
          <div className="payoff-options-grid">
            {preview?.payoffOptions ? (
              (preview.payoffOptions as PayoffOptionsData).options.map(item => (
                <label
                  key={item.key}
                  className={`payoff-option-box ${payoffOption===item.key?'selected':''} ${!item.available?'disabled':''}`}
                >
                  <input
                    type="radio"
                    name="payoffOptionChoice"
                    value={item.key}
                    checked={payoffOption===item.key}
                    disabled={!item.available}
                    onChange={()=>void handlePayoffOptionSelect(item.key)}
                  />
                  <div className="payoff-option-content">
                    <div className="payoff-option-top">
                      <strong>{item.label}</strong>
                      <b className="payoff-option-interest">{money(item.interestAmount,loanCurrency,language)}</b>
                    </div>
                    <div className="payoff-option-bottom">
                      <span>{language==='es'?'Total a pagar:':'Total due:'} <b>{money(item.totalAmount,loanCurrency,language)}</b></span>
                      {!item.available && (
                        <small className="payoff-disabled-reason">
                          {item.reasonIfNotAvailable ?? (language==='es'?'Solo disponible si ≤ 20 días':'Only available if ≤ 20 days')}
                        </small>
                      )}
                    </div>
                  </div>
                </label>
              ))
            ) : (
              <div className="payoff-loading-options">
                <small>{language==='es'?'Calculando opciones de liquidación…':'Calculating payoff options…'}</small>
              </div>
            )}
          </div>
        </div>
      )}

      <SelectField label={tr('method')} name="paymentMethod" defaultValue="cash">
        <option value="cash">{tr('cashMethod')}</option>
        <option value="bank_transfer">{tr('transfer')}</option>
        <option value="card">{tr('card')}</option>
        <option value="check">{tr('check')}</option>
        <option value="other">{tr('other')}</option>
      </SelectField>

      <Field label={tr('reference')} name="reference"/>

      {preview && (
        <div className="simulation-panel">
          <strong>{tr('allocation')}</strong>
          <div className="simulation-stats">
            <Fact label={tr('amount')} value={money(String(preview.amount),loanCurrency,language)}/>
            <Fact label={tr('remaining')} value={money(String(preview.remainingBalance),loanCurrency,language)}/>
            {isForeign&&loan.baseCurrency&&Boolean(preview.baseAmount)&&<Fact label={tr('baseEquivalent')} value={money(String(preview.baseAmount),loan.baseCurrency,language)}/>}
          </div>
          {Array.isArray(preview.allocations) && (preview.allocations as Array<Record<string,unknown>>).map((part,index)=>(
            <div className="allocation-row" key={index}>
              <span>
                {tr(part.component==='current_interest'?'interestCurrent':part.component==='late_interest'?'lateInterest':part.component==='penalty'?'penalty':'principal')} {part.installmentNumber?`· #${String(part.installmentNumber)}`:''}
              </span>
              <b>{money(String(part.amount),loanCurrency,language)}</b>
            </div>
          ))}
        </div>
      )}

      <FormError>{error}</FormError>

      <div className="modal-actions">
        <Button onClick={onClose}>{tr('cancel')}</Button>
        <Button kind="primary" type="submit" disabled={busy}>
          {busy ? tr('loading') : preview ? tr('confirmPayment') : tr('preview')} <Icon name="arrow"/>
        </Button>
      </div>
    </form>
  </Modal>;
}

function PaymentsPage({language,currency,companyName,query,onError,onChanged}:{language:Language;currency:string;companyName?:string;query:string;onError:(message:string)=>void;onChanged:()=>void}){
  const tr=(key:Word)=>tx(language,key);
  const[loans,setLoans]=useState<Loan[]>([]);
  const[search,setSearch]=useState(query);
  const[selected,setSelected]=useState<Loan|null>(null);
  const[completedReceipt,setCompletedReceipt]=useState<PaymentReceiptData|null>(null);

  const reload=useCallback(async()=>{
    try{
      const result=await api<{items:Loan[]}>(`/api/loans?status=active&search=${encodeURIComponent(search)}&limit=100`);
      setLoans(result.items);
    }catch(error){
      onError(errorText(error,tr('error')));
    }
  },[search,language,onError]);

  useEffect(()=>{void reload();},[reload]);
  useEffect(()=>setSearch(query),[query]);

  return <div className="page-content">
    <PageHeading eyebrow="OPERACIONES · COBRO" title={msg(language,'navPayments')} description={msg(language,'paymentIntro')}/>
    <Card className="list-surface">
      <div className="list-toolbar">
        <div className="list-heading">
          <strong>{loans.length} <span>{tr('activeLoans').toLowerCase()}</span></strong>
          <small>Selecciona una cuenta para revisar y confirmar el pago.</small>
        </div>
        <label className="list-search">
          <Icon name="search"/>
          <input value={search} onChange={event=>setSearch(event.target.value)} placeholder={tr('searchLoan')}/>
        </label>
      </div>
      {loans.length ? (
        <div className="payment-pick-list">
          {loans.map(loan=>(
            <div className="payment-pick-row" key={loan.id}>
              <div className="mini-avatar">{initials(`${loan.firstName} ${loan.lastName}`)}</div>
              <div className="mini-loan-name">
                <b>{loan.firstName} {loan.lastName}</b>
                <small>#{loan.id} · {productName(loan.product,language)} · {loan.documentNumber}{loan.currency!==currency?` · ${loan.currency}`:''}</small>
              </div>
              <div className="mini-loan-amount">
                <b>{money(loan.principal_outstanding,loan.currency,language)}</b>
                <small>{loan.baseCurrency&&loan.currency!==loan.baseCurrency&&loan.basePrincipalOutstanding?`≈ ${money(loan.basePrincipalOutstanding,loan.baseCurrency,language)}`:tr('balance')}</small>
              </div>
              <Button onClick={()=>setSelected(loan)}>
                {tr('registerPayment')} <Icon name="arrow"/>
              </Button>
            </div>
          ))}
        </div>
      ) : (
        <Empty title={tr('noLoans')} description={tr('searchLoan')}/>
      )}
    </Card>

    {selected && (
      <PaymentModal
        loan={selected}
        language={language}
        currency={currency}
        onClose={()=>setSelected(null)}
        onCompleted={async receipt=>{
          setSelected(null);
          setCompletedReceipt(receipt);
          await reload();
          onChanged();
        }}
      />
    )}

    {completedReceipt && (
      <PaymentReceiptModal
        receipt={completedReceipt}
        companyName={companyName??'Bankindon'}
        language={language}
        onSelectLoanForPayment={nextLoan=>{setCompletedReceipt(null);setSelected(nextLoan);}}
        onClose={()=>setCompletedReceipt(null)}
      />
    )}
  </div>;
}

function BankiPage({language,currency,metrics,role,onError,onChanged}:{language:Language;currency:string;metrics:Metrics|null;role:SessionUser['role'];onError:(message:string)=>void;onChanged:()=>void}){const tr=(key:Word)=>tx(language,key);const[rows,setRows]=useState<Movement[]>([]);const[dialog,setDialog]=useState<'capital'|'expense'|null>(null);const reload=useCallback(async()=>{try{setRows(await api<Movement[]>('/api/cash/movements?limit=100'));}catch(error){onError(errorText(error,tr('error')));}},[language,onError]);useEffect(()=>{void reload();},[reload]);const canManage=role!=='collector';return <div className="page-content"><PageHeading eyebrow="CONTROL DEL NEGOCIO · CAJA ÚNICA" title="Centro Banki" description="Capital, efectivo disponible y el historial de cada movimiento." action={canManage&&<div className="button-row"><Button onClick={()=>setDialog('expense')}>− {tr('expense')}</Button><Button kind="primary" onClick={()=>setDialog('capital')}><Icon name="plus"/>{tr('capitalIn')}</Button></div>}/>{metrics&&<div className="metric-grid-new metric-grid-three"><MetricCard label={tr('cash')} value={money(metrics.cashAvailable,currency,language)} note={language==='es'?'Saldo de caja actualizado':'Live cash balance'} icon="bank" tone="navy"/><MetricCard label={tr('capital')} value={money(metrics.contributedCapital,currency,language)} note={language==='es'?'Aportes registrados':'Recorded capital'} icon="plus" tone="blue"/><MetricCard label={tr('net')} value={money(metrics.netProfitCollected,currency,language)} note={`${tr('income')}: ${money(metrics.collectedIncome,currency,language)}`} icon="report" tone="green"/></div>}<Card className="list-surface"><div className="section-title"><div><span className="page-eyebrow">{tr('cashbook')}</span><h2>{language==='es'?'Trazabilidad de caja':'Cash movement history'}</h2></div><span className="record-count">{rows.length} {tr('movement').toLowerCase()}</span></div>{rows.length?<div className="ledger-list">{rows.map(item=>{const fxOriginal=item.originalCurrency&&item.originalAmount&&item.originalCurrency!==currency?` · ${money(item.originalAmount,item.originalCurrency,language)}`:'';return <div className="ledger-row" key={item.id}><span className={`ledger-icon ${item.direction}`}>{item.direction==='in'?'+':'−'}</span><div className="ledger-main"><b>{item.description}</b><small>{date(item.occurredAt,language)} · {item.type.replaceAll('_',' ')}{fxOriginal}</small></div><span className="ledger-components"><small>{tr('principal')}: {money(item.capitalComponent,currency,language)}</small><small>{tr('interest')}: {money(Number(item.currentInterest)+Number(item.lateInterest)+Number(item.penalty),currency,language)}</small></span><strong className={item.direction}>{item.direction==='in'?'+':'−'}{money(item.amount,currency,language)}</strong></div>;})}</div>:<Empty title={tr('noData')} description={tr('cashbook')}/>}</Card>{dialog&&<CashMovementDialog kind={dialog} language={language} currency={currency} onClose={()=>setDialog(null)} onSaved={()=>{setDialog(null);void reload();onChanged();}} onError={onError}/>}</div>}
function CashMovementDialog({kind,language,currency,onClose,onSaved,onError}:{kind:'capital'|'expense';language:Language;currency:string;onClose:()=>void;onSaved:()=>void;onError:(message:string)=>void}){const tr=(key:Word)=>tx(language,key);const[error,setError]=useState('');const[busy,setBusy]=useState(false);const submit=async(event:FormEvent<HTMLFormElement>)=>{event.preventDefault();setBusy(true);setError('');const form=new FormData(event.currentTarget);const capital=kind==='capital';try{await api(capital?'/api/cash/capital':'/api/expenses',{method:'POST',body:JSON.stringify(capital?{amount:form.get('amount'),description:form.get('description')}:{amount:form.get('amount'),category:form.get('category'),description:form.get('description')})});onSaved();}catch(error){setError(errorText(error,tr('error')));onError(errorText(error,tr('error')));}finally{setBusy(false);}};return <Modal title={kind==='capital'?tr('capitalIn'):tr('expense')} onClose={onClose}><form className="form-layout" onSubmit={submit}>{kind==='expense'&&<Field label={tr('category')} name="category" required/>}<Field label={`${tr('amount')} · ${currency}`} name="amount" type="number" min="0.01" step="0.01" required/><Field label={tr('description')} name="description" required/><FormError>{error}</FormError><div className="modal-actions"><Button onClick={onClose}>{tr('cancel')}</Button><Button kind="primary" type="submit" disabled={busy}>{busy?tr('loading'):tr('record')} <Icon name="arrow"/></Button></div></form></Modal>}

function ReportsPage({language,currency,metrics,onError}:{language:Language;currency:string;metrics:Metrics|null;onError:(message:string)=>void}){
  const tr=(key:Word)=>tx(language,key);
  const today=todayInBusinessTimezone();
  const [from,setFrom]=useState(`${today.slice(0,7)}-01`);
  const [to,setTo]=useState(today);
  const [report,setReport]=useState<PortfolioReport|null>(null);
  const [error,setError]=useState('');
  const [loading,setLoading]=useState(true);
  const [exporting,setExporting]=useState(false);
  const copy=language==='es'?{from:'Desde',to:'Hasta',range:'Periodo del informe',income:'Ingresos cobrados',capital:'Capital devuelto',expenses:'Gastos registrados',net:'Beneficio neto del periodo',current:'Interés corriente',late:'Interés atrasado',penalty:'Mora',products:'Cartera por modalidad',count:'Préstamos',originated:'Capital original',outstanding:'Capital pendiente',categories:'Gastos por categoría',daily:'Actividad diaria',collected:'Ingreso cobrado',noDaily:'Sin movimientos financieros en este periodo.',invalid:'La fecha inicial no puede ser posterior a la fecha final.',download:'Descargar cartera completa',loading:'Actualizando informe…',allTime:'La distribución de cartera refleja el estado actual; los ingresos y gastos corresponden al rango elegido.'}:language==='fr'?{from:'Du',to:'Au',range:'Période du rapport',income:'Revenus encaissés',capital:'Capital remboursé',expenses:'Dépenses enregistrées',net:'Bénéfice net de la période',current:'Intérêt courant',late:'Intérêt en retard',penalty:'Pénalité',products:'Portefeuille par produit',count:'Prêts',originated:'Capital initial',outstanding:'Capital restant',categories:'Dépenses par catégorie',daily:'Activité quotidienne',collected:'Revenus encaissés',noDaily:'Aucun mouvement financier sur cette période.',invalid:'La date de début doit précéder la date de fin.',download:'Télécharger tout le portefeuille',loading:'Actualisation du rapport…',allTime:'La répartition du portefeuille reflète la situation actuelle; les revenus et dépenses correspondent à la période choisie.'}:{from:'From',to:'To',range:'Report period',income:'Income collected',capital:'Principal returned',expenses:'Recorded expenses',net:'Net profit for period',current:'Current interest',late:'Late interest',penalty:'Late fee',products:'Portfolio by product',count:'Loans',originated:'Original principal',outstanding:'Principal outstanding',categories:'Expenses by category',daily:'Daily activity',collected:'Income collected',noDaily:'No financial movements in this period.',invalid:'The start date must not be after the end date.',download:'Download full portfolio',loading:'Refreshing report…',allTime:'Portfolio composition reflects the current state; income and expenses cover the selected period.'};
  useEffect(()=>{let alive=true;if(from>to){setReport(null);setError(copy.invalid);setLoading(false);return()=>{alive=false;};}setReport(null);setLoading(true);setError('');api<PortfolioReport>(`/api/reports/portfolio?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`).then(value=>{if(alive)setReport(value);}).catch(reason=>{if(alive){const message=errorText(reason,tr('error'));setError(message);onError(message);}}).finally(()=>{if(alive)setLoading(false);});return()=>{alive=false;};},[from,to,language,onError]);
  const download=async()=>{setExporting(true);setError('');try{const blob=await apiFile('/api/reports/loans.csv');const url=URL.createObjectURL(blob);const link=document.createElement('a');link.href=url;link.download='bankindon-cartera.csv';link.click();setTimeout(()=>URL.revokeObjectURL(url),1500);}catch(reason){const message=errorText(reason,tr('error'));setError(message);onError(message);}finally{setExporting(false);}};
  const products:['traditional'|'periodic_interest'|'fixed_periodic_interest',Word][]=[['traditional','traditional'],['periodic_interest','periodic'],['fixed_periodic_interest','fixed']];
  const totalCategory=Math.max(1,...(report?.expenses.byCategory.map(item=>item.total)??[]));
  const statusLabel=(value:string)=>value==='active'?tr('active'):value==='paused'?tr('paused'):value==='paid'?tr('paid'):value==='cancelled'?tr('cancelled'):value;
  return <div className="page-content"><PageHeading eyebrow="LECTURA DEL NEGOCIO · DATOS MYSQL" title={msg(language,'navReports')} description={tr('reportsLead')} action={<Button onClick={()=>void download()} disabled={exporting}>{exporting?tr('loading'):copy.download} <Icon name="arrow"/></Button>}/><Card className="report-range"><strong>{copy.range}</strong><label>{copy.from}<input type="date" value={from} max={to} onChange={event=>setFrom(event.target.value)}/></label><label>{copy.to}<input type="date" value={to} min={from} onChange={event=>setTo(event.target.value)}/></label><small>{copy.allTime}</small></Card><FormError>{error}</FormError>{loading&&!report?<div className="page-loading">{copy.loading}</div>:report&&<><div className="report-overview"><MetricCard label={copy.income} value={money(report.collected.totalIncome,currency,language)} note={`${copy.current}: ${money(report.collected.currentInterest,currency,language)}`} icon="report" tone="green"/><MetricCard label={copy.expenses} value={money(report.expenses.total,currency,language)} note={`${report.expenses.count} ${tr('movement').toLowerCase()}`} icon="bank" tone="gold"/><MetricCard label={copy.net} value={money(report.netProfitCollected,currency,language)} note={`${copy.late}: ${money(report.collected.lateInterest,currency,language)} · ${copy.penalty}: ${money(report.collected.penalty,currency,language)}`} icon="report" tone="navy"/><MetricCard label={copy.capital} value={money(report.collected.capitalReturned,currency,language)} note={language==='es'?'Recuperación de principal; no es ganancia':'Principal recovery; not income'} icon="loan" tone="blue"/></div>{metrics&&<div className="report-overview"><MetricCard label={tr('activeLoans')} value={String(metrics.activeLoans)} note={`${metrics.pausedLoans} ${tr('pausedLoans').toLowerCase()}`} icon="loan"/><MetricCard label={tr('portfolio')} value={money(metrics.principalOutstanding,currency,language)} note={`${tr('cash')}: ${money(metrics.cashAvailable,currency,language)}`} icon="bank" tone="navy"/><MetricCard label={tr('pendingIncome')} value={money(metrics.accruedPending,currency,language)} note={language==='es'?'Devengado aún no cobrado':'Accrued, not yet collected'} icon="clock" tone="gold"/><MetricCard label={tr('clients')} value={String(metrics.activeClients)} note={tr('active')} icon="people" tone="blue"/></div>}<Card className="list-surface"><div className="section-title"><div><span className="page-eyebrow">{copy.products}</span><h2>{language==='es'?'Saldo actual por modalidad':'Current balance by product'}</h2></div></div>{products.map(([product])=>{const rows=report.portfolio.filter(item=>item.product===product);const count=rows.reduce((sum,item)=>sum+item.loanCount,0);const principal=rows.reduce((sum,item)=>sum+item.principalOriginated,0);const outstanding=rows.reduce((sum,item)=>sum+item.principalOutstanding,0);return <div className="report-product-row" key={product}><div><b>{productName(product,language)}</b><small>{count} {copy.count.toLowerCase()} · {rows.map(item=>`${statusLabel(item.status)} ${item.loanCount}`).join(' · ')||tr('noData')}</small></div><strong>{money(outstanding,currency,language)}</strong><span>{copy.originated}: {money(principal,currency,language)}</span></div>})}<div className="report-total-row"><b>{tr('portfolio')}</b><strong>{money(metrics?.principalOutstanding??report.portfolio.reduce((sum,item)=>sum+item.principalOutstanding,0),currency,language)}</strong></div></Card><div className="report-detail-grid"><Card><div className="section-title"><div><span className="page-eyebrow">{copy.categories}</span><h2>{report.expenses.count} {tr('movement').toLowerCase()}</h2></div></div>{report.expenses.byCategory.length?report.expenses.byCategory.map(item=><div className="report-category" key={item.category}><div><b>{item.category}</b><strong>{money(item.total,currency,language)}</strong></div><i><span style={{width:`${Math.max(3,item.total/totalCategory*100)}%`}}/></i></div>):<p className="subtle-copy">{tr('noData')}</p>}</Card><Card><div className="section-title"><div><span className="page-eyebrow">{copy.daily}</span><h2>{date(from,language)} – {date(to,language)}</h2></div></div>{report.daily.length?<div className="report-daily-list">{report.daily.map(item=><div key={item.date}><span>{date(item.date,language)}</span><b>{copy.collected}: {money(item.collectedIncome,currency,language)}</b><strong>{copy.expenses}: {money(item.expenses,currency,language)}</strong></div>)}</div>:<p className="subtle-copy">{copy.noDaily}</p>}</Card></div></>}</div>;
}

function SettingsPage({language,settings,user,onSave,onError}:{language:Language;settings:Settings|null;user:SessionUser;onSave:(settings:Settings)=>void;onError:(message:string)=>void}){const tr=(key:Word)=>tx(language,key);const[success,setSuccess]=useState(false);const[error,setError]=useState('');const[users,setUsers]=useState<Array<Record<string,string>>>([]);const[showUser,setShowUser]=useState(false);useEffect(()=>{if(user.role==='admin')api<Array<Record<string,string>>>('/api/users').then(setUsers).catch(error=>onError(errorText(error,tr('error'))));},[user.role,language,onError]);const submit=async(event:FormEvent<HTMLFormElement>)=>{event.preventDefault();setError('');const form=new FormData(event.currentTarget);try{const result=await api<Settings>('/api/settings',{method:'PUT',body:JSON.stringify({companyName:form.get('companyName'),currency:form.get('currency'),locale:form.get('locale'),timezone:form.get('timezone'),graceDaysDefault:Number(form.get('graceDaysDefault'))})});onSave(result);setSuccess(true);setTimeout(()=>setSuccess(false),2500);}catch(error){setError(errorText(error,tr('error')));}};return <div className="page-content"><PageHeading eyebrow="CUENTA · CONFIGURACIÓN" title={msg(language,'navSettings')} description="Preferencias por usuario y reglas generales de la empresa."/><div className="settings-layout"><Card><span className="page-eyebrow">{tr('preferences')}</span><h2>{user.name}</h2><div className="setting-line"><span>{tr('email')}</span><b>{user.email}</b></div><div className="setting-line"><span>{tr('role')}</span><b>{roleName(user.role,language)}</b></div><div className="setting-line"><span>{tr('language')}</span><b>{language==='es'?'Español':language==='en'?'English':'Français'}</b></div><div className="setting-line"><span>{tr('appearance')}</span><b>{user.theme==='light'?tr('light'):tr('dark')}</b></div><p className="subtle-copy">Idioma y tema se guardan en tu usuario en MySQL.</p></Card><Card><span className="page-eyebrow">{tr('companySettings')}</span><h2>{settings?.companyName??tr('company')}</h2>{user.role==='admin'?<form className="form-layout" onSubmit={submit}><Field label={tr('company')} name="companyName" required defaultValue={settings?.companyName}/><SelectField label={tr('currency')} name="currency" defaultValue={settings?.currency??'DOP'}><option value="DOP">DOP · RD$</option><option value="USD">USD · $</option><option value="EUR">EUR · €</option></SelectField><SelectField label={tr('language')} name="locale" defaultValue={settings?.locale??'es'}><option value="es">Español</option><option value="en">English</option><option value="fr">Français</option></SelectField><SelectField key={settings?.timezone??'America/Santo_Domingo'} label={tr('timezone')} name="timezone" defaultValue={settings?.timezone??'America/Santo_Domingo'}>{settings?.timezone&&!COMMON_TIMEZONES.some(([value])=>value===settings.timezone)&&!ALL_OTHER_TIMEZONES.includes(settings.timezone)&&<option value={settings.timezone}>{settings.timezone}</option>}<optgroup label={language==='es'?'Zonas frecuentes':language==='fr'?'Fuseaux fréquents':'Common timezones'}>{COMMON_TIMEZONES.map(([value,label])=><option key={value} value={value}>{label}</option>)}</optgroup>{ALL_OTHER_TIMEZONES.length>0&&<optgroup label={language==='es'?'Todas las zonas horarias (IANA)':language==='fr'?'Tous les fuseaux horaires (IANA)':'All timezones (IANA)'}>{ALL_OTHER_TIMEZONES.map(zone=><option key={zone} value={zone}>{zone}</option>)}</optgroup>}</SelectField><Field label={tr('graceDefault')} name="graceDaysDefault" type="number" min="0" defaultValue={String(settings?.graceDaysDefault??0)}/><FormError>{error}</FormError><div className="modal-actions"><span className="success-copy">{success?`✓ ${tr('success')}`:''}</span><Button kind="primary" type="submit">{tr('saveSettings')} <Icon name="arrow"/></Button></div></form>:<p>{msg(language,'administratorOnly')}</p>}</Card></div>{user.role==='admin'&&<Card className="users-card"><div className="section-title"><div><span className="page-eyebrow">SEGURIDAD DE ACCESO</span><h2>{tr('users')}</h2></div><Button kind="primary" onClick={()=>setShowUser(true)}><Icon name="plus"/>{tr('newUser')}</Button></div>{users.map(item=><div className="user-line" key={item.id}><span className="mini-avatar">{initials(item.name??'')}</span><div><b>{item.name}</b><small>{item.email} · {roleName(item.role as SessionUser['role'],language)}</small></div><span className={`state-tag ${item.status==='active'?'state-active':'state-muted'}`}>{item.status}</span></div>)}</Card>}{showUser&&<NewUserModal language={language} onClose={()=>setShowUser(false)} onCreated={()=>{setShowUser(false);api<Array<Record<string,string>>>('/api/users').then(setUsers);}} onError={onError}/>}</div>}
function NewUserModal({language,onClose,onCreated,onError}:{language:Language;onClose:()=>void;onCreated:()=>void;onError:(message:string)=>void}){const tr=(key:Word)=>tx(language,key);const[error,setError]=useState('');const submit=async(event:FormEvent<HTMLFormElement>)=>{event.preventDefault();const form=new FormData(event.currentTarget);try{await api('/api/users',{method:'POST',body:JSON.stringify({name:form.get('name'),email:form.get('email'),password:form.get('password'),role:form.get('role'),language:form.get('language')})});onCreated();}catch(error){const text=errorText(error,tr('error'));setError(text);onError(text);}};return <Modal title={tr('newUser')} onClose={onClose}><form className="form-layout" onSubmit={submit}><Field label={tr('name')} name="name" required/><Field label={tr('email')} name="email" type="email" required/><Field label={tr('password')} name="password" type="password" min="12" required help={tr('minimumPassword')}/><SelectField label={tr('role')} name="role"><option value="collector">{tr('collector')}</option><option value="supervisor">{tr('supervisor')}</option><option value="admin">{tr('administrator')}</option></SelectField><SelectField label={tr('language')} name="language"><option value="es">Español</option><option value="en">English</option><option value="fr">Français</option></SelectField><FormError>{error}</FormError><div className="modal-actions"><Button onClick={onClose}>{tr('cancel')}</Button><Button type="submit" kind="primary">{tr('create')}</Button></div></form></Modal>}

type SpeechRecognitionInstance = {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  maxAlternatives: number;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }> }) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
};

type SpeechRecognitionCtor = new () => SpeechRecognitionInstance;

interface ChatEntry {
  id: string;
  sender: 'user' | 'advisor';
  text: string;
  data?: AdvisorResponse;
}

function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return win.SpeechRecognition ?? win.webkitSpeechRecognition ?? null;
}

function BankiVoiceAdvisor({
  userName,
  role,
  language,
  onAction,
  onError,
}: {
  userName: string;
  role: SessionUser['role'];
  language: Language;
  onAction: (action: AdvisorAction) => void;
  onError: (message: string) => void;
}) {
  const starterSuggestions = useMemo(() => {
    if (language === 'en') {
      return role === 'collector'
        ? ['What is due today?', 'What is due this week?', 'Who is overdue?', 'Portfolio summary']
        : ['What is due today?', 'What is due this week?', 'Who is overdue?', 'Cash and profit'];
    }
    if (language === 'fr') {
      return role === 'collector'
        ? ['Échéances du jour ?', 'Échéances cette semaine ?', 'Qui est en retard ?', 'Résumé portefeuille']
        : ['Échéances du jour ?', 'Échéances cette semaine ?', 'Qui est en retard ?', 'Trésorerie et bénéfice'];
    }
    return role === 'collector'
      ? ['¿Qué toca cobrar hoy?', '¿Qué vence esta semana?', '¿Quién está en mora?', 'Resumen de cartera']
      : ['¿Qué toca cobrar hoy?', '¿Qué vence esta semana?', '¿Quién está en mora?', '¿Cuánto hay en caja?'];
  }, [language, role]);

  const welcomeText = language === 'es'
    ? `¡Hola, ${userName}! Pregúntame quién está en mora, qué vence esta semana o pide el detalle completo de un préstamo por nombre o número.`
    : language === 'fr'
    ? `Bonjour, ${userName} ! Parlez au micro ou touchez une suggestion pour consulter les encaissements, les retards ou un client.`
    : `Hello, ${userName}! Tap the microphone to talk or choose a quick question about collections, overdue loans, or any client.`;

  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [listening, setListening] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [voiceEnabled, setVoiceEnabled] = useState(true);
  const [handsFree, setHandsFree] = useState(false);
  const [voiceNotice, setVoiceNotice] = useState('');
  const [entries, setEntries] = useState<ChatEntry[]>([
    {
      id: 'welcome',
      sender: 'advisor',
      text: welcomeText,
      data: {
        intent: 'HELP',
        replyText: welcomeText,
        spokenText: welcomeText,
        suggestions: starterSuggestions,
      },
    },
  ]);

  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const listEndRef = useRef<HTMLDivElement>(null);
  const stateRef = useRef({ open, voiceEnabled, handsFree });
  stateRef.current = { open, voiceEnabled, handsFree };

  const speechSupported = useMemo(() => Boolean(getSpeechRecognitionCtor()), []);
  const ttsSupported = typeof window !== 'undefined' && 'speechSynthesis' in window;
  const fabRef = useRef<HTMLButtonElement>(null);
  const dragRef = useRef<{pointerId:number;startX:number;startY:number;startLeft:number;startTop:number;left:number;top:number;moved:boolean}|null>(null);
  const suppressFabClickRef = useRef(false);
  const [fabPosition,setFabPosition] = useState<{left:number;top:number}|null>(null);
  const [fabDragging,setFabDragging] = useState(false);

  const clampFabPosition = useCallback((left:number,top:number) => {
    const rect=fabRef.current?.getBoundingClientRect();
    const width=rect?.width??180;
    const height=rect?.height??46;
    return {
      left:Math.max(8,Math.min(window.innerWidth-width-8,left)),
      top:Math.max(8,Math.min(window.innerHeight-height-8,top)),
    };
  },[]);

  useEffect(()=>{
    try{
      const saved=localStorage.getItem('banki-advisor-fab-position');
      if(saved){const value=JSON.parse(saved) as {left:number;top:number};if(Number.isFinite(value.left)&&Number.isFinite(value.top))setFabPosition(clampFabPosition(value.left,value.top));}
    }catch{}
    const resize=()=>setFabPosition(current=>current?clampFabPosition(current.left,current.top):current);
    window.addEventListener('resize',resize);
    return()=>window.removeEventListener('resize',resize);
  },[clampFabPosition]);

  const beginFabDrag=(event:React.PointerEvent<HTMLButtonElement>)=>{
    if(!event.isPrimary||event.button!==0)return;
    const rect=event.currentTarget.getBoundingClientRect();
    dragRef.current={pointerId:event.pointerId,startX:event.clientX,startY:event.clientY,startLeft:rect.left,startTop:rect.top,left:rect.left,top:rect.top,moved:false};
    event.currentTarget.setPointerCapture(event.pointerId);
  };
  const moveFab=(event:React.PointerEvent<HTMLButtonElement>)=>{
    const drag=dragRef.current;
    if(!drag||drag.pointerId!==event.pointerId)return;
    const dx=event.clientX-drag.startX;const dy=event.clientY-drag.startY;
    if(!drag.moved&&Math.hypot(dx,dy)<5)return;
    drag.moved=true;
    const next=clampFabPosition(drag.startLeft+dx,drag.startTop+dy);
    drag.left=next.left;drag.top=next.top;
    setFabDragging(true);setFabPosition(next);
  };
  const finishFabDrag=(event:React.PointerEvent<HTMLButtonElement>)=>{
    const drag=dragRef.current;
    if(!drag||drag.pointerId!==event.pointerId)return;
    dragRef.current=null;setFabDragging(false);
    if(drag.moved){
      setFabPosition({left:drag.left,top:drag.top});
      try{localStorage.setItem('banki-advisor-fab-position',JSON.stringify({left:drag.left,top:drag.top}));}catch{}
      if(event.type==='pointerup')suppressFabClickRef.current=true;
    }
  };

  useEffect(() => {
    if (open) {
      listEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [entries, open]);

  const stopSpeaking = useCallback(() => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setSpeaking(false);
  }, []);

  const stopListening = useCallback(() => {
    try {
      recognitionRef.current?.abort();
    } catch {}
    recognitionRef.current = null;
    setListening(false);
  }, []);

  useEffect(() => () => {
    stopListening();
    stopSpeaking();
  }, [stopListening, stopSpeaking]);

  const startListeningRef = useRef<() => void>(() => {});

  const speakResponse = useCallback((text: string, autoContinueVoice: boolean) => {
    if (!ttsSupported || !text.trim()) return;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    const targetLang = language === 'es' ? 'es-ES' : language === 'fr' ? 'fr-FR' : 'en-US';
    utterance.lang = targetLang;
    utterance.rate = 1.02;
    const voices = window.speechSynthesis.getVoices();
    const matchVoice = voices.find((v) => v.lang.toLowerCase().startsWith(language));
    if (matchVoice) utterance.voice = matchVoice;
    setSpeaking(true);
    utterance.onend = () => {
      setSpeaking(false);
      if (autoContinueVoice && stateRef.current.open && stateRef.current.handsFree) {
        setTimeout(() => startListeningRef.current(), 220);
      }
    };
    utterance.onerror = () => setSpeaking(false);
    window.speechSynthesis.speak(utterance);
  }, [language, ttsSupported]);

  const askAdvisor = useCallback(async (rawText: string, fromVoice: boolean) => {
    const clean = rawText.trim();
    if (!clean || busy) return;
    setBusy(true);
    setVoiceNotice('');
    setInput('');
    const userEntry: ChatEntry = { id: `u-${Date.now()}`, sender: 'user', text: clean };
    setEntries((prev) => [...prev, userEntry]);

    try {
      const response = await api<AdvisorResponse>('/api/chat-advisor', {
        method: 'POST',
        body: JSON.stringify({ message: clean }),
      });
      const advisorEntry: ChatEntry = {
        id: `a-${Date.now()}`,
        sender: 'advisor',
        text: response.replyText,
        data: response,
      };
      setEntries((prev) => [...prev, advisorEntry]);
      if (stateRef.current.voiceEnabled || fromVoice) {
        speakResponse(response.spokenText || response.replyText, fromVoice);
      }
    } catch (error) {
      const message = errorText(error, tx(language, 'error'));
      setVoiceNotice(message);
      onError(message);
    } finally {
      setBusy(false);
    }
  }, [busy, language, onError, speakResponse]);

  const startListening = useCallback(() => {
    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) {
      setVoiceNotice(
        language === 'es'
          ? 'Tu navegador no soporta micrófono por voz. Usa Chrome o Edge, o escribe tu consulta.'
          : 'Voice input is not supported in this browser. Use Chrome or Edge, or type your query.',
      );
      return;
    }
    stopSpeaking();
    stopListening();
    setVoiceNotice('');
    try {
      const recognition = new Ctor();
      recognition.lang = language === 'es' ? 'es-DO' : language === 'fr' ? 'fr-FR' : 'en-US';
      recognition.interimResults = true;
      recognition.continuous = false;
      recognition.maxAlternatives = 1;
      let latestTranscript = '';

      recognition.onresult = (event) => {
        let combined = '';
        let hasFinal = false;
        for (let i = 0; i < event.results.length; i += 1) {
          const res = event.results[i];
          combined += res[0]?.transcript ?? '';
          if (res.isFinal) hasFinal = true;
        }
        latestTranscript = combined.trim();
        setInput(latestTranscript);
        if (hasFinal && latestTranscript) {
          stopListening();
          void askAdvisor(latestTranscript, true);
        }
      };

      recognition.onerror = (event) => {
        setListening(false);
        recognitionRef.current = null;
        if (event.error === 'not-allowed') {
          setVoiceNotice('Permite acceso al micrófono en el navegador para hablar con Banki.');
        } else if (event.error === 'no-speech') {
          setVoiceNotice('No escuché ninguna consulta. Toca el micrófono e intenta de nuevo.');
        }
      };

      recognition.onend = () => {
        setListening(false);
        recognitionRef.current = null;
      };

      recognitionRef.current = recognition;
      setListening(true);
      recognition.start();
    } catch {
      setListening(false);
      setVoiceNotice('No se pudo activar el micrófono.');
    }
  }, [askAdvisor, language, stopListening, stopSpeaking]);

  startListeningRef.current = startListening;

  const latestSuggestions = entries[entries.length - 1]?.data?.suggestions ?? starterSuggestions;

  const handleClose = () => {
    stopListening();
    stopSpeaking();
    setOpen(false);
  };

  return (
    <>
      <button
        ref={fabRef}
        type="button"
        className={`advisor-fab ${listening ? 'is-listening' : ''} ${speaking ? 'is-speaking' : ''} ${fabDragging ? 'is-dragging' : ''}`}
        style={fabPosition?{left:fabPosition.left,top:fabPosition.top,right:'auto',bottom:'auto'}:undefined}
        onPointerDown={beginFabDrag}
        onPointerMove={moveFab}
        onPointerUp={finishFabDrag}
        onPointerCancel={finishFabDrag}
        onClick={() => {if(suppressFabClickRef.current){suppressFabClickRef.current=false;return;}open?handleClose():setOpen(true);}}
        aria-label="Arrastra para mover el Asistente Banki o toca para abrirlo"
        title="Arrastra para mover · Toca para abrir"
      >
        <Icon name="mic"/>
        <span>{listening ? 'Escuchando…' : 'Asistente Banki'}</span>
      </button>

      {open && (
        <section className="advisor-drawer" aria-label="Asistente Banki">
          <header className="advisor-head">
            <div className="advisor-head-title">
              <span className={`advisor-badge ${listening || speaking ? 'pulse' : ''}`}><Icon name="mic"/></span>
              <div>
                <strong>Asistente Banki</strong>
                <small>{listening ? 'Escuchando tu voz…' : speaking ? 'Respondiendo por voz…' : 'Consultas rápidas · Voz y texto'}</small>
              </div>
            </div>
            <div className="advisor-head-controls">
              {speaking && (
                <button type="button" className="advisor-mini-btn stop" onClick={stopSpeaking} title="Detener voz">
                  ⏹ Detener
                </button>
              )}
              {ttsSupported && (
                <button
                  type="button"
                  className={`advisor-mini-btn ${voiceEnabled ? 'active' : ''}`}
                  onClick={() => {
                    if (voiceEnabled) stopSpeaking();
                    setVoiceEnabled((v) => !v);
                  }}
                  title={voiceEnabled ? 'Silenciar voz' : 'Activar voz'}
                >
                  <Icon name="volume"/> {voiceEnabled ? 'Voz' : 'Mudo'}
                </button>
              )}
              {speechSupported && (
                <button
                  type="button"
                  className={`advisor-mini-btn ${handsFree ? 'active' : ''}`}
                  onClick={() => setHandsFree((h) => !h)}
                  title="Seguir escuchando automáticamente tras responder"
                >
                  Conversación
                </button>
              )}
              <button type="button" className="modal-close" onClick={handleClose} aria-label={tx(language, 'cancel')}>×</button>
            </div>
          </header>

          <div className="advisor-messages">
            {entries.map((entry) => (
              <div key={entry.id} className={`advisor-msg ${entry.sender}`}>
                <div className="advisor-bubble">
                  <p>{entry.text}</p>
                  {entry.sender === 'advisor' && ttsSupported && (
                    <button
                      type="button"
                      className="advisor-speak-link"
                      onClick={() => (speaking ? stopSpeaking() : speakResponse(entry.data?.spokenText || entry.text, false))}
                    >
                      <Icon name="volume"/> {speaking ? 'Silenciar' : 'Escuchar'}
                    </button>
                  )}

                  {entry.data?.metrics && entry.data.metrics.length > 0 && (
                    <div className="advisor-metrics-grid">
                      {entry.data.metrics.map((metric, idx) => (
                        <div key={idx} className="advisor-metric-card">
                          <small>{metric.label}</small>
                          <strong>{metric.value}</strong>
                          {metric.note && <span>{metric.note}</span>}
                        </div>
                      ))}
                    </div>
                  )}

                  {entry.data?.items && entry.data.items.length > 0 && (
                    <div className="advisor-item-list">
                      {entry.data.items.map((item, idx) => (
                        <div key={idx} className="advisor-item-row">
                          <div>
                            <b>{item.title}</b>
                            <small>{item.subtitle}{item.note ? ` · ${item.note}` : ''}</small>
                          </div>
                          <strong>{item.amount}</strong>
                          {item.action && (
                            <Button
                              kind="quiet"
                              onClick={() => {
                                handleClose();
                                onAction(item.action!);
                              }}
                            >
                              {item.action.label}
                            </Button>
                          )}
                        </div>
                      ))}
                    </div>
                  )}

                  {entry.data?.actions && entry.data.actions.length > 0 && (
                    <div className="advisor-actions-row">
                      {entry.data.actions.map((action, idx) => (
                        <Button
                          key={idx}
                          kind="secondary"
                          onClick={() => {
                            handleClose();
                            onAction(action);
                          }}
                        >
                          {action.label} <Icon name="arrow"/>
                        </Button>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            ))}
            {busy && (
              <div className="advisor-msg advisor">
                <div className="advisor-bubble"><p>{tx(language, 'loading')}</p></div>
              </div>
            )}
            <div ref={listEndRef}/>
          </div>

          {voiceNotice && <div className="advisor-notice">{voiceNotice}</div>}

          <div className="advisor-suggestions">
            {latestSuggestions.map((chip) => (
              <button
                key={chip}
                type="button"
                disabled={busy}
                onClick={() => void askAdvisor(chip, false)}
              >
                {chip}
              </button>
            ))}
          </div>

          <form
            className="advisor-composer"
            onSubmit={(event) => {
              event.preventDefault();
              void askAdvisor(input, false);
            }}
          >
            {speechSupported && (
              <button
                type="button"
                className={`advisor-mic-btn ${listening ? 'listening' : ''}`}
                onClick={() => (listening ? stopListening() : startListening())}
                disabled={busy}
                title={listening ? 'Detener micrófono' : 'Hablar por micrófono'}
                aria-label={listening ? 'Detener micrófono' : 'Hablar por micrófono'}
              >
                <Icon name="mic"/>
              </button>
            )}
            <input
              value={input}
              onChange={(event) => setInput(event.target.value)}
              placeholder={listening ? 'Escuchando… habla ahora' : 'Pregunta por mora, vencimientos o un préstamo…'}
              disabled={busy}
            />
            <Button kind="primary" type="submit" disabled={busy || !input.trim()}>
              <Icon name="arrow"/>
            </Button>
          </form>
        </section>
      )}
    </>
  );
}


