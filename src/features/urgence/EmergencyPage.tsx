import { Link } from 'react-router-dom';

export function EmergencyPage() {
  return (
    <div className="space-y-4">
      <section className="rounded-2xl border border-[var(--emergency)]/60 bg-[var(--emergency-bg)] p-5 space-y-4">
        <h1 className="text-xl font-bold text-[var(--emergency)]">
          Urgence — Appeler le 15 ou le 112
        </h1>

        <div className="grid gap-3 sm:grid-cols-2">
          <a
            href="tel:15"
            className="inline-flex min-h-14 items-center justify-center rounded-2xl bg-[var(--emergency)] px-5 text-base font-bold text-[#121318]"
          >
            Appeler le 15 (SAMU)
          </a>
          <a
            href="tel:112"
            className="inline-flex min-h-14 items-center justify-center rounded-2xl border-2 border-[var(--emergency)] bg-[var(--bg-base)] px-5 text-base font-bold text-[var(--emergency)]"
          >
            Appeler le 112 (Urgences)
          </a>
        </div>

        <p className="text-sm text-[var(--text-primary)]">
          Appelez immédiatement les secours (<strong>15</strong> ou <strong>112</strong>) si vous
          observez l’un de ces signes d’alerte :
        </p>

        <ul className="list-disc pl-5 text-sm text-[var(--text-primary)] space-y-2">
          <li>Douleur brutale et maximale en moins d’une minute (« coup de tonnerre »).</li>
          <li>Faiblesse d’un côté, paralysie, trouble de la parole ou perte de vision inhabituelle.</li>
          <li>Confusion, somnolence anormale ou perte de connaissance.</li>
          <li>Fièvre élevée accompagnée d’une raideur de la nuque ou d’une éruption cutanée.</li>
          <li>Mal de tête survenant après un choc ou un traumatisme crânien.</li>
        </ul>

        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-base)]/80 p-4 text-sm text-[var(--text-secondary)] space-y-1.5">
          <p className="font-semibold text-[var(--text-primary)]">
            Quand consulter rapidement un médecin
          </p>
          <p>
            En cas de mal de tête nouveau après 50 ans, de changement inhabituel de vos crises, de
            première aura, d’aggravation progressive sur plusieurs jours, ou pendant une grossesse.
          </p>
        </div>

        <p className="text-xs text-[var(--text-secondary)]">
          Écran disponible 100 % hors ligne. Information générale — ne remplace pas un avis médical.
        </p>
      </section>

      <Link
        to="/"
        className="inline-flex min-h-12 w-full items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 text-sm font-semibold text-[var(--text-primary)]"
      >
        Retour à l’accueil
      </Link>
    </div>
  );
}
