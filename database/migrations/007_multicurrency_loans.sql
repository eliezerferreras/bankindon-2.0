-- ============================================================================
-- 007 · Préstamos multimoneda con tasa de cambio congelada y contabilidad dual
-- ============================================================================

ALTER TABLE loans
  ADD COLUMN base_currency CHAR(3) NULL AFTER currency,
  ADD COLUMN exchange_rate DECIMAL(16,6) NOT NULL DEFAULT 1.000000 AFTER base_currency,
  ADD COLUMN exchange_rate_mode ENUM('loan_per_base','base_per_loan') NOT NULL DEFAULT 'loan_per_base' AFTER exchange_rate,
  ADD COLUMN base_principal DECIMAL(16,2) NULL AFTER principal,
  ADD COLUMN base_principal_outstanding DECIMAL(16,2) NULL AFTER principal_outstanding,
  ADD CONSTRAINT chk_loan_exchange_rate CHECK (exchange_rate > 0),
  ADD CONSTRAINT chk_loan_base_currency CHECK (base_currency IS NULL OR base_currency IN ('DOP','USD','EUR'));

UPDATE loans
SET base_currency = COALESCE((SELECT currency FROM company_settings WHERE id = 1), currency),
    exchange_rate = 1.000000,
    exchange_rate_mode = 'loan_per_base',
    base_principal = principal,
    base_principal_outstanding = principal_outstanding
WHERE base_currency IS NULL
   OR base_principal IS NULL
   OR base_principal_outstanding IS NULL;

ALTER TABLE loans
  MODIFY COLUMN base_currency CHAR(3) NOT NULL,
  MODIFY COLUMN base_principal DECIMAL(16,2) NOT NULL,
  MODIFY COLUMN base_principal_outstanding DECIMAL(16,2) NOT NULL;

ALTER TABLE payments
  ADD COLUMN currency CHAR(3) NULL AFTER amount,
  ADD COLUMN base_amount DECIMAL(16,2) NULL AFTER currency,
  ADD COLUMN base_currency CHAR(3) NULL AFTER base_amount,
  ADD COLUMN exchange_rate DECIMAL(16,6) NOT NULL DEFAULT 1.000000 AFTER base_currency,
  ADD COLUMN exchange_rate_mode ENUM('loan_per_base','base_per_loan') NOT NULL DEFAULT 'loan_per_base' AFTER exchange_rate,
  ADD CONSTRAINT chk_payment_exchange_rate CHECK (exchange_rate > 0),
  ADD CONSTRAINT chk_payment_currency CHECK (currency IS NULL OR currency IN ('DOP','USD','EUR')),
  ADD CONSTRAINT chk_payment_base_currency CHECK (base_currency IS NULL OR base_currency IN ('DOP','USD','EUR'));

UPDATE payments p
JOIN loans l ON l.id = p.loan_id
SET p.currency = l.currency,
    p.base_amount = p.amount,
    p.base_currency = l.base_currency,
    p.exchange_rate = l.exchange_rate,
    p.exchange_rate_mode = l.exchange_rate_mode
WHERE p.currency IS NULL
   OR p.base_amount IS NULL
   OR p.base_currency IS NULL;

ALTER TABLE payments
  MODIFY COLUMN currency CHAR(3) NOT NULL,
  MODIFY COLUMN base_amount DECIMAL(16,2) NOT NULL,
  MODIFY COLUMN base_currency CHAR(3) NOT NULL;

ALTER TABLE cash_movements
  ADD COLUMN original_currency CHAR(3) NULL AFTER amount,
  ADD COLUMN original_amount DECIMAL(16,2) NULL AFTER original_currency,
  ADD COLUMN exchange_rate DECIMAL(16,6) NULL AFTER original_amount,
  ADD COLUMN exchange_rate_mode ENUM('loan_per_base','base_per_loan') NULL AFTER exchange_rate,
  ADD CONSTRAINT chk_cash_original_currency CHECK (original_currency IS NULL OR original_currency IN ('DOP','USD','EUR'));
