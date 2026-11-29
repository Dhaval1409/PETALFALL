import fs from 'fs';
import path from 'path';
import type { GtaSettings } from '../../src/types/gta';

const DATA_DIR = path.resolve(process.cwd(), 'data');
const SETTINGS_FILE = path.resolve(DATA_DIR, 'gta-settings.json');

const DEFAULT_SETTINGS: GtaSettings = {
  gtaMode: false,
  updatedBy: 'system',
  updatedAt: 0,
};

function ensureDataDir(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

export class GtaSettingsStore {
  private current: GtaSettings;

  constructor() {
    this.current = this.loadFromDisk();
  }

  private loadFromDisk(): GtaSettings {
    try {
      if (!SETTINGS_FILE.startsWith(DATA_DIR + path.sep)) {
        return { ...DEFAULT_SETTINGS };
      }
      if (!fs.existsSync(SETTINGS_FILE)) {
        return { ...DEFAULT_SETTINGS };
      }
      const raw = fs.readFileSync(SETTINGS_FILE, 'utf8');
      const parsed = JSON.parse(raw) as Partial<GtaSettings>;
      return {
        gtaMode: Boolean(parsed.gtaMode),
        updatedBy: typeof parsed.updatedBy === 'string' ? parsed.updatedBy.slice(0, 80) : 'system',
        updatedAt: typeof parsed.updatedAt === 'number' && Number.isFinite(parsed.updatedAt) ? parsed.updatedAt : 0,
      };
    } catch {
      return { ...DEFAULT_SETTINGS };
    }
  }

  private persistToDisk(next: GtaSettings): void {
    try {
      ensureDataDir();
      if (!SETTINGS_FILE.startsWith(DATA_DIR + path.sep)) return;
      const tmpFile = `${SETTINGS_FILE}.tmp`;
      fs.writeFileSync(tmpFile, JSON.stringify(next, null, 2), 'utf8');
      fs.renameSync(tmpFile, SETTINGS_FILE);
    } catch (err) {
      console.error('[GTA SettingsStore] Failed to persist settings:', err);
    }
  }

  public get(): GtaSettings {
    return { ...this.current };
  }

  public setGtaMode(enabled: boolean, updatedBy: string): GtaSettings {
    const next: GtaSettings = {
      gtaMode: Boolean(enabled),
      updatedBy: updatedBy.slice(0, 80),
      updatedAt: Date.now(),
    };
    this.current = next;
    this.persistToDisk(next);
    return { ...next };
  }
}
