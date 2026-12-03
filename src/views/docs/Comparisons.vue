<template>
  <div class="doc-page comparisons-page">
    <h1>Comparisons</h1>
    <p class="lead">How BLite 5.4 compares with LiteDB, SQLite, Couchbase Lite and DuckDB as embedded storage for .NET: data model, features, measured performance, and when each one is the better choice.</p>

    <section>
      <h2>The embedded options</h2>
      <p>Each of these engines runs inside your process and stores data in local files, but they make different trade-offs. LiteDB and BLite are document stores written in C#. SQLite and DuckDB are native SQL engines, one built for transactions and one for analytics. Couchbase Lite is a document store with a native core and a sync story built around Couchbase servers.</p>
      <p>BLite's starting point is the cost between the bytes on disk and your C# objects: generated mappers read BSON straight into your types instead of going through an intermediate document.</p>
    </section>

    <section>
      <h2>Feature comparison</h2>
      <p>BLite values come from the 5.4.0 source and README. Values for the other engines are limited to documented features; a dash means the point is not covered here, so check that project's documentation.</p>
      <div class="table-wrap">
        <table class="matrix">
          <thead>
            <tr>
              <th>Feature</th>
              <th class="is-blite">BLite 5.4</th>
              <th>LiteDB 5</th>
              <th>SQLite</th>
              <th>Couchbase Lite</th>
              <th>DuckDB</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="row in features" :key="row.feature">
              <td class="feature">{{ row.feature }}</td>
              <td class="is-blite">{{ row.blite }}</td>
              <td>{{ row.litedb }}</td>
              <td>{{ row.sqlite }}</td>
              <td>{{ row.couchbase }}</td>
              <td>{{ row.duckdb }}</td>
            </tr>
          </tbody>
        </table>
      </div>
      <p>SQLite here means the SQLite library through <code>Microsoft.Data.Sqlite</code>, optionally with EF Core. Realm .NET is no longer listed: MongoDB deprecated the Atlas Device SDKs, Realm included, in 2024.</p>
    </section>

    <section>
      <h2>Where read time goes</h2>
      <p>Between the bytes on disk and the object your code uses, most engines build an intermediate representation and then map it to your type. LiteDB deserializes into a <code>BsonDocument</code> and maps it with a reflection-based <code>BsonMapper</code>; SQLite returns rows that EF Core, Dapper or your own code copy into objects.</p>

      <h3>With an intermediate document</h3>
      <ol class="pipeline">
        <li><span class="offset">01</span><div><strong>Plan the query</strong><p>Parse the expression or SQL and choose an index or a scan.</p></div></li>
        <li><span class="offset">02</span><div><strong>Read the bytes</strong><p>Load the BSON payload, row or JSON from the page cache or disk.</p></div></li>
        <li class="extra"><span class="offset">03</span><div><strong>Build an intermediate document</strong><p>Deserialize into a <code>BsonDocument</code>, a data reader row or a JSON value.</p></div></li>
        <li class="extra"><span class="offset">04</span><div><strong>Map to your type</strong><p>Copy each value into the target object, then discard the intermediate one.</p></div></li>
      </ol>

      <h3>With BLite's generated mappers</h3>
      <ol class="pipeline">
        <li><span class="offset">01</span><div><strong>Resolve the index</strong><p>B-Tree lookup for keys and ranges, R-Tree for spatial queries, HNSW for vectors.</p></div></li>
        <li><span class="offset">02</span><div><strong>Read the bytes</strong><p>Load the BSON payload from the page cache.</p></div></li>
        <li><span class="offset">03</span><div><strong>Deserialize into your type</strong><p>The mapper the source generator wrote for <code>CustomerOrder</code> reads the BSON fields straight into the object.</p></div></li>
      </ol>
      <p>Writes work the same way in reverse: the generated mapper serializes the object straight to BSON. In the benchmark below, a <code>FindById</code> allocates 7.16 KB in BLite and 47.8 KB in LiteDB.</p>
      <p>Mapping is generated at compile time, but not everything is reflection-free: the LINQ provider compiles expression trees at run time, so <code>AsQueryable</code>, <code>FindAsync</code> and some index-creation APIs are annotated as requiring dynamic code. For NativeAOT, use <code>FindByIdAsync</code>, <code>FindAllAsync</code>, <code>ScanAsync</code> and <code>QueryIndexAsync</code>; <code>AOT_LIMITATIONS.md</code> in the repository lists the details.</p>
    </section>

    <section>
      <h2>Performance</h2>
      <p>From <router-link to="/docs/benchmarks">BENCHMARKS.md</router-link>, last updated March 17, 2026: an e-commerce <code>CustomerOrder</code> document of 1 to 2 KB, Windows 11, Intel Core i7-13800H, .NET 10.0.4, BenchmarkDotNet. Ratios are BenchmarkDotNet's, relative to BLite.</p>
      <div class="note-box">
        <p>These numbers predate 5.4.0 and were not re-run for it. The 5.4.0 changelog notes that single inserts into typed collections are about 20% slower because of write-write conflict tracking, and that the default WAL sync mode costs some write throughput.</p>
      </div>

      <h3>Insert</h3>
      <div class="table-wrap">
        <table class="matrix">
          <thead>
            <tr><th>Operation</th><th class="is-blite">BLite</th><th>LiteDB 5.0.21</th><th>SQLite + JSON</th><th>Couchbase Lite 4.0.3</th><th>DuckDB 1.3.0</th></tr>
          </thead>
          <tbody>
            <tr>
              <td class="feature">Single insert, mean</td>
              <td class="is-blite">164.6 μs</td>
              <td>826.9 μs <span class="ratio">5.06×</span></td>
              <td>7,380.1 μs <span class="ratio">45.15×</span></td>
              <td>466.6 μs <span class="ratio">2.85×</span></td>
              <td>28,218.2 μs <span class="ratio">172.64×</span></td>
            </tr>
            <tr>
              <td class="feature">Single insert, allocated</td>
              <td class="is-blite">215.79 KB</td>
              <td>57.4 KB</td>
              <td>27.36 KB †</td>
              <td>61.57 KB</td>
              <td>27.84 KB †</td>
            </tr>
            <tr>
              <td class="feature">1,000 inserts in one transaction, mean</td>
              <td class="is-blite">14,086 μs</td>
              <td>27,047 μs <span class="ratio">1.93×</span></td>
              <td>25,008 μs <span class="ratio">1.78×</span></td>
              <td>91,217 μs <span class="ratio">6.51×</span></td>
              <td>361,785 μs <span class="ratio">25.80×</span></td>
            </tr>
            <tr>
              <td class="feature">1,000 inserts, allocated</td>
              <td class="is-blite">31,312 KB</td>
              <td>32,993 KB</td>
              <td>6,296 KB †</td>
              <td>32,548 KB</td>
              <td>4,512 KB †</td>
            </tr>
          </tbody>
        </table>
      </div>

      <h3>Read</h3>
      <div class="table-wrap">
        <table class="matrix">
          <thead>
            <tr><th>Operation</th><th class="is-blite">BLite</th><th>LiteDB 5.0.21</th><th>SQLite + JSON</th><th>Couchbase Lite 4.0.3</th><th>DuckDB 1.3.0</th></tr>
          </thead>
          <tbody>
            <tr>
              <td class="feature">FindById, mean</td>
              <td class="is-blite">3.980 μs</td>
              <td>22.257 μs <span class="ratio">5.60×</span></td>
              <td>38.249 μs <span class="ratio">9.63×</span></td>
              <td>23.374 μs <span class="ratio">5.88×</span></td>
              <td>11,296 μs <span class="ratio">2,843×</span></td>
            </tr>
            <tr>
              <td class="feature">FindById, allocated</td>
              <td class="is-blite">7.16 KB</td>
              <td>47.8 KB</td>
              <td>9.34 KB</td>
              <td>9.77 KB</td>
              <td>12.59 KB</td>
            </tr>
            <tr>
              <td class="feature">Filter <code>Status = "shipped"</code> (about 250 of 1,000), mean</td>
              <td class="is-blite">2,502 μs</td>
              <td>8,455 μs <span class="ratio">3.38×</span></td>
              <td>8,046 μs <span class="ratio">3.22×</span></td>
              <td>10,463 μs <span class="ratio">4.19×</span></td>
              <td>28,986 μs <span class="ratio">11.60×</span></td>
            </tr>
            <tr>
              <td class="feature">Filter, allocated</td>
              <td class="is-blite">5,091 KB</td>
              <td>17,296 KB</td>
              <td>7,804 KB</td>
              <td>2,221 KB</td>
              <td>1,956 KB</td>
            </tr>
          </tbody>
        </table>
      </div>
      <p>† SQLite and DuckDB do most of their work in native libraries, whose memory BenchmarkDotNet does not count. BLite is managed code, so all of its allocations are measured. On aggregates, SQLite's native <code>SUM</code>/<code>AVG</code>/<code>COUNT</code> runs about 21× faster than BLite's; the <router-link to="/docs/benchmarks">benchmarks page</router-link> has those results too.</p>
    </section>

    <section>
      <h2>Design choices</h2>
      <ul>
        <li><strong>Generated mappers.</strong> A Roslyn source generator writes the BSON reader and writer for each entity, so mapping errors show up at build time and nothing scans types at startup.</li>
        <li><strong>Managed code only.</strong> No native binaries to ship per platform. On <code>net10.0</code> and <code>net11.0</code> the only third-party package is <code>Ulid</code>; <code>netstandard2.1</code> adds <code>System.Text.Json</code> and <code>System.Threading.Channels</code>.</li>
        <li><strong>Async-only CRUD.</strong> Since 4.0, collection reads and writes are <code>*Async</code> methods only.</li>
        <li><strong>Conflict-checked transactions.</strong> Since 5.4, two transactions that change the same page cannot both commit: the second <code>CommitAsync</code> throws <code>BLiteTransactionConflictException</code>.</li>
        <li><strong>Chosen durability.</strong> <code>WalSyncMode.Normal</code> survives a process crash; <code>WalSyncMode.EveryCommit</code> also survives power loss, at a higher commit latency.</li>
        <li><strong>Targets.</strong> <code>net10.0</code>, <code>net11.0</code> and <code>netstandard2.1</code>.</li>
      </ul>
    </section>

    <section>
      <h2>Coming from Cosmos DB</h2>
      <p>If you know Azure Cosmos DB, BLite uses the same document-oriented model, in-process and on one machine:</p>
      <div class="table-wrap">
        <table class="matrix">
          <thead>
            <tr>
              <th>Concept</th>
              <th>Azure Cosmos DB</th>
              <th class="is-blite">BLite</th>
            </tr>
          </thead>
          <tbody>
            <tr><td class="feature">Data model</td><td>JSON documents</td><td class="is-blite">BSON documents</td></tr>
            <tr><td class="feature">Schema</td><td>Schema-free</td><td class="is-blite">Schema-free, with optional schema versions</td></tr>
            <tr><td class="feature">Indexing</td><td>Every property indexed by default, configurable policy</td><td class="is-blite">Explicit B-Tree, R-Tree, HNSW vector and full-text indexes</td></tr>
            <tr><td class="feature">Transactions</td><td>Within one logical partition</td><td class="is-blite">ACID across collections of one database</td></tr>
            <tr><td class="feature">Change stream</td><td>Change feed</td><td class="is-blite"><code>Watch()</code> change streams</td></tr>
            <tr><td class="feature">Distribution</td><td>Managed global replication</td><td class="is-blite">Single process; replication through EntglDb</td></tr>
            <tr><td class="feature">Deployment</td><td>Azure service</td><td class="is-blite">Library inside your process</td></tr>
            <tr><td class="feature">Cost</td><td>Request units and storage</td><td class="is-blite">MIT licensed, no service cost</td></tr>
          </tbody>
        </table>
      </div>
    </section>

    <section>
      <h2>Replication with EntglDb</h2>
      <p>BLite on its own is a single-node database. <a href="https://www.entgldb.com" target="_blank" rel="noopener">EntglDb</a> is a separate project from the same organization: a peer-to-peer sync layer that sits next to your database and replicates its changes to other nodes.</p>
      <ul>
        <li><strong>Change capture.</strong> It reads changes through the database's CDC and records them in an append-only, hash-chained oplog.</li>
        <li><strong>Mesh replication.</strong> Nodes find each other over UDP, sync over TCP and converge eventually. It is designed for local networks.</li>
        <li><strong>Conflict resolution.</strong> Last-write-wins on hybrid logical clock timestamps by default, or your own <code>IConflictResolver</code>.</li>
        <li><strong>Offline first.</strong> Reads and writes go to the local database; sync resumes when peers reconnect.</li>
      </ul>
      <div class="mesh">
        <div class="mesh-row">
          <div class="mesh-node">App A<span>BLite + EntglDb</span></div>
          <div class="mesh-link">⟷</div>
          <div class="mesh-node">App B<span>BLite + EntglDb</span></div>
          <div class="mesh-link">⟷</div>
          <div class="mesh-node">App C<span>BLite + EntglDb</span></div>
        </div>
        <p class="offset">each node keeps a full local database; changes travel peer to peer</p>
      </div>
      <p>Use cases include devices that sync on a shared network without a server, and services that replicate local state between instances.</p>
    </section>

    <section>
      <h2>Scenarios</h2>
      <div class="scenarios">
        <div class="scenario">
          <h3>Mobile with MAUI</h3>
          <p>Managed code only, so there is no native SQLite library to ship. Generated mappers keep the common paths usable under NativeAOT.</p>
        </div>
        <div class="scenario">
          <h3>IoT and edge</h3>
          <p>Local storage on small devices, R-Tree indexes for location data, time series collections with retention, and optional mesh sync through EntglDb.</p>
        </div>
        <div class="scenario">
          <h3>CLI tools and background services</h3>
          <p>Trimmed, single-file executables with embedded persistence and no mapper setup at startup.</p>
        </div>
        <div class="scenario">
          <h3>Desktop apps</h3>
          <p>WPF, WinUI or Avalonia with local-first storage; <code>Watch()</code> change streams can drive UI updates.</p>
        </div>
        <div class="scenario">
          <h3>Tests and prototypes</h3>
          <p><code>BLiteEngine.CreateInMemory()</code> keeps everything in memory: no files to clean up, no external process.</p>
        </div>
        <div class="scenario">
          <h3>Services</h3>
          <p>Local caches or event logs with ACID transactions and no extra infrastructure. <code>BLite.Caching</code> provides an <code>IDistributedCache</code>.</p>
        </div>
      </div>
    </section>

    <section>
      <h2>When to use what</h2>
      <div class="decisions">
        <div class="decision">
          <h3>BLite</h3>
          <ul>
            <li>You want documents mapped to C# types at compile time.</li>
            <li>You ship to platforms where native libraries are a burden, or you publish with NativeAOT.</li>
            <li>You need vector, spatial, full-text or time series indexes in the same engine.</li>
            <li>You want change streams built in.</li>
          </ul>
        </div>
        <div class="decision">
          <h3>SQLite</h3>
          <ul>
            <li>Your data is relational and you need joins and SQL.</li>
            <li>You must reuse an existing SQL schema or file format.</li>
            <li>You need phrase, prefix or stemmed full-text search: BLite matches whole terms only.</li>
            <li>Aggregates over large tables dominate your workload.</li>
          </ul>
        </div>
        <div class="decision">
          <h3>LiteDB</h3>
          <ul>
            <li>You run on .NET Framework, which <code>netstandard2.1</code> does not support.</li>
            <li>An existing codebase already uses it and reflection-based mapping is acceptable.</li>
          </ul>
        </div>
        <div class="decision">
          <h3>Couchbase Lite</h3>
          <ul>
            <li>You build mobile apps that sync with Couchbase Server through Sync Gateway.</li>
            <li>You are already in the Couchbase ecosystem.</li>
          </ul>
        </div>
        <div class="decision">
          <h3>DuckDB</h3>
          <ul>
            <li>Your workload is analytical (OLAP), not transactional.</li>
            <li>You query columnar files such as Parquet or CSV with SQL.</li>
            <li>You do not need fast single-document reads and writes.</li>
          </ul>
        </div>
      </div>
    </section>

    <section>
      <h2>Get started</h2>
      <pre><code>dotnet add package BLite</code></pre>
      <p>The package includes the engine, the BSON library and the source generator. For replication, add EntglDb's BLite persistence package:</p>
      <pre><code>dotnet add package EntglDb.Persistence.BLite</code></pre>
      <p>The <router-link to="/docs/getting-started">getting started</router-link> guide walks through a first context and queries.</p>
    </section>
  </div>
