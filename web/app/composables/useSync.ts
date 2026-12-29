export interface SyncStatus {
  import_started: boolean
  import_done: boolean
  running: boolean
  stale: boolean
  last_success_at: string | null
  last_error: string | null
  activities: number
  auto_routes: boolean
  // Those still at COROS.
  missing_routes: number
}

export function useSync() {
  const sync = useState<SyncStatus | undefined>('sync', () => undefined)
  const watching = useState('sync-watching', () => false)

  async function loadSync() {
    sync.value = await callApi<SyncStatus>('GET', '/api/v1/sync')
  }

  // The server syncs in the background, so ask until it has finished. It holds each answer for two seconds,
  // because a server that sleeps between requests works only while one is open.
  async function watchSync() {
    if (watching.value) {
      return
    }
    watching.value = true
    try {
      await loadSync()
      while (sync.value !== undefined && sync.value.running) {
        sync.value = await callApi<SyncStatus>('GET', '/api/v1/sync?wait=true')
      }
    } finally {
      watching.value = false
    }
  }

  async function startSync() {
    await callApi('POST', '/api/v1/sync')
    await watchSync()
  }

  return { sync, loadSync, watchSync, startSync }
}
