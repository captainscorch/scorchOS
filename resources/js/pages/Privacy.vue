<script setup lang="ts">
import LegalPage from '@/components/legal/LegalPage.vue';
import PrivacyDe from '@/components/legal/PrivacyDe.vue';
import PrivacyEn from '@/components/legal/PrivacyEn.vue';
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';

/**
 * The privacy policy: what the site records, what it keeps in the visitor's
 * browser and who else is involved. Written out once per language
 * (components/legal) and shown in the visitor's one. What it says about
 * browser storage comes from one list, components/legal/StorageList.vue.
 */
const { locale } = useI18n();

const isGerman = computed(() => locale.value === 'de');
</script>

<template>
    <LegalPage
        :title="isGerman ? 'Datenschutz' : 'Privacy'"
        :updated="isGerman ? 'Stand: November 2026' : 'As of November 2026'"
        :description="isGerman ? 'Datenschutzerklärung der Website von Daniel Schmier.' : 'Privacy policy of Daniel Schmier’s website.'"
    >
        <component :is="isGerman ? PrivacyDe : PrivacyEn" />
    </LegalPage>
</template>
