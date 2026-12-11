// sync/setup.sql in a real Postgres (PGlite), with the parts of Supabase it relies on stood in: the anon and
// authenticated roles, auth.users, and auth.uid() reading the signed-in user from the request.
// Skipped when PGlite isn't installed; CI installs it.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
let PGlite = null;
try { ({PGlite} = require('@electric-sql/pglite')); } catch (e) {}

const SUPABASE = `
create role anon nologin; create role authenticated nologin;
create schema auth;
create table auth.users (id uuid primary key);
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
grant usage on schema public to anon, authenticated;
grant usage on schema auth to anon, authenticated;
grant execute on function auth.uid() to anon, authenticated;
insert into auth.users values ('11111111-1111-1111-1111-111111111111'), ('22222222-2222-2222-2222-222222222222');`;
const ME = '11111111-1111-1111-1111-111111111111', OTHER = '22222222-2222-2222-2222-222222222222';
const payload = (n) => JSON.stringify({format: 'bakugan-sync', version: 1, backup: {n}, photos: {}});

test('sync database setup', {skip: !PGlite && !process.env.CI && 'PGlite is not installed'}, async (t) => {
  const db = new PGlite();
  await db.exec(SUPABASE);
  await db.exec(fs.readFileSync(path.join(__dirname, '..', 'sync', 'setup.sql'), 'utf8'));
  // Runs statements as a signed-in user (or anon when who is null), the way PostgREST does for each request.
  const as = async (who, sql, params = []) => {
    await db.exec('reset role; select set_config(\'request.jwt.claim.sub\', \'' + (who || '') + '\', false);');
    await db.exec('set role ' + (who ? 'authenticated' : 'anon'));
    try { return await db.query(sql, params); } finally { await db.exec('reset role'); }
  };
  const write = (who, expected, n) => as(who, 'select public.bakugan_sync_write($1, $2::jsonb) as r', [expected, payload(n)]).then((r) => Number(r.rows[0].r));

  await t.test('the first write creates revision 1 and later writes must name the revision they replace', async () => {
    assert.equal(await write(ME, 0, 1), 1);
    await assert.rejects(write(ME, 0, 2), (e) => e.code === '40001');
    assert.equal(await write(ME, 1, 2), 2);
    await assert.rejects(write(ME, 1, 3), (e) => e.code === '40001');
    const rows = await as(ME, 'select revision, payload from public.bakugan_collection');
    assert.equal(rows.rows.length, 1);
    assert.equal(Number(rows.rows[0].revision), 2);
    assert.equal(rows.rows[0].payload.backup.n, 2);
  });

  await t.test('each account sees and writes only its own collection', async () => {
    assert.equal((await as(OTHER, 'select * from public.bakugan_collection')).rows.length, 0);
    assert.equal(await write(OTHER, 0, 9), 1);
    const mine = await as(ME, 'select payload from public.bakugan_collection');
    assert.equal(mine.rows.length, 1);
    assert.equal(mine.rows[0].payload.backup.n, 2);
  });

  await t.test('the table cannot be changed directly, and signed-out requests can do nothing', async () => {
    await assert.rejects(as(ME, 'update public.bakugan_collection set revision = 99'));
    await assert.rejects(as(ME, 'delete from public.bakugan_collection'));
    await assert.rejects(as(ME, "insert into public.bakugan_collection(owner, revision, payload) values ($1, 1, '{}')", [OTHER]));
    await assert.rejects(as(null, 'select * from public.bakugan_collection'));
    await assert.rejects(write(null, 0, 1));
  });

  await t.test('malformed payloads and revisions are refused', async () => {
    await assert.rejects(as(ME, "select public.bakugan_sync_write(2, '{\"format\":\"other\",\"version\":1}'::jsonb)"));
    await assert.rejects(as(ME, "select public.bakugan_sync_write(2, '[]'::jsonb)"));
    await assert.rejects(write(ME, -1, 1));
    const rows = await as(ME, 'select revision from public.bakugan_collection');
    assert.equal(Number(rows.rows[0].revision), 2);
  });
  await db.close();
});
