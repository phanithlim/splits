<script setup lang="ts">
const SEXES = [
  { name: 'Male', value: 'male' },
  { name: 'Female', value: 'female' }
] as const
const OLDEST = 1900
const thisYear = new Date().getFullYear()

const { profile, loadProfile, saveProfile } = useProfile()
const toast = useToast()
const birthYear = ref<number | null>(null)
const sex = ref<'male' | 'female'>()
const saving = ref(false)

const isKnownYear = computed(() => {
  return birthYear.value !== null && birthYear.value >= OLDEST && birthYear.value <= thisYear
})
const age = computed(() => isKnownYear.value ? thisYear - Number(birthYear.value) : null)
const isSaved = computed(() => profile.value !== undefined && profile.value.birth_year !== null)
const isUnchanged = computed(() => {
  return profile.value !== undefined && profile.value.birth_year === birthYear.value && profile.value.sex === sex.value
})

function fillForm() {
  if (profile.value !== undefined) {
    birthYear.value = profile.value.birth_year
    sex.value = profile.value.sex === null ? undefined : profile.value.sex
  }
}

async function save(next: Profile, title: string) {
  saving.value = true
  try {
    await saveProfile(next)
    fillForm()
    toast.add({ title, color: 'success' })
  } catch (error) {
    toast.add({ title: 'Could not save', description: errorMessage(error), color: 'error' })
  } finally {
    saving.value = false
  }
}

async function submit() {
  if (sex.value !== undefined) {
    await save({ birth_year: birthYear.value, sex: sex.value }, 'Saved')
  }
}

onMounted(async () => {
  try {
    await loadProfile()
    fillForm()
  } catch (error) {
    toast.add({ title: 'Could not read your profile', description: errorMessage(error), color: 'error' })
  }
})
</script>

<template>
  <form @submit.prevent="submit">
    <SettingsRow
      icon="i-lucide-cake"
      title="Year of birth"
    >
      <template #about>
        <p>Rates your VO2 max. It never leaves Splits.</p>
      </template>
      <div class="flex flex-wrap items-center gap-4">
        <UInputNumber
          v-model="birthYear"
          :min="OLDEST"
          :max="thisYear"
          :format-options="{ useGrouping: false }"
          :increment="false"
          :decrement="false"
          placeholder="1998"
          aria-label="Year of birth"
          size="lg"
          class="w-28"
        />
        <p
          v-if="age !== null"
          class="text-muted"
        >
          {{ age < 20 || age > 79 ? 'The VO2 max ratings exist only for ages 20 to 79.' : `Rated as age ${age}.` }}
        </p>
      </div>
    </SettingsRow>

    <SettingsRow
      icon="i-lucide-person-standing"
      title="Sex"
    >
      <template #about>
        <p>Rates your VO2 max, and chooses the body that shows your trained muscles.</p>
      </template>
      <div
        role="group"
        aria-label="Sex"
        class="grid max-w-md grid-cols-2 gap-3"
      >
        <PictureChoice
          v-for="entry in SEXES"
          :key="entry.value"
          :name="entry.name"
          :is-chosen="sex === entry.value"
          @choose="sex = entry.value"
        >
          <BodyShape
            :sex="entry.value"
            class="h-52 w-full short:h-40 tall:h-72"
            :class="sex === entry.value ? 'text-primary' : 'text-(--ui-bg-accented)'"
          />
        </PictureChoice>
      </div>
      <div class="mt-5 flex gap-2">
        <UButton
          type="submit"
          :loading="saving"
          :disabled="!isKnownYear || sex === undefined || isUnchanged"
        >
          Save
        </UButton>
        <UButton
          v-if="isSaved"
          color="neutral"
          variant="soft"
          :disabled="saving"
          @click="save({ birth_year: null, sex: null }, 'Deleted')"
        >
          Delete
        </UButton>
      </div>
    </SettingsRow>
  </form>
</template>
