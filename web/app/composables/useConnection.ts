export interface Connection {
  state: 'disconnected' | 'connected' | 'reconnect_needed'
  connected_at: string | null
  server: string
}

export function useConnection() {
  const connection = useState<Connection | undefined>('connection', () => undefined)

  async function loadConnection() {
    connection.value = await callApi<Connection>('GET', '/api/v1/connection')
  }

  return { connection, loadConnection }
}
