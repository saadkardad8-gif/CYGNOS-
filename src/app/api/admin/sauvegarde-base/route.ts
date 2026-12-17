import { NextRequest, NextResponse } from 'next/server';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { db, ecrireMeta } from '@/lib/db';
import { exigerAdmin, journaliser } from '@/lib/api';

/** Copie cohérente du fichier SQLite (même base que le site, déjà chiffrée pour les données personnelles). Sert à déménager le site ou à restaurer.
 *  Elle ne se relit qu'avec la même DATA_KEY : gardez cette clé à part. */
export async function GET(req: NextRequest) {
  const refus = exigerAdmin(req, 'parametres'); if (refus) return refus;
  const dossier = mkdtempSync(join(tmpdir(), 'cygnos-base-'));
  const fichier = join(dossier, 'base.db');
  try {
    await db().backup(fichier);
    const contenu = readFileSync(fichier);
    journaliser(req, 'sauvegarde_base');
    ecrireMeta('derniere_sauvegarde', new Date().toISOString());
    return new NextResponse(contenu, { headers: {
      'Content-Type': 'application/octet-stream',
      'Content-Disposition': `attachment; filename="base-cygnos-${new Date().toISOString().slice(0, 10)}.db"`,
      'Cache-Control': 'no-store'
    } });
  } catch (e) {
    console.error('[sauvegarde base]', e);
    return NextResponse.json({ erreur: 'Sauvegarde impossible.' }, { status: 500 });
  } finally {
    rmSync(dossier, { recursive: true, force: true });
  }
}
