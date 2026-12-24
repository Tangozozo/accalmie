import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { requestPersistentStorage, type PersistenceStatus } from '../../data/db';
import { exportAllData, importAllData, settingsRepo } from '../../data/repositories';
import { decryptExportBundle, encryptExportBundle } from '../../domain/crypto';
import {
  buildExportFilename,
  parseImportJsonText,
  serializeExportBundle,
  type ParsedImportFile,
} from '../../domain/export';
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

function triggerJsonDownload(jsonText: string, filename: string) {
  const blob = new Blob([jsonText], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

export function SettingsPage() {
  const [settings, setSettings] = useState<Settings | null>(null);
  const [persistence, setPersistence] = useState<PersistenceStatus | 'checking'>('checking');
  const [exportMessage, setExportMessage] = useState<string>('');
  const [exportError, setExportError] = useState<string>('');
  const [exporting, setExporting] = useState<boolean>(false);

  // Sauvegarde chiffrée
  const [encryptPassphrase, setEncryptPassphrase] = useState<string>('');

  // Import JSON (clair ou chiffré)
  const [pendingImport, setPendingImport] = useState<ParsedImportFile | null>(null);
  const [importPassphrase, setImportPassphrase] = useState<string>('');
  const [importMode, setImportMode] = useState<'merge' | 'replace'>('merge');
  const [importMessage, setImportMessage] = useState<string>('');
  const [importError, setImportError] = useState<string>('');
  const [importing, setImporting] = useState<boolean>(false);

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

  async function handleToggleReducedVisuals() {
    if (!settings) return;
    const updated = await settingsRepo.save({
      reducedVisuals: !settings.reducedVisuals,
    });
    setSettings(updated);
  }

  async function handleExportJson() {
    setExporting(true);
    setExportMessage('');
    setExportError('');
    try {
      const bundle = await exportAllData();
      const json = serializeExportBundle(bundle);
      triggerJsonDownload(json, buildExportFilename(bundle.exportedAt, false));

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

  async function handleExportEncrypted() {
    setExporting(true);
    setExportMessage('');
    setExportError('');
    try {
      const bundle = await exportAllData();
      const encrypted = await encryptExportBundle(bundle, encryptPassphrase);
      triggerJsonDownload(
        serializeExportBundle(encrypted),
        buildExportFilename(bundle.exportedAt, true),
      );
      if (bundle.data.settings) {
        setSettings(bundle.data.settings);
      }
      setEncryptPassphrase('');
      setExportMessage('Sauvegarde chiffrée (AES-GCM-256) téléchargée hors ligne.');
    } catch (error) {
      setExportError(error instanceof Error ? error.message : 'Erreur lors du chiffrement.');
    } finally {
      setExporting(false);
    }
  }

  async function handleFileSelected(event: React.ChangeEvent<HTMLInputElement>) {
    setImportError('');
    setImportMessage('');
    setPendingImport(null);

    const file = event.target.files?.[0];
    if (!file) return;

    try {
      const text = await file.text();
      const parsed = parseImportJsonText(text);
      setPendingImport(parsed);
    } catch (error) {
      setImportError(error instanceof Error ? error.message : 'Fichier invalide.');
    }
  }

  async function handleConfirmImport() {
    if (!pendingImport) return;
    setImporting(true);
    setImportError('');
    setImportMessage('');

    try {
      const bundle =
        pendingImport.kind === 'encrypted'
          ? await decryptExportBundle(pendingImport.encrypted, importPassphrase)
          : pendingImport.bundle;

      const counts = await importAllData(bundle, importMode);
      const reloadedSettings = await settingsRepo.get();
      setSettings(reloadedSettings);
      setPendingImport(null);
      setImportPassphrase('');
      setImportMessage(
        `Import terminé (${counts.attacks} crise(s), ${counts.intakes} prise(s), ${counts.dailyLogs} jour(s) de journal).`,
      );
    } catch (error) {
      setImportError(error instanceof Error ? error.message : 'Impossible d’importer ce fichier.');
    } finally {
      setImporting(false);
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
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h1 className="text-xl font-semibold text-[var(--text-primary)]">Réglages & données</h1>
          <Link
            to="/rapport"
            className="inline-flex min-h-12 items-center rounded-xl border border-[var(--accent)]/60 bg-[var(--bg-elevated)] px-4 text-xs font-semibold text-[var(--accent)]"
          >
            Rapport médecin (PDF)
          </Link>
        </div>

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
              Sauvegarde JSON (claire ou chiffrée)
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

          <div className="border-t border-[var(--border-subtle)] pt-3 space-y-2">
            <label className="block space-y-1">
              <span className="text-xs font-medium text-[var(--text-primary)]">
                Mot de passe pour sauvegarde chiffrée (min. 6 caractères)
              </span>
              <input
                type="password"
                value={encryptPassphrase}
                onChange={(e) => setEncryptPassphrase(e.target.value)}
                placeholder="Mot de passe de chiffrement"
                className="min-h-12 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-secondary)]"
              />
            </label>
            <button
              type="button"
              disabled={exporting || encryptPassphrase.trim().length < 6}
              onClick={handleExportEncrypted}
              className="min-h-12 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-5 text-sm font-semibold text-[var(--text-primary)] disabled:opacity-50"
            >
              Exporter une sauvegarde chiffrée
            </button>
          </div>

          {exportMessage && (
            <p role="status" className="text-xs font-medium text-[var(--accent)]">
              {exportMessage}
            </p>
          )}
          {exportError && (
            <p role="alert" className="text-xs font-medium text-[var(--accent)]">
              {exportError}
            </p>
          )}
        </div>

        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-base)] p-4 space-y-3">
          <h2 className="text-base font-semibold text-[var(--text-primary)]">
            Importer une sauvegarde JSON
          </h2>

          <label className="block space-y-1.5">
            <span className="text-xs text-[var(--text-secondary)]">
              Fichier d’export Accalmie (clair ou chiffré)
            </span>
            <input
              type="file"
              accept="application/json,.json"
              onChange={handleFileSelected}
              className="block min-h-12 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2.5 text-xs text-[var(--text-primary)]"
            />
          </label>

          {pendingImport && (
            <div className="space-y-3 rounded-xl border border-[var(--accent)]/40 bg-[var(--bg-elevated)] p-3.5 text-xs">
              <p className="font-semibold text-[var(--text-primary)]">
                {pendingImport.kind === 'encrypted'
                  ? 'Sauvegarde chiffrée détectée.'
                  : `Sauvegarde prête : ${pendingImport.bundle.counts.attacks} crise(s), ${pendingImport.bundle.counts.intakes} prise(s), ${pendingImport.bundle.counts.dailyLogs} journal(s).`}
              </p>

              {pendingImport.kind === 'encrypted' && (
                <label className="block space-y-1">
                  <span className="text-[var(--text-primary)]">Mot de passe de déchiffrement</span>
                  <input
                    type="password"
                    value={importPassphrase}
                    onChange={(e) => setImportPassphrase(e.target.value)}
                    className="min-h-12 w-full rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-base)] px-3 text-sm text-[var(--text-primary)]"
                  />
                </label>
              )}

              <div role="radiogroup" aria-label="Mode d’import" className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  role="radio"
                  aria-checked={importMode === 'merge'}
                  onClick={() => setImportMode('merge')}
                  className={`min-h-12 rounded-xl border px-3 font-semibold ${
                    importMode === 'merge'
                      ? 'border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-ink)]'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-base)] text-[var(--text-primary)]'
                  }`}
                >
                  Fusionner
                </button>
                <button
                  type="button"
                  role="radio"
                  aria-checked={importMode === 'replace'}
                  onClick={() => setImportMode('replace')}
                  className={`min-h-12 rounded-xl border px-3 font-semibold ${
                    importMode === 'replace'
                      ? 'border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-ink)]'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-base)] text-[var(--text-primary)]'
                  }`}
                >
                  Remplacer tout
                </button>
              </div>

              <button
                type="button"
                disabled={importing}
                onClick={handleConfirmImport}
                className="min-h-12 w-full rounded-xl bg-[var(--accent)] px-4 text-sm font-bold text-[var(--accent-ink)] disabled:opacity-60"
              >
                {importing ? 'Import en cours…' : 'Confirmer l’import'}
              </button>
            </div>
          )}

          {importMessage && (
            <p role="status" className="text-xs font-medium text-[var(--accent)]">
              {importMessage}
            </p>
          )}
          {importError && (
            <p role="alert" className="text-xs font-medium text-[var(--accent)]">
              {importError}
            </p>
          )}
        </div>

        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-base)] p-4 flex items-center justify-between gap-4">
          <div>
            <p className="text-sm font-semibold text-[var(--text-primary)]">
              Mode repos visuel (sans 3D)
            </p>
            <p className="text-xs text-[var(--text-secondary)]">
              Met en pause l’orbe et la tête 3D pour un affichage encore plus sobre en pleine crise.
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={Boolean(settings?.reducedVisuals)}
            onClick={handleToggleReducedVisuals}
            className={`min-h-12 min-w-24 rounded-xl border px-3 text-xs font-bold ${
              settings?.reducedVisuals
                ? 'border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-ink)]'
                : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)]'
            }`}
          >
            {settings?.reducedVisuals ? 'Activé' : 'Désactivé'}
          </button>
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
