/// <reference types="vite/client" />

interface FileSystemDirectoryHandle {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  values(): AsyncIterableIterator<any>
}
