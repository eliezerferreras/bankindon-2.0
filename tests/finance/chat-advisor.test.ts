import test from 'node:test';
import assert from 'node:assert/strict';
import {
  detectAdvisorIntent,
  extractClientSearchTerms,
  extractCurrencyFilter,
  extractLoanId,
  normalizeQueryText,
  phoneticSpanish,
  speakMoney,
} from '../../server/src/chat-advisor.js';

test('normalizeQueryText strips accents and punctuation while preserving loan hash', () => {
  assert.equal(normalizeQueryText('¿Cómo va el préstamo #21 de María?'), 'como va el prestamo #21 de maria');
});

test('detectAdvisorIntent classifies core financial queries accurately', () => {
  assert.equal(detectAdvisorIntent('¿Quién está en mora hoy?'), 'OVERDUE_ANALYSIS');
  assert.equal(detectAdvisorIntent('¿Qué toca cobrar esta semana?'), 'TODAY_COLLECTIONS');
  assert.equal(detectAdvisorIntent('¿Cuánto tengo en caja y cuál es la ganancia neta?'), 'CASH_FLOW');
  assert.equal(detectAdvisorIntent('Resumen DOP vs EUR'), 'CURRENCY_BREAKDOWN');
  assert.equal(detectAdvisorIntent('¿Cuánto tengo en cartera en euros?'), 'CURRENCY_BREAKDOWN');
  assert.equal(detectAdvisorIntent('¿Cuál es el resumen de la cartera activa?'), 'PORTFOLIO_SUMMARY');
  assert.equal(detectAdvisorIntent('Revisa el préstamo #21'), 'LOAN_BY_ID');
  assert.equal(detectAdvisorIntent('¿Cómo va Yuderca Mateo?'), 'CLIENT_LOOKUP');
  assert.equal(detectAdvisorIntent('Hola'), 'HELP');
});

test('extractLoanId and extractCurrencyFilter parse spoken variations', () => {
  assert.equal(extractLoanId('Muéstrame el préstamo número 13'), '13');
  assert.equal(extractLoanId('ver #42'), '42');
  assert.equal(extractCurrencyFilter('cuánto prestado en pesos dominicanos'), 'DOP');
  assert.equal(extractCurrencyFilter('total en euros'), 'EUR');
  assert.equal(extractCurrencyFilter('dólares en calle'), 'USD');
});

test('extractClientSearchTerms and phoneticSpanish tolerate voice transcription slips', () => {
  assert.deepEqual(extractClientSearchTerms('¿Cómo va el cliente Paredes?'), ['paredes']);
  assert.equal(phoneticSpanish('Paredez'), phoneticSpanish('Paredes'));
  assert.equal(phoneticSpanish('Yudelka'), phoneticSpanish('Yuderka'));
});

test('speakMoney formats whole and fractional currency amounts naturally for speech synthesis', () => {
  assert.equal(speakMoney('1500.00', 'EUR', 'es'), '1,500 euros');
  assert.equal(speakMoney('65000.50', 'DOP', 'es'), '65,000.50 pesos');
});
