<script setup lang="ts">
import { ArrowUpRight, Download } from 'lucide-vue-next'

const VERSION = '5.5.0'
const BASE = `https://github.com/EntglDb/BLite/releases/download/studio-v${VERSION}`

const downloads = [
  {
    platform: 'Windows',
    note: 'x64',
    primary: { label: 'Installer (.msi)', url: `${BASE}/BLite.Studio-${VERSION}-win-x64.msi` },
    other: { label: 'Portable (.zip)', url: `${BASE}/BLite.Studio-${VERSION}-win-x64-portable.zip` },
  },
  {
    platform: 'Linux',
    note: 'x64',
    primary: { label: 'Debian package (.deb)', url: `${BASE}/blite-studio_${VERSION}_amd64.deb` },
    other: { label: 'Archive (.tar.gz)', url: `${BASE}/BLite.Studio-${VERSION}-linux-x64.tar.gz` },
  },
  {
    platform: 'macOS',
    note: 'arm64 · x64',
    primary: { label: 'Apple silicon (.dmg)', url: `${BASE}/BLite.Studio-${VERSION}-osx-arm64.dmg` },
    other: { label: 'Intel (.dmg)', url: `${BASE}/BLite.Studio-${VERSION}-osx-x64.dmg` },
  },
]

const features = [
  { title: 'Browse collections', description: 'Databases, collections and documents in one tree, typed and schema-less alike.' },
  { title: 'BLQL editor', description: 'Filter, sort and project with the same BLQL the .NET API accepts, and read the results as documents.' },
  { title: 'Insert and edit', description: 'Add documents and change existing ones in a BSON editor.' },
  { title: 'Recent databases', description: 'Reopen the files you used last, with the access settings you chose.' },
  { title: 'Read-only mode', description: 'Open a production file without any chance of writing to it.' },
  { title: 'Encrypted databases', description: 'Studio recognises AES-256-GCM files and asks for the passphrase on open; it never stores it.' },
  { title: 'GDPR inspector', description: 'The Art. 30 report, personal-data fields per collection, retention policies and subject export.' },
  { title: 'Audit metrics', description: 'Insert, query and commit counters and average latencies from BLiteMetrics.' },
]

const tree = [
  { name: 'orders', count: '12,408', active: true },
  { name: 'customers', count: '1,932' },
  { name: 'invoices', count: '9,115' },
  { name: 'sessions', count: '486' },
]

const rows = [
  { id: '6750a1c2…', customer: 'Ada Byrne', total: '128.40', status: 'paid' },
  { id: '6750a0f7…', customer: 'Ada Byrne', total: '42.50', status: 'paid' },
  { id: '674f9e31…', customer: 'Ada Byrne', total: '310.00', status: 'refunded' },
]
</script>

