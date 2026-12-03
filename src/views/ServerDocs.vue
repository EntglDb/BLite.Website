<script setup lang="ts">
import DocsLayout, { type NavGroup } from '../components/DocsLayout.vue'

const groups: NavGroup[] = [
  { offset: '0x01', label: 'Server', items: [
    { path: '/server/overview', label: 'Overview' },
    { path: '/server/installation', label: 'Installation' },
    { path: '/server/protocol', label: 'Protocol and API' },
  ] },
  { offset: '0x02', label: 'Tools', items: [
    { path: '/server/studio', label: 'Web Studio' },
    { path: '/server/clients', label: 'Client SDKs' },
    { path: '/server/version-matrix', label: 'Version matrix' },
  ] },
]
</script>

<template>
  <DocsLayout title="BLite.Server" note="preview" :groups="groups" />
</template>
