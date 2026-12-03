<script setup lang="ts">
import { ArrowUpRight } from 'lucide-vue-next'

const VERSION = '5.4.0'

const results = [
  { id: '6750a1c2e4b0f3', customer: 'Ada', total: '128.40', placed: '2026-11-28' },
  { id: '6750a0f7e4b0e9', customer: 'Ada', total: '42.50', placed: '2026-11-12' },
]
</script>

<template>
  <section class="hero">
    <div class="container hero-grid">
      <div class="hero-copy animate-fade-in">
        <p class="eyebrow">Sky is Blite, no clouds today</p>
        <h1 class="hero-title">The document database that runs inside your .NET process</h1>
        <p class="hero-subtitle">
          ACID transactions, LINQ over B-tree indexes and compile-time BSON mappers in one
          NuGet package. No server to run, no cloud to call.
        </p>
        <div class="hero-actions">
          <router-link to="/docs/getting-started" class="btn btn-primary">Get started</router-link>
          <a href="https://github.com/EntglDb/BLite" target="_blank" rel="noopener" class="btn btn-secondary">
            GitHub <ArrowUpRight :size="16" :stroke-width="1.5" />
          </a>
        </div>
        <p class="release">
          <router-link to="/docs/transactions">{{ VERSION }}</router-link>
          <span>write-write conflict detection, WAL sync modes, order-preserving dynamic index keys</span>
        </p>
      </div>

      <div class="window animate-fade-in" style="animation-delay: 80ms" aria-label="Example: querying orders with BLite">
        <div class="window-bar">
          <span class="file">Program.cs</span>
          <span class="offset">net10.0 · BLite {{ VERSION }}</span>
        </div>
        <pre class="code"><code><span class="c-muted">$ dotnet add package BLite</span>

<span class="k">public partial class</span> <span class="t">ShopDb</span> : <span class="t">DocumentDbContext</span>
{
    <span class="k">public</span> <span class="t">DocumentCollection</span>&lt;<span class="t">ObjectId</span>, <span class="t">Order</span>&gt; Orders { <span class="k">get</span>; <span class="k">set</span>; } = <span class="k">null</span>!;
    <span class="k">public</span> <span class="t">ShopDb</span>(<span class="t">string</span> path) : <span class="k">base</span>(path) { }

    <span class="k">protected override void</span> OnModelCreating(<span class="t">ModelBuilder</span> b)
        =&gt; b.Entity&lt;<span class="t">Order</span>&gt;().HasIndex(o =&gt; o.Customer);
}

<span class="k">await using var</span> db = <span class="k">new</span> <span class="t">ShopDb</span>(<span class="s">"shop.blite"</span>);
<span class="k">await</span> db.Orders.InsertAsync(<span class="k">new</span> <span class="t">Order</span> { Customer = <span class="s">"Ada"</span>, Total = <span class="n">42.50m</span> });
<span class="k">await</span> db.SaveChangesAsync();

<span class="k">var</span> recent = <span class="k">await</span> db.Orders.AsQueryable()
    .Where(o =&gt; o.Customer == <span class="s">"Ada"</span>)
    .OrderByDescending(o =&gt; o.Placed)
    .Take(<span class="n">2</span>)
    .ToListAsync();</code></pre>
        <div class="result">
          <div class="result-head">
            <span>recent</span>
            <span class="offset">2 documents · from idx_Customer</span>
          </div>
          <div v-for="r in results" :key="r.id" class="doc">
            <span class="offset">{{ r.id }}…</span>
            <span class="doc-field"><span class="c-muted">Customer</span> {{ r.customer }}</span>
            <span class="doc-field num"><span class="c-muted">Total</span> {{ r.total }}</span>
            <span class="doc-field num"><span class="c-muted">Placed</span> {{ r.placed }}</span>
          </div>
        </div>
      </div>
    </div>
  </section>
</template>

<style scoped>
.hero {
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
  font-size: 52px;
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
  margin-bottom: 40px;
}

.release {
  display: flex;
  gap: 12px;
  font-size: 13px;
  color: var(--text-muted);
  max-width: 32rem;
}

.release a {
  font-family: var(--font-mono);
  color: var(--text-secondary);
  white-space: nowrap;
}

.release a:hover { color: var(--text-primary); }

/* ── The window: the one rich moment ─────────────────── */
.window {
  background: var(--code-bg);
  border: 1px solid var(--hairline-strong);
  border-radius: 16px;
  overflow: hidden;
  box-shadow: 0 24px 48px rgba(0, 0, 0, 0.35);
}

.window-bar {
  display: flex;
  justify-content: space-between;
  align-items: center;
  height: 40px;
  padding: 0 16px;
  border-bottom: 1px solid var(--hairline);
  background: var(--bg-deep);
}

.file {
  font-family: var(--font-mono);
  font-size: 12px;
  color: var(--text-secondary);
}

.code {
  margin: 0;
  padding: 20px;
  overflow-x: auto;
}

.code code {
  font-family: var(--font-mono);
  font-size: 13px;
  line-height: 1.7;
  color: #d9d2c6;
}

.k { color: var(--code-keyword); }
.t { color: var(--code-type); }
.s { color: var(--code-string); }
.n { color: var(--code-number); }
.c-muted { color: var(--code-comment); }

.result {
  border-top: 1px solid var(--hairline);
  background: var(--bg-card);
  padding: 12px 20px 16px;
}

.result-head {
  display: flex;
  justify-content: space-between;
  font-family: var(--font-mono);
  font-size: 12px;
  color: var(--text-secondary);
  margin-bottom: 8px;
}

.doc {
  display: grid;
  grid-template-columns: 136px 1fr 1fr 1.3fr;
  gap: 12px;
  align-items: baseline;
  padding: 8px 0;
  border-top: 1px solid var(--hairline);
  font-family: var(--font-mono);
  font-size: 12.5px;
  color: var(--text-primary);
}

.doc:first-of-type { border-top: none; }

.doc-field .c-muted { margin-right: 6px; }
.num { font-variant-numeric: tabular-nums; }

@media (max-width: 1024px) {
  .hero-grid { grid-template-columns: 1fr; gap: 48px; }
  .hero-title { font-size: 44px; }
}

@media (max-width: 768px) {
  .hero { padding: 56px 0 56px; }
  .hero-title { font-size: 36px; }
  .hero-subtitle { font-size: 16px; }
  .release { flex-direction: column; gap: 4px; }
  .code code { font-size: 12px; }
  .doc { grid-template-columns: 1fr 1fr; row-gap: 2px; }
  .doc .offset { grid-column: 1 / -1; }
  .doc-field:last-child { display: none; }
}
</style>
