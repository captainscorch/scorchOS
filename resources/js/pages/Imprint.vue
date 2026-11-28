<script setup lang="ts">
import ImprintDe from '@/components/legal/ImprintDe.vue';
import ImprintEn from '@/components/legal/ImprintEn.vue';
import LegalPage from '@/components/legal/LegalPage.vue';
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';

/**
 * The site notice German law asks for. Like the privacy policy it is written
 * out once per language (components/legal) and shown in the visitor's one.
 */
const { locale } = useI18n();

const isGerman = computed(() => locale.value === 'de');
</script>

<template>
    <LegalPage
        :title="isGerman ? 'Impressum' : 'Site notice'"
        :updated="isGerman ? 'Stand: November 2026' : 'As of November 2026'"
        :description="isGerman ? 'Impressum der Website von Daniel Schmier.' : 'Site notice of Daniel Schmier’s website.'"
    >
        <component :is="isGerman ? ImprintDe : ImprintEn" />
    </LegalPage>
</template>
