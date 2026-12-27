<script setup lang="ts">
import { ArrowUpRight, Download } from 'lucide-vue-next'

const MARKETPLACE = 'https://marketplace.visualstudio.com/items?itemName=EntglDb.blite'
const SOURCE = 'https://github.com/EntglDb/BLite/tree/main/tools/BLite.VSCode'

const features = [
  { title: 'Document grid', description: 'Filter, sort and page a collection, edit a value in place, and hide, move or expand columns.' },
  { title: 'Documents as JSON', description: 'Open a document as a file and save it with the usual shortcut. Values keep their BSON type: a decimal stays a decimal, a date stays a date.' },
  { title: 'Many at once, with undo', description: 'Change or delete every document that matches a filter, and take it back until you close VS Code.' },
  { title: 'Search', description: 'Full-text, vector and geospatial search from the same filter line, on the indexes of the collection.' },
  { title: 'Databases and indexes', description: 'Create, delete, back up and compact, with B-tree, unique, full-text, vector and geospatial indexes.' },
  { title: 'Import and export', description: 'Read JSON and NDJSON. Write a whole collection, or what matches a filter, to JSON, NDJSON or CSV.' },
  { title: 'C# classes', description: 'Generate the class for a collection from the documents it holds.' },
  { title: 'Encrypted databases', description: 'Opens with a passphrase or a master key, and remembers it in the system keychain only if you agree.' },
]

const filters = [
  { example: 'age > 30', finds: 'Numbers; also =, !=, >=, < and <=' },
  { example: 'name contains "ada"', finds: 'Text, ignoring case; also startsWith and endsWith' },
  { example: 'address.city = "Rome"', finds: 'A field inside another document' },
  { example: 'active = true and (age < 20 or age > 60)', finds: 'Combinations; also not' },
  { example: 'title search "wireless headphones"', finds: 'Full text, best matches first' },
  { example: 'position near (41.9, 12.5) within 10 km', finds: 'Places around a latitude and longitude' },
]
</script>

<template>
  <div class="vscode-page">
    <section class="vs-hero">
      <div class="container">
        <div class="hero-copy animate-fade-in">
          <p class="eyebrow">BLite for VS Code · preview</p>
          <h1 class="hero-title">Your BLite database, next to your code</h1>
          <p class="hero-subtitle">
            Browse, query and edit BLite files without leaving Visual Studio Code. Free, MIT licensed,
            and it needs only the .NET 10 runtime or later.
          </p>
          <div class="hero-actions">
            <a :href="MARKETPLACE" target="_blank" rel="noopener" class="btn btn-primary">
              <Download :size="16" :stroke-width="1.5" /> Install from the Marketplace
            </a>
            <a :href="SOURCE" target="_blank" rel="noopener" class="btn btn-secondary">
              Source <ArrowUpRight :size="16" :stroke-width="1.5" />
            </a>
          </div>
        </div>
        <picture>
          <source srcset="/vscode/document.png" media="(prefers-reduced-motion: reduce)" />
          <img
            src="/vscode/demo.gif"
            width="1200"
            height="767"
            class="shot"
            alt="Filtering a collection in VS Code, changing a value, undoing it and opening the document as JSON"
          />
        </picture>
      </div>
    </section>

    <section class="vs-section">
      <div class="container">
        <h2 class="section-title">What you can do</h2>
        <ul class="feature-rows">
          <li v-for="f in features" :key="f.title">
            <span class="f-title">{{ f.title }}</span>
            <span class="f-text">{{ f.description }}</span>
          </li>
        </ul>
      </div>
    </section>

    <section class="vs-section">
      <div class="container">
        <h2 class="section-title">Filter by typing a condition</h2>
        <p class="section-subtitle">
          Fields and operators are completed as you type. A filter that starts with <code>{</code> is read as
          <router-link to="/docs/blql">BLQL</router-link>.
        </p>
        <dl class="filters">
          <div v-for="f in filters" :key="f.example">
            <dt><code>{{ f.example }}</code></dt>
            <dd>{{ f.finds }}</dd>
          </div>
        </dl>
      </div>
    </section>

    <section class="vs-section">
      <div class="container">
        <h2 class="section-title">Start</h2>
        <p class="section-subtitle">Install it from the Extensions view, where it is called BLite, or from a terminal:</p>
        <pre class="install"><code>code --install-extension EntglDb.blite</code></pre>
        <p class="section-subtitle">
          Then right-click a <code>.db</code> or <code>.blite</code> file in the Explorer and choose
          <strong>Open with BLite</strong>.
        </p>
      </div>
    </section>

    <section class="vs-section">
      <div class="container">
        <h2 class="section-title">Next to your application</h2>
        <ul class="notes">
          <li>
            The extension opens the database only while it reads or writes, so your application can start at any time. While the
            application has the file for itself, the extension shows it as in use. To use both together, open the database with
            <router-link to="/docs/multi-process"><code>AllowMultiProcessAccess</code></router-link>.
          </li>
          <li><strong>Open Database Read-Only</strong> works on a temporary copy and never touches your files.</li>
          <li>
            In an application's collection, a field cannot be changed if it belongs to a compound index, or if its property has
            another name or a value converter. The extension says so and changes nothing.
          </li>
          <li>
            Undo does not cover imports, key-value entries, <strong>Delete Collection</strong> or
            <strong>Delete All Documents</strong>.
          </li>
        </ul>
        <p class="more">
          Prefer a separate app? See <router-link to="/studio">BLite Studio</router-link>. Found a problem?
          <a href="https://github.com/EntglDb/BLite/issues" target="_blank" rel="noopener">Open an issue</a>.
        </p>
      </div>
    </section>
  </div>
</template>

<style scoped>
.vs-hero {
  padding: 96px 0 80px;
  border-bottom: 1px solid var(--hairline);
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
  max-width: 38rem;
  margin-bottom: 32px;
}

.hero-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
}

