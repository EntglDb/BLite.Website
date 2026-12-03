<script setup lang="ts">
import DocsLayout, { type NavGroup } from '../components/DocsLayout.vue'

const groups: NavGroup[] = [
  { offset: '0x01', label: 'Start', items: [
    { path: '/docs/getting-started', label: 'Getting started' },
    { path: '/docs/installation', label: 'Installation' },
  ] },
  { offset: '0x02', label: 'Data', items: [
    { path: '/docs/crud', label: 'CRUD operations' },
    { path: '/docs/transactions', label: 'Transactions and durability' },
    { path: '/docs/generators', label: 'Source generators' },
    { path: '/docs/converters', label: 'Custom ID converters' },
    { path: '/docs/dynamic-api', label: 'Schema-less API' },
  ] },
  { offset: '0x03', label: 'Queries', items: [
    { path: '/docs/querying', label: 'Querying with LINQ' },
    { path: '/docs/blql', label: 'BLQL' },
    { path: '/docs/full-text-search', label: 'Full-text search' },
    { path: '/docs/spatial', label: 'Spatial indexing' },
  ] },
  { offset: '0x04', label: 'Storage formats', items: [
    { path: '/docs/timeseries', label: 'Time series' },
    { path: '/docs/kv-store', label: 'Key-value store' },
  ] },
  { offset: '0x05', label: 'Operations', items: [
    { path: '/docs/cdc', label: 'Change data capture' },
    { path: '/docs/encryption', label: 'Encryption at rest' },
    { path: '/docs/audit-trail', label: 'Audit trail' },
    { path: '/docs/gdpr', label: 'GDPR' },
    { path: '/docs/multi-process', label: 'Multi-process access' },
  ] },
  { offset: '0x06', label: 'Internals', items: [
    { path: '/docs/architecture', label: 'Architecture' },
    { path: '/docs/benchmarks', label: 'Benchmarks' },
    { path: '/docs/wasm', label: 'Blazor WebAssembly' },
  ] },
]
</script>

<template>
  <DocsLayout title="Documentation" note="5.4.0" :groups="groups" />
</template>
