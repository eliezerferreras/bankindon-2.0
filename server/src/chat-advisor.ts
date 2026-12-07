import { pool } from './db/pool.js';
import type { UserRole } from './auth.js';
import {
  addDays,
  businessDate,
  centsToAmount,
  convertLoanCentsToBaseCents,
  exchangeRateToMicros,
  toCents,
  type CurrencyCode,
  type ExchangeRateMode,
} from './finance.js';

export type AdvisorLanguage = 'es' | 'en' | 'fr';

export type AdvisorIntent =
  | 'HELP'
  | 'LOAN_BY_ID'
  | 'OVERDUE_ANALYSIS'
  | 'TODAY_COLLECTIONS'
  | 'CASH_FLOW'
  | 'CURRENCY_BREAKDOWN'
  | 'PORTFOLIO_SUMMARY'
  | 'CLIENT_LOOKUP';

export interface AdvisorAction {
  label: string;
  kind: 'client' | 'loan' | 'pay' | 'page';
  clientId?: string;
  loanId?: string;
  page?: 'overview' | 'loans' | 'clients' | 'payments' | 'banki' | 'reports';
  prefillQuery?: string;
}

export interface AdvisorMetric {
  label: string;
  value: string;
  note?: string;
}

export interface AdvisorItem {
  title: string;
  subtitle: string;
  amount: string;
  note?: string;
  action?: AdvisorAction;
}

export interface AdvisorResponse {
  intent: AdvisorIntent;
  replyText: string;
  spokenText: string;
  metrics?: AdvisorMetric[];
  items?: AdvisorItem[];
  actions?: AdvisorAction[];
  suggestions: string[];
}

const STOP_WORDS = new Set([
  'hola', 'buenos', 'buenas', 'dias', 'tardes', 'noches', 'banki', 'bankindon',
  'dime', 'quiero', 'saber', 'cual', 'cuales', 'cuanto', 'cuanta', 'cuantos',
  'cuantas', 'como', 'esta', 'estan', 'va', 'van', 'tiene', 'tienen', 'debe',
  'deben', 'saldo', 'balance', 'prestamo', 'prestamos', 'credito', 'creditos',
  'cliente', 'clientes', 'estado', 'historial', 'pago', 'pagos', 'cuota', 'cuotas',
  'el', 'la', 'los', 'las', 'un', 'una', 'unos', 'unas', 'de', 'del', 'al', 'a',
  'en', 'por', 'para', 'con', 'sin', 'sobre', 'que', 'me', 'te', 'se', 'le', 'les',
  'mi', 'mis', 'su', 'sus', 'es', 'son', 'hay', 'tengo', 'tenemos', 'ver', 'favor', 'porfavor',
  'cartera', 'portafolio', 'calle', 'resumen', 'todo', 'toda', 'todos', 'todas', 'detalle', 'detalles',
  'completo', 'completa', 'completos', 'completas', 'informacion', 'dame', 'mostrar', 'muestra', 'muestreme',
  'explica', 'explicame', 'decir', 'lista', 'listado', 'quisiera', 'the', 'of', 'for', 'my', 'me', 'what',
  'is', 'this', 'next', 'week', 'today', 'full', 'detail', 'details', 'loan', 'loans', 'client', 'please', 'show', 'tell',
  'echeance', 'echeances', 'cette', 'semaine', 'qui', 'est', 'en', 'retard', 'pret', 'prets', 'complet',
  'euros', 'euro', 'eur', 'pesos', 'peso', 'dominicanos', 'dop', 'dolares', 'dolar', 'usd',
  'don', 'dona', 'senor', 'senora', 'consulta', 'consultar', 'porfavor', 'proximo', 'proxima',
  'vencimiento', 'vencimientos', 'vencidas', 'vencidos', 'mora', 'atrasada', 'atrasadas', 'atrasado', 'atrasados',
  'tiene', 'tienen', 'señor', 'señora',
]);

export function normalizeQueryText(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9#\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function extractCurrencyFilter(input: string): CurrencyCode | null {
  const norm = normalizeQueryText(input);
  if (/\b(euros?|eur)\b/.test(norm)) return 'EUR';
  if (/\b(pesos?|dop|dominicanos?)\b/.test(norm)) return 'DOP';
  if (/\b(dolares?|dolar|usd)\b/.test(norm)) return 'USD';
  return null;
}

