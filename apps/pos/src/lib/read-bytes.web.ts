// Browser: uri foto berupa blob:/data:, cukup lewat fetch.
export async function readBytes(uri: string): Promise<ArrayBuffer> {
  return (await fetch(uri)).arrayBuffer();
}
