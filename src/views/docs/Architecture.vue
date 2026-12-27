<template>
  <div class="doc-page">
    <h1>Architecture</h1>
    <p class="lead">How BLite stores pages, writes and commits transactions, detects conflicts, keys its indexes and recovers after a crash, as of 5.5.0.</p>

    <section>
      <h2>Storage engine</h2>
      <p>BLite is a page-based engine on top of memory-mapped files:</p>
      <ul>
        <li><strong>PageFile</strong>: fixed-size pages in a memory-mapped file that grows in fixed blocks</li>
        <li><strong>Write-ahead log (WAL)</strong>: every commit is appended here before it is acknowledged</li>
        <li><strong>SlottedPage</strong>: variable-length documents in data pages; larger documents continue on overflow pages</li>
        <li><strong>Indexes</strong>: B-tree (primary and secondary keys), R-tree (spatial), HNSW (vectors), inverted index (full text)</li>
      </ul>
      <p>By default a database is two files, <code>mydb.blite</code> and <code>mydb.wal</code>. <code>PageFileConfig.Server(path)</code> splits it into a main file, an index file, a WAL directory and one file per collection (see <router-link to="/docs/multi-process">Multi-process access</router-link> for the layout).</p>

      <h3>File growth</h3>
      <p>The file grows by a <strong>fixed block</strong>, not by doubling, so the unused tail is at most one block whatever the size of the database:</p>
      <pre><code><span class="comment">// PageFileConfig presets</span>
<span class="type">PageFileConfig</span>.Small   <span class="comment">//  8 KB pages, grows by 512 KB</span>
<span class="type">PageFileConfig</span>.Default <span class="comment">// 16 KB pages, grows by   1 MB</span>
<span class="type">PageFileConfig</span>.Large   <span class="comment">// 32 KB pages, grows by   2 MB</span></code></pre>
    </section>

    <section>
      <h2>Page structure</h2>
      <p>Every page starts with a 32-byte header (<code>PageHeader</code>, explicit layout). The last three fields are used only in page 0, the file header:</p>
      <div class="byte-map" role="table" aria-label="Page header layout">
        <div class="byte-row byte-head" role="row">
          <span role="columnheader">Offset</span><span role="columnheader">Size</span><span role="columnheader">Field</span>
        </div>
        <div v-for="f in headerFields" :key="f.offset" class="byte-row" role="row">
          <span class="offset" role="cell">{{ f.offset }}</span>
          <span class="offset" role="cell">{{ f.size }}</span>
          <span role="cell"><code>{{ f.name }}</code> <span class="byte-note">{{ f.note }}</span></span>
        </div>
      </div>
      <p>Page types include header, collection metadata, data, index, overflow, free, dictionary, schema, vector, spatial, time series and key-value pages.</p>
    </section>

    <section>
      <h2>C-BSON format</h2>
      <p>BLite stores documents as <strong>C-BSON</strong> (compressed BSON): BSON type codes and value encodings, with field names replaced by numbers.</p>

      <h3>Key compression</h3>
      <p>Standard BSON repeats every field name, null-terminated, in every document. C-BSON writes a <strong>2-byte field id</strong> instead:</p>
      <pre><code><span class="comment">// Standard BSON element</span>
[<span class="number">1</span> byte: type][N bytes: <span class="string">"field_name\0"</span>][value]

