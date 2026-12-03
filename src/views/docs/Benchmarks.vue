<template>
  <div class="doc-page doc-page--wide">
    <h1>Benchmarks</h1>
    <p class="lead">BLite measured against LiteDB 5.0.21, SQLite with JSON documents (Microsoft.Data.Sqlite + System.Text.Json), Couchbase Lite 4.0.3 and DuckDB 1.3.0, with BenchmarkDotNet on .NET 10. All numbers come from <a href="https://github.com/EntglDb/BLite/blob/main/BENCHMARKS.md" target="_blank" rel="noopener">BENCHMARKS.md</a>.</p>

    <div class="info-box">
      <div class="info-header">Benchmark environment</div>
      <ul>
        <li><strong>OS:</strong> Windows 11 (10.0.22631.6649 / 23H2)</li>
        <li><strong>CPU:</strong> Intel Core i7-13800H, 14 physical cores, 20 logical, 2.50 GHz</li>
        <li><strong>Runtime:</strong> .NET 10.0.4 (X64 RyuJIT x86-64-v3)</li>
        <li><strong>BenchmarkDotNet:</strong> v0.15.8</li>
        <li><strong>Run:</strong> March 17, 2026</li>
      </ul>
      <p><strong>Engines:</strong> BLite (source-generated mappers) · LiteDB 5.0.21 (<code>Connection=direct</code>) · SQLite, Microsoft.Data.Sqlite 10.0.2 + Dapper 2.1.66 (JSON blobs) · Couchbase Lite 4.0.3 (NetDesktop) · DuckDB 1.3.0 (<code>DuckDB.NET.Data.Full</code>)</p>
    </div>

    <div class="warning-box">
      <div class="warning-header">Measured before 5.x</div>
      <p>This run is from March 17, 2026, before BLite 5.0.0 (June 2026). Later releases change the write path: in 5.4.0, write-write conflict detection makes single inserts into typed collections about 20% slower, and the default WAL sync mode costs about 25% in a single-thread insert benchmark on macOS (5.4.0 upgrade notes). The tables below have not been re-run since.</p>
    </div>

    <section>
      <h2>Document schema</h2>
      <p>Every benchmark uses an e-commerce <code>CustomerOrder</code> document of about 1–2 KB:</p>
      <pre><code>CustomerOrder
