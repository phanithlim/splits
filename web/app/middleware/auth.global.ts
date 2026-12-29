// The connection answers only when signed in, so it is also the login check.
export default defineNuxtRouteMiddleware(async (to) => {
  if (to.path === '/login') {
    return
  }
  const { connection, loadConnection } = useConnection()
  if (connection.value !== undefined) {
    return
  }
  try {
    await loadConnection()
  } catch (error) {
    if (isNotSignedIn(error)) {
      return navigateTo('/login')
    }
    return abortNavigation({ statusCode: 503, message: errorMessage(error) })
  }
})
