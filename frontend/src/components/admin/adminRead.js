// React StrictMode cleans up its trial effect synchronously. Skip its HTTP request
// without sharing data across screens, retries or authenticated sessions.
export async function adminRead(signal, read) {
  await Promise.resolve();
  signal.throwIfAborted();
  return read();
}