├── Id, OrderNumber, PlacedAt, Status, Currency
├── Subtotal, TaxAmount, Total
├── Customer (CustomerContact)
│   ├── FullName, Email, Phone
│   └── BillingAddress (PostalAddress) → Street, City, ZipCode, Country
├── Shipping (ShippingInfo)
│   ├── Carrier, TrackingNumber, EstimatedDelivery
│   └── Destination (PostalAddress)
├── Lines (List&lt;OrderLine&gt;, 5 items)
│   └── each: Sku, ProductName, Quantity, UnitPrice, Subtotal, Tags[3]
├── Notes (List&lt;OrderNote&gt;, 2 items)
│   └── each: Author, Text, CreatedAt
└── Tags (List&lt;string&gt;)</code></pre>
      <p>1,000 documents, with status spread about 25% each over <code>pending</code>, <code>confirmed</code>, <code>shipped</code> and <code>delivered</code>.</p>
    </section>

    <section>
      <h2>Summary</h2>
      <p>Mean time of the other engine divided by BLite's, from the tables below.</p>
      <div class="summary">
        <div class="summary-item">
          <div class="summary-value">5.06×</div>
          <div class="summary-label">LiteDB, single insert</div>
        </div>
        <div class="summary-item">
          <div class="summary-value">45.15×</div>
          <div class="summary-label">SQLite+JSON, single insert</div>
        </div>
        <div class="summary-item">
          <div class="summary-value">5.60×</div>
          <div class="summary-label">LiteDB, FindById</div>
        </div>
        <div class="summary-item">
          <div class="summary-value">3.38×</div>
          <div class="summary-label">LiteDB, scan by status</div>
        </div>
        <div class="summary-item">
          <div class="summary-value">6.49×</div>
          <div class="summary-label">LiteDB, top-10 by total</div>
        </div>
        <div class="summary-item">
          <div class="summary-value">480.71×</div>
          <div class="summary-label">DuckDB, top-10 by total</div>
        </div>
      </div>
    </section>

    <section>
      <h2>Insert performance</h2>
      <p>Insert benchmarks run with the <code>InProcess</code> toolchain, one invocation per iteration.</p>

      <h3>Single document insert</h3>
      <div class="table-wrap">
        <table class="bench">
          <thead><tr><th>Engine</th><th>Mean</th><th>Allocated</th><th>Ratio</th></tr></thead>
          <tbody>
            <tr class="is-blite"><td>BLite</td><td>164.6 μs</td><td>215.79 KB</td><td>baseline</td></tr>
            <tr><td>LiteDB</td><td>826.9 μs</td><td>57.4 KB</td><td>5.06× slower</td></tr>
            <tr><td>SQLite+JSON</td><td>7,380.1 μs</td><td>27.36 KB</td><td>45.15× slower</td></tr>
            <tr><td>CouchbaseLite</td><td>466.6 μs</td><td>61.57 KB</td><td>2.85× slower</td></tr>
            <tr><td>DuckDB</td><td>28,218.2 μs</td><td>27.84 KB</td><td>172.64× slower</td></tr>
          </tbody>
        </table>
      </div>

      <h3>Batch insert (1,000 documents, one transaction)</h3>
      <div class="table-wrap">
        <table class="bench">
          <thead><tr><th>Engine</th><th>Mean</th><th>Allocated</th><th>Gen0</th><th>Ratio</th></tr></thead>
          <tbody>
            <tr class="is-blite"><td>BLite</td><td>14,086 μs</td><td>31,312 KB</td><td>2000</td><td>baseline</td></tr>
            <tr><td>LiteDB</td><td>27,047 μs</td><td>32,993 KB</td><td>2000</td><td>1.93× slower</td></tr>
            <tr><td>SQLite+JSON</td><td>25,008 μs</td><td>6,296 KB</td><td>0</td><td>1.78× slower</td></tr>
            <tr><td>CouchbaseLite</td><td>91,217 μs</td><td>32,548 KB</td><td>2000</td><td>6.51× slower</td></tr>
            <tr><td>DuckDB</td><td>361,785 μs</td><td>4,512 KB</td><td>0</td><td>25.80× slower</td></tr>
          </tbody>
        </table>
      </div>

      <div class="note-box">
        <div class="info-header">Native allocations are not counted</div>
        <p>SQLite and DuckDB do their work in native C/C++ libraries, and BenchmarkDotNet measures only managed allocations, so their numbers leave most of their memory out. BLite is managed code, so its allocations are counted in full.</p>
      </div>
      <div class="info-box">
        <div class="info-header">Batch allocation history</div>
        <p>The 1,000-document batch allocated 64,160 KB before March 2026. Reusing the WAL cache page buffer when a transaction writes the same page again brought it to 31,312 KB (−51%).</p>
      </div>
    </section>

    <section>
      <h2>Read performance</h2>
      <p>Results from <code>DefaultJob</code>, the standard BenchmarkDotNet multi-iteration run.</p>

      <h3>FindById, primary key lookup</h3>
      <div class="table-wrap">
        <table class="bench">
          <thead><tr><th>Engine</th><th>Mean</th><th>Allocated</th><th>Ratio</th></tr></thead>
          <tbody>
            <tr class="is-blite"><td>BLite</td><td>3.980 μs</td><td>7.16 KB</td><td>baseline</td></tr>
            <tr><td>LiteDB</td><td>22.257 μs</td><td>47.8 KB</td><td>5.60× slower</td></tr>
            <tr><td>SQLite+JSON</td><td>38.249 μs</td><td>9.34 KB</td><td>9.63× slower</td></tr>
            <tr><td>CouchbaseLite</td><td>23.374 μs</td><td>9.77 KB</td><td>5.88× slower</td></tr>
            <tr><td>DuckDB</td><td>11,296 μs</td><td>12.59 KB</td><td>2,843× slower</td></tr>
          </tbody>
        </table>
      </div>

      <h3>Scan, filter by status (<code>"shipped"</code>, about 250 of 1,000)</h3>
      <div class="table-wrap">
        <table class="bench">
          <thead><tr><th>Engine</th><th>Mean</th><th>Allocated</th><th>Ratio</th></tr></thead>
          <tbody>
            <tr class="is-blite"><td>BLite</td><td>2,502 μs</td><td>5,091 KB</td><td>baseline</td></tr>
            <tr><td>LiteDB</td><td>8,455 μs</td><td>17,296 KB</td><td>3.38× slower</td></tr>
            <tr><td>SQLite+JSON</td><td>8,046 μs</td><td>7,804 KB</td><td>3.22× slower</td></tr>
            <tr><td>CouchbaseLite</td><td>10,463 μs</td><td>2,221 KB</td><td>4.19× slower</td></tr>
            <tr><td>DuckDB</td><td>28,986 μs</td><td>1,956 KB</td><td>11.60× slower</td></tr>
          </tbody>
        </table>
      </div>
    </section>

    <section>
      <h2>OLAP performance</h2>
      <p>Results from <code>DefaultJob</code>, on the same 1,000 <code>CustomerOrder</code> documents.</p>

      <div class="note-box">
        <div class="info-header">Where SQLite and DuckDB win</div>
        <p>SQLite runs <code>SUM/AVG/COUNT</code> inside its native library, directly on its storage, and is faster than BLite here: BLite loads the matching documents into managed memory and aggregates in-process. DuckDB is close to BLite on pure aggregates. Both are much slower on fine-grained lookups (FindById, ordered top-N).</p>
      </div>

      <h3>Aggregate, SUM / AVG / COUNT over all orders</h3>
      <div class="table-wrap">
        <table class="bench">
          <thead><tr><th>Engine</th><th>Mean</th><th>Allocated</th><th>Ratio</th></tr></thead>
          <tbody>
            <tr class="is-blite"><td>BLite</td><td>10,644 μs</td><td>7,334 KB</td><td>baseline</td></tr>
            <tr><td>LiteDB</td><td>247,462 μs</td><td>206,174 KB</td><td>23.35× slower</td></tr>
            <tr><td>SQLite+JSON</td><td>509 μs</td><td>1.45 KB</td><td>20.98× faster</td></tr>
            <tr><td>CouchbaseLite</td><td>18,192 μs</td><td>5.04 KB</td><td>1.72× slower</td></tr>
            <tr><td>DuckDB</td><td>11,843 μs</td><td>5.09 KB</td><td>1.12× slower</td></tr>
          </tbody>
        </table>
      </div>

      <h3>GroupBy status</h3>
      <div class="table-wrap">
        <table class="bench">
          <thead><tr><th>Engine</th><th>Mean</th><th>Allocated</th><th>Ratio</th></tr></thead>
          <tbody>
            <tr class="is-blite"><td>BLite</td><td>7,176 μs</td><td>4,673 KB</td><td>baseline</td></tr>
            <tr><td>LiteDB</td><td>250,021 μs</td><td>206,289 KB</td><td>34.92× slower</td></tr>
            <tr><td>SQLite+JSON</td><td>34,680 μs</td><td>2.5 KB</td><td>4.84× slower</td></tr>
            <tr><td>CouchbaseLite</td><td>41,567 μs</td><td>8.45 KB</td><td>5.81× slower</td></tr>
            <tr><td>DuckDB</td><td>11,586 μs</td><td>7.06 KB</td><td>1.62× slower</td></tr>
          </tbody>
        </table>
      </div>

      <h3>Range scan, <code>Total &gt; threshold</code> (full deserialize, about 1,000 documents)</h3>
      <div class="table-wrap">
        <table class="bench">
          <thead><tr><th>Engine</th><th>Mean</th><th>Allocated</th><th>Ratio</th></tr></thead>
          <tbody>
            <tr class="is-blite"><td>BLite</td><td>71,713 μs</td><td>40,286 KB</td><td>baseline</td></tr>
            <tr><td>LiteDB</td><td>164,970 μs</td><td>162,097 KB</td><td>2.31× slower</td></tr>
            <tr><td>SQLite+JSON</td><td>107,775 μs</td><td>61,734 KB</td><td>1.51× slower</td></tr>
            <tr><td>CouchbaseLite</td><td>257,702 μs</td><td>70,180 KB</td><td>3.60× slower</td></tr>
            <tr><td>DuckDB</td><td>108,461 μs</td><td>61,738 KB</td><td>1.52× slower</td></tr>
          </tbody>
        </table>
      </div>

      <h3>Top 10 by total (ORDER BY + TAKE, served from an index in BLite)</h3>
      <div class="table-wrap">
        <table class="bench">
          <thead><tr><th>Engine</th><th>Mean</th><th>Allocated</th><th>Ratio</th></tr></thead>
          <tbody>
            <tr class="is-blite"><td>BLite</td><td>27.98 μs</td><td>62.34 KB</td><td>baseline</td></tr>
            <tr><td>LiteDB</td><td>181.20 μs</td><td>221.51 KB</td><td>6.49× slower</td></tr>
            <tr><td>SQLite+JSON</td><td>130.55 μs</td><td>80.1 KB</td><td>4.68× slower</td></tr>
            <tr><td>CouchbaseLite</td><td>396.23 μs</td><td>92.62 KB</td><td>14.19× slower</td></tr>
            <tr><td>DuckDB</td><td>13,423 μs</td><td>83.45 KB</td><td>480.71× slower</td></tr>
          </tbody>
        </table>
      </div>
    </section>

    <section>
      <h2>Serialization, BSON vs JSON</h2>
      <p>Serialization alone, without I/O, on a complex nested object. JSON is System.Text.Json.</p>

      <h3>Single object</h3>
      <div class="table-wrap">
        <table class="bench">
          <thead><tr><th>Operation</th><th>BSON (BLite)</th><th>JSON</th><th>Speedup</th></tr></thead>
          <tbody>
            <tr><td>Serialize</td><td>1.42 μs</td><td>3.43 μs</td><td>2.4×</td></tr>
            <tr><td>Deserialize</td><td>3.34 μs</td><td>7.01 μs</td><td>2.1×</td></tr>
            <tr><td>Allocated, serialize</td><td>0 B</td><td>1,880 B</td><td></td></tr>
            <tr><td>Allocated, deserialize</td><td>5,704 B</td><td>6,600 B</td><td></td></tr>
          </tbody>
        </table>
      </div>

      <h3>Bulk (10,000 objects)</h3>
      <div class="table-wrap">
        <table class="bench">
          <thead><tr><th>Operation</th><th>BSON (BLite)</th><th>JSON</th><th>Speedup</th></tr></thead>
          <tbody>
            <tr><td>Serialize</td><td>14.99 ms</td><td>21.40 ms</td><td>1.43×</td></tr>
            <tr><td>Deserialize</td><td>18.92 ms</td><td>42.96 ms</td><td>2.27×</td></tr>
            <tr><td>Allocated, serialize</td><td>0 B</td><td>19.19 MB</td><td></td></tr>
            <tr><td>Allocated, deserialize</td><td>57.98 MB</td><td>66.94 MB</td><td></td></tr>
          </tbody>
        </table>
      </div>
      <p>Serializing into a caller-provided buffer allocates nothing; deserializing allocates the objects it builds.</p>
    </section>

    <section>
      <h2>Where the time goes</h2>
      <ul>
        <li><strong>C-BSON</strong>: field names are stored as 2-byte ids instead of strings, so documents are smaller to read and write.</li>
        <li><strong>Span-based BSON</strong>: the generated mappers read and write BSON through <code>BsonSpanReader</code> and <code>BsonSpanWriter</code> over <code>Span&lt;byte&gt;</code>.</li>
        <li><strong>Pooled and stack buffers</strong>: <code>ArrayPool</code> and <code>stackalloc</code> for temporary buffers; a transaction that writes the same page again reuses its WAL cache buffer.</li>
        <li><strong>Source generators</strong>: mapping code is generated at compile time, with no reflection per document.</li>
        <li><strong>Group commit</strong>: one background writer appends the WAL records of up to 64 pending commits in one write and one flush; with <code>WalSyncMode.EveryCommit</code> the batch shares one disk sync.</li>
        <li><strong>Against LiteDB</strong>: LiteDB maps documents with reflection; BLite's generated mappers avoid that cost on every document read and written.</li>
      </ul>
    </section>

    <section>
      <h2>Running the benchmarks</h2>
      <pre><code><span class="comment"># Full BenchmarkDotNet run (all engines, all categories)</span>
