// Plays an Interplay MVE movie (mve.ts) on a canvas, for gameMovie.ts: the browser import keeps the
// game's own movie files (data/art/cuts/*.mve), so they need no conversion and look as in the game.
// The sound is the clock; without sound the page's time is.

import { MveVideo, mveInfo, mveSound } from './mve.js'

/** What gameMovie.ts needs of a movie, a <video> or an MVE. */
export interface MoviePlayer {
    readonly element: HTMLElement
    readonly currentTime: number // seconds
    /** Starts; rejects when the browser wants a click or key first (call it again then). */
    play(): Promise<void>
    stop(): void
    setVolume(volume: number): void
}

/** The WebM the Python pipeline converts a movie to. */
export function videoPlayer(url: string, onEnd: () => void, onError: () => void): MoviePlayer {
    const video = document.createElement('video')
    video.src = url
    video.preload = 'auto'
    video.playsInline = true
    // No browser chrome on the movie: Chrome otherwise overlays its own cast /
    // picture-in-picture buttons on <video>, and those layers could linger after
    // the element was removed (until the next repaint, e.g. a tab switch).
    video.controls = false
    video.disablePictureInPicture = true
    ;(video as { disableRemotePlayback?: boolean }).disableRemotePlayback = true
    video.setAttribute('controlslist', 'nodownload nofullscreen noremoteplayback')
    let stopped = false
    video.addEventListener('ended', onEnd)
    video.addEventListener('error', () => {
        if (!stopped) {
            onError() // not the teardown's own src removal
        }
    })
    return {
        element: video,
        get currentTime() {
            return video.currentTime
        },
        play: () => video.play(),
        stop() {
            stopped = true
            video.pause()
            video.removeAttribute('src') // release the media pipeline (and its overlay layers)
            video.load()
        },
        setVolume(volume) {
            video.volume = volume
        },
    }
}

/** How long play() waits for the browser to let the sound start before it asks for a click. */
const GESTURE_WAIT_MS = 300

export function mvePlayer(url: string, onEnd: () => void, onError: () => void): MoviePlayer {
    const canvas = document.createElement('canvas')
    let video: MveVideo | null = null
    let fps = 15
    let context: AudioContext | null = null
    let buffer: AudioBuffer | null = null
    let gain: GainNode | null = null
    let volume = 1
    let startedAt = -1 // on the clock below; -1 = not started
    let stopped = false

    const clock = () => (context && buffer ? context.currentTime : performance.now() / 1000)
    const time = () => (startedAt < 0 ? 0 : Math.max(0, clock() - startedAt))

    const loaded = (async () => {
        const response = await fetch(url)
        if (!response.ok) {
            throw new Error(`HTTP ${response.status}`)
        }
        const bytes = new Uint8Array(await response.arrayBuffer())
        const info = mveInfo(bytes)
        fps = info.fps
        canvas.width = info.width
        canvas.height = info.height
        video = new MveVideo(bytes)
        const sound = mveSound(bytes)
        if (sound) {
            context = new AudioContext()
            buffer = context.createBuffer(sound.channels.length, sound.channels[0].length, sound.rate)
            sound.channels.forEach((samples, i) => {
                buffer!.copyToChannel(
                    Float32Array.from(samples, (s) => s / 32768),
                    i,
                )
            })
            if (stopped) {
                void context.close()
            }
        }
    })()
    loaded.catch(() => {
        if (!stopped) {
            onError()
        }
    })

    /** Draws the picture due now; false once the movie is over. */
    const draw = (): boolean => {
        const due = Math.floor(time() * fps) + 1
        let fresh = false
        while (video!.frame < due) {
            if (!video!.next()) {
                return false
            }
            fresh = true
        }
        if (fresh) {
            const { pixels, palette, width, height } = video!
            const ctx = canvas.getContext('2d')!
            const image = ctx.createImageData(width, height)
            for (let i = 0; i < pixels.length; i++) {
                for (let c = 0; c < 3; c++) {
                    const six = palette[pixels[i] * 3 + c] // a VGA palette: 0..63
                    image.data[i * 4 + c] = (six << 2) | (six >> 4)
                }
                image.data[i * 4 + 3] = 255
            }
            ctx.putImageData(image, 0, 0)
        }
        return true
    }
    const tick = () => {
        if (stopped) {
            return
        }
        let more: boolean
        try {
            more = draw()
        } catch {
            onError() // a damaged file
            return
        }
        if (more) {
            requestAnimationFrame(tick)
        } else {
            onEnd()
        }
    }

    return {
        element: canvas,
        get currentTime() {
            return time()
        },
        async play() {
            await loaded.catch(() => {}) // onError has the failure
            if (stopped || !video || startedAt >= 0) {
                return
            }
            if (context && buffer) {
                if (context.state !== 'running') {
                    // resume() stays pending until the page has had a click or key
                    await Promise.race([context.resume(), new Promise((r) => setTimeout(r, GESTURE_WAIT_MS))])
                    if (stopped || startedAt >= 0) {
                        return
                    }
                    if ((context.state as string) !== 'running') {
                        throw new Error('the browser waits for a click')
                    }
                }
                gain = context.createGain()
                gain.gain.value = volume
                gain.connect(context.destination)
                const source = context.createBufferSource()
                source.buffer = buffer
                source.connect(gain)
                source.start()
            }
            startedAt = clock()
            tick()
        },
        stop() {
            stopped = true
            if (context && context.state !== 'closed') {
                void context.close()
            }
        },
        setVolume(value) {
            volume = value
            if (gain) {
                gain.gain.value = value
            }
        },
    }
}
