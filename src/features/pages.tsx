import { Link } from 'react-router-dom';

function PageCard({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5">
      <h1 className="text-xl font-semibold text-[var(--text-primary)]">{title}</h1>
      <div className="mt-3 text-sm text-[var(--text-secondary)] space-y-3">{children}</div>
    </section>
  );
}

export function HomePage() {
  return (
    <div className="space-y-4">
      <PageCard title="Bonjour">
        <p>
          Vos données restent uniquement sur cet appareil. Accalmie fonctionne hors ligne, sans
          compte et sans traceur.
        </p>
        <div className="pt-2">
          <Link
            to="/crise/nouvelle"
            className="inline-flex min-h-14 w-full items-center justify-center rounded-2xl bg-[var(--accent)] px-6 text-base font-bold text-[var(--accent-ink)] hover:bg-[var(--accent-hover)]"
          >
            J’ai mal — noter en 15 secondes
          </Link>
        </div>
      </PageCard>
      <p className="text-xs text-[var(--text-secondary)]">
        Accalmie suit et résume vos notes. L’application ne pose pas de diagnostic et ne recommande
        aucun traitement ni aucune dose.
      </p>
    </div>
  );
}

export function CalendarPage() {
  return (
    <PageCard title="Calendrier">
      <p>Le calendrier mensuel et l’historique filtrable seront disponibles en Phase 1 et 2.</p>
    </PageCard>
  );
}

export function NewAttackPage() {
  return (
    <div className="space-y-4">
      <PageCard title="Noter une crise">
        <p>
          Le mode express (intensité 0 à 10, heure de début et brouillon IndexedDB) sera activé en
          Phase 1.
        </p>
      </PageCard>
      <Link
        to="/urgence"
        className="flex min-h-12 items-center justify-center rounded-xl border border-[var(--emergency)]/60 bg-[var(--emergency-bg)] px-4 text-sm font-semibold text-[var(--emergency)]"
      >
        Signes d’alerte — quand appeler le 15 ou le 112
      </Link>
    </div>
  );
}

export function AnalyticsPage() {
  return (
    <PageCard title="Analyses">
      <p>Les statistiques, graphiques et repères ICHD-3 seront ajoutés en Phase 3.</p>
    </PageCard>
  );
}

export function SettingsPage() {
  return (
    <PageCard title="Réglages">
      <p>Export JSON/CSV, sauvegarde chiffrée et gestion des données arriveront dès la Phase 1.</p>
    </PageCard>
  );
}

export function EmergencyPage() {
  return (
    <section className="rounded-2xl border border-[var(--emergency)]/60 bg-[var(--emergency-bg)] p-5 space-y-4">
      <h1 className="text-xl font-bold text-[var(--emergency)]">
        Urgence — Appeler le 15 ou le 112
      </h1>
      <p className="text-sm text-[var(--text-primary)]">
        Appelez immédiatement les secours (<strong>15</strong> ou <strong>112</strong>) en cas de :
      </p>
      <ul className="list-disc pl-5 text-sm text-[var(--text-primary)] space-y-1.5">
        <li>Douleur brutale et maximale en moins d’une minute.</li>
        <li>Faiblesse, paralysie, trouble de la parole ou de la vision inhabituel.</li>
        <li>Confusion ou perte de connaissance.</li>
        <li>Fièvre accompagnée d’une raideur de la nuque.</li>
        <li>Douleur survenant après un choc à la tête.</li>
      </ul>
      <p className="text-sm text-[var(--text-secondary)]">
        Consultez rapidement pour un mal de tête nouveau, inhabituel, qui s’aggrave, lors d’une
        première aura, ou pendant une grossesse.
      </p>
      <p className="text-xs text-[var(--text-secondary)]">
        Information générale hors ligne — ne remplace pas un avis médical.
      </p>
    </section>
  );
}
