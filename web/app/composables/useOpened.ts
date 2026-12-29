// What the list knows about an activity, so its page has a headline before COROS answers.
export function useOpened() {
  return useState<Activity | undefined>('opened-activity', () => undefined)
}

// The list with its filters, for the way back.
export function useListAddress() {
  return useState('list-address', () => '/activities')
}
