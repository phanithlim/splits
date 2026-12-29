// Kept while the app is open, so a look at another page loses nothing.
export function useStudioChoices(card: StudioCard): Ref<StudioChoices> {
  const route = useRoute()
  return useState(`studio ${route.fullPath}`, () => {
    const designs = designsFor(card)
    const [first = 'split'] = designs
    const wanted = designs.find(design => design === route.query.design)
    return firstChoices(card, wanted === undefined ? first : wanted)
  })
}
