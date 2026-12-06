import assert from 'node:assert/strict';
import test from 'node:test';
import {
  centsToAmount,
  convertLoanCentsToBaseCents,
  defaultExchangeRateMode,
  exchangeRateToMicros,
  microsToExchangeRate,
  toCents,
} from '../../server/src/finance.js';

test('EUR base with DOP loan defaults to loan_per_base and converts cleanly without floating point drift', () => {
  const mode = defaultExchangeRateMode('EUR', 'DOP');
  assert.equal(mode, 'loan_per_base');

  const rateMicros = exchangeRateToMicros('65');
  assert.equal(microsToExchangeRate(rateMicros), '65.000000');

  const loanPrincipal = toCents('65000.00');
  const basePrincipal = convertLoanCentsToBaseCents(loanPrincipal, rateMicros, mode);
  assert.equal(centsToAmount(basePrincipal), '1000.00');

  const loanInterest = toCents('6500.00');
  const baseInterest = convertLoanCentsToBaseCents(loanInterest, rateMicros, mode);
  assert.equal(centsToAmount(baseInterest), '100.00');
});

test('DOP base with USD loan defaults to base_per_loan and multiplies accurately', () => {
  const mode = defaultExchangeRateMode('DOP', 'USD');
  assert.equal(mode, 'base_per_loan');

  const rateMicros = exchangeRateToMicros('60.25');
  const loanPrincipal = toCents('1000.00');
  const basePrincipal = convertLoanCentsToBaseCents(loanPrincipal, rateMicros, mode);
  assert.equal(centsToAmount(basePrincipal), '60250.00');
});

test('partial and final principal payments reconcile exactly to base_principal with zero cent drift', () => {
  const mode = defaultExchangeRateMode('EUR', 'DOP');
  const rateMicros = exchangeRateToMicros('64.55');
  const loanPrincipal = toCents('50000.00');
  const basePrincipal = convertLoanCentsToBaseCents(loanPrincipal, rateMicros, mode);
  assert.equal(centsToAmount(basePrincipal), '774.59');

  // First payment: 25,000 DOP capital
  const afterFirstLoan = loanPrincipal - toCents('25000.00');
  const afterFirstBase = convertLoanCentsToBaseCents(afterFirstLoan, rateMicros, mode);
  const firstBaseCapital = basePrincipal - afterFirstBase;

  // Final payment: remaining 25,000 DOP capital -> base reaches exact 0.00
  const afterFinalLoan = 0n;
  const afterFinalBase = afterFinalLoan === 0n ? 0n : convertLoanCentsToBaseCents(afterFinalLoan, rateMicros, mode);
  const finalBaseCapital = afterFirstBase - afterFinalBase;

  assert.equal(firstBaseCapital + finalBaseCapital, basePrincipal);
  assert.equal(centsToAmount(firstBaseCapital), '387.29');
  assert.equal(centsToAmount(finalBaseCapital), '387.30');
});
