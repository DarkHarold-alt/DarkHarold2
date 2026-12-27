// A stand-in for the browser page, for tests of the scenes that run on DOM, sound and timers
// (movies, end slides). Import it before the game modules: they read `window` while they load.
//
// The clock is virtual: every setTimeout / setInterval / requestAnimationFrame of the game waits
// for page.run(ms), so a scene of minutes takes no time and always runs in the same order.

import { setMaxListeners } from 'node:events'

const settle = globalThis.setImmediate // a real one: all pending promises have run after it

let now = 0
let nextId = 1
const timers = new Map()
const addTimer = (fn, ms, every) => {
    const id = nextId++
    timers.set(id, { at: now + Math.max(1, Number(ms) || 0), fn, every })
    return id
}

class FakeElement extends EventTarget {
    constructor(tag) {
        super()
        this.tagName = tag
        this.id = ''
        this.style = {}
        this.children = []
        this.parentNode = null
        this.textContent = ''
    }
    appendChild(child) {
        child.remove()
        child.parentNode = this
        this.children.push(child)
        return child
    }
    append(...children) {
        children.forEach((c) => this.appendChild(c))
    }
    remove() {
        const siblings = this.parentNode?.children
        if (siblings) {
            siblings.splice(siblings.indexOf(this), 1)
            this.parentNode = null
        }
    }
    setAttribute(name, value) {
        this[name] = value
    }
    removeAttribute(name) {
        delete this[name]
    }
    getContext() {
        return { fillRect() {}, drawImage() {} }
    }
    find(test) {
        for (const c of this.children) {
            const hit = test(c) ? c : c.find(test)
            if (hit) {
                return hit
            }
        }
        return null
    }
}

// <audio> / <video>: plays for its length on the virtual clock, then sends 'ended'
class FakeMedia extends FakeElement {
    constructor(tag, src = '') {
        super(tag)
        this.src = src
        this.paused = true
        this.currentTime = 0
        this.name = null
        // as in a browser, play() before that waits for the file
        this.loaded = new Promise((resolve) => {
            addTimer(() => {
                this.name = /([^/]+)\.(?:mp3|webm|wav)/.exec(this.src)?.[1] ?? ''
                this.duration = page.lengths[this.name]
                resolve()
                // undefined: no such file
                this.dispatchEvent(new Event(this.duration === undefined ? 'error' : 'loadedmetadata'))
            }, 1)
        })
    }
    async play() {
        await this.loaded
        if (this.duration === undefined || page.refusePlay) {
            throw new Error('NotAllowedError')
        }
        this.paused = false
        page.log.push({ at: now, what: `play ${this.name}` })
        this.ending = addTimer(() => {
            this.paused = true
            page.log.push({ at: now, what: `end ${this.name}` })
            this.dispatchEvent(new Event('ended'))
        }, this.duration * 1000)
    }
    pause() {
        this.paused = true
        timers.delete(this.ending)
    }
    load() {}
}

const document = new FakeElement('#document')
document.body = document.appendChild(new FakeElement('body'))
document.createElement = (tag) => (tag === 'video' || tag === 'audio' ? new FakeMedia(tag) : new FakeElement(tag))
document.getElementById = (id) => document.find((e) => e.id === id)
setMaxListeners(0, document)
// what waits for a key, so that reset() can drop a scene that a test left half way
const listeners = []
document.addEventListener = (...args) => {
    listeners.push(args)
    EventTarget.prototype.addEventListener.apply(document, args)
}
document.querySelector = () => null
document.querySelectorAll = () => []

export const page = {
    /** What played, with the virtual time (ms): `play nar_10`, `end nar_10`, `reload`. */
    log: [],
    /** Seconds of each sound and movie that exists; any other is a missing file. */
    lengths: {},
    /** Text of each file the game can read; any other is a 404. */
    files: {},
    refusePlay: false,
    now: () => now,
    byId: (id) => document.getElementById(id),
    body: document.body,
    key: (key) => document.dispatchEvent(Object.assign(new Event('keydown', { cancelable: true }), { key })),
    /** Lets `ms` of the page's time pass. */
    async run(ms) {
        const until = now + ms
        for (;;) {
            await new Promise((r) => settle(r))
            let next = null
            for (const [id, t] of timers) {
                if (t.at <= until && (!next || t.at < next.t.at)) {
                    next = { id, t }
                }
            }
            if (!next) {
                break
            }
            now = next.t.at
            if (next.t.every) {
                next.t.at = now + next.t.every
            } else {
                timers.delete(next.id)
            }
            next.t.fn(now)
        }
        now = until
    },
    /** An empty page again: no elements, timers or key handlers. */
    reset() {
        timers.clear()
        listeners.splice(0).forEach((args) => document.removeEventListener(...args))
        document.body.children.length = 0
        Object.assign(page, { log: [], lengths: {}, files: {}, refusePlay: false })
    },
}

const status = (path) => (path in page.files ? 200 : 404)
const pathOf = (url) => String(url).split('?')[0]

const globals = {
    window: globalThis,
    document,
    location: {
        hash: '',
        search: '',
        pathname: '/play.html',
        reload: () => page.log.push({ at: now, what: 'reload' }),
    },
    localStorage: { getItem: () => null, setItem() {}, removeItem() {} },
    sessionStorage: { getItem: () => null, setItem() {}, removeItem() {} },
    addEventListener() {},
    removeEventListener() {},
    setTimeout: (fn, ms) => addTimer(fn, ms),
    setInterval: (fn, ms) => addTimer(fn, ms, Math.max(1, ms)),
    clearTimeout: (id) => timers.delete(id),
    clearInterval: (id) => timers.delete(id),
    requestAnimationFrame: (fn) => addTimer(fn, 16),
    cancelAnimationFrame: (id) => timers.delete(id),
    Audio: class extends FakeMedia {
        constructor(src) {
            super('audio', src)
        }
    },
    Image: class extends FakeElement {
        constructor() {
            super('img')
            addTimer(() => this.onload?.(), 1)
        }
    },
    fetch: async (url) => ({
        status: status(pathOf(url)),
        arrayBuffer: async () => new TextEncoder().encode(page.files[pathOf(url)] ?? '').buffer,
    }),
    XMLHttpRequest: class {
        open(_method, url) {
            this.path = pathOf(url)
        }
        send() {
            this.status = status(this.path)
            this.responseText = page.files[this.path] ?? ''
        }
    },
}
for (const [name, value] of Object.entries(globals)) {
    Object.defineProperty(globalThis, name, { value, writable: true, configurable: true })
}
