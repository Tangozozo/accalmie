import { useEffect, useMemo, useState } from 'react';
import { attackRepo, dailyLogRepo, intakeRepo, medicationRepo } from '../../data/repositories';
import type { AnalyticsPeriod } from '../../domain/analytics';
import { SYMPTOM_LABELS, formatDurationFr } from '../../domain/attack';
import { buildDoctorReport } from '../../domain/report';
import type { Attack, DailyLog, Intake, Medication } from '../../domain/types';

const PERIOD_OPTIONS: ReadonlyArray<{ value: AnalyticsPeriod; label: string }> = [
  { value: '30d', label: '30 jours' },
  { value: '90d', label: '90 jours' },
  { value: 'all', label: 'Tout' },
];

export function ReportPage() {
  const [attacks, setAttacks] = useState<Attack[]>([]);
  const [intakes, setIntakes] = useState<Intake[]>([]);
  const [medications, setMedications] = useState<Medication[]>([]);
  const [dailyLogs, setDailyLogs] = useState<DailyLog[]>([]);
  const [period, setPeriod] = useState<AnalyticsPeriod>('30d');
  const [loading, setLoading] = useState<boolean>(true);
  const [pdfBusy, setPdfBusy] = useState<boolean>(false);
  const [statusMessage, setStatusMessage] = useState<string>('');

  useEffect(() => {
    let cancelled = false;
    async function load() {
      const [a, i, m, d] = await Promise.all([
        attackRepo.list(),
        intakeRepo.list(),
        medicationRepo.list(true),
        dailyLogRepo.list(),
      ]);
      if (!cancelled) {
        setAttacks(a);
        setIntakes(i);
        setMedications(m);
        setDailyLogs(d);
        setLoading(false);
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, []);

  const report = useMemo(
    () => buildDoctorReport({ attacks, intakes, medications, dailyLogs, period }),
    [attacks, intakes, medications, dailyLogs, period],
  );

  async function handleDownloadPdf() {
    setPdfBusy(true);
    setStatusMessage('');
    try {
      const { jsPDF } = await import('jspdf');
      const doc = new jsPDF({ unit: 'mm', format: 'a4' });

      let y = 18;
      const lineHeight = 6.5;
      const addLine = (text: string, bold = false, size = 11) => {
        if (y > 275) {
          doc.addPage();
          y = 18;
        }
        doc.setFont('helvetica', bold ? 'bold' : 'normal');
        doc.setFontSize(size);
        const wrapped = doc.splitTextToSize(text, 174) as string[];
        doc.text(wrapped, 18, y);
        y += wrapped.length * lineHeight;
      };

      addLine('Accalmie — Synthèse de suivi migraines', true, 16);
      y += 2;
      addLine(
        `Période : ${report.periodLabel} · Généré le ${report.generatedAt.slice(0, 10)}`,
        false,
        10,
      );
      y += 3;

      addLine('1. Chiffres clés', true, 12);
      addLine(`- Jours distincts avec crise : ${report.summary.uniqueAttackDays}`);
      addLine(`- Crises enregistrées : ${report.summary.attackCount}`);
      addLine(
        `- Intensité moyenne : ${report.summary.averagePeakIntensity !== null ? `${report.summary.averagePeakIntensity}/10` : 'Non évaluée'} (max : ${report.summary.maxPeakIntensity !== null ? `${report.summary.maxPeakIntensity}/10` : '—'})`,
      );
      addLine(
        `- Durée moyenne (crises terminées) : ${report.summary.averageDurationMinutes !== null ? formatDurationFr(report.summary.averageDurationMinutes) : 'Non évaluée'}`,
      );
      y += 2;

      addLine('2. Repères sur 30 jours glissants (factuels, sans diagnostic)', true, 12);
      addLine(
        `- Jours avec crise : ${report.benchmarks30d.attackDays.count} / ${report.benchmarks30d.attackDays.threshold} j`,
      );
      addLine(
        `- Jours avec triptan / ergot / opioïde / combiné : ${report.benchmarks30d.specificAcuteDays.count} / ${report.benchmarks30d.specificAcuteDays.threshold} j`,
      );
      addLine(
        `- Jours avec antalgique simple : ${report.benchmarks30d.simpleAnalgesicDays.count} / ${report.benchmarks30d.simpleAnalgesicDays.threshold} j`,
      );
      y += 2;

      addLine('3. Prises médicamenteuses sur la période', true, 12);
      if (report.medicationRows.length === 0) {
        addLine('- Aucune prise enregistrée sur la période.');
      } else {
        for (const row of report.medicationRows) {
          const reliefPart =
            row.relief2hEvaluated > 0
              ? ` · soulagement 2 h (partiel/complet) : ${row.relief2hCompleteOrPartial}/${row.relief2hEvaluated}`
              : '';
          addLine(
            `- ${row.name} (${row.categoryLabel}) : ${row.intakeCount} prise(s) sur ${row.distinctDays} jour(s)${reliefPart}`,
          );
        }
      }
      y += 2;

      addLine('4. Déclencheurs associés et symptômes évalués', true, 12);
      if (report.summary.associatedTriggers.length === 0) {
        addLine('- Aucun déclencheur noté sur la période.');
      } else {
        for (const trig of report.summary.associatedTriggers.slice(0, 6)) {
          addLine(`- Associé à : ${trig.trigger} (${trig.count} crise(s), ${trig.sharePercent} %)`);
        }
      }
      for (const stat of report.summary.symptomStats) {
        if (stat.evaluated > 0) {
          addLine(
            `- ${SYMPTOM_LABELS[stat.key]} : ${stat.presentRatePercent} % (${stat.present}/${stat.evaluated} évaluées)`,
          );
        }
      }
      y += 4;

      addLine(report.disclaimer, false, 9);

      doc.save(`accalmie-rapport-${report.generatedAt.slice(0, 10)}.pdf`);
      setStatusMessage('Rapport PDF généré hors ligne.');
    } finally {
      setPdfBusy(false);
    }
  }

  if (loading) {
    return (
      <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
        <p className="text-sm text-[var(--text-secondary)]">Préparation du rapport…</p>
      </section>
    );
  }

  return (
    <div className="space-y-4">
      <section className="no-print rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-semibold text-[var(--text-primary)]">Rapport médecin</h1>
            <p className="text-xs text-[var(--text-secondary)]">
              Synthèse claire à imprimer ou exporter en PDF, générée 100 % sur cet appareil.
            </p>
          </div>
          <div role="radiogroup" aria-label="Période du rapport" className="flex gap-1.5">
            {PERIOD_OPTIONS.map((opt) => {
              const selected = period === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  onClick={() => setPeriod(opt.value)}
                  className={`min-h-12 rounded-xl border px-3 text-xs font-semibold ${
                    selected
                      ? 'border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-ink)]'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-primary)]'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex flex-wrap gap-2.5">
          <button
            type="button"
            disabled={pdfBusy}
            onClick={handleDownloadPdf}
            className="min-h-12 flex-1 rounded-xl bg-[var(--accent)] px-5 text-sm font-bold text-[var(--accent-ink)] hover:bg-[var(--accent-hover)] disabled:opacity-60"
          >
            {pdfBusy ? 'Génération du PDF…' : 'Télécharger en PDF'}
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="min-h-12 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-5 text-sm font-semibold text-[var(--text-primary)]"
          >
            Imprimer
          </button>
        </div>

        {statusMessage && (
          <p role="status" className="text-xs font-medium text-[var(--accent)]">
            {statusMessage}
          </p>
        )}
      </section>

      <article className="print-sheet rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-5">
        <header className="border-b border-[var(--border-subtle)] pb-3 space-y-1">
          <h2 className="text-lg font-bold text-[var(--text-primary)]">
            Accalmie — Synthèse de suivi ({report.periodLabel})
          </h2>
          <p className="text-xs text-[var(--text-secondary)]">
            Généré localement le {report.generatedAt.slice(0, 10)}
          </p>
        </header>

        <section className="space-y-2">
          <h3 className="text-sm font-semibold text-[var(--text-primary)]">Chiffres clés</h3>
          <ul className="grid grid-cols-2 gap-2 text-sm sm:grid-cols-4">
            <li className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-base)] p-3">
              <span className="block text-xs text-[var(--text-secondary)]">Jours avec crise</span>
              <strong className="text-lg text-[var(--text-primary)]">
                {report.summary.uniqueAttackDays}
              </strong>
            </li>
            <li className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-base)] p-3">
              <span className="block text-xs text-[var(--text-secondary)]">Crises notées</span>
              <strong className="text-lg text-[var(--text-primary)]">
                {report.summary.attackCount}
              </strong>
            </li>
            <li className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-base)] p-3">
              <span className="block text-xs text-[var(--text-secondary)]">Intensité moyenne</span>
              <strong className="text-lg text-[var(--text-primary)]">
                {report.summary.averagePeakIntensity !== null
                  ? `${report.summary.averagePeakIntensity}/10`
                  : '—'}
              </strong>
            </li>
            <li className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-base)] p-3">
              <span className="block text-xs text-[var(--text-secondary)]">Durée moyenne</span>
              <strong className="text-base text-[var(--text-primary)]">
                {report.summary.averageDurationMinutes !== null
                  ? formatDurationFr(report.summary.averageDurationMinutes)
                  : '—'}
              </strong>
            </li>
          </ul>
        </section>

        <section className="space-y-2">
          <h3 className="text-sm font-semibold text-[var(--text-primary)]">
            Repères sur 30 jours glissants ({report.benchmarks30d.bounds.startKey} →{' '}
            {report.benchmarks30d.bounds.endKey})
          </h3>
          <ul className="space-y-1 text-sm text-[var(--text-secondary)]">
            <li>
              Jours avec crise :{' '}
              <strong className="text-[var(--text-primary)]">
                {report.benchmarks30d.attackDays.count} / {report.benchmarks30d.attackDays.threshold}{' '}
                j
              </strong>
            </li>
            <li>
              Jours avec triptan / ergot / opioïde / combiné :{' '}
              <strong className="text-[var(--text-primary)]">
                {report.benchmarks30d.specificAcuteDays.count} /{' '}
                {report.benchmarks30d.specificAcuteDays.threshold} j
              </strong>
            </li>
            <li>
              Jours avec antalgique simple :{' '}
              <strong className="text-[var(--text-primary)]">
                {report.benchmarks30d.simpleAnalgesicDays.count} /{' '}
                {report.benchmarks30d.simpleAnalgesicDays.threshold} j
              </strong>
            </li>
          </ul>
        </section>

        <section className="space-y-2">
          <h3 className="text-sm font-semibold text-[var(--text-primary)]">
            Médicaments pris sur la période
          </h3>
          {report.medicationRows.length === 0 ? (
            <p className="text-sm text-[var(--text-secondary)]">
              Aucune prise enregistrée sur cette période.
            </p>
          ) : (
            <ul className="space-y-1.5 text-sm">
              {report.medicationRows.map((row) => (
                <li
                  key={row.medicationId}
                  className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-base)] px-3.5 py-2 text-[var(--text-primary)]"
                >
                  <strong>{row.name}</strong> ({row.categoryLabel}) — {row.intakeCount} prise
                  {row.intakeCount > 1 ? 's' : ''} sur {row.distinctDays} jour
                  {row.distinctDays > 1 ? 's' : ''}
                  {row.relief2hEvaluated > 0
                    ? ` · soulagement 2 h (partiel/complet) : ${row.relief2hCompleteOrPartial}/${row.relief2hEvaluated}`
                    : ''}
                </li>
              ))}
            </ul>
          )}
        </section>

        <p className="border-t border-[var(--border-subtle)] pt-3 text-xs text-[var(--text-secondary)]">
          {report.disclaimer}
        </p>
      </article>
    </div>
  );
}
