import { useEffect, useMemo, useState } from 'react';
import { attackRepo, dailyLogRepo, intakeRepo, medicationRepo } from '../../data/repositories';
import {
  buildMonthlySeries,
  computeBenchmarks30d,
  computePeriodSummary,
  type AnalyticsPeriod,
  type BenchmarkMetric,
  type MonthlySeriesPoint,
} from '../../domain/analytics';
import { SYMPTOM_LABELS, formatDurationFr } from '../../domain/attack';
import type { Attack, DailyLog, Intake, Medication } from '../../domain/types';

const PERIOD_OPTIONS: ReadonlyArray<{ value: AnalyticsPeriod; label: string }> = [
  { value: '30d', label: '30 jours' },
  { value: '90d', label: '90 jours' },
  { value: 'all', label: 'Tout' },
];

function MonthlyBarChartSvg({ series }: { series: readonly MonthlySeriesPoint[] }) {
  const maxDays = Math.max(1, ...series.map((p) => p.attackDays));
  const chartHeight = 132;
  const barWidth = 44;
  const gap = 30;
  const startX = 36;
  const viewWidth = startX + series.length * (barWidth + gap) + 12;

  return (
    <svg
      viewBox={`0 0 ${viewWidth} ${chartHeight + 34}`}
      role="img"
      aria-label="Graphique en barres des jours avec crise sur les 6 derniers mois"
      className="w-full max-h-56 overflow-visible"
    >
      {[0, 0.5, 1].map((ratio) => {
        const y = chartHeight - ratio * (chartHeight - 16);
        const tick = Math.round(ratio * maxDays);
        return (
          <g key={ratio}>
            <line
              x1={26}
              x2={viewWidth - 8}
              y1={y}
              y2={y}
              stroke="#2d3140"
              strokeDasharray="3 3"
              strokeWidth={1}
            />
            <text x={20} y={y + 4} textAnchor="end" fill="#9aa2b6" fontSize="11">
              {tick}
            </text>
          </g>
        );
      })}
      {series.map((pt, index) => {
        const barH = Math.max(2, (pt.attackDays / maxDays) * (chartHeight - 16));
        const x = startX + index * (barWidth + gap);
        const y = chartHeight - barH;
        return (
          <g key={pt.monthKey}>
            <rect
              x={x}
              y={pt.attackDays === 0 ? chartHeight - 2 : y}
              width={barWidth}
              height={pt.attackDays === 0 ? 2 : barH}
              rx={6}
              fill={pt.attackDays === 0 ? '#2d3140' : '#a79bff'}
            />
            <text
              x={x + barWidth / 2}
              y={chartHeight + 18}
              textAnchor="middle"
              fill="#9aa2b6"
              fontSize="12"
            >
              {pt.label}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

interface BenchmarkRowProps {
  title: string;
  detail: string;
  metric: BenchmarkMetric;
}

function BenchmarkRow({ title, detail, metric }: BenchmarkRowProps) {
  return (
    <li className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-base)] p-3.5 space-y-1.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-sm font-semibold text-[var(--text-primary)]">{title}</span>
        <span
          className={`inline-flex items-center rounded-lg border px-2.5 py-0.5 text-xs font-semibold ${
            metric.reached
              ? 'border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-ink)]'
              : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)]'
          }`}
        >
          {metric.count} / {metric.threshold} j · {metric.reached ? 'Repère atteint' : 'Sous le repère'}
        </span>
      </div>
      <p className="text-xs text-[var(--text-secondary)]">{detail}</p>
    </li>
  );
}

export function AnalyticsPage() {
  const [attacks, setAttacks] = useState<Attack[]>([]);
  const [intakes, setIntakes] = useState<Intake[]>([]);
  const [medications, setMedications] = useState<Medication[]>([]);
  const [dailyLogs, setDailyLogs] = useState<DailyLog[]>([]);
  const [period, setPeriod] = useState<AnalyticsPeriod>('30d');
  const [loading, setLoading] = useState<boolean>(true);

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

  const summary = useMemo(
    () => computePeriodSummary({ attacks, dailyLogs, period }),
    [attacks, dailyLogs, period],
  );
  const benchmarks = useMemo(
    () => computeBenchmarks30d({ attacks, intakes, medications }),
    [attacks, intakes, medications],
  );
  const monthlySeries = useMemo(() => buildMonthlySeries(attacks), [attacks]);

  if (loading) {
    return (
      <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
        <p className="text-sm text-[var(--text-secondary)]">Calcul des analyses…</p>
      </section>
    );
  }

  return (
    <div className="space-y-4">
      <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-semibold text-[var(--text-primary)]">Analyses</h1>
            <p className="text-xs text-[var(--text-secondary)]">
              Synthèse factuelle calculée localement sur cet appareil.
            </p>
          </div>
          <div role="radiogroup" aria-label="Période d’analyse" className="flex gap-1.5">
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

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-base)] p-3.5">
            <p className="text-xs text-[var(--text-secondary)]">Jours avec crise</p>
            <p className="mt-1 text-2xl font-bold tabular-nums text-[var(--accent)]">
              {summary.uniqueAttackDays}
            </p>
          </div>
          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-base)] p-3.5">
            <p className="text-xs text-[var(--text-secondary)]">Crises notées</p>
            <p className="mt-1 text-2xl font-bold tabular-nums text-[var(--text-primary)]">
              {summary.attackCount}
            </p>
          </div>
          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-base)] p-3.5">
            <p className="text-xs text-[var(--text-secondary)]">Intensité moyenne</p>
            <p className="mt-1 text-2xl font-bold tabular-nums text-[var(--text-primary)]">
              {summary.averagePeakIntensity !== null ? `${summary.averagePeakIntensity}/10` : '—'}
            </p>
          </div>
          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-base)] p-3.5">
            <p className="text-xs text-[var(--text-secondary)]">Durée moyenne</p>
            <p className="mt-1 text-xl font-bold tabular-nums text-[var(--text-primary)]">
              {summary.averageDurationMinutes !== null
                ? formatDurationFr(summary.averageDurationMinutes)
                : '—'}
            </p>
          </div>
        </div>
      </section>

      <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-3">
        <div>
          <h2 className="text-base font-semibold text-[var(--text-primary)]">
            Repères sur 30 jours glissants
          </h2>
          <p className="text-xs text-[var(--text-secondary)]">
            Du {benchmarks.bounds.startKey} au {benchmarks.bounds.endKey}. Indicateurs factuels
            issus des seuils cliniques habituels (ICHD-3) à partager en consultation — ne constitue
            pas un diagnostic.
          </p>
        </div>

        <ul className="space-y-2.5">
          <BenchmarkRow
            title="Jours avec crise sur 30 jours"
            detail="Repère habituel : 15 jours ou plus sur 30 jours."
            metric={benchmarks.attackDays}
          />
          <BenchmarkRow
            title="Jours avec triptan, dérivé ergoté, opioïde ou combiné"
            detail="Repère habituel : 10 jours ou plus sur 30 jours."
            metric={benchmarks.specificAcuteDays}
          />
          <BenchmarkRow
            title="Jours avec antalgique simple (paracétamol, aspirine, AINS)"
            detail="Repère habituel : 15 jours ou plus sur 30 jours."
            metric={benchmarks.simpleAnalgesicDays}
          />
        </ul>
      </section>

      <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-3">
        <h2 className="text-base font-semibold text-[var(--text-primary)]">
          Évolution sur 6 mois (jours avec crise)
        </h2>

        {attacks.length === 0 ? (
          <p className="text-sm text-[var(--text-secondary)]">
            Enregistrez des crises pour afficher l’évolution mensuelle.
          </p>
        ) : (
          <>
            <MonthlyBarChartSvg series={monthlySeries} />
            <ul className="grid grid-cols-3 gap-2 text-xs sm:grid-cols-6">
              {monthlySeries.map((pt) => (
                <li
                  key={pt.monthKey}
                  className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-base)] px-2 py-1.5 text-center"
                >
                  <span className="block capitalize text-[var(--text-secondary)]">{pt.label}</span>
                  <span className="font-semibold tabular-nums text-[var(--text-primary)]">
                    {pt.attackDays} j
                  </span>
                </li>
              ))}
            </ul>
          </>
        )}
      </section>

      <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-3">
        <h2 className="text-base font-semibold text-[var(--text-primary)]">
          Déclencheurs associés aux crises
        </h2>
        <p className="text-xs text-[var(--text-secondary)]">
          Fréquence des facteurs notés lors des crises sur la période (« associé à », sans établir de
          lien de cause).
        </p>
        {summary.associatedTriggers.length === 0 ? (
          <p className="text-sm text-[var(--text-secondary)]">
            Aucun déclencheur noté sur cette période.
          </p>
        ) : (
          <ul className="space-y-2">
            {summary.associatedTriggers.slice(0, 6).map((item) => (
              <li
                key={item.trigger}
                className="flex items-center justify-between rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-base)] px-3.5 py-2.5 text-sm"
              >
                <span className="text-[var(--text-primary)]">Associé à : {item.trigger}</span>
                <span className="font-semibold tabular-nums text-[var(--accent)]">
                  {item.count} ({item.sharePercent} %)
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-3">
        <h2 className="text-base font-semibold text-[var(--text-primary)]">Symptômes évalués</h2>
        <p className="text-xs text-[var(--text-secondary)]">
          Calculé uniquement sur les crises où le symptôme a été explicitement évalué (les champs «
          Non évalué » ne sont jamais comptés comme absents).
        </p>
        <ul className="space-y-2">
          {summary.symptomStats.map((stat) => (
            <li
              key={stat.key}
              className="flex items-center justify-between rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-base)] px-3.5 py-2 text-sm"
            >
              <span className="text-[var(--text-primary)]">{SYMPTOM_LABELS[stat.key]}</span>
              <span className="text-xs tabular-nums text-[var(--text-secondary)]">
                {stat.presentRatePercent !== null
                  ? `${stat.presentRatePercent} % (${stat.present}/${stat.evaluated} évaluées)`
                  : 'Non évalué'}
              </span>
            </li>
          ))}
        </ul>
      </section>

      {(summary.sleepAssociation.daysWithAttackCount > 0 ||
        summary.sleepAssociation.daysWithoutAttackCount > 0) && (
        <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-2">
          <h2 className="text-base font-semibold text-[var(--text-primary)]">
            Sommeil associé (journal quotidien)
          </h2>
          <p className="text-xs text-[var(--text-secondary)]">
            Jours avec crise :{' '}
            <strong className="text-[var(--text-primary)]">
              {summary.sleepAssociation.avgSleepWithAttack !== null
                ? `${summary.sleepAssociation.avgSleepWithAttack} h (${summary.sleepAssociation.daysWithAttackCount} j)`
                : '—'}
            </strong>{' '}
            · Jours sans crise :{' '}
            <strong className="text-[var(--text-primary)]">
              {summary.sleepAssociation.avgSleepWithoutAttack !== null
                ? `${summary.sleepAssociation.avgSleepWithoutAttack} h (${summary.sleepAssociation.daysWithoutAttackCount} j)`
                : '—'}
            </strong>
          </p>
        </section>
      )}
    </div>
  );
}
