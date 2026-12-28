// Import page (src/import/storagePlace.ts, a DH2 addition): the folder shown for each browser.
// The user agents are the browsers' own; "File System" under the profile was checked in Chromium.
import test from 'node:test'
import assert from 'node:assert/strict'
import { storagePlace } from '../js/import/storagePlace.js'

const WIN = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)'
const CHROME = 'AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36'

test('Chrome, Edge and Firefox: the usual folder of the system', () => {
    assert.match(storagePlace(`${WIN} ${CHROME}`).folder, /Google\\Chrome\\User Data\\Default\\File System$/)
    assert.match(storagePlace(`${WIN} ${CHROME} Edg/140.0.0.0`).folder, /Microsoft\\Edge\\User Data/)
    assert.match(storagePlace(`Mozilla/5.0 (X11; Linux x86_64) ${CHROME}`).folder, /^~\/\.config\/google-chrome\//)
    assert.match(
        storagePlace('Mozilla/5.0 (Macintosh; Intel Mac OS X 10.15; rv:140.0) Gecko/20100101 Firefox/140.0').folder,
        /Firefox\/Profiles\/<your profile>\/storage\/default$/,
    )
})

test('no folder is claimed where it is not known', () => {
    const safari = 'AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15'
    assert.equal(storagePlace(`Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) ${safari}`).folder, null)
    assert.equal(storagePlace(`${WIN} ${CHROME} OPR/120.0.0.0`).folder, null)
    assert.equal(storagePlace(`Mozilla/5.0 (Linux; Android 10; K) ${CHROME}`).folder, null)
})