export function extractLoanId(rawQuery: string): string | null {
  const norm = normalizeQueryText(rawQuery);
  const hashMatch = norm.match(/#(\d{1,8})\b/);
  if (hashMatch) return hashMatch[1];
  const phraseMatch = norm.match(/\b(?:prestamo|credito|loan|numero|num)\s*(?:no\s*)?(\d{1,8})\b/);
  if (phraseMatch) return phraseMatch[1];
  return null;
}

export function extractTimeHorizon(norm: string): 'today' | 'week' {
  if (/\b(semana|7 dias|proximos dias|semana que viene|this week|next week|next 7 days|cette semaine)\b/.test(norm)) return 'week';
  return 'today';
}

export function extractClientSearchTerms(rawQuery: string): string[] {
  const norm = normalizeQueryText(rawQuery);
  return norm
    .split(' ')
    .filter((token) => (token.length >= 2 || /^\d{3,}$/.test(token)) && !STOP_WORDS.has(token));
}

export function detectAdvisorIntent(rawQuery: string): AdvisorIntent {
  const norm = normalizeQueryText(rawQuery);
  if (!norm) return 'HELP';

  if (extractLoanId(rawQuery)) return 'LOAN_BY_ID';

  const hasHelpPhrase = /^(?:hola|buenos dias|buenas tardes|buenas noches|ayuda|help|menu|que puedes hacer|como funciona|gracias)[a-z\s]*$/.test(norm);
  if (hasHelpPhrase) return 'HELP';

  const hasClientPossessive = /\b(?:como va|cuanto debe|saldo de|estado de|historial de|pagos de|prestamo de|prestamos de|ficha de|proximo vencimiento de|vencimiento de|tiene cuotas en mora|tiene cuotas vencidas|cuotas vencidas de|cuotas en mora de|loan (?:of|for)|details? (?:of|for)|pret de|pret pour)\b/.test(norm);
  const terms = extractClientSearchTerms(rawQuery);

  if (/\b(moros[oa]s?|mora|atrasad[oa]s?|atrasos?|vencid[oa]s?|quien debe|overdue|late|retard|impaye|impayes)\b/.test(norm) && !hasClientPossessive) {
    return 'OVERDUE_ANALYSIS';
  }

  if (/\b(cobrar|toca cobrar|vencen?|vencimientos?|gracia|agenda|esta semana|para hoy|de hoy|due|today|this week|next week|echeance|echeances|a venir)\b/.test(norm) && !hasClientPossessive) {
    return 'TODAY_COLLECTIONS';
  }

  if (/\b(caja|efectivo|banki|ganancias?|utilidad(?:es)?|beneficios?|gastos?|egresos?|ingresos?|cobrad[oa]s?|aportes?|capital aportado)\b/.test(norm)) {
    return 'CASH_FLOW';
  }

  if (/\b(monedas?|divisas?|multimoneda|tasa de cambio|dop vs eur|eur vs dop|pesos vs euros|euros vs pesos)\b/.test(norm)) {
    return 'CURRENCY_BREAKDOWN';
  }

  if (
    extractCurrencyFilter(norm) &&
    /\b(cartera|prestamos?|capital|cuanto|tengo|calle|saldo|resumen)\b/.test(norm) &&
    !hasClientPossessive &&
    terms.length === 0
  ) {
    return 'CURRENCY_BREAKDOWN';
  }

  if (/\b(cartera|portafolio|total prestado|capital pendiente|cuanto me deben|en calle|en la calle|prestamos activos|tasa promedio|devengado|resumen)\b/.test(norm) && !hasClientPossessive) {
    return 'PORTFOLIO_SUMMARY';
  }

  if (hasClientPossessive || terms.length > 0) {
    return 'CLIENT_LOOKUP';
  }

  return 'HELP';
}

export function phoneticSpanish(text: string): string {
  return normalizeQueryText(text)
    .replace(/qu/g, 'k')
    .replace(/c(?=[ei])/g, 's')
    .replace(/c/g, 'k')
    .replace(/z/g, 's')
    .replace(/ll/g, 'y')
    .replace(/v/g, 'b')
    .replace(/h/g, '')
    .replace(/l(?=[kcpt])/g, 'r');
}

function editDistance(a: string, b: string): number {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;
  const dp: number[] = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i += 1) {
    let prev = dp[0];
    dp[0] = i;
    for (let j = 1; j <= b.length; j += 1) {
      const temp = dp[j];
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[j] = Math.min(dp[j] + 1, dp[j - 1] + 1, prev + cost);
      prev = temp;
    }
  }
  return dp[b.length];
}

