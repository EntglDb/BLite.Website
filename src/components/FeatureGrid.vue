<script setup lang="ts">
const groups = [
  {
    offset: '0x01',
    title: 'Storage',
    lead: 'One file, or one file per collection, with a write-ahead log.',
    items: [
      { name: 'ACID transactions', text: 'Write-ahead log with group commit. Two transactions that change the same page cannot both commit: the second one gets a conflict to retry.', to: '/docs/transactions' },
      { name: 'WAL sync modes', text: 'Normal keeps commit latency and never leaves documents pointing at freed pages; EveryCommit syncs each commit before it returns.', to: '/docs/transactions' },
      { name: 'Encryption at rest', text: 'AES-256-GCM per page, from a passphrase or a 32-byte master key from your key vault.', to: '/docs/encryption' },
      { name: 'Multi-process access', text: 'Several processes open the same database through a shared WAL index.', to: '/docs/multi-process' },
    ],
  },
  {
    offset: '0x02',
    title: 'Queries',
    lead: 'LINQ that plans against your indexes, and a query language for when there are no types.',
    items: [
      { name: 'LINQ over B-tree indexes', text: 'Where, OrderBy, Skip and Take run on secondary indexes, including nested properties like x => x.Address.City.', to: '/docs/querying' },
      { name: 'BLQL', text: 'A MongoDB-style filter language for schema-less collections and BLite Studio.', to: '/docs/blql' },
      { name: 'Full-text search', text: 'An inverted index on string properties, ranked with BM25, accent- and case-insensitive.', to: '/docs/full-text-search' },
      { name: 'Vector and spatial indexes', text: 'HNSW for similarity search over embeddings, R-tree for Near and Within on coordinates.', to: '/docs/spatial' },
    ],
  },
  {
    offset: '0x03',
    title: 'Data models',
    lead: 'Typed or schema-less, over the same engine.',
    items: [
      { name: 'Source-generated mappers', text: 'BSON serialization written at compile time from your classes, with Span-based reads and writes and no reflection.', to: '/docs/generators' },
      { name: 'Schema-less API', text: 'BLiteEngine and DynamicCollection read and write BsonDocument without compile-time types.', to: '/docs/dynamic-api' },
      { name: 'Time series', text: 'An append-only page format for time-ordered data, pruned by retention on insert.', to: '/docs/timeseries' },
      { name: 'Key-value store and cache', text: 'Byte values with TTL, batches and prefix scans in the same file; BLite.Caching implements IDistributedCache on it.', to: '/docs/kv-store' },
    ],
  },
  {
    offset: '0x04',
    title: 'Operations',
    lead: 'What you need once the data is real.',
    items: [
      { name: 'Change data capture', text: 'Watch() on any collection returns an IObservable of inserts, updates and deletes, with or without the document.', to: '/docs/cdc' },
      { name: 'Audit trail and metrics', text: 'An audit sink for every write, BLiteMetrics counters and OpenTelemetry spans.', to: '/docs/audit-trail' },
      { name: 'GDPR toolkit', text: '[PersonalData] tagging, subject export, retention policies and secure erase.', to: '/docs/gdpr' },
      { name: 'Runs where .NET runs', text: 'net10.0, net11.0 and netstandard2.1, so Unity, MAUI and older .NET too. BLite Studio browses the files on Windows, Linux and macOS.', to: '/docs/installation' },
    ],
  },
]
</script>

<template>
  <section class="features">
    <div class="container">
      <header class="features-head">
        <h2 class="section-title">What is in the package</h2>
        <p class="section-subtitle">
          Everything below ships in <code>BLite</code> on NuGet and runs in your process.
        </p>
      </header>

      <div v-for="g in groups" :key="g.offset" class="group">
        <div class="group-head">
          <span class="offset">{{ g.offset }}</span>
          <h3>{{ g.title }}</h3>
          <p>{{ g.lead }}</p>
        </div>
        <ul class="rows">
          <li v-for="item in g.items" :key="item.name">
            <router-link :to="item.to" class="row">
              <span class="row-name">{{ item.name }}</span>
              <span class="row-text">{{ item.text }}</span>
            </router-link>
          </li>
        </ul>
      </div>
    </div>
  </section>
</template>

<style scoped>
.features {
  padding: 96px 0 0;
}

.features-head {
  margin-bottom: 48px;
}

.section-title {
  font-size: 32px;
  line-height: 1.15;
  font-weight: 500;
  letter-spacing: -0.015em;
  margin-bottom: 8px;
}

.section-subtitle {
  font-size: 16px;
  color: var(--text-secondary);
}

.section-subtitle code {
  font-family: var(--font-mono);
  font-size: 14px;
  color: var(--text-primary);
}

.group {
  display: grid;
  grid-template-columns: minmax(0, 4fr) minmax(0, 8fr);
  gap: 48px;
  padding: 32px 0;
  border-top: 1px solid var(--hairline);
}

.group-head h3 {
  font-size: 20px;
  font-weight: 500;
  margin: 8px 0 8px;
}

.group-head p {
  font-size: 14px;
  color: var(--text-muted);
  max-width: 22rem;
}

.rows {
  list-style: none;
}

.row {
  display: grid;
  grid-template-columns: minmax(0, 2fr) minmax(0, 3fr);
  gap: 24px;
  padding: 12px 12px;
  margin: 0 -12px;
  border-radius: 8px;
  transition: background-color 150ms var(--ease);
}

.row:hover {
  background: var(--bg-card);
}

.row-name {
  font-size: 15px;
  font-weight: 500;
  color: var(--text-primary);
}

.row-text {
  font-size: 14px;
  line-height: 1.55;
  color: var(--text-secondary);
}

@media (max-width: 900px) {
  .group { grid-template-columns: 1fr; gap: 16px; }
  .row { grid-template-columns: 1fr; gap: 4px; }
}

@media (max-width: 768px) {
  .features { padding-top: 64px; }
  .section-title { font-size: 26px; }
}
</style>
