import { useEffect, useState } from 'react';
import { requestPersistentStorage, type PersistenceStatus } from '../../data/db';
import { exportAllData, settingsRepo } from '../../data/repositories';
import { buildExportFilename, serializeExportBundle } from '../../domain/export';
import type { Settings } from '../../domain/types';

function formatBackupDate(iso: string | null): string {
  if (!iso) return 'Aucune sauvegarde exportée';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat('fr-FR', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

export function SettingsPage() {
  const [settings, setSettings] = useState<Settings | null>(null);
  const [persistence, setPersistence] = useState<PersistenceStatus | 'checking'>('checking');
  const [exportMessage, setExportMessage] = useState<string>('');
  const [exporting, setExporting] = useState<boolean>(false);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      const [loadedSettings, persistStatus] = await Promise.all([
        settingsRepo.get(),
        requestPersistentStorage(),
      ]);
      if (!cancelled) {
        setSettings(loadedSettings);
        setPersistence(persistStatus);
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, []);

  async function handleToggleMenstrual() {
    if (!settings) return;
    const updated = await settingsRepo.save({
      enabledModules: {
        menstrualCycle: !settings.enabledModules.menstrualCycle,
      },
    });
    setSettings(updated);
  }

  async function handleExportJson() {
    setExporting(true);
    setExportMessage('');
    try {
      const bundle = await exportAllData();
      const json = serializeExportBundle(bundle);
      const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = buildExportFilename(bundle.exportedAt);
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(url);

      if (bundle.data.settings) {
        setSettings(bundle.data.settings);
      }
      setExportMessage(
        `Export JSON prêt (${bundle.counts.attacks} crise${bundle.counts.attacks > 1 ? 's' : ''}, schéma v${bundle.schemaVersion}).`,
      );
    } finally {
      setExporting(false);
    }
  }

  const persistenceLabel =
    persistence === 'granted'
      ? 'Actif (stockage persistant accordé par le navigateur)'
      : persistence === 'denied'
        ? 'Standard (pensez à exporter régulièrement vos données)'
        : persistence === 'unsupported'
          ? 'Stockage local IndexedDB uniquement'
          : 'Vérification…';

  return (
    <div className="space-y-4">
      <section className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-4">
        <h1 className="text-xl font-semibold text-[var(--text-primary)]">Réglages & données</h1>
        <p className="text-sm text-[var(--text-secondary)]">
          Toutes vos notes restent dans IndexedDB sur cet appareil. Aucune donnée n’est envoyée sur
          Internet.
        </p>

        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-base)] p-4 space-y-1 text-sm">
          <p className="font-medium text-[var(--text-primary)]">Stockage local</p>
          <p className="text-xs text-[var(--text-secondary)]">{persistenceLabel}</p>
        </div>

        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-base)] p-4 space-y-3">
          <div>
            <h2 className="text-base font-semibold text-[var(--text-primary)]">
              Sauvegarde JSON complète
            </h2>
            <p className="mt-1 text-xs text-[var(--text-secondary)]">
              Dernier export : {formatBackupDate(settings?.lastBackupAt ?? null)}
            </p>
          </div>

          <button
            type="button"
            disabled={exporting}
            onClick={handleExportJson}
            className="min-h-12 w-full rounded-xl bg-[var(--accent)] px-5 text-sm font-bold text-[var(--accent-ink)] hover:bg-[var(--accent-hover)] disabled:opacity-60"
          >
            {exporting ? 'Préparation de l’export…' : 'Exporter mes données (JSON)'}
          </button>

          {exportMessage && (
            <p role="status" className="text-xs font-medium text-[var(--accent)]">
              {exportMessage}
            </p>
          )}
        </div>

        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-base)] p-4 flex items-center justify-between gap-4">
          <div>
            <p className="text-sm font-semibold text-[var(--text-primary)]">
              Module cycle menstruel
            </p>
            <p className="text-xs text-[var(--text-secondary)]">
              Désactivé par défaut. Ajoute les déclencheurs liés au cycle dans la fiche crise.
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={Boolean(settings?.enabledModules.menstrualCycle)}
            onClick={handleToggleMenstrual}
            className={`min-h-12 min-w-24 rounded-xl border px-3 text-xs font-bold ${
              settings?.enabledModules.menstrualCycle
                ? 'border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-ink)]'
                : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)]'
            }`}
          >
            {settings?.enabledModules.menstrualCycle ? 'Activé' : 'Désactivé'}
          </button>
        </div>
      </section>
    </div>
  );
}