</template>

<script setup lang="ts">
interface FeatureRow {
  feature: string
  blite: string
  litedb: string
  sqlite: string
  couchbase: string
  duckdb: string
}

const features: FeatureRow[] = [
  {
    feature: 'Data model',
    blite: 'Documents (BSON)',
    litedb: 'Documents (BSON)',
    sqlite: 'Relational tables',
    couchbase: 'Documents (JSON)',
    duckdb: 'Relational, columnar',
  },
  {
    feature: 'Engine code',
    blite: 'Managed C#',
    litedb: 'Managed C#',
    sqlite: 'Native C library',
    couchbase: 'Native C++ core (LiteCore)',
    duckdb: 'Native C++ library',
  },
  {
    feature: 'Object mapping',
    blite: 'Source generator, at compile time',
    litedb: 'Reflection-based BsonMapper',
    sqlite: 'EF Core model or manual ADO.NET',
    couchbase: 'Dictionary-style document API',
    duckdb: 'Manual ADO.NET',
  },
  {
    feature: 'NativeAOT',
    blite: 'Supported; LINQ needs dynamic code',
    litedb: '—',
    sqlite: 'EF Core: experimental',
    couchbase: '—',
    duckdb: '—',
  },
  {
    feature: 'ACID transactions',
    blite: 'Yes',
    litedb: 'Yes',
    sqlite: 'Yes',
    couchbase: 'Yes',
    duckdb: 'Yes',
  },
  {
    feature: 'Concurrent writers',
    blite: 'Optimistic; conflicting commit throws (5.4)',
    litedb: '—',
    sqlite: 'One writer at a time',
    couchbase: '—',
    duckdb: 'Optimistic; conflicting commit fails',
  },
  {
    feature: 'Durability setting',
    blite: 'WAL sync mode: Normal or EveryCommit (5.4)',
    litedb: '—',
    sqlite: 'Journal mode and PRAGMA synchronous',
    couchbase: '—',
    duckdb: '—',
  },
  {
    feature: 'Async API',
    blite: 'Async-only CRUD',
    litedb: 'Synchronous only',
    sqlite: 'EF Core async; Microsoft.Data.Sqlite runs async calls synchronously',
    couchbase: '—',
    duckdb: '—',
  },
  {
    feature: 'Full-text search',
    blite: 'Inverted index, BM25 ranking, whole terms (5.3)',
    litedb: 'No',
    sqlite: 'FTS5 module, BM25 ranking',
    couchbase: 'Full-text index',
    duckdb: 'fts extension, BM25 ranking',
  },
  {
    feature: 'Vector search',
    blite: 'HNSW index',
    litedb: 'No',
    sqlite: 'Third-party extensions',
    couchbase: 'Vector index (3.2+, Enterprise Edition)',
    duckdb: 'vss extension (HNSW)',
  },
  {
    feature: 'Spatial index',
    blite: 'R-Tree',
    litedb: 'No',
    sqlite: 'R*Tree module',
    couchbase: '—',
    duckdb: 'spatial extension',
  },
  {
    feature: 'Change notifications',
    blite: 'Watch() streams, fired after commit',
    litedb: 'No',
    sqlite: '—',
    couchbase: 'Change listeners',
    duckdb: '—',
  },
  {
    feature: 'Encryption at rest',
    blite: 'AES-256-GCM (5.0)',
    litedb: 'Password-based AES',
    sqlite: 'Not in the public build (SEE, SQLCipher)',
    couchbase: 'Enterprise Edition',
    duckdb: '—',
  },
  {
    feature: 'Replication',
    blite: 'Through EntglDb, a separate project',
    litedb: 'No',
    sqlite: 'No',
    couchbase: 'Sync Gateway; peer-to-peer in Enterprise Edition',
    duckdb: 'No',
  },
  {
    feature: 'License',
    blite: 'MIT',
    litedb: 'MIT',
    sqlite: 'Public domain; Microsoft.Data.Sqlite and EF Core MIT',
    couchbase: 'Apache 2.0 Community, commercial Enterprise',
    duckdb: 'MIT',
  },
]
</script>

