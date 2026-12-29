<script setup lang="ts">
const SEXES = [
  { label: 'Male', value: 'male' },
  { label: 'Female', value: 'female' }
]
const OLDEST = 1900
const thisYear = new Date().getFullYear()

const emit = defineEmits<{
  choose: [sex: Profile['sex']]
}>()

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

watch(sex, chosen => emit('choose', chosen === undefined ? null : chosen))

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
  <form
    class="space-y-3"
    @submit.prevent="submit"
  >
    <div class="flex flex-wrap items-end gap-x-6 gap-y-4">
      <UFormField label="Year of birth">
        <UInputNumber
          v-model="birthYear"
          :min="OLDEST"
          :max="thisYear"
          :format-options="{ useGrouping: false }"
          :increment="false"
          :decrement="false"
          placeholder="1998"
          class="w-24"
        />
      </UFormField>
      <URadioGroup
        v-model="sex"
        legend="Sex"
        :items="SEXES"
        orientation="horizontal"
        variant="table"
        indicator="hidden"
        :ui="{ legend: 'mb-1 text-sm', item: 'px-3 py-1.5 text-sm' }"
      />
      <div class="flex gap-2">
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
          variant="ghost"
          :disabled="saving"
          @click="save({ birth_year: null, sex: null }, 'Deleted')"
        >
          Delete
        </UButton>
      </div>
    </div>
    <p
      v-if="age !== null"
      class="text-sm text-muted"
    >
      {{ age < 20 || age > 79 ? 'The VO2 max ratings exist only for ages 20 to 79.' : `Rated as age ${age}.` }}
    </p>
  </form>
</template>
