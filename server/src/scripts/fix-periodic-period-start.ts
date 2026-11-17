/**
 * fix-periodic-period-start.ts
 *
 * Script masivo para corregir el `period_start` de TODAS las cuotas
 * de préstamos de interés periódico (periodic_interest y fixed_periodic_interest).
 *
 * Problema: Al crear un préstamo periódico, `period_start` se fijaba al día
 * de registro en Bankindon en lugar de la fecha real de desembolso.
 * Para préstamos migrados de la app antigua, esto distorsiona el cálculo
 * de interés diario.
 *
 * Solución: Para cada cuota abierta cuyo `period_start` NO sea exactamente
 * 1 mes antes del `due_date`, se recalcula `period_start` como
 * `due_date - 1 mes` y se dispara el devengo.
 *
 * Uso (en el VPS):
 *   sudo docker compose exec app node server/dist/scripts/fix-periodic-period-start.js
 */

import { pool } from '../db/pool.js';
import { runAccrualCycleForLoan } from '../accrual.js';

interface InstallmentRow {
  id: number;
  loan_id: number;
  installment_number: number;
  period_start: string;
  due_date: string;
  status: string;
}

interface LoanRow {
  id: number;
  product: string;
}

async function main() {
  console.log('=== Corrección masiva de period_start para préstamos periódicos ===\n');

  // 1. Buscar todos los préstamos periódicos activos
  const [loans] = await pool.execute(
    `SELECT id, product FROM loans
     WHERE product IN ('periodic_interest','fixed_periodic_interest')
       AND status IN ('active','paused')
     ORDER BY id`,
  );
  const loanRows = loans as LoanRow[];
  console.log(`Préstamos periódicos activos encontrados: ${loanRows.length}\n`);

  if (loanRows.length === 0) {
    console.log('No hay préstamos periódicos que corregir.');
    await pool.end();
    return;
  }

  let fixed = 0;
  let skipped = 0;

  for (const loan of loanRows) {
    // 2. Buscar cuotas que NO estén pagadas ni condonadas
    const [installments] = await pool.execute(
      `SELECT id, loan_id, installment_number,
              DATE_FORMAT(period_start, '%Y-%m-%d') AS period_start,
              DATE_FORMAT(due_date, '%Y-%m-%d') AS due_date,
              status
       FROM installments
       WHERE loan_id = ? AND status NOT IN ('paid','waived')
       ORDER BY installment_number`,
      [loan.id],
    );
    const rows = installments as InstallmentRow[];

    for (const row of rows) {
      // 3. Calcular el period_start correcto: 1 mes antes del due_date
      const dueDate = new Date(`${row.due_date}T00:00:00.000Z`);
      const correctStart = new Date(Date.UTC(
        dueDate.getUTCFullYear(),
        dueDate.getUTCMonth() - 1,
        dueDate.getUTCDate(),
      ));
      const correctStartStr = correctStart.toISOString().slice(0, 10);

      if (row.period_start === correctStartStr) {
        skipped += 1;
        console.log(`  Préstamo #${loan.id} cuota #${row.installment_number}: ya correcto (${row.period_start} → ${row.due_date}) ✓`);
        continue;
      }

      // 4. Corregir
      console.log(`  Préstamo #${loan.id} cuota #${row.installment_number}: ${row.period_start} → ${correctStartStr} (vence ${row.due_date})`);
      await pool.execute(
        'UPDATE installments SET period_start = ? WHERE id = ?',
        [correctStartStr, row.id],
      );
      fixed += 1;
    }

    // 5. Recalcular devengo para este préstamo
    try {
      const changed = await runAccrualCycleForLoan(String(loan.id));
      console.log(`  → Devengo recalculado para préstamo #${loan.id} (${changed} cuota(s) actualizadas)\n`);
    } catch (error) {
      console.error(`  ⚠ Error recalculando devengo del préstamo #${loan.id}:`, error);
    }
  }

  console.log('\n=== Resumen ===');
  console.log(`Cuotas corregidas: ${fixed}`);
  console.log(`Cuotas que ya estaban bien: ${skipped}`);
  console.log(`Total préstamos procesados: ${loanRows.length}`);

  await pool.end();
  console.log('\n✅ Proceso completado.');
}

main().catch((error) => {
  console.error('Error fatal:', error);
  process.exit(1);
});