export function speakMoney(amount: number | string, currency: string, language: AdvisorLanguage = 'es'): string {
  const num = Number(amount || 0);
  const rounded = Math.round(num * 100) / 100;
  const isWhole = Math.abs(rounded - Math.round(rounded)) < 0.001;
  const formatted = new Intl.NumberFormat(language === 'en' ? 'en-US' : language === 'fr' ? 'fr-FR' : 'es-DO', {
    minimumFractionDigits: isWhole ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(rounded);

  if (language === 'en') {
    const unit = currency === 'EUR' ? 'euros' : currency === 'DOP' ? 'Dominican pesos' : 'dollars';
    return `${formatted} ${unit}`;
  }
  if (language === 'fr') {
    const unit = currency === 'EUR' ? 'euros' : currency === 'DOP' ? 'pesos dominicains' : 'dollars';
    return `${formatted} ${unit}`;
  }
  const unit = currency === 'EUR' ? 'euros' : currency === 'DOP' ? 'pesos' : 'dólares';
  return `${formatted} ${unit}`;
}

function formatMoney(amount: number | string, currency: string, language: AdvisorLanguage = 'es'): string {
  return new Intl.NumberFormat(language === 'en' ? 'en-US' : language === 'fr' ? 'fr-FR' : 'es-DO', {
    style: 'currency',
    currency,
    maximumFractionDigits: 2,
  }).format(Number(amount || 0));
}

function formatShortDate(iso: string | null | undefined, language: AdvisorLanguage): string {
  if (!iso) return '—';
  return new Intl.DateTimeFormat(language === 'en' ? 'en-US' : language === 'fr' ? 'fr-FR' : 'es-DO', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(new Date(`${iso.slice(0, 10)}T12:00:00`));
}

interface SettingsContext {
  baseCurrency: CurrencyCode;
  today: string;
}

async function loadSettingsContext(): Promise<SettingsContext> {
  const [rows] = await pool.query('SELECT currency, timezone FROM company_settings WHERE id=1');
  const row = (rows as Array<{ currency?: CurrencyCode; timezone?: string }>)[0];
  return {
    baseCurrency: row?.currency ?? 'DOP',
    today: businessDate(row?.timezone ?? 'America/Santo_Domingo'),
  };
}

function defaultSuggestions(language: AdvisorLanguage, role: UserRole): string[] {
  if (language === 'en') {
    const base = ['What is due today?', 'Who is overdue?', 'Currency summary'];
    return role === 'collector' ? [...base, 'Portfolio summary'] : [...base, 'Cash and profit'];
  }
  if (language === 'fr') {
    const base = ['Échéances du jour ?', 'Qui est en retard ?', 'Résumé par devise'];
    return role === 'collector' ? [...base, 'Résumé portefeuille'] : [...base, 'Trésorerie et bénéfice'];
  }
  const base = ['¿Qué toca cobrar hoy?', '¿Qué vence esta semana?', '¿Quién está en mora?'];
  return role === 'collector' ? [...base, 'Resumen de cartera'] : [...base, '¿Cuánto hay en caja?'];
}

function helpResponse(language: AdvisorLanguage, role: UserRole): AdvisorResponse {
  if (language === 'en') {
    return {
      intent: 'HELP',
      replyText: 'I am Banki Assistant. Ask me by voice or text about today’s collections, overdue accounts, currency totals, cash flow, or any client by name or loan number.',
      spokenText: 'Hello! Ask me about today’s collections, overdue loans, currency balances, or any client by name.',
      suggestions: defaultSuggestions(language, role),
    };
  }
  if (language === 'fr') {
    return {
      intent: 'HELP',
      replyText: 'Je suis l’assistant Banki. Posez-moi vos questions à l’oral ou par écrit sur les encaissements du jour, les retards, les devises ou un client.',
      spokenText: 'Bonjour ! Demandez-moi les échéances du jour, les retards, ou l’état d’un client.',
      suggestions: defaultSuggestions(language, role),
    };
  }
  return {
    intent: 'HELP',
    replyText: 'Soy el Asistente Banki. Pregúntame qué clientes están en mora, qué cuotas vencen en los próximos siete días, o pide el detalle completo de un préstamo por nombre o número. También consulto cartera, monedas y caja.',
    spokenText: 'Hola. Pregúntame quién está en mora, qué vence esta semana o dime el nombre de un cliente para consultar sus préstamos.',
    suggestions: defaultSuggestions(language, role),
  };
}

async function handlePortfolioSummary(ctx: SettingsContext, language: AdvisorLanguage, role: UserRole): Promise<AdvisorResponse> {
  const [[loanRows], [accrualRows]] = await Promise.all([
    pool.query(
      "SELECT COUNT(*) AS activeLoans, COALESCE(SUM(base_principal_outstanding),0) AS principalOutstanding, COALESCE(SUM(CASE WHEN status='paused' THEN 1 ELSE 0 END),0) AS pausedLoans, COALESCE(AVG(interest_rate),0) AS averageInterestRate, COALESCE(SUM(base_principal_outstanding * interest_rate) / NULLIF(SUM(base_principal_outstanding),0),0) AS weightedInterestRate FROM loans WHERE status IN ('active','paused')",
    ),
    pool.query(
      "SELECT COALESCE(GREATEST(i.interest_accrued - i.interest_paid, 0) + i.late_interest_accrued + i.penalty_accrued,0) AS pendingAccrued, l.exchange_rate AS exchangeRate, l.exchange_rate_mode AS exchangeRateMode FROM installments i JOIN loans l ON l.id=i.loan_id WHERE i.status IN ('open','due','overdue')",
    ),
  ]);

  const loanSummary = (loanRows as Array<Record<string, string>>)[0] ?? {};
  let pendingAccruedBaseCents = 0n;
  for (const row of accrualRows as Array<{ pendingAccrued: string; exchangeRate: string; exchangeRateMode: ExchangeRateMode }>) {
    pendingAccruedBaseCents += convertLoanCentsToBaseCents(
      toCents(row.pendingAccrued),
      exchangeRateToMicros(row.exchangeRate),
      row.exchangeRateMode,
    );
  }

  const activeCount = Number(loanSummary.activeLoans ?? 0);
  const pausedCount = Number(loanSummary.pausedLoans ?? 0);
  const outstanding = Number(loanSummary.principalOutstanding ?? 0);
  const accrued = Number(centsToAmount(pendingAccruedBaseCents));
  const avgRate = Number(loanSummary.averageInterestRate ?? 0);
  const weightedRate = Number(loanSummary.weightedInterestRate ?? 0);

  return {
    intent: 'PORTFOLIO_SUMMARY',
    replyText: `Tienes ${activeCount} préstamos activos/pausados con ${formatMoney(outstanding, ctx.baseCurrency, language)} en capital pendiente y ${formatMoney(accrued, ctx.baseCurrency, language)} en ingresos devengados pendientes. La tasa promedio es ${avgRate.toFixed(2)}% (ponderada ${weightedRate.toFixed(2)}%).`,
    spokenText: `Tienes ${activeCount} préstamos activos con ${speakMoney(outstanding, ctx.baseCurrency, language)} de capital pendiente y ${speakMoney(accrued, ctx.baseCurrency, language)} devengados por cobrar.`,
    metrics: [
      { label: 'Capital pendiente', value: formatMoney(outstanding, ctx.baseCurrency, language), note: `${activeCount} activos (${pausedCount} en pausa)` },
      { label: 'Devengado pendiente', value: formatMoney(accrued, ctx.baseCurrency, language) },
      { label: 'Tasa promedio', value: `${avgRate.toFixed(2)}%`, note: `Ponderada: ${weightedRate.toFixed(2)}%` },
    ],
    actions: [
      { label: 'Ver préstamos', kind: 'page', page: 'loans' },
      { label: 'Ver informes', kind: 'page', page: 'reports' },
    ],
    suggestions: ['Resumen DOP vs EUR', '¿Quién está en mora?', '¿Qué toca cobrar hoy?'],
  };
}

async function handleCurrencyBreakdown(ctx: SettingsContext, filterCurrency: CurrencyCode | null, language: AdvisorLanguage): Promise<AdvisorResponse> {
  const [rows] = await pool.query(
    "SELECT currency, COUNT(*) AS loanCount, COALESCE(SUM(principal_outstanding),0) AS originalOutstanding, COALESCE(SUM(base_principal_outstanding),0) AS baseOutstanding FROM loans WHERE status IN ('active','paused') GROUP BY currency ORDER BY baseOutstanding DESC",
  );
  const groups = rows as Array<{ currency: CurrencyCode; loanCount: string; originalOutstanding: string; baseOutstanding: string }>;

  if (!groups.length) {
    return {
      intent: 'CURRENCY_BREAKDOWN',
      replyText: 'No hay préstamos activos o en pausa registrados en este momento.',
      spokenText: 'No tienes préstamos activos en este momento.',
      suggestions: ['¿Cuánto hay en caja?', 'Resumen de cartera'],
    };
  }

  const selected = filterCurrency ? groups.filter((g) => g.currency === filterCurrency) : groups;
  if (!selected.length && filterCurrency) {
    return {
      intent: 'CURRENCY_BREAKDOWN',
      replyText: `No tienes préstamos activos en ${filterCurrency} en este momento.`,
      spokenText: `No tienes préstamos activos en ${filterCurrency} ahora mismo.`,
      suggestions: ['Resumen DOP vs EUR', 'Resumen de cartera'],
    };
  }

  const totalBase = selected.reduce((sum, item) => sum + Number(item.baseOutstanding), 0);
  const summaryParts = selected.map((item) => {
    const count = Number(item.loanCount);
    const orig = formatMoney(item.originalOutstanding, item.currency, language);
    const base = item.currency !== ctx.baseCurrency ? ` (≈ ${formatMoney(item.baseOutstanding, ctx.baseCurrency, language)})` : '';
    return `${count} en ${item.currency}: ${orig}${base}`;
  });

  const spokenParts = selected.map((item) => {
    const count = Number(item.loanCount);
    return `${count} ${count === 1 ? 'préstamo' : 'préstamos'} en ${item.currency} por ${speakMoney(item.originalOutstanding, item.currency, language)}`;
  });

  return {
    intent: 'CURRENCY_BREAKDOWN',
    replyText: `Desglose de cartera activa por moneda (${formatMoney(totalBase, ctx.baseCurrency, language)} en caja base): ${summaryParts.join(' · ')}.`,
    spokenText: `Tienes ${spokenParts.join(', y ')}. En total equivalen a ${speakMoney(totalBase, ctx.baseCurrency, language)}.`,
    metrics: selected.map((item) => ({
      label: `Cartera en ${item.currency}`,
      value: formatMoney(item.originalOutstanding, item.currency, language),
      note: item.currency !== ctx.baseCurrency
        ? `${item.loanCount} préstamos · ≈ ${formatMoney(item.baseOutstanding, ctx.baseCurrency, language)}`
        : `${item.loanCount} préstamos`,
    })),
    actions: [{ label: 'Ir a Préstamos', kind: 'page', page: 'loans' }],
    suggestions: ['¿Cuánto hay en caja?', '¿Quién está en mora?', '¿Qué toca cobrar hoy?'],
  };
}

async function handleCashFlow(ctx: SettingsContext, language: AdvisorLanguage, role: UserRole): Promise<AdvisorResponse> {
  if (role === 'collector') {
    return {
      intent: 'CASH_FLOW',
      replyText: 'El detalle completo de caja, capital aportado, gastos y beneficio neto está disponible solo para Administración y Supervisión.',
      spokenText: 'El resumen de caja y ganancias está restringido a administración y supervisión.',
      suggestions: ['¿Qué toca cobrar hoy?', '¿Quién está en mora?', 'Resumen de cartera'],
    };
  }

  const [[cashRows], [incomeRows], [expenseRows]] = await Promise.all([
    pool.query(
      "SELECT COALESCE(SUM(CASE WHEN direction='in' THEN amount ELSE -amount END),0) AS cashAvailable, COALESCE(SUM(CASE WHEN direction='in' AND movement_type='capital_injection' THEN amount ELSE 0 END),0) AS contributedCapital FROM cash_movements",
    ),
    pool.query(
      "SELECT COALESCE(SUM(CASE WHEN direction='in' THEN current_interest_component + late_interest_component + penalty_component ELSE -(current_interest_component + late_interest_component + penalty_component) END),0) AS collected FROM cash_movements WHERE movement_type IN ('payment_received','payment_reversal')",
    ),
    pool.query('SELECT COALESCE(SUM(amount),0) AS expenses FROM expenses'),
  ]);

  const cash = Number((cashRows as Array<{ cashAvailable: string }>)[0]?.cashAvailable ?? 0);
  const capital = Number((cashRows as Array<{ contributedCapital: string }>)[0]?.contributedCapital ?? 0);
  const collected = Number((incomeRows as Array<{ collected: string }>)[0]?.collected ?? 0);
  const expenses = Number((expenseRows as Array<{ expenses: string }>)[0]?.expenses ?? 0);
  const net = collected - expenses;

  return {
    intent: 'CASH_FLOW',
    replyText: `Tu caja única en ${ctx.baseCurrency} tiene ${formatMoney(cash, ctx.baseCurrency, language)} disponibles. Llevas ${formatMoney(collected, ctx.baseCurrency, language)} en ingresos cobrados, ${formatMoney(expenses, ctx.baseCurrency, language)} en gastos y un beneficio neto cobrado de ${formatMoney(net, ctx.baseCurrency, language)}.`,
    spokenText: `Tienes ${speakMoney(cash, ctx.baseCurrency, language)} disponibles en caja, con ${speakMoney(collected, ctx.baseCurrency, language)} cobrados y ${speakMoney(net, ctx.baseCurrency, language)} de beneficio neto.`,
    metrics: [
      { label: 'Efectivo en caja', value: formatMoney(cash, ctx.baseCurrency, language), note: `Aportado: ${formatMoney(capital, ctx.baseCurrency, language)}` },
      { label: 'Ingresos cobrados', value: formatMoney(collected, ctx.baseCurrency, language) },
      { label: 'Beneficio neto', value: formatMoney(net, ctx.baseCurrency, language), note: `Gastos: ${formatMoney(expenses, ctx.baseCurrency, language)}` },
    ],
    actions: [
      { label: 'Abrir Centro Banki', kind: 'page', page: 'banki' },
      { label: 'Ver informes', kind: 'page', page: 'reports' },
    ],
    suggestions: ['Resumen de cartera', 'Resumen DOP vs EUR', '¿Qué toca cobrar hoy?'],
  };
}

async function handleOverdueAnalysis(ctx: SettingsContext, language: AdvisorLanguage): Promise<AdvisorResponse> {
  const [rows] = await pool.execute(
    `SELECT l.id AS loanId, l.product, l.currency, l.base_currency AS baseCurrency, l.exchange_rate AS exchangeRate, l.exchange_rate_mode AS exchangeRateMode,
      c.id AS clientId, c.first_name AS firstName, c.last_name AS lastName,
      COUNT(i.id) AS overdueCount,
      DATE_FORMAT(MIN(i.due_date),'%Y-%m-%d') AS oldestDueDate,
      COALESCE(SUM(GREATEST(i.principal_due - i.principal_paid, 0) + GREATEST(i.interest_target - i.interest_paid, 0) + i.late_interest_accrued + i.penalty_accrued),0) AS dueLoanAmount,
      COALESCE(SUM(i.late_interest_accrued + i.penalty_accrued),0) AS lateFeesAmount
    FROM installments i
    JOIN loans l ON l.id = i.loan_id
    JOIN clients c ON c.id = l.client_id
    WHERE l.status = 'active' AND i.status = 'overdue'
    GROUP BY l.id, c.id
    ORDER BY oldestDueDate ASC, dueLoanAmount DESC`,
  );

  const items = rows as Array<{
    loanId: string;
    product: string;
    currency: CurrencyCode;
    baseCurrency: CurrencyCode;
    exchangeRate: string;
    exchangeRateMode: ExchangeRateMode;
    clientId: string;
    firstName: string;
    lastName: string;
    overdueCount: string;
    oldestDueDate: string;
    dueLoanAmount: string;
    lateFeesAmount: string;
  }>;

  if (!items.length) {
    return {
      intent: 'OVERDUE_ANALYSIS',
      replyText: '¡Excelente noticia! No tienes ningún préstamo en mora al día de hoy.',
      spokenText: 'Excelente, no tienes ningún préstamo en mora al día de hoy.',
      actions: [{ label: '¿Qué vence esta semana?', kind: 'page', page: 'loans' }],
      suggestions: ['¿Qué toca cobrar hoy?', '¿Qué vence esta semana?', '¿Quién está en mora?'],
    };
  }

  let totalBaseCents = 0n;
  for (const row of items) {
    totalBaseCents += convertLoanCentsToBaseCents(
      toCents(row.dueLoanAmount),
      exchangeRateToMicros(row.exchangeRate),
      row.exchangeRateMode,
    );
  }
  const totalBase = Number(centsToAmount(totalBaseCents));
  const first = items[0];
  const clientCount = new Set(items.map((row) => String(row.clientId))).size;

  return {
    intent: 'OVERDUE_ANALYSIS',
    replyText: `Hay ${clientCount} ${clientCount === 1 ? 'cliente' : 'clientes'} con ${items.length} ${items.length === 1 ? 'préstamo en mora' : 'préstamos en mora'}, por ${formatMoney(totalBase, ctx.baseCurrency, language)} aproximadamente. La lista completa aparece abajo con las cuotas vencidas y la fecha del atraso.`,
    spokenText: `Tienes ${clientCount} ${clientCount === 1 ? 'cliente' : 'clientes'} con ${items.length} ${items.length === 1 ? 'préstamo en mora' : 'préstamos en mora'}, por ${speakMoney(totalBase, ctx.baseCurrency, language)}. El más antiguo es ${first.firstName} ${first.lastName}, con ${speakMoney(first.dueLoanAmount, first.currency, language)}. La lista completa está en la pantalla.`,
    metrics: [
      { label: 'Clientes en mora', value: String(clientCount) },
      { label: 'Préstamos en mora', value: String(items.length) },
      { label: `Total exigible (${ctx.baseCurrency})`, value: formatMoney(totalBase, ctx.baseCurrency, language) },
    ],
    items: items.map((row) => ({
      title: `${row.firstName} ${row.lastName} · #${row.loanId}`,
      subtitle: `${row.overdueCount} ${Number(row.overdueCount) === 1 ? 'cuota vencida' : 'cuotas vencidas'} desde ${formatShortDate(row.oldestDueDate, language)}`,
      amount: formatMoney(row.dueLoanAmount, row.currency, language),
      note: Number(row.lateFeesAmount) > 0 ? `Mora/atraso: ${formatMoney(row.lateFeesAmount, row.currency, language)}` : undefined,
      action: { label: 'Ver préstamo', kind: 'loan', loanId: String(row.loanId), clientId: String(row.clientId) },
    })),
    actions: [{ label: 'Ir a Pagos y cuotas', kind: 'page', page: 'payments' }],
    suggestions: ['¿Qué toca cobrar hoy?', '¿Qué vence esta semana?', 'Dime todo del préstamo de María'],
  };
}

async function handleTodayCollections(ctx: SettingsContext, horizon: 'today' | 'week', language: AdvisorLanguage): Promise<AdvisorResponse> {
  const endDate = horizon === 'week' ? addDays(ctx.today, 7) : ctx.today;
  const [rows] = await pool.execute(
    `SELECT l.id AS loanId, l.currency, l.base_currency AS baseCurrency, l.exchange_rate AS exchangeRate, l.exchange_rate_mode AS exchangeRateMode,
      c.id AS clientId, c.first_name AS firstName, c.last_name AS lastName,
      i.status, DATE_FORMAT(i.due_date,'%Y-%m-%d') AS dueDate, i.installment_number AS installmentNumber,
      GREATEST(i.principal_due - i.principal_paid, 0) + GREATEST(i.interest_target - i.interest_paid, 0) + i.late_interest_accrued + i.penalty_accrued AS dueAmount
    FROM installments i
    JOIN loans l ON l.id = i.loan_id
    JOIN clients c ON c.id = l.client_id
    WHERE l.status = 'active' AND i.status IN ('open','due','overdue') AND i.due_date <= ?
    ORDER BY i.due_date ASC, l.id ASC`,
    [endDate],
  );

  const items = rows as Array<{
    loanId: string;
    currency: CurrencyCode;
    baseCurrency: CurrencyCode;
    exchangeRate: string;
    exchangeRateMode: ExchangeRateMode;
    clientId: string;
    firstName: string;
    lastName: string;
    status: string;
    dueDate: string;
    installmentNumber: number;
    dueAmount: string;
  }>;

  const labelHorizon = horizon === 'week' ? 'en los próximos 7 días' : 'hasta hoy';

  if (!items.length) {
    return {
      intent: 'TODAY_COLLECTIONS',
      replyText: `No hay cuotas vencidas ni por vencer ${labelHorizon}.`,
      spokenText: `No tienes cobros pendientes ${labelHorizon}.`,
      suggestions: ['¿Qué vence esta semana?', '¿Quién está en mora?', 'Resumen de cartera'],
    };
  }

  let totalBaseCents = 0n;
  for (const row of items) {
    totalBaseCents += convertLoanCentsToBaseCents(
      toCents(row.dueAmount),
      exchangeRateToMicros(row.exchangeRate),
      row.exchangeRateMode,
    );
  }
  const totalBase = Number(centsToAmount(totalBaseCents));
  const first = items[0];

  return {
    intent: 'TODAY_COLLECTIONS',
    replyText: `Hay ${items.length} ${items.length === 1 ? 'cuota por cobrar' : 'cuotas por cobrar'} ${labelHorizon}, sumando ${formatMoney(totalBase, ctx.baseCurrency, language)}. La lista completa aparece abajo, ordenada por fecha de vencimiento.`,
    spokenText: `Tienes ${items.length} ${items.length === 1 ? 'cuota para cobrar' : 'cuotas para cobrar'} ${labelHorizon} por ${speakMoney(totalBase, ctx.baseCurrency, language)}. La primera es de ${first.firstName}, vence el ${formatShortDate(first.dueDate, language)}, por ${speakMoney(first.dueAmount, first.currency, language)}. Los detalles están en la pantalla.`,
    metrics: [
      { label: horizon === 'week' ? 'Cuotas próximas 7 días y vencidas' : 'Cuotas hasta hoy', value: String(items.length) },
      { label: `Total estimado (${ctx.baseCurrency})`, value: formatMoney(totalBase, ctx.baseCurrency, language) },
    ],
    items: items.map((row) => ({
      title: `${row.firstName} ${row.lastName} · #${row.loanId}`,
      subtitle: `Cuota #${row.installmentNumber} · Vence ${formatShortDate(row.dueDate, language)}`,
      amount: formatMoney(row.dueAmount, row.currency, language),
      note: row.status === 'overdue' ? 'En mora' : row.status === 'due' ? 'En gracia / por vencer' : 'Próxima',
      action: { label: 'Cobrar', kind: 'pay', loanId: String(row.loanId), clientId: String(row.clientId) },
    })),
    actions: [{ label: 'Abrir Pagos y cuotas', kind: 'page', page: 'payments' }],
    suggestions: horizon === 'today'
      ? ['¿Qué vence esta semana?', '¿Quién está en mora?', 'Resumen de cartera']
      : ['¿Qué toca cobrar hoy?', '¿Quién está en mora?', 'Resumen DOP vs EUR'],
  };
}

async function handleLoanById(loanId: string, ctx: SettingsContext, language: AdvisorLanguage): Promise<AdvisorResponse> {
  const [rows] = await pool.execute(
    `SELECT l.id, l.product, l.principal, l.principal_outstanding AS principalOutstanding, l.base_principal_outstanding AS basePrincipalOutstanding,
      l.interest_rate AS monthlyRate, l.status, l.currency, l.base_currency AS baseCurrency, l.exchange_rate AS exchangeRate,
      c.id AS clientId, c.first_name AS firstName, c.last_name AS lastName,
      (SELECT DATE_FORMAT(MIN(i.due_date),'%Y-%m-%d') FROM installments i WHERE i.loan_id=l.id AND i.status NOT IN ('paid','waived')) AS nextDueDate,
      (SELECT COALESCE(SUM(GREATEST(i.interest_accrued - i.interest_paid,0) + i.late_interest_accrued + i.penalty_accrued),0) FROM installments i WHERE i.loan_id=l.id AND i.status IN ('open','due','overdue')) AS pendingAccrued,
      (SELECT COUNT(*) FROM installments i WHERE i.loan_id=l.id) AS installmentCount,
      (SELECT COUNT(*) FROM installments i WHERE i.loan_id=l.id AND i.status='paid') AS paidInstallmentCount,
      (SELECT COUNT(*) FROM installments i WHERE i.loan_id=l.id AND i.status='overdue') AS overdueCount,
      (SELECT COALESCE(SUM(p.amount),0) FROM payments p WHERE p.loan_id=l.id AND p.status='posted') AS totalPaid,
      (SELECT DATE_FORMAT(MAX(p.paid_at),'%Y-%m-%d') FROM payments p WHERE p.loan_id=l.id AND p.status='posted') AS lastPaymentDate
    FROM loans l JOIN clients c ON c.id = l.client_id WHERE l.id = ? LIMIT 1`,
    [loanId],
  );
  const loan = (rows as Array<Record<string, string>>)[0];
  if (!loan) {
    return {
      intent: 'LOAN_BY_ID',
      replyText: `No encontré ningún préstamo con el número #${loanId}.`,
      spokenText: `No encontré ningún préstamo número ${loanId}.`,
      suggestions: ['Resumen de cartera', '¿Quién está en mora?'],
    };
  }

  const clientName = `${loan.firstName} ${loan.lastName}`;
  const isForeign = loan.currency !== loan.baseCurrency;
  const dueText = loan.nextDueDate ? formatShortDate(loan.nextDueDate, language) : 'Sin cuotas pendientes';
  const statusText = loan.status === 'active' ? 'activo' : loan.status === 'paused' ? 'en pausa' : loan.status === 'paid' ? 'saldado' : 'anulado';
  const paidCount = Number(loan.paidInstallmentCount ?? 0);
  const totalCount = Number(loan.installmentCount ?? 0);
  const overdueCount = Number(loan.overdueCount ?? 0);
  const installmentText = totalCount ? `${paidCount} de ${totalCount} cuotas pagadas, ${totalCount - paidCount} pendientes` : 'Sin cuotas programadas';
  const lateText = overdueCount ? `${overdueCount} ${overdueCount === 1 ? 'cuota en mora' : 'cuotas en mora'}` : 'sin cuotas en mora';

  return {
    intent: 'LOAN_BY_ID',
    replyText: `Préstamo #${loan.id} de ${clientName}: estado ${statusText}; capital original ${formatMoney(loan.principal, loan.currency, language)}; saldo de capital ${formatMoney(loan.principalOutstanding, loan.currency, language)}${isForeign ? ` (≈ ${formatMoney(loan.basePrincipalOutstanding, loan.baseCurrency, language)})` : ''}; tasa ${Number(loan.monthlyRate)}% mensual; ${installmentText}; ${lateText}; intereses y cargos pendientes ${formatMoney(loan.pendingAccrued, loan.currency, language)}; total pagado ${formatMoney(loan.totalPaid ?? 0, loan.currency, language)}; último pago ${loan.lastPaymentDate ? formatShortDate(loan.lastPaymentDate, language) : 'sin pagos registrados'}; próximo vencimiento ${dueText}. Abre “Ver préstamo” para consultar cada cuota y el historial completo de pagos.`,
    spokenText: `El préstamo número ${loan.id} de ${clientName} está ${statusText}. El saldo de capital es ${speakMoney(loan.principalOutstanding, loan.currency, language)}. Tiene ${paidCount} de ${totalCount} cuotas pagadas y ${overdueCount} en mora. El próximo vencimiento es ${loan.nextDueDate ? formatShortDate(loan.nextDueDate, language) : 'no tiene cuotas pendientes'}. En pantalla puedes abrir el detalle completo con todas las cuotas y pagos.`,
    metrics: [
      { label: 'Saldo pendiente', value: formatMoney(loan.principalOutstanding, loan.currency, language), note: isForeign ? `≈ ${formatMoney(loan.basePrincipalOutstanding, loan.baseCurrency, language)}` : undefined },
      { label: 'Devengado pendiente', value: formatMoney(loan.pendingAccrued, loan.currency, language) },
      { label: 'Próximo vencimiento', value: dueText },
      { label: 'Cuotas pagadas', value: `${paidCount} / ${totalCount}`, note: lateText },
      { label: 'Total pagado', value: formatMoney(loan.totalPaid ?? 0, loan.currency, language), note: loan.lastPaymentDate ? `Último pago: ${formatShortDate(loan.lastPaymentDate, language)}` : 'Sin pagos registrados' },
    ],
    actions: [
      { label: `Ver detalle completo #${loan.id}`, kind: 'loan', loanId: String(loan.id), clientId: String(loan.clientId) },
      ...(loan.status === 'active' ? [{ label: 'Registrar pago', kind: 'pay' as const, loanId: String(loan.id), clientId: String(loan.clientId) }] : []),
    ],
    suggestions: [`Ver préstamos de ${loan.firstName}`, '¿Qué toca cobrar hoy?'],
  };
}

async function handleClientLookup(rawQuery: string, ctx: SettingsContext, language: AdvisorLanguage, role: UserRole): Promise<AdvisorResponse> {
  const terms = extractClientSearchTerms(rawQuery);
  if (!terms.length) {
    return helpResponse(language, role);
  }

  const [clientRows] = await pool.query(
    'SELECT id, first_name AS firstName, last_name AS lastName, document_number AS documentNumber, phone, status FROM clients ORDER BY id DESC',
  );
  const clients = clientRows as Array<{ id: string; firstName: string; lastName: string; documentNumber: string; phone: string; status: string }>;

  const scored = clients
    .map((client) => {
      const fullNorm = normalizeQueryText(`${client.firstName} ${client.lastName} ${client.documentNumber} ${client.phone}`);
      const fullPhonetic = phoneticSpanish(`${client.firstName} ${client.lastName}`);
      const clientWords = fullNorm.split(' ').filter(Boolean);
      const clientPhoneticWords = fullPhonetic.split(' ').filter(Boolean);

      let score = 0;
      let matchedTerms = 0;
      for (const term of terms) {
        const termPhonetic = phoneticSpanish(term);
        if (fullNorm.includes(term)) {
          score += clientWords.includes(term) ? 10 : 7;
          matchedTerms += 1;
        } else if (clientWords.some((w) => editDistance(w, term) <= (term.length >= 6 ? 2 : 1))) {
          score += 5;
          matchedTerms += 1;
        } else if (clientPhoneticWords.some((w) => w.includes(termPhonetic) || editDistance(w, termPhonetic) <= 1)) {
          score += 4;
          matchedTerms += 1;
        }
      }
      return { client, score, matchedTerms };
    })
    .filter((entry) => entry.matchedTerms >= Math.max(1, Math.ceil(terms.length * 0.5)))
    .sort((a, b) => b.score - a.score);

  if (!scored.length) {
    return {
      intent: 'CLIENT_LOOKUP',
      replyText: `No encontré un cliente con "${terms.join(' ')}". Prueba con el nombre o apellido, di solo una parte del nombre, o busca por teléfono o documento.`,
      spokenText: 'No encontré ese cliente. Intenta con su primer nombre, un apellido, teléfono o número de documento.',
      actions: [{ label: 'Buscar en Clientes', kind: 'page', page: 'clients', prefillQuery: terms.join(' ') }],
      suggestions: ['¿Quién está en mora?', '¿Qué vence esta semana?', 'Resumen de cartera'],
    };
  }

  const topScore = scored[0].score;
  const strongTies = scored.filter((entry) => entry.score >= topScore - 1 && entry.score >= 8);
  const candidates = (strongTies.length > 1 ? strongTies : scored.slice(0, 5)).slice(0, 5);

  if (candidates.length > 1 && scored[0].score < scored[1].score + 3) {
    return {
      intent: 'CLIENT_LOOKUP',
      replyText: `Encontré ${candidates.length} clientes parecidos. Toca el que deseas consultar:`,
      spokenText: `Encontré ${candidates.length} clientes con ese nombre. Elige en pantalla el que buscas.`,
      items: candidates.map(({ client }) => ({
        title: `${client.firstName} ${client.lastName}`,
        subtitle: `Doc: ${client.documentNumber} · ${client.phone}`,
        amount: client.status === 'active' ? 'Activo' : 'Inactivo',
        action: { label: 'Consultar', kind: 'client', clientId: String(client.id), prefillQuery: `${client.firstName} ${client.lastName}` },
      })),
      suggestions: candidates.slice(0, 3).map(({ client }) => `¿Cómo va ${client.firstName} ${client.lastName}?`),
    };
  }

  const target = scored[0].client;
  const [loanRows] = await pool.execute(
    `SELECT l.id, l.product, l.principal_outstanding AS principalOutstanding, l.base_principal_outstanding AS basePrincipalOutstanding,
      l.currency, l.base_currency AS baseCurrency, l.exchange_rate AS exchangeRate, l.status, l.interest_rate AS monthlyRate,
      (SELECT DATE_FORMAT(MIN(i.due_date),'%Y-%m-%d') FROM installments i WHERE i.loan_id=l.id AND i.status NOT IN ('paid','waived')) AS nextDueDate,
      (SELECT COALESCE(SUM(GREATEST(i.interest_accrued - i.interest_paid,0) + i.late_interest_accrued + i.penalty_accrued),0) FROM installments i WHERE i.loan_id=l.id AND i.status IN ('open','due','overdue')) AS pendingAccrued,
      (SELECT COUNT(*) FROM installments i WHERE i.loan_id=l.id AND i.status='overdue') AS overdueCount,
      (SELECT COUNT(*) FROM installments i WHERE i.loan_id=l.id) AS installmentCount,
      (SELECT COUNT(*) FROM installments i WHERE i.loan_id=l.id AND i.status='paid') AS paidInstallmentCount,
      (SELECT COALESCE(SUM(p.amount),0) FROM payments p WHERE p.loan_id=l.id AND p.status='posted') AS totalPaid,
      (SELECT DATE_FORMAT(MAX(p.paid_at),'%Y-%m-%d') FROM payments p WHERE p.loan_id=l.id AND p.status='posted') AS lastPaymentDate
    FROM loans l WHERE l.client_id = ? AND l.status IN ('active','paused') ORDER BY l.id DESC`,
    [target.id],
  );

  const activeLoans = loanRows as Array<{
    id: string;
    product: string;
    principalOutstanding: string;
    basePrincipalOutstanding: string;
    currency: CurrencyCode;
    baseCurrency: CurrencyCode;
    exchangeRate: string;
    status: string;
    monthlyRate: string;
    nextDueDate: string | null;
    pendingAccrued: string;
    overdueCount: string;
    installmentCount: string;
    paidInstallmentCount: string;
    totalPaid: string;
    lastPaymentDate: string | null;
  }>;

  const fullName = `${target.firstName} ${target.lastName}`;
  if (!activeLoans.length) {
    return {
      intent: 'CLIENT_LOOKUP',
      replyText: `${fullName} no tiene préstamos activos ni en pausa actualmente.`,
      spokenText: `${fullName} no tiene préstamos activos en este momento.`,
      actions: [{ label: `Ver ficha de ${target.firstName}`, kind: 'client', clientId: String(target.id), prefillQuery: fullName }],
      suggestions: [
        `¿Cuánto debe ${fullName}?`,
        `¿Tiene cuotas en mora ${fullName}?`,
        `¿Cuál es el próximo vencimiento de ${fullName}?`,
      ],
    };
  }

  const totalBase = activeLoans.reduce((sum, l) => sum + Number(l.basePrincipalOutstanding), 0);
  const totalOverdue = activeLoans.reduce((sum, l) => sum + Number(l.overdueCount), 0);
  const primary = activeLoans[0];

  return {
    intent: 'CLIENT_LOOKUP',
    replyText: `${fullName} tiene ${activeLoans.length} ${activeLoans.length === 1 ? 'préstamo activo' : 'préstamos activos'} con un saldo consolidado de ${formatMoney(totalBase, ctx.baseCurrency, language)}${totalOverdue > 0 ? ` (${totalOverdue} ${totalOverdue === 1 ? 'cuota vencida en mora' : 'cuotas vencidas en mora'})` : ' al día'}.`,
    spokenText: `${fullName} tiene ${activeLoans.length} ${activeLoans.length === 1 ? 'préstamo activo' : 'préstamos activos'} con un saldo consolidado de ${speakMoney(totalBase, ctx.baseCurrency, language)}${totalOverdue > 0 ? ` y ${totalOverdue} ${totalOverdue === 1 ? 'cuota en mora' : 'cuotas en mora'}` : ''}. Te muestro el detalle de cada préstamo en pantalla.`,
    metrics: [
      { label: `Total pendiente (${ctx.baseCurrency})`, value: formatMoney(totalBase, ctx.baseCurrency, language) },
      { label: 'Préstamos activos', value: String(activeLoans.length), note: totalOverdue > 0 ? `${totalOverdue} en mora` : 'Sin mora' },
    ],
    items: activeLoans.map((loan) => ({
      title: `Préstamo #${loan.id} · ${loan.currency} · ${Number(loan.monthlyRate)}% mensual`,
      subtitle: `${loan.nextDueDate ? `Próximo vencimiento ${formatShortDate(loan.nextDueDate, language)}` : 'Sin vencimiento'} · ${loan.paidInstallmentCount}/${loan.installmentCount} cuotas pagadas · Devengado ${formatMoney(loan.pendingAccrued, loan.currency, language)}${loan.lastPaymentDate ? ` · Último pago ${formatShortDate(loan.lastPaymentDate, language)}` : ''}`,
      amount: formatMoney(loan.principalOutstanding, loan.currency, language),
      note: Number(loan.overdueCount) > 0 ? `${loan.overdueCount} cuotas en mora · pagado ${formatMoney(loan.totalPaid, loan.currency, language)}` : `Pagado ${formatMoney(loan.totalPaid, loan.currency, language)}${loan.currency !== loan.baseCurrency ? ` · ≈ ${formatMoney(loan.basePrincipalOutstanding, loan.baseCurrency, language)}` : ''}`,
      action: { label: 'Ver detalle', kind: 'loan', loanId: String(loan.id), clientId: String(target.id) },
    })),
    actions: [
      { label: `Abrir ficha de ${target.firstName}`, kind: 'client', clientId: String(target.id), prefillQuery: fullName },
      { label: `Ver préstamo #${primary.id}`, kind: 'loan', loanId: String(primary.id), clientId: String(target.id) },
    ],
    suggestions: [
      `Dime todo del préstamo de ${fullName}`,
      `¿Tiene cuotas en mora ${fullName}?`,
      `¿Cuál es el próximo vencimiento de ${fullName}?`,
    ],
  };
}

export async function answerAdvisorQuestion(params: {
  message: string;
  role: UserRole;
  language?: AdvisorLanguage;
}): Promise<AdvisorResponse> {
  const language: AdvisorLanguage = params.language ?? 'es';
  const ctx = await loadSettingsContext();
  const intent = detectAdvisorIntent(params.message);
  const norm = normalizeQueryText(params.message);

  switch (intent) {
    case 'HELP':
      return helpResponse(language, params.role);
    case 'LOAN_BY_ID':
      return handleLoanById(extractLoanId(params.message)!, ctx, language);
    case 'OVERDUE_ANALYSIS':
      return handleOverdueAnalysis(ctx, language);
    case 'TODAY_COLLECTIONS':
      return handleTodayCollections(ctx, extractTimeHorizon(norm), language);
    case 'CASH_FLOW':
      return handleCashFlow(ctx, language, params.role);
    case 'CURRENCY_BREAKDOWN':
      return handleCurrencyBreakdown(ctx, extractCurrencyFilter(norm), language);
    case 'PORTFOLIO_SUMMARY':
      return handlePortfolioSummary(ctx, language, params.role);
    case 'CLIENT_LOOKUP':
      return handleClientLookup(params.message, ctx, language, params.role);
  }
}
