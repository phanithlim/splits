export function useProfile() {
  const profile = useState<Profile | undefined>('profile')

  async function loadProfile() {
    profile.value = await callApi<Profile>('GET', '/api/v1/profile')
  }

  async function saveProfile(next: Profile) {
    profile.value = await callApi<Profile>('POST', '/api/v1/profile', next)
  }

  return { profile, loadProfile, saveProfile }
}