<style scoped>
.comparisons-page {
  max-width: 1200px;
  margin: 0 auto;
  padding: 48px 32px 64px;
}

.comparisons-page > section > p,
.comparisons-page > section > ul,
.comparisons-page > section > .note-box,
.comparisons-page > .lead {
  max-width: 760px;
}

.matrix td.feature {
  color: var(--text-primary);
  min-width: 160px;
}

.matrix .is-blite {
  background: var(--bg-card);
  color: var(--text-primary);
}

.matrix th.is-blite {
  font-weight: 500;
}

.matrix td {
  min-width: 120px;
}

.ratio {
  display: block;
  font-family: var(--font-mono);
  font-size: 12px;
  color: var(--text-muted);
}

/* Read pipeline */
.pipeline {
  list-style: none;
  padding: 0;
  margin: 12px 0 24px;
  max-width: 760px;
  border-left: 1px solid var(--hairline-strong);
}

.pipeline li {
  display: grid;
  grid-template-columns: 40px 1fr;
  gap: 4px;
  padding: 8px 0 8px 16px;
  margin: 0;
}

.pipeline li .offset {
  padding-top: 2px;
}

.pipeline li p {
  margin: 4px 0 0;
  font-size: 14px;
}

.pipeline li.extra strong::after {
  content: ' · extra copy';
  font-family: var(--font-mono);
  font-size: 12px;
  font-weight: 400;
  color: var(--text-muted);
}