<template>
  <div class="studio-page">
    <section class="studio-hero">
      <div class="container hero-grid">
        <div class="hero-copy animate-fade-in">
          <p class="eyebrow">BLite Studio {{ VERSION }}</p>
          <h1 class="hero-title">Open a BLite file and look inside</h1>
          <p class="hero-subtitle">
            A desktop app for Windows, Linux and macOS. Browse collections, run BLQL and edit
            documents without writing code. Built on Avalonia, self-contained, no runtime to install.
          </p>
          <div class="hero-actions">
            <a href="#download" class="btn btn-primary"><Download :size="16" :stroke-width="1.5" /> Download</a>
            <a href="https://github.com/EntglDb/BLite/tree/main/tools/BLite.Studio" target="_blank" rel="noopener" class="btn btn-secondary">
              Source <ArrowUpRight :size="16" :stroke-width="1.5" />
            </a>
          </div>
        </div>

        <div class="app-window animate-fade-in" style="animation-delay: 80ms" aria-hidden="true">
          <div class="app-bar">
            <span class="file">shop.blite</span>
            <span class="offset">read-only · 16 KB pages</span>
          </div>
          <div class="app-body">
            <aside class="app-tree">
              <div class="tree-label">Collections</div>
              <div v-for="c in tree" :key="c.name" class="tree-row" :class="{ active: c.active }">
                <span>{{ c.name }}</span>
                <span class="offset">{{ c.count }}</span>
              </div>
            </aside>
            <div class="app-main">
              <div class="query">
                <span class="offset">BLQL</span>
                <code>{ "Customer": "Ada Byrne" }</code>
              </div>
              <table class="grid">
                <thead>
                  <tr><th>_id</th><th>Customer</th><th class="r">Total</th><th>Status</th></tr>
                </thead>
                <tbody>
                  <tr v-for="r in rows" :key="r.id">
                    <td class="offset">{{ r.id }}</td>
                    <td>{{ r.customer }}</td>
                    <td class="r num">{{ r.total }}</td>
                    <td><span class="status" :class="r.status">{{ r.status }}</span></td>
                  </tr>
                </tbody>
              </table>
              <div class="grid-foot offset">3 documents · served by idx_Customer</div>
            </div>
          </div>
        </div>
      </div>
    </section>

    <section class="studio-features">
      <div class="container">
        <h2 class="section-title">What you can do in Studio</h2>
        <ul class="feature-rows">
          <li v-for="f in features" :key="f.title">
            <span class="f-title">{{ f.title }}</span>
            <span class="f-text">{{ f.description }}</span>
          </li>
        </ul>
      </div>
    </section>

    <section id="download" class="studio-download">
      <div class="container">
        <h2 class="section-title">Download</h2>
        <p class="section-subtitle">Version {{ VERSION }}, MIT licensed. Every build is self-contained.</p>
        <div class="download-grid">
          <div v-for="d in downloads" :key="d.platform" class="download-card">
            <div class="download-head">
              <span class="platform">{{ d.platform }}</span>
              <span class="offset">{{ d.note }}</span>
            </div>
            <a :href="d.primary.url" class="btn btn-secondary dl-primary">
              <Download :size="16" :stroke-width="1.5" /> {{ d.primary.label }}
            </a>
            <a :href="d.other.url" class="dl-other">{{ d.other.label }}</a>
          </div>
        </div>
        <p class="release-note">
          Release notes for every version are on
          <a href="https://github.com/EntglDb/BLite/releases" target="_blank" rel="noopener">GitHub Releases</a>.
          Studio queries with <router-link to="/docs/blql">BLQL</router-link>.
          To work on a database in your editor, use the <router-link to="/vscode">VS Code extension</router-link>.
        </p>
      </div>
    </section>
  </div>
</template>

<style scoped>
.studio-hero {
  padding: 96px 0 80px;
  border-bottom: 1px solid var(--hairline);
}

.hero-grid {
  display: grid;
  grid-template-columns: minmax(0, 5fr) minmax(0, 7fr);
  gap: 56px;
  align-items: center;
}

.eyebrow {
  font-family: var(--font-mono);
  font-size: 13px;
  color: var(--blite-red-ink);
  margin-bottom: 20px;
}

.hero-title {
  font-size: 48px;
  line-height: 1.06;
  font-weight: 500;
  letter-spacing: -0.025em;
  margin-bottom: 20px;
}

.hero-subtitle {
  font-size: 18px;
  line-height: 1.6;
  color: var(--text-secondary);
  max-width: 34rem;
  margin-bottom: 32px;
}

.hero-actions {
  display: flex;
  gap: 12px;
}

/* ── Studio window ───────────────────────────────────── */
.app-window {
  background: var(--bg-deep);
  border: 1px solid var(--hairline-strong);
  border-radius: 16px;
  overflow: hidden;
  box-shadow: 0 24px 48px rgba(0, 0, 0, 0.35);
}

.app-bar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  height: 40px;
  padding: 0 16px;
  border-bottom: 1px solid var(--hairline);
}

.file {
  font-family: var(--font-mono);
  font-size: 12px;
  color: var(--text-secondary);
}

.app-body {
  display: grid;
  grid-template-columns: 184px 1fr;
  min-height: 300px;
}

