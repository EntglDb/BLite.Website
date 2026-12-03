<template>
  <div class="doc-page">
    <h1>TimeSeries</h1>
    <p class="lead">
      A dedicated append-only page type for time-ordered data. Expired data is dropped a whole page at a time,
      and pruning runs inside inserts: there is no background thread.
      The schema-less API arrived in 1.12; the typed <code>HasTimeSeries</code> configuration in 3.3.0.
    </p>

    <div class="info-box">
      <div class="info-header">How it works</div>
      <p>
        When a collection is marked as TimeSeries, every new insert goes to a chain of
        <strong>TimeSeries pages</strong> instead of slotted data pages.
        Each page packs BSON documents one after another and records the newest timestamp in its header.
        Pruning walks the chain from the oldest page and frees every page whose newest entry is past the retention window,
        without reading the documents themselves.
      </p>
    </div>

    <section>
      <h2>Page layout</h2>
      <div class="table-wrap">
        <table>
          <thead><tr><th>Offset</th><th>Size</th><th>Field</th></tr></thead>
          <tbody>
            <tr><td><span class="offset">0–31</span></td><td>32 B</td><td>Standard <code>PageHeader</code> (<code>PageType.TimeSeries = 12</code>)</td></tr>
            <tr><td><span class="offset">32–39</span></td><td>8 B</td><td><code>LastTimestamp</code>: ticks of the newest entry on the page</td></tr>
            <tr><td><span class="offset">40–43</span></td><td>4 B</td><td><code>EntryCount</code>: number of BSON documents stored</td></tr>
            <tr><td><span class="offset">44–47</span></td><td>4 B</td><td>Reserved</td></tr>
            <tr><td><span class="offset">48+</span></td><td>variable</td><td>BSON documents packed back to back (no slots, no gaps)</td></tr>
          </tbody>
        </table>
      </div>
    </section>

    <section>
      <h2>Enabling TimeSeries: typed API (DocumentDbContext)</h2>
      <p>Configure a typed collection with <code>HasTimeSeries</code> in <code>OnModelCreating</code>:</p>
      <pre><code><span class="keyword">public record</span> <span class="type">SensorReading</span>
{
    <span class="keyword">public</span> <span class="type">ObjectId</span>  Id        { <span class="keyword">get</span>; <span class="keyword">set</span>; }
    <span class="keyword">public string</span>    SensorId  { <span class="keyword">get</span>; <span class="keyword">set</span>; } = <span class="string">""</span>;
    <span class="keyword">public double</span>    Value     { <span class="keyword">get</span>; <span class="keyword">set</span>; }
    <span class="keyword">public</span> <span class="type">DateTime</span>  Timestamp { <span class="keyword">get</span>; <span class="keyword">set</span>; }
}

<span class="keyword">public partial class</span> <span class="type">MyDbContext</span> : <span class="type">DocumentDbContext</span>
{
    <span class="keyword">public</span> <span class="type">DocumentCollection</span>&lt;<span class="type">ObjectId</span>, <span class="type">SensorReading</span>&gt; SensorReadings { <span class="keyword">get</span>; <span class="keyword">set</span>; } = <span class="keyword">null</span>!;

    <span class="keyword">protected override void</span> OnModelCreating(<span class="type">ModelBuilder</span> modelBuilder)
    {
        modelBuilder.Entity&lt;<span class="type">SensorReading</span>&gt;()
            .ToCollection(<span class="string">"sensor_readings"</span>)
            .HasTimeSeries(r =&gt; r.Timestamp, retention: <span class="type">TimeSpan</span>.FromDays(<span class="number">7</span>));
    }
}

<span class="comment">// Insert as usual: the document goes to TimeSeries pages</span>
<span class="keyword">await</span> db.SensorReadings.InsertAsync(<span class="keyword">new</span> <span class="type">SensorReading</span>
{
    SensorId  = <span class="string">"sensor-42"</span>,
    Value     = <span class="number">23.5</span>,
    Timestamp = <span class="type">DateTime</span>.UtcNow
});

<span class="comment">// Prune now (tests, maintenance)</span>
<span class="keyword">await</span> db.SensorReadings.ForcePruneAsync();</code></pre>
    </section>

    <section>
      <h2>Enabling TimeSeries: schema-less API (DynamicCollection)</h2>
      <p>Call <code>SetTimeSeries</code> on a <code>DynamicCollection</code>, or <code>engine.SetTimeSeries(name, field, retention)</code>. The setting is saved in the collection metadata right away:</p>
      <pre><code><span class="keyword">using var</span> engine = <span class="keyword">new</span> <span class="type">BLiteEngine</span>(<span class="string">"iot.db"</span>);
