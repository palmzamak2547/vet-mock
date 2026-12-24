// The deck package the four sites hand to Anki, read back with a real SQLite: Anki opens it or refuses it
// whole, so its layout is held here and its cards are read as Anki reads them.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { apkgFile, buildApkg, optionRow, pictureName } from '../../src/lib/family/apkg.js';
import { unzip, withCollection } from './helpers/apkg.mjs';

const card = (i, more = {}) => ({ id: `surg2:${i}`, question: `ข้อที่ ${i} <b>ใด</b>`, options: optionRow('A', 'Femoral'), answer: 'A. Femoral', tags: ['vetmock', 'surg 2'], ...more });

for (const count of [1, 2, 60, 700]) {
  test(`${count} cards: a database SQLite finds whole, each note with its card`, async () => {
    // Every seventh explanation is longer than a page of the database, so it runs over onto pages of its own.
    const cards = Array.from({ length: count }, (_, i) => card(i, { explanation: 'ก'.repeat(i % 7 ? 40 : 9000) }));
    withCollection(unzip(await buildApkg({ deck: 'VetMock', cards })), (db) => {
      assert.deepEqual(db.prepare('PRAGMA integrity_check').all().map((r) => r.integrity_check), ['ok']);
      assert.equal(db.prepare('SELECT count(*) AS n FROM notes').get().n, count);
      assert.equal(db.prepare('SELECT count(*) AS n FROM cards JOIN notes ON notes.id = cards.nid').get().n, count);
      const last = db.prepare('SELECT flds, tags, guid FROM notes ORDER BY id DESC').get();
      const fields = last.flds.split('\x1f');
      assert.equal(fields.length, 6);
      assert.equal(fields[0], `ข้อที่ ${count - 1} <b>ใด</b>`);
      assert.equal(fields[4], cards.at(-1).explanation);
      assert.equal(last.tags, ' vetmock surg_2 ');
      assert.equal(last.guid, `vetmock:surg2:${count - 1}`);
    });
  });
}

test('one question keeps one id, whenever and from wherever it is sent, so a second deck updates the card', async () => {
  const read = (pack) => withCollection(unzip(pack), (db) => ({
    guid: db.prepare('SELECT guid FROM notes').get().guid,
    model: Object.keys(JSON.parse(db.prepare('SELECT models FROM col').get().models)),
    mod: db.prepare('SELECT mod FROM notes').get().mod,
  }));
  const first = read(await buildApkg({ deck: 'VetMock', cards: [card(1)], now: new Date('2026-12-24T00:00:00Z') }));
  const again = read(await buildApkg({ deck: 'VetMock AI', cards: [card(1, { answer: 'A. Femoral nerve' })], now: new Date('2026-12-26T00:00:00Z') }));
  assert.equal(first.guid, again.guid);
  assert.deepEqual(first.model, again.model, 'one kind of note, not another "VetMock" for every deck');
  assert.ok(again.mod > first.mod, 'Anki takes the newer one');
});

test('a card goes to the deck of its course, under one VetMock', async () => {
  withCollection(unzip(await buildApkg({ deck: 'VetMock', cards: [card(1, { deck: 'VetMock::One Health' }), card(2, { deck: 'VetMock::Zoonoses' }), card(3)] })), (db) => {
    const decks = JSON.parse(db.prepare('SELECT decks FROM col').get().decks);
    assert.deepEqual(db.prepare('SELECT did FROM cards ORDER BY id').all().map((r) => decks[r.did].name), ['VetMock::One Health', 'VetMock::Zoonoses', 'VetMock']);
  });
});

test('pictures travel inside, under the names the cards ask for', async () => {
  const name = pictureName('/images/questions/repro/รูป 1.webp?v=2');
  assert.match(name, /^vetmock-images-questions-repro-[\w.-]*\.webp$/);
  const bytes = Uint8Array.from([1, 2, 3, 250]);
  const files = unzip(await buildApkg({ deck: 'VetMock', cards: [card(1, { context: `<img src="${name}">` })], media: [{ name, bytes }] }));
  assert.deepEqual(JSON.parse(files.get('media').toString()), { 0: name });
  assert.deepEqual([...files.get('0')], [...bytes]);
});

test('a stem of digits alone stays text, and a separator inside a field cannot make another field', async () => {
  withCollection(unzip(await buildApkg({ deck: 'VetMock', cards: [card(1, { question: '2569' }), card(2, { answer: 'a\x1fb' })] })), (db) => {
    const rows = db.prepare('SELECT flds, typeof(sfld) AS kind FROM notes ORDER BY id').all();
    assert.equal(rows[0].kind, 'text');
    assert.equal(rows[1].flds.split('\x1f').length, 6);
  });
});

test('the card takes its ground and ink from the theme of Anki, day or night', async () => {
  withCollection(unzip(await buildApkg({ deck: 'VetMock', cards: [card(1)] })), (db) => {
    const [model] = Object.values(JSON.parse(db.prepare('SELECT models FROM col').get().models));
    const base = /\.card \{[^}]*\}/.exec(model.css)[0];
    assert.doesNotMatch(base, /color|background/);
  });
});

test('the file has the ending Anki opens', async () => {
  const file = await apkgFile('vetmock-pinned', { deck: 'VetMock', cards: [card(1)] });
  assert.equal(file.name, 'vetmock-pinned.apkg');
  assert.ok(file.size > 1000);
});