.app-tree {
  border-right: 1px solid var(--hairline);
  padding: 12px 8px;
}

.tree-label {
  font-size: 12px;
  color: var(--text-muted);
  padding: 0 8px 8px;
}

.tree-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  height: 32px;
  padding: 0 8px;
  border-radius: 6px;
  font-size: 13px;
  color: var(--text-secondary);
}

.tree-row.active {
  background: var(--bg-raised);
  color: var(--text-primary);
  box-shadow: inset 2px 0 0 var(--blite-red-ink);
}

.app-main {
  background: var(--bg-card);
  padding: 16px;
}

.query {
  display: flex;
  gap: 12px;
  align-items: center;
  height: 36px;
  padding: 0 12px;
  background: var(--bg-deep);
  border: 1px solid var(--hairline);
  border-radius: 8px;
  margin-bottom: 12px;
  overflow: hidden;
}

.query code {
  font-family: var(--font-mono);
  font-size: 12.5px;
  color: var(--code-string);
  white-space: nowrap;
}

.grid {
  width: 100%;
  border-collapse: collapse;
  font-size: 13px;
}

.grid th {
  text-align: left;
  font-weight: 500;
  color: var(--text-muted);
  padding: 8px;
  border-bottom: 1px solid var(--hairline-strong);
}

.grid td {
  padding: 8px;
  border-bottom: 1px solid var(--hairline);
  color: var(--text-primary);
}

.r { text-align: right; }
.num { font-variant-numeric: tabular-nums; font-family: var(--font-mono); font-size: 12.5px; }

.status {
  font-family: var(--font-mono);
  font-size: 12px;
  color: var(--positive);
}

.status.refunded { color: var(--text-muted); }

.grid-foot {
  padding-top: 12px;
}

/* ── Features ────────────────────────────────────────── */
.studio-features,
.studio-download {
  padding: 96px 0 0;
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

.feature-rows {
  list-style: none;
  margin-top: 32px;
  border-top: 1px solid var(--hairline);
  display: grid;
  grid-template-columns: 1fr 1fr;
  column-gap: 48px;
}

.feature-rows li {
  display: grid;
  grid-template-columns: minmax(0, 2fr) minmax(0, 3fr);
  gap: 16px;
  padding: 16px 0;
  border-bottom: 1px solid var(--hairline);
}

.f-title {
  font-size: 15px;
  font-weight: 500;
}

.f-text {
  font-size: 14px;
  line-height: 1.55;
  color: var(--text-secondary);
}

/* ── Download ────────────────────────────────────────── */
.download-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 16px;
  margin-top: 32px;
}

.download-card {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 20px;
  background: var(--bg-card);
  border: 1px solid var(--hairline);
  border-radius: 12px;
}

.download-head {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
}

.platform {
  font-size: 17px;
  font-weight: 500;
}

.dl-primary {
  justify-content: flex-start;
}

.dl-other {
  font-size: 14px;
  color: var(--text-secondary);
}

.dl-other:hover { color: var(--text-primary); }

.release-note {
  margin-top: 24px;
  font-size: 14px;
  color: var(--text-muted);
}

.release-note a {
  color: var(--text-secondary);
  text-decoration: underline;
  text-decoration-color: var(--hairline-strong);
  text-underline-offset: 3px;
}

@media (max-width: 1024px) {
  .hero-grid { grid-template-columns: 1fr; gap: 48px; }
  .feature-rows { grid-template-columns: 1fr; }
  .download-grid { grid-template-columns: 1fr; }
}

@media (max-width: 768px) {
  .studio-hero { padding: 56px 0; }
  .hero-title { font-size: 36px; }
  .hero-subtitle { font-size: 16px; }
  .app-body { grid-template-columns: 1fr; }
  .app-tree { display: none; }
  .grid th:last-child, .grid td:last-child { display: none; }
  .feature-rows li { grid-template-columns: 1fr; gap: 4px; }
  .studio-features, .studio-download { padding-top: 64px; }
}
</style>