<span class="keyword">var</span> sensors = engine.GetOrCreateCollection(<span class="string">"sensors"</span>);

<span class="comment">// 7-day retention; the first argument names the timestamp field.</span>
<span class="comment">// Pass "" to stamp each document with its insertion time.</span>
sensors.SetTimeSeries(<span class="string">"timestamp"</span>, <span class="type">TimeSpan</span>.FromDays(<span class="number">7</span>));</code></pre>
    </section>

    <section>
      <h2>Inserting time-stamped documents</h2>
      <p>
        After enabling TimeSeries, use the usual <code>InsertAsync</code>; inserts go to TimeSeries pages.
        The timestamp is read from the field named in <code>SetTimeSeries</code>;
        when the field is missing, BLite uses the current UTC time.
      </p>
      <pre><code><span class="keyword">var</span> doc = sensors.CreateDocument(
    [<span class="string">"deviceId"</span>, <span class="string">"temperature"</span>, <span class="string">"timestamp"</span>],
    b =&gt; b
        .AddString(<span class="string">"deviceId"</span>,      <span class="string">"sensor-42"</span>)
        .AddDouble(<span class="string">"temperature"</span>,   <span class="number">23.5</span>)
        .AddDateTime(<span class="string">"timestamp"</span>,   <span class="type">DateTime</span>.UtcNow));

<span class="keyword">await</span> sensors.InsertAsync(doc);</code></pre>

      <div class="note-box">
        <div class="info-header">Timestamp field types</div>
        <p>
          The timestamp field must hold a BSON <code>DateTime</code>, a <code>DateTimeOffset</code> or an <code>Int64</code> (ticks).
          Any other type is ignored and the insertion time is used instead.
        </p>
      </div>
    </section>

    <section>
      <h2>Automatic pruning</h2>
      <p>An insert into a TimeSeries collection runs the prune pass when either is true:</p>
      <ul>
        <li><strong>1 000 documents</strong> have been inserted since the last prune, or</li>
        <li><strong>5 minutes</strong> have passed since the last prune.</li>
      </ul>
      <p>
        The pass walks the page chain from the oldest end and frees every page whose
        <code>LastTimestamp</code> is older than <code>UtcNow − retention</code>.
        It stops at the first page that has not expired, so its cost grows with the pages it frees, not with the size of the collection.
        A page is freed only once its newest entry has expired, so a document can outlive the retention window until the rest of its page does.
      </p>
      <p>
        TimeSeries pruning is separate from the general <router-link to="/docs/gdpr">retention policies</router-link>
        (<code>MaxAge</code>, <code>MaxDocumentCount</code>, <code>MaxSizeBytes</code>), which delete individual documents from any collection.
      </p>
    </section>

    <section>
      <h2>Reading data</h2>
      <p>The usual read methods work on TimeSeries collections:</p>
      <pre><code><span class="comment">// Full scan: every document on the remaining pages</span>
<span class="keyword">await foreach</span> (<span class="keyword">var</span> d <span class="keyword">in</span> sensors.FindAllAsync()) { ... }

<span class="comment">// Lookup by _id through the primary B-tree</span>
<span class="keyword">var</span> doc = <span class="keyword">await</span> sensors.FindByIdAsync(id);

<span class="comment">// BLQL query (filter, sort, project)</span>
<span class="keyword">await foreach</span> (<span class="keyword">var</span> r <span class="keyword">in</span> sensors.Query(<span class="string">"""{ "deviceId": "sensor-42" }"""</span>)
                                  .Sort(<span class="string">"""{ "timestamp": -1 }"""</span>)
                                  .Take(<span class="number">100</span>)
                                  .AsAsyncEnumerable()) { ... }</code></pre>
    </section>

    <section>
      <h2>Force prune for tests and maintenance</h2>
      <p>
        To prune immediately, ignoring the 1 000-insert and 5-minute thresholds, call <code>ForcePruneAsync()</code>.
        It throws <code>InvalidOperationException</code> on a collection that is not a TimeSeries.
      </p>
      <pre><code><span class="keyword">await</span> sensors.ForcePruneAsync();</code></pre>
      <p>
        In <strong>BLite Studio</strong>, the TimeSeries tab has a <em>Force Prune</em> button next to the configuration form.
      </p>
    </section>

    <section>
      <h2>Checking the configuration</h2>
      <pre><code><span class="keyword">bool</span> isTs = sensors.IsTimeSeries;  <span class="comment">// true</span>

