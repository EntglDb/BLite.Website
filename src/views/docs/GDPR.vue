<template>
  <div class="doc-page">
    <h1>GDPR compliance</h1>
    <p class="lead">Primitives for the obligations a database can help with: an Art. 30 inspection report, Art. 15/20 subject-data export, personal-data field tagging, retention policies, erasure on delete, and a Strict mode that checks the configuration at startup.</p>

    <section>
      <h2>Overview</h2>
      <p>The GDPR types live in the <code>BLite.Core.GDPR</code> namespace:</p>
      <ul>
        <li><strong>Personal data tagging</strong>: <code>[PersonalData]</code> marks the properties of a mapped type that hold personal data, with a sensitivity tier.</li>
        <li><strong>Inspection report</strong>: one call lists every collection with its personal-data fields, indexes and retention policy, and whether the database is encrypted and audited.</li>
        <li><strong>Subject data export</strong>: collects every document whose field equals a value, across collections, and writes it as JSON, CSV or a BSON stream (Art. 15/20).</li>
        <li><strong><code>GdprMode.Strict</code></strong>: at open, refuses a database without encryption and warns about a missing audit sink or retention policy.</li>
      </ul>
      <p>BLite provides the mechanisms; deciding what to export, erase or retain, and when, stays with your application.</p>
    </section>

    <section>
      <h2>Marking personal data</h2>
      <pre><code><span class="keyword">using</span> BLite.Core.GDPR;

<span class="keyword">public class</span> <span class="type">User</span>
{
    <span class="keyword">public</span> <span class="type">ObjectId</span> Id   { <span class="keyword">get</span>; <span class="keyword">set</span>; }
    <span class="keyword">public string</span>   Name { <span class="keyword">get</span>; <span class="keyword">set</span>; } = <span class="string">""</span>;

    [<span class="type">PersonalData</span>]                                         <span class="comment">// DataSensitivity.Personal (Art. 4(1))</span>
    <span class="keyword">public string</span> Email { <span class="keyword">get</span>; <span class="keyword">set</span>; } = <span class="string">""</span>;

    [<span class="type">PersonalData</span>(Sensitivity = <span class="type">DataSensitivity</span>.Sensitive)]  <span class="comment">// health, financial, ...</span>
    <span class="keyword">public string</span>? PhoneNumber { <span class="keyword">get</span>; <span class="keyword">set</span>; }

    [<span class="type">PersonalData</span>(IsTimestamp = <span class="keyword">true</span>)]                     <span class="comment">// the timestamp retention ages by</span>
    <span class="keyword">public</span> <span class="type">DateTime</span> CreatedAt { <span class="keyword">get</span>; <span class="keyword">set</span>; }
}</code></pre>
      <p><code>DataSensitivity</code> has three tiers: <code>Personal</code> (the default), <code>Sensitive</code> and <code>Special</code> (Art. 9 special-category data). The attribute is metadata only and adds no work on reads or writes; the source generator records the tagged fields, and the inspection report and Strict mode read them from there.</p>
    </section>

    <section>
      <h2>Art. 30: inspection report</h2>
      <p>Build a record of processing for one database:</p>
      <pre><code><span class="keyword">using</span> BLite.Core.GDPR;

<span class="type">DatabaseInspectionReport</span> report = engine.InspectDatabase();   <span class="comment">// or context.InspectDatabase()</span>

Console.WriteLine(<span class="string">$"Encrypted:     {report.IsEncrypted}"</span>);
Console.WriteLine(<span class="string">$"Audit enabled: {report.IsAuditEnabled}"</span>);
Console.WriteLine(<span class="string">$"Multi-file:    {report.IsMultiFileMode}"</span>);

<span class="keyword">foreach</span> (<span class="keyword">var</span> col <span class="keyword">in</span> report.Collections)
{
    Console.WriteLine(<span class="string">$"Collection: {col.Name}"</span>);
    Console.WriteLine(<span class="string">$"  Personal fields: {string.Join(", ", col.PersonalDataFields)}"</span>);
    Console.WriteLine(<span class="string">$"  Retention:       {col.RetentionPolicy?.MaxAge}"</span>);
}</code></pre>
      <p>The report is built from the catalog already in memory. <code>CollectionInfo.DocumentCount</code> is always 0 (counting would scan every collection), and <code>StorageSizeBytes</code> is filled only in the multi-file layout, where each collection has its own file.</p>
      <p>BLite.Server serves the same report at <code>GET /api/v1/{dbId}/gdpr/inspect</code> (requires the <code>Admin</code> permission).</p>
    </section>

    <section>
      <h2>Art. 15/20: subject data export</h2>
      <p>Collect every document of one data subject across collections:</p>
      <pre><code><span class="keyword">var</span> query = <span class="keyword">new</span> <span class="type">SubjectQuery</span>
{
    FieldName  = <span class="string">"email"</span>,
    FieldValue = <span class="type">BsonValue</span>.FromString(<span class="string">"alice@example.com"</span>),
    Format     = <span class="type">SubjectExportFormat</span>.Json          <span class="comment">// Json (default), Csv or Bson</span>
};

