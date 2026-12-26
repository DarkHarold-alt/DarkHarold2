// The voices of the talking heads and the narrator (CE speechLoad: SOUND\SPEECH\<dir>\<name>.ACM).
//
// The Python pipeline converts them to audio/speech/<dir>/<name>.mp3. The browser import has no MP3
// encoder, and as WAV they would take about 400 MB: it keeps the game's own .acm files
// (importer.ts export_speech), decoded here when a line is spoken (a few milliseconds).

import { AUDIO_ASSET_QUERY } from './audio.js'
import { runsFromImport } from './importCache.js'
import { sfxWav } from './import/audio.js'
import { dbgWarn } from './logger.js'
import { assetUrl } from './modAssets.js'

let lastUrl: string | null = null // one line speaks at a time

/** The URL an <audio> plays `<dir>/<name>` (lower case) from. */
export async function speechUrl(speech: string): Promise<string> {
    if (runsFromImport()) {
        try {
            const response = await fetch(assetUrl(`data/sound/speech/${speech}.acm`))
            // mono whatever the header says, as CE plays speech (tools/acmMono.py)
            const wav = response.ok ? sfxWav(new Uint8Array(await response.arrayBuffer())) : null
            if (wav) {
                if (lastUrl) {
                    URL.revokeObjectURL(lastUrl)
                }
                lastUrl = URL.createObjectURL(new Blob([wav as Uint8Array<ArrayBuffer>], { type: 'audio/wav' }))
                return lastUrl
            }
        } catch (e) {
            dbgWarn('dialogue', `speech ${speech}: ${String(e)}`)
        }
        // an import from before export_speech: the .mp3 is not there either, and the line stays silent
    }
    return assetUrl(`audio/speech/${speech}.mp3${AUDIO_ASSET_QUERY}`)
}
