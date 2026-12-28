export class PayloadTooLargeError extends Error {
  constructor(maxBytes: number) {
    super(`Payload too large (max ${Math.round(maxBytes / (1024 * 1024))} MB)`);
    this.name = "PayloadTooLargeError";
  }
}

/**
 * Streams a Request body chunk-by-chunk and aborts immediately once
 * cumulative bytes exceed maxBytes, without buffering oversized payloads.
 */
export async function readRequestTextWithLimit(
  req: Request,
  maxBytes: number
): Promise<string> {
  const contentLengthHeader = req.headers.get("content-length");
  if (contentLengthHeader !== null) {
    const declared = Number(contentLengthHeader);
    if (Number.isFinite(declared) && declared > maxBytes) {
      throw new PayloadTooLargeError(maxBytes);
    }
  }

  if (!req.body) {
    return "";
  }

  const reader = req.body.getReader();
  const chunks: Uint8Array[] = [];
  let totalBytes = 0;

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (!value) continue;

      totalBytes += value.byteLength;
      if (totalBytes > maxBytes) {
        await reader.cancel().catch(() => {});
        throw new PayloadTooLargeError(maxBytes);
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }

  return Buffer.concat(chunks, totalBytes).toString("utf8");
}