dotnet run -c Release --project tests/BLite.Benchmark

<span class="comment"># One category</span>
dotnet run -c Release --project tests/BLite.Benchmark -- --filter "*Insert*"
dotnet run -c Release --project tests/BLite.Benchmark -- --filter "*Read*"
dotnet run -c Release --project tests/BLite.Benchmark -- --filter "*Olap*"

<span class="comment"># Results are written to BenchmarkDotNet.Artifacts/results/</span></code></pre>
    </section>

    <div class="info-box">
      <div class="info-header">Full report</div>
      <p>Error margins, standard deviations, GC counts and the raw BenchmarkDotNet output are in <a href="https://github.com/EntglDb/BLite/blob/main/BENCHMARKS.md" target="_blank" rel="noopener">BENCHMARKS.md</a>.</p>
    </div>
  </div>
</template>

<style scoped>
.doc-page--wide { max-width: 880px; }

.summary {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(160px, 1fr));
  gap: 1px;
  margin: 16px 0 8px;
  background: var(--hairline);
  border: 1px solid var(--hairline);
  border-radius: 12px;
  overflow: hidden;
}

.summary-item {
  padding: 16px 20px;
  background: var(--bg-card);
}

.summary-value {
  font-family: var(--font-mono);
  font-size: 24px;
  font-weight: 500;
  line-height: 1.2;
  color: var(--text-primary);
  font-variant-numeric: tabular-nums;
}

.summary-label {
  margin-top: 4px;
  font-size: 13px;
  color: var(--text-muted);
}

.bench td:not(:first-child),
.bench th:not(:first-child) {
  font-family: var(--font-mono);
  font-size: 13px;
  text-align: right;
  white-space: nowrap;
}

.bench th:not(:first-child) {
  font-family: var(--font-sans);
  font-size: 14px;
}

.bench tr.is-blite td {
  color: var(--text-primary);
  background: var(--bg-card);
}

.bench tr.is-blite td:first-child {
  box-shadow: inset 2px 0 0 var(--blite-red-ink);
  font-weight: 500;
}
</style>
