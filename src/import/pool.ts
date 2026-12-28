// Browser import: helper workers that convert pictures and sounds next to the import worker, so that
// a player's cores share the work. DH2 addition, no CE counterpart.

import { Converted, Converter, ConvertTask, inlineConverter } from './convert.js'

const MOST_WORKERS = 8

interface Job {
    task: ConvertTask
    done(result: Converted): void
    failed(error: Error): void
}

export class ConvertPool implements Converter {
    readonly lanes: number
    private idle: Worker[] = []
    private all: Worker[] = []
    private running = new Map<Worker, Job>()
    private waiting: Job[] = []

    constructor(workers: number) {
        this.lanes = workers
        for (let i = 0; i < workers; i++) {
            const w = new Worker(new URL('./convertWorker.js', import.meta.url), { type: 'module' })
            w.onmessage = (e: MessageEvent<Converted>) => {
                this.free(w).done(e.data)
                this.next()
            }
            w.onerror = (e) => {
                // a task's own error comes back as a result: this worker could not start, or it died
                const error = new Error(`a conversion worker failed: ${e.message || 'unknown error'}`)
                for (const job of [...this.running.values(), ...this.waiting]) {
                    job.failed(error)
                }
                this.running.clear()
                this.waiting = []
            }
            this.all.push(w)
            this.idle.push(w)
        }
    }

    run(task: ConvertTask): Promise<Converted> {
        return new Promise((done, failed) => {
            this.waiting.push({ task, done, failed })
            this.next()
        })
    }

    close(): void {
        this.all.forEach((w) => w.terminate())
    }

    private free(w: Worker): Job {
        const job = this.running.get(w)!
        this.running.delete(w)
        this.idle.push(w)
        return job
    }

    private next(): void {
        while (this.idle.length && this.waiting.length) {
            const w = this.idle.pop()!
            const job = this.waiting.shift()!
            this.running.set(w, job)
            w.postMessage(job.task)
        }
    }
}

/** Half of the computer's cores, at most MOST_WORKERS; on this thread where a worker cannot start
 *  workers (older Safari) or there are not two to spare. */
export function makeConverter(): Converter & { close?(): void } {
    const workers = Math.min(MOST_WORKERS, Math.floor((navigator.hardwareConcurrency || 2) / 2))
    if (workers < 2 || typeof Worker === 'undefined') {
        return inlineConverter
    }
    return new ConvertPool(workers)
}