<span class="comment">// C-BSON element</span>
[<span class="number">1</span> byte: type][<span class="number">2</span> bytes: field id, ushort little-endian][value]</code></pre>

      <h3>Field dictionary</h3>
      <p>Ids come from one dictionary per database, stored in its dictionary pages. A name gets an id the first time it is registered and keeps it:</p>
      <ul>
        <li><code>"_id"</code>: 2 bytes instead of 4</li>
        <li><code>"email"</code>: 2 bytes instead of 6</li>
        <li><code>"created_at"</code>: 2 bytes instead of 11</li>
      </ul>
      <p>Array elements use their position as a 2-byte index. Root documents written by generated mappers also carry an offset table in their header, so a filter can jump to a field without reading the fields before it.</p>

      <h3>What this gives</h3>
      <ul>
        <li><strong>Smaller documents</strong>: each field saves the length of its name minus one byte; the worked example in <a href="https://github.com/EntglDb/BLite/blob/main/C-BSON.md" target="_blank" rel="noopener">C-BSON.md</a> saves 47 bytes on an 8-field document.</li>
        <li><strong>Span-based reads and writes</strong>: <code>BsonSpanReader</code> and <code>BsonSpanWriter</code> work on <code>Span&lt;byte&gt;</code>, without intermediate objects.</li>
        <li><strong>BSON types</strong>: the same type codes and value encodings as BSON.</li>
        <li><strong>Schema changes</strong>: a new field name gets a new id; existing documents are not rewritten.</li>
      </ul>
    </section>

    <section>
      <h2>Transaction flow</h2>
      <p>A transaction writes private copies of the pages it changes. Nothing reaches the WAL until it commits:</p>
      <ol class="steps">
        <li>
          <strong>Begin</strong>: take a transaction id (in multi-process mode from the shared counter, after replaying other processes' commits).
        </li>
        <li>
          <strong>Write</strong>: each changed page is copied into the transaction's own cache. The engine records the version of every page the transaction reads or writes first.
        </li>
        <li>
          <strong>Commit</strong>: the transaction joins the group-commit queue. One background writer takes up to 64 pending commits as a batch and, for each commit:
          <ul>
            <li>checks every page it wrote: if another commit published the page since this transaction first saw it, or an earlier commit of the same batch writes it, the commit fails with <code>BLiteTransactionConflictException</code> before any WAL record is written;</li>
            <li>appends a begin record, one record per page image and a commit record to the WAL.</li>
          </ul>
          The batch then gets <strong>one</strong> flush. The pages become visible to readers through the in-memory WAL index, their versions move on, and CDC events are published.
        </li>
        <li>
          <strong>Rollback</strong>: the private page copies are dropped; the WAL never saw them.
        </li>
        <li>
          <strong>Checkpoint</strong>: when the WAL passes 16 MB, committed pages are copied from the WAL to the data files and the WAL is truncated.
        </li>
      </ol>
    </section>

    <section>
      <h2>Write-write conflicts</h2>
      <p>Since 5.4.0 two transactions that change the same page cannot both commit; before, the second silently overwrote the first. Conflicts are detected <strong>per page</strong>, so two explicit transactions inserting into the same collection at the same time can conflict even when their documents differ.</p>
      <ul>
        <li>The first committer wins. The second <code>CommitAsync</code> throws <code>BLiteTransactionConflictException</code> and rolls the transaction back: run it again in a new transaction.</li>
        <li>A write without an explicit transaction (<code>InsertAsync(doc)</code>, <code>UpdateAsync</code>, <code>DeleteAsync</code>) retries by itself and throws only after 10 rejected attempts.</li>
        <li>In multi-process mode, commits replayed from other processes move page versions on too, so the check works across processes.</li>
        <li>The version tracking costs about 20% on single inserts into typed collections (5.4.0 upgrade notes).</li>
      </ul>
    </section>

    <section>
      <h2>WAL sync modes</h2>
      <p><code>PageFileConfig.WalSync</code> (5.4.0) decides when the WAL is synced to disk, and so what an acknowledged commit survives:</p>
      <div class="table-wrap">
        <table>
          <thead>
            <tr><th>Mode</th><th>Commit acknowledged when</th><th>Process crash</th><th>Power loss or OS crash</th></tr>
          </thead>
          <tbody>
            <tr>
              <td><code>WalSyncMode.Normal</code> (default)</td>
              <td>its WAL records are handed to the OS</td>
              <td>every acknowledged commit survives</td>
              <td>the latest commits can be lost; the database comes back as of an earlier commit</td>
            </tr>
            <tr>
              <td><code>WalSyncMode.EveryCommit</code></td>
              <td>its WAL records are synced to disk, once per group-commit batch</td>
              <td>every acknowledged commit survives</td>
              <td>every acknowledged commit survives</td>
            </tr>
          </tbody>
        </table>
      </div>
      <pre><code><span class="keyword">var</span> config = <span class="type">PageFileConfig</span>.Default <span class="keyword">with</span> { WalSync = <span class="type">WalSyncMode</span>.EveryCommit };</code></pre>
      <p>In both modes the WAL is synced before a page that a commit freed is written to the data file, before a checkpoint copies pages to the data file, when the WAL is truncated, and when the database closes cleanly. A power loss in <code>Normal</code> mode can drop recent commits, but never keeps the free of a page while losing the commit that freed it, so documents never come back pointing at freed or reused pages (#260, #336). On macOS the sync uses <code>F_FULLFSYNC</code>, on Windows <code>FlushFileBuffers</code>.</p>
    </section>

    <section>
      <h2>Indexing</h2>

      <h3>B-tree</h3>
      <p>Used for:</p>
      <ul>
        <li>Primary key lookups</li>
        <li>Equality and range queries (<code>&gt;</code>, <code>&lt;</code>, between)</li>
        <li>Prefix searches (<code>StartsWith</code>)</li>
        <li>Ordered results served from the index (<code>OrderBy</code> + <code>Take</code>)</li>
      </ul>

      <h4>Typed index keys</h4>
      <p>Keys are encoded so that comparing bytes gives the order of the values: integers and doubles big-endian with the sign bit flipped, decimals with an exact order-preserving encoding (5.2.0). <code>-0.0</code> and <code>+0.0</code> share one key (5.3.0, #252), and every NaN takes one key, below <code>-Infinity</code>, where <code>double.CompareTo</code> puts it (5.4.0, #327); indexes holding the old NaN key are rebuilt on open.</p>
      <p>Since 5.5.0 each typed index records the kind of its keys, so the schema-less API can write the same ones, and a compound index has a key made of the keys of its properties, in order. The first time a typed collection of 5.4 or earlier is opened, its indexes are compared with its documents and rebuilt if they do not match; compound ones always are. On 300,000 documents with 2 indexes the check took about 0.3 s, and a rebuild about 9 s.</p>

      <h4>Dynamic index keys</h4>
      <p>Since 5.4.0 (#342) B-tree indexes on a <code>DynamicCollection</code> key every number in one order by exact value: <code>5</code>, <code>5L</code>, <code>5.0</code> and <code>5.00m</code> share a key, so a bound of any numeric type finds values of every numeric type. An <code>Int64</code> or <code>Decimal128</code> that no double holds exactly gets the largest double below it plus an exact suffix, so values above 2<sup>53</sup> keep distinct keys. Decimal128 and Boolean values are now indexed.</p>
      <p>An index written by 5.3 or earlier is rebuilt once, on the first read-write open (a full pass over the collection); a read-only open scans the collection instead. A unique dynamic index that already holds numerically equal values (5 and 5.0, or -0.0 and 0.0) cannot be rebuilt, and that collection does not open until the duplicates are removed with 5.3. Going back to 5.3 after the first open is not supported.</p>

      <h3>R-tree</h3>
      <p>Used for:</p>
      <ul>
        <li>Radius queries (<code>Near</code>), refined to the exact great-circle distance</li>
        <li>Bounding-box queries (<code>Within</code>)</li>
      </ul>
      <p>See <router-link to="/docs/spatial">Spatial indexing</router-link>.</p>
    </section>

    <section>
      <h2>Free-space index</h2>
      <p>To place a new document, the engine looks up a data page with enough room in a free-space index that sorts pages into 16 buckets by free bytes. In the single-file layout one index serves every collection. In the collection-per-file layout (<code>PageFileConfig.Server</code>) each collection has its own; since 5.4.0 (#337) access to it is serialized, because the commit and rollback handlers of explicit transactions update it outside the collection lock.</p>
    </section>

    <section>
      <h2>Memory management</h2>
      <p>BLite keeps garbage-collection pressure low with:</p>
      <ul>
        <li><strong><code>stackalloc</code></strong> for small temporary buffers</li>
        <li><strong><code>ArrayPool</code></strong> for reusable page buffers</li>
        <li><strong>Memory-mapped files</strong>, cached by the OS</li>
        <li><strong><code>Span&lt;T&gt;</code></strong> for reading and writing BSON in place</li>
      </ul>
    </section>

    <section>
      <h2>Concurrency model</h2>
      <ul>
        <li>Many threads can read and write at the same time; commits are serialized by the group-commit writer, one batch at a time.</li>
        <li>Isolation is read committed: a transaction sees its own writes and what other transactions have committed.</li>
        <li>Two transactions that change the same page cannot both commit (see above).</li>
        <li><code>LockTimeout</code> bounds how long a call waits for a contended lock (500 ms by default) before it throws <code>TimeoutException</code>.</li>
        <li>Several processes can share one database with <code>AllowMultiProcessAccess</code>: see <router-link to="/docs/multi-process">Multi-process access</router-link>.</li>
      </ul>
    </section>

    <section>
      <h2>Performance characteristics</h2>
      <div class="table-wrap">
        <table>
          <thead>
            <tr><th>Operation</th><th>Complexity</th><th>Notes</th></tr>
          </thead>
          <tbody>
            <tr><td>Insert</td><td><code>O(log n)</code></td><td>Primary index insert, plus one per secondary index</td></tr>
            <tr><td>FindById</td><td><code>O(log n)</code></td><td>Primary key lookup</td></tr>
            <tr><td>Range query</td><td><code>O(log n + k)</code></td><td>k = number of results</td></tr>
            <tr><td>Spatial query</td><td><code>O(log n + k)</code> typical</td><td>R-tree search, then exact distance check</td></tr>
            <tr><td>Full scan</td><td><code>O(n)</code></td><td>No usable index</td></tr>
          </tbody>
        </table>
      </div>
    </section>

    <section>
      <h2>Crash recovery</h2>
      <p>When a database opens, the engine replays the WAL:</p>
      <pre><code><span class="comment">// On open (StorageEngine.RecoverAsync)</span>
<span class="number">1</span>. Read every WAL record
<span class="number">2</span>. Keep the transactions that have a commit record
<span class="number">3</span>. Write their page images to the data files
<span class="number">4</span>. Flush the data files
<span class="number">5</span>. Truncate the WAL</code></pre>
      <p>Records of a transaction without a commit record (one that was running when the process died) are ignored. In multi-process mode the replay runs under the shared writer lock, and the truncation is published so the other processes drop what they held from the old WAL.</p>
    </section>

    <section>
      <h2>Hot backup</h2>
      <p><code>BackupAsync</code> makes a consistent copy while the engine keeps running:</p>
      <pre><code><span class="number">1</span>. Take the commit lock: no commit can land during the copy
<span class="number">2</span>. Checkpoint: write committed WAL pages to the data files
<span class="number">3</span>. Copy the WAL (whatever the checkpoint left in it), the main file,
   the collection files and the index file
<span class="number">4</span>. Release the lock: commits resume
<span class="number">5</span>. Hash the copies (SHA-256) and write backup.manifest.json</code></pre>
      <p>Reads continue during the copy; commits wait for it. See <router-link to="/docs/transactions">Transactions</router-link> for the API.</p>
    </section>

    <section>
      <h2>Design principles</h2>
      <ul>
        <li><strong>Low allocation</strong>: Span-based BSON, pooled buffers, generated mappers</li>
        <li><strong>ACID transactions</strong>: atomic multi-document commits through the WAL, with the durability you choose (<code>WalSync</code>)</li>
        <li><strong>Modern .NET</strong>: <code>Span&lt;T&gt;</code>, <code>Memory&lt;T&gt;</code>, <code>[UnsafeAccessor]</code> for Native AOT</li>
        <li><strong>Developer experience</strong>: LINQ, attributes, source generators</li>
        <li><strong>Embedded</strong>: a library in your process, no server</li>
      </ul>
    </section>
  </div>
</template>

<script setup lang="ts">
const headerFields = [
  { offset: '0', size: '4', name: 'PageId', note: 'page number in the file' },
  { offset: '4', size: '1', name: 'PageType', note: 'data, index, overflow, free, …' },
  { offset: '5', size: '2', name: 'FreeBytes', note: 'free bytes in the page' },
  { offset: '7', size: '4', name: 'NextPageId', note: 'next page in a chain; in page 0, the first free page' },
  { offset: '11', size: '8', name: 'TransactionId', note: 'last transaction that changed the page' },
  { offset: '19', size: '4', name: 'Checksum', note: 'reserved, written as 0' },
  { offset: '23', size: '4', name: 'DictionaryRootPageId', note: 'page 0 only' },
  { offset: '27', size: '4', name: 'KvRootPageId', note: 'page 0 only' },
  { offset: '31', size: '1', name: 'FormatVersion', note: 'page 0 only' },
]
</script>

<style scoped>
.byte-map {
  margin: 16px 0 20px;
  border: 1px solid var(--hairline);
  border-radius: 10px;
  overflow: hidden;
  font-size: 14px;
}

.byte-row {
  display: grid;
  grid-template-columns: 64px 48px 1fr;
  gap: 12px;
  align-items: baseline;
  padding: 8px 16px;
  border-top: 1px solid var(--hairline);
  color: var(--text-secondary);
}

.byte-row:first-child { border-top: none; }

.byte-head {
  background: var(--bg-card);
  font-weight: 500;
}

.byte-row .offset {
  text-align: right;
}

.byte-head span:nth-child(-n+2) {
  text-align: right;
}

.byte-note {
  margin-left: 8px;
  color: var(--text-muted);
}

.steps li {
  margin-bottom: 12px;
}

.steps ul {
  margin: 8px 0;
}

@media (max-width: 560px) {
  .byte-row {
    grid-template-columns: 40px 32px 1fr;
    gap: 8px;
    padding: 8px 12px;
  }

  .byte-note {
    display: block;
    margin-left: 0;
  }
}
</style>