<span class="keyword">await using var</span> report = <span class="keyword">await</span> engine.ExportSubjectDataAsync(query);
<span class="keyword">await</span> report.WriteToFileAsync(<span class="string">"alice-export.json"</span>, query.Format);</code></pre>
      <p>Matches are held in memory per collection, so one report can be written in several formats without searching again. A collection with no match appears with an empty list, and a missing field produces an empty report, not an exception. To search only some collections, set <code>Collections</code>:</p>
      <pre><code>Collections = [<span class="string">"users"</span>, <span class="string">"orders"</span>]</code></pre>
      <p>BLite.Server: <code>POST /api/v1/{dbId}/{collection}/gdpr/export-subject</code> with body <code>{"fieldName":"email","fieldValue":"alice@example.com"}</code>.</p>
    </section>

    <section>
      <h2>Retention policies</h2>
      <p>Any collection, typed or schema-less, can carry a retention policy. It deletes documents older than <code>MaxAge</code>, or the oldest ones once the collection exceeds <code>MaxDocumentCount</code> or <code>MaxSizeBytes</code>. The policy is stored in the collection metadata and survives restarts.</p>
      <pre><code><span class="comment">// Typed: in OnModelCreating</span>
modelBuilder.Entity&lt;<span class="type">AuditEntry</span>&gt;()
    .HasRetentionPolicy(p =&gt; p
        .MaxAge(<span class="type">TimeSpan</span>.FromDays(<span class="number">90</span>))
        .OnField(x =&gt; x.CreatedAt)
        .TriggerOn(<span class="type">RetentionTrigger</span>.OnInsert | <span class="type">RetentionTrigger</span>.Scheduled));

<span class="comment">// Schema-less: on a DynamicCollection, or engine.SetRetentionPolicy("audit", ...)</span>
engine.GetOrCreateCollection(<span class="string">"audit"</span>)
    .SetRetentionPolicy(p =&gt; p.MaxAge(<span class="type">TimeSpan</span>.FromDays(<span class="number">90</span>)).OnField(<span class="string">"createdAt"</span>));

<span class="comment">// Run the policy now instead of waiting for a trigger</span>
<span class="keyword">await</span> ctx.AuditEntries.ForceApplyRetentionPolicyAsync();</code></pre>
      <ul>
        <li><code>OnInsert</code> (the default trigger) checks the policy after inserts; <code>Scheduled</code> runs it on a timer, every 5 minutes unless <code>ScheduleInterval</code> says otherwise.</li>
        <li>Documents without the timestamp field are never deleted for age. Without a timestamp field, the count and size limits delete in insertion order.</li>
        <li>Since 5.4.0 an <code>OnInsert</code> retention pass runs after the insert has committed. If its delete keeps losing a write-write conflict after the bounded retries, the pass is dropped and the next one applies the policy; the insert itself does not fail.</li>
      </ul>
    </section>

    <section>
      <h2>Erasure on delete</h2>
      <p>Deleting a document zero-fills the bytes it occupied on its page, and overflow pages are freed with a zeroed buffer. Like every write, the zeroed page reaches the database file at the next checkpoint; until then the file can still hold the old bytes. After erasing personal data, checkpoint explicitly:</p>
      <pre><code><span class="keyword">await</span> users.DeleteAsync(id);
<span class="keyword">await</span> engine.CheckpointAsync();

<span class="comment">// Optionally compact and zero-fill the free space of every page</span>
<span class="keyword">await</span> engine.VacuumAsync(<span class="keyword">new</span> <span class="type">VacuumOptions</span> { SecureErase = <span class="keyword">true</span> });   <span class="comment">// SecureErase defaults to true</span></code></pre>
    </section>

    <section>
      <h2>GdprMode.Strict</h2>
      <p>Strict mode validates the configuration once, when the engine or context opens:</p>
      <ul>
        <li>Without encryption it throws <code>InvalidOperationException</code>: a Strict database must be opened with <code>CryptoOptions</code>.</li>
        <li>It warns (through <code>System.Diagnostics.Trace</code>) when no audit sink is registered, and for each <code>[PersonalData]</code> collection without a retention policy.</li>
        <li>It reminds you that deleted documents are zeroed on their page and reach the file at the next checkpoint.</li>
      </ul>
      <p>Strict mode never deletes data, rotates keys or changes stored documents.</p>
      <pre><code><span class="keyword">var</span> kvOptions = <span class="keyword">new</span> <span class="type">BLiteKvOptions</span> { DefaultGdprMode = <span class="type">GdprMode</span>.Strict };

<span class="keyword">using var</span> engine = <span class="keyword">new</span> <span class="type">BLiteEngine</span>(<span class="string">"mydb.blite"</span>, <span class="keyword">new</span> <span class="type">CryptoOptions</span>(passphrase), kvOptions);</code></pre>
      <p>On a <code>DocumentDbContext</code>, an entity can opt in with <code>[GdprMode(GdprMode.Strict)]</code> or <code>HasGdprMode(GdprMode.Strict)</code>; if any entity is Strict, the whole context is validated as Strict.</p>
    </section>

    <section>
      <h2>GDPR page in BLite Studio</h2>
      <p>The web Studio of BLite.Server has a GDPR page at <code>/gdpr</code>:</p>
      <ul>
        <li>The Art. 30 inspection report: encryption, audit, personal-data fields and retention per collection</li>
        <li>A subject export form: enter a field name and value and download the JSON file</li>
        <li>Vacuum, to compact the database and reclaim free space</li>
      </ul>
    </section>
  </div>
</template>