<span class="keyword">var</span> (retentionMs, ttlField) = sensors.GetTimeSeriesConfig();
<span class="comment">// retentionMs = 604800000  (7 days in ms)</span>
<span class="comment">// ttlField    = "timestamp"</span></code></pre>
      <p>On a collection that is not a TimeSeries, <code>GetTimeSeriesConfig()</code> returns <code>(0, null)</code>.</p>
    </section>

    <section>
      <h2>Caveats</h2>

      <div class="warning-box">
        <div class="warning-header">Converting an existing collection</div>
        <ul>
          <li><strong>Existing documents are not moved.</strong> They stay in their slotted pages and are never pruned.</li>
          <li><strong>Indexes stay valid</strong>: the primary B-tree and secondary indexes serve both old and new documents.</li>
          <li><strong>Only documents inserted after enabling TimeSeries</strong> go to TimeSeries pages and are pruned.</li>
          <li><strong>One-way</strong>: there is no API to turn TimeSeries mode off.</li>
        </ul>
      </div>

      <div class="note-box">
        <div class="info-header">Known limitation: index entries after pruning</div>
        <p>
          Pruning frees pages but does not remove the primary B-tree entries of the documents on them.
          A full scan skips documents whose page has been freed.
        </p>
      </div>
    </section>

    <section>
      <h2>BLite Studio</h2>
      <p>The <strong>TimeSeries</strong> tab in BLite Studio configures and monitors a collection:</p>
      <ul>
        <li>A status badge: TIME SERIES or STANDARD</li>
        <li>The timestamp field name</li>
        <li>The retention period, in days</li>
        <li>A <em>Save TimeSeries Configuration</em> button</li>
        <li>A <em>Force Prune</em> button, shown once TimeSeries is enabled</li>
        <li>A <strong>TS</strong> chip next to TimeSeries collections in the sidebar</li>
      </ul>
    </section>

    <section>
      <h2>Quick reference</h2>
      <h3>Typed API (DocumentDbContext), 3.3.0 and later</h3>
      <div class="table-wrap">
        <table>
          <thead><tr><th>API</th><th>Description</th></tr></thead>
          <tbody>
            <tr><td><code>.HasTimeSeries(x =&gt; x.Prop, retention)</code></td><td>Configures a typed collection as TimeSeries in <code>OnModelCreating</code></td></tr>
            <tr><td><code>collection.ForcePruneAsync()</code></td><td>Runs the prune pass now on a <code>DocumentCollection&lt;TId, T&gt;</code></td></tr>
            <tr><td><code>collection.InsertAsync(entity)</code></td><td>The usual insert; goes to TimeSeries pages</td></tr>
            <tr><td><code>collection.FindAllAsync()</code> / <code>FindByIdAsync(id)</code></td><td>The usual reads</td></tr>
          </tbody>
        </table>
      </div>

      <h3>Schema-less API (DynamicCollection), 1.12 and later</h3>
      <div class="table-wrap">
        <table>
          <thead><tr><th>API</th><th>Description</th></tr></thead>
          <tbody>
            <tr><td><code>SetTimeSeries(field, retention)</code></td><td>Enables TimeSeries mode; an empty <code>field</code> uses the insertion time</td></tr>
            <tr><td><code>IsTimeSeries</code></td><td><code>true</code> when the collection is in TimeSeries mode</td></tr>
            <tr><td><code>GetTimeSeriesConfig()</code></td><td>Returns <code>(RetentionPolicyMs, TtlFieldName)</code></td></tr>
            <tr><td><code>ForcePruneAsync()</code></td><td>Runs the prune pass now, ignoring the insert-count and time thresholds</td></tr>
            <tr><td><code>InsertAsync(doc)</code></td><td>The usual insert; goes to TimeSeries pages in TimeSeries mode</td></tr>
            <tr><td><code>FindAllAsync()</code> / BLQL <code>Query()</code></td><td>The usual reads, across TimeSeries and slotted pages</td></tr>
          </tbody>
        </table>
      </div>
    </section>
  </div>
</template>