.shot {
  display: block;
  width: 100%;
  height: auto;
  margin-top: 56px;
  border: 1px solid var(--hairline-strong);
  border-radius: 16px;
  box-shadow: 0 24px 48px rgba(0, 0, 0, 0.35);
}

.vs-section { padding: 96px 0 0; }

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

.vscode-page code {
  font-family: var(--font-mono);
  font-size: 0.9em;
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

.filters {
  margin-top: 32px;
  border-top: 1px solid var(--hairline);
}

.filters > div {
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  gap: 4px 48px;
  padding: 14px 0;
  border-bottom: 1px solid var(--hairline);
}

.filters code {
  color: var(--code-string);
  overflow-wrap: anywhere;
}

.filters dd {
  margin: 0;
  font-size: 14px;
  color: var(--text-secondary);
}

.install {
  margin: 20px 0;
  padding: 16px 20px;
  overflow-x: auto;
  background: var(--code-bg);
  border: 1px solid var(--hairline-strong);
  border-radius: 12px;
}

.notes {
  margin: 24px 0 0;
  padding-left: 20px;
  max-width: 48rem;
  color: var(--text-secondary);
}

.notes li { margin-bottom: 12px; }

.notes strong { color: var(--text-primary); font-weight: 500; }

.more {
  margin-top: 24px;
  font-size: 14px;
  color: var(--text-muted);
}

.section-subtitle a,
.notes a,
.more a {
  color: var(--text-primary);
  text-decoration: underline;
  text-decoration-color: var(--hairline-strong);
  text-underline-offset: 3px;
}

@media (max-width: 1024px) {
  .feature-rows { grid-template-columns: 1fr; }
}

@media (max-width: 768px) {
  .vs-hero { padding: 56px 0; }
  .hero-title { font-size: 36px; }
  .hero-subtitle { font-size: 16px; }
  .shot { margin-top: 40px; border-radius: 10px; }
  .vs-section { padding-top: 64px; }
  .feature-rows li,
  .filters > div { grid-template-columns: 1fr; gap: 4px; }
}
</style>
