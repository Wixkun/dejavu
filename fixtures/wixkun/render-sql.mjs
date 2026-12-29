import { readFile } from 'node:fs/promises'

const reset = process.argv[2] === '--reset'
if (process.argv.length > 3 || (process.argv.length === 3 && !reset)) {
  throw new Error('Usage: node fixtures/wixkun/render-sql.mjs [--reset]')
}

const fixture = JSON.parse(await readFile(new URL('fixture.json', import.meta.url), 'utf8'))
if (fixture.account.username !== 'wixkun' || !fixture.entries.length || !fixture.tracking.length) {
  throw new Error('Fixture Wixkun incorrecte.')
}

const payload = JSON.stringify(fixture)
let tag = '$wixkun$'
while (payload.includes(tag)) tag = tag.replace(/\$$/, 'x$')

const template = await readFile(new URL('seed.template.sql', import.meta.url), 'utf8')
const assertEmpty = [
  'DO $empty$ BEGIN',
  '  IF EXISTS (SELECT 1 FROM app_user) OR EXISTS (SELECT 1 FROM media) THEN',
  "    RAISE EXCEPTION 'La base doit être vide pour charger ces fixtures sans --reset.';",
  '  END IF;',
  'END $empty$;',
].join('\n')
const clear = reset ? [
  'DO $$ BEGIN',
  "  IF to_regclass('media_translation') IS NOT NULL THEN",
  '    TRUNCATE media_translation, user_season, user_media, season, media, app_user RESTART IDENTITY;',
  '  ELSE',
  '    TRUNCATE user_season, user_media, season, media, app_user RESTART IDENTITY;',
  '  END IF;',
  'END $$;',
].join('\n') : assertEmpty

process.stdout.write(template
  .replace('__CLEAR_DATABASE__', () => clear)
  .replace('__FIXTURE_JSON__', () => tag + payload + tag))