/* EntglDb mesh */
.mesh {
  max-width: 760px;
  margin: 20px 0;
  padding: 20px;
  background: var(--bg-card);
  border: 1px solid var(--hairline);
  border-radius: 12px;
}

.mesh-row {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 12px;
  flex-wrap: wrap;
}

.mesh-node {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  padding: 12px 16px;
  background: var(--bg-raised);
  border: 1px solid var(--hairline);
  border-radius: 8px;
  color: var(--text-primary);
  font-weight: 500;
}

.mesh-node span {
  font-family: var(--font-mono);
  font-size: 12px;
  font-weight: 400;
  color: var(--text-muted);
}

.mesh-link {
  color: var(--text-muted);
}

.mesh .offset {
  margin: 12px 0 0;
  text-align: center;
}

/* Scenarios and decisions */
.scenarios,
.decisions {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
  gap: 12px;
  margin-top: 16px;
}

.scenario,
.decision {
  padding: 16px 20px;
  background: var(--bg-card);
  border: 1px solid var(--hairline);
  border-radius: 12px;
}

.scenario h3,
.decision h3 {
  margin: 0 0 8px;
}

.scenario p {
  margin: 0;
  font-size: 14px;
}

.decision ul {
  margin: 0;
}

.decision li {
  font-size: 14px;
}

@media (max-width: 768px) {
  .comparisons-page {
    padding: 32px 16px 48px;
  }
}
</style>
