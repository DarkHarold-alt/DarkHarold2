// Browser import: a helper worker of pool.ts. One task in, its result out.

import { convert, ConvertTask } from './convert.js'

const port = self as unknown as Worker

self.onmessage = async (event: MessageEvent<ConvertTask>) => {
    const result = await convert(event.data)
    const buffers = [result.data?.buffer, result.sheet?.pixels.buffer].filter((b) => b instanceof ArrayBuffer)
    port.postMessage(result, buffers)
}
