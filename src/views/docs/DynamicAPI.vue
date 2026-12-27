<template>
  <div class="doc-page">
    <h1>Schema-less API</h1>
    <p class="lead">
      When compile-time types are not available (server-side processing, migrations, scripting, interop),
      BLite exposes a schema-less BSON API through <code>BLiteEngine</code> and <code>DynamicCollection</code>.
      It runs on the same storage engine as the typed API: the same pages, WAL, B-tree, vector, spatial and full-text indexes.
    </p>

    <div class="info-box">
      <div class="info-header">Two APIs, one engine</div>
      <div class="table-wrap">
        <table>
          <thead>
            <tr><th></th><th>DocumentDbContext</th><th>BLiteEngine</th></tr>
          </thead>
          <tbody>
            <tr><td>Documents</td><td>Your C# types, checked at compile time</td><td><code>BsonDocument</code>, checked at run time</td></tr>
            <tr><td>Mapping</td><td>Source-generated mappers, no reflection</td><td>None needed</td></tr>
            <tr><td>Queries</td><td>LINQ <code>IQueryable</code></td><td><router-link to="/docs/blql">BLQL</router-link>, predicates, index range scans</td></tr>
            <tr><td>Documents larger than a page</td><td>Yes, in overflow pages</td><td>Read: yes. Write: no, one page at most</td></tr>
            <tr><td>Storage file</td><td colspan="2">The same file; both APIs can open it</td></tr>
          </tbody>
        </table>
      </div>
    </div>

    <section>
      <h2>Entry point</h2>
      <pre><code><span class="keyword">using var</span> engine = <span class="keyword">new</span> <span class="type">BLiteEngine</span>(<span class="string">"data.db"</span>);

<span class="comment">// Open or create a schema-less collection (ObjectId keys by default)</span>
<span class="keyword">var</span> orders = engine.GetOrCreateCollection(<span class="string">"orders"</span>, <span class="type">BsonIdType</span>.ObjectId);

<span class="comment">// List all collections</span>
<span class="type">IReadOnlyList</span>&lt;<span class="keyword">string</span>&gt; names = engine.ListCollections();

<span class="comment">// Drop a collection</span>
<span class="keyword">bool</span> dropped = engine.DropCollection(<span class="string">"orders"</span>);</code></pre>
      <p>
        Every data method is async; the synchronous <code>Insert</code>, <code>FindById</code>, <code>Find</code> and their bulk variants were removed in 4.0.
      </p>
    </section>

    <section>
      <h2>Insert</h2>
      <pre><code><span class="comment">// Build a BsonDocument; field names go into the engine's shared dictionary</span>
<span class="keyword">var</span> doc = orders.CreateDocument(
    [<span class="string">"status"</span>, <span class="string">"total"</span>, <span class="string">"currency"</span>],
    b =&gt; b
        .AddString(<span class="string">"status"</span>,   <span class="string">"pending"</span>)
        .AddDouble(<span class="string">"total"</span>,    <span class="number">199.99</span>)
        .AddString(<span class="string">"currency"</span>, <span class="string">"EUR"</span>));

<span class="type">BsonId</span> id = <span class="keyword">await</span> orders.InsertAsync(doc, ct);

<span class="comment">// Bulk insert (one transaction)</span>
<span class="type">List</span>&lt;<span class="type">BsonId</span>&gt; ids = <span class="keyword">await</span> orders.InsertBulkAsync([doc1, doc2, doc3], ct);</code></pre>
      <div class="note-box">
        <p>
          A schema-less document must fit in one page: about 16 KB of BSON with the default page size.
          A larger one is rejected with <code>BLiteValidationException</code>. Typed collections store larger documents in overflow pages;
          since 5.4.0 the schema-less API reads those too, so such a collection can be read and queried here (and in BLite Studio).
        </p>
      </div>
    </section>

    <section>
      <h2>Read</h2>

      <h3>Primary-key lookup</h3>
      <pre><code><span class="type">BsonDocument</span>? doc = <span class="keyword">await</span> orders.FindByIdAsync(id, ct);</code></pre>

      <h3>Full collection scan</h3>
      <pre><code><span class="keyword">await foreach</span> (<span class="keyword">var</span> d <span class="keyword">in</span> orders.FindAllAsync(ct)) { ... }</code></pre>

      <h3>Predicate filter</h3>
      <pre><code><span class="keyword">await foreach</span> (<span class="keyword">var</span> d <span class="keyword">in</span> orders.FindAsync(
    d =&gt; d.TryGetString(<span class="string">"status"</span>, <span class="keyword">out var</span> s) &amp;&amp; s == <span class="string">"pending"</span>, ct)) { ... }</code></pre>

      <h3>Raw-bytes predicate scan</h3>
      <p><code>ScanAsync</code> hands the predicate a <code>BsonSpanReader</code> over the stored bytes, so a document is materialized only when it matches:</p>
      <pre><code><span class="keyword">await foreach</span> (<span class="keyword">var</span> d <span class="keyword">in</span> orders.ScanAsync(reader =&gt;
{
    reader.ReadDocumentSize();
    <span class="keyword">while</span> (reader.Remaining &gt; <span class="number">0</span>)
    {
        <span class="keyword">var</span> type = reader.ReadBsonType();
        <span class="keyword">if</span> (type == <span class="type">BsonType</span>.EndOfDocument) <span class="keyword">break</span>;
        <span class="keyword">if</span> (reader.ReadElementHeader() == <span class="string">"status"</span>)
            <span class="keyword">return</span> type == <span class="type">BsonType</span>.String &amp;&amp; reader.ReadString() == <span class="string">"shipped"</span>;
        reader.SkipValue(type);
    }
    <span class="keyword">return false</span>;
})) { ... }</code></pre>

      <h3>B-tree range query</h3>
      <pre><code><span class="keyword">await foreach</span> (<span class="keyword">var</span> d <span class="keyword">in</span> orders.QueryIndexAsync(<span class="string">"idx_placed_at"</span>, minDate, maxDate)) { ... }

<span class="comment">// Descending</span>
<span class="keyword">await foreach</span> (<span class="keyword">var</span> d <span class="keyword">in</span> orders.QueryIndexAsync(<span class="string">"idx_total"</span>, <span class="number">100</span>, <span class="number">500</span>, ascending: <span class="keyword">false</span>)) { ... }</code></pre>
      <p>
        Bounds are inclusive; <code>null</code> leaves a side open. Numeric bounds match values of every numeric type by exact value:
        <code>QueryIndexAsync(name, 1, 2.5)</code> returns documents whose value is an Int32, Int64, Double or Decimal128 from 1 to 2.5.
        A <code>bool</code> bound matches Boolean values. Since 5.4.0 a <code>long</code> bound is a number, not a date:
        pass <code>DateTime</code> or <code>DateTimeOffset</code> for date fields.
      </p>

      <h3>Count</h3>
      <pre><code><span class="keyword">int</span> total = <span class="keyword">await</span> orders.CountAsync(ct);</code></pre>

      <h3>Read fields from a BsonDocument</h3>
      <pre><code><span class="keyword">if</span> (doc <span class="keyword">is not null</span>)
{
    <span class="keyword">string</span> status = doc.GetValue(<span class="string">"status"</span>).AsString;   <span class="comment">// GetValue returns BsonValue.Null when the field is missing</span>
    <span class="keyword">double</span> total  = doc.GetValue(<span class="string">"total"</span>).AsDouble;    <span class="comment">// As* throws when the stored type differs</span>
    doc.TryGetId(<span class="keyword">out</span> <span class="type">BsonId</span> docId);

    <span class="keyword">if</span> (doc.TryGetString(<span class="string">"nickname"</span>, <span class="keyword">out var</span> nickname)) { ... }   <span class="comment">// no exception when absent</span>
}</code></pre>
    </section>

    <section>
      <h2>Vector, spatial and full-text search</h2>
      <pre><code><span class="comment">// Vector similarity (HNSW)</span>
<span class="keyword">await foreach</span> (<span class="keyword">var</span> d <span class="keyword">in</span> orders.VectorSearchAsync(<span class="string">"idx_embedding"</span>, queryVector, k: <span class="number">10</span>)) { ... }

<span class="comment">// Proximity: (latitude, longitude), radius in km</span>
<span class="keyword">await foreach</span> (<span class="keyword">var</span> d <span class="keyword">in</span> orders.NearAsync(<span class="string">"idx_location"</span>, (<span class="number">45.46</span>, <span class="number">9.18</span>), radiusKm: <span class="number">5.0</span>)) { ... }

<span class="comment">// Bounding box: (minLat, minLon), (maxLat, maxLon)</span>
<span class="keyword">await foreach</span> (<span class="keyword">var</span> d <span class="keyword">in</span> orders.WithinAsync(<span class="string">"idx_location"</span>, (<span class="number">45.0</span>, <span class="number">9.0</span>), (<span class="number">46.0</span>, <span class="number">10.0</span>))) { ... }

<span class="comment">// Full-text (BM25), on an index created with CreateFullTextIndexAsync</span>
<span class="keyword">await foreach</span> (<span class="keyword">var</span> hit <span class="keyword">in</span> notes.FullTextSearchAsync(<span class="string">"idx_body"</span>, <span class="string">"embedded database"</span>, k: <span class="number">10</span>))
    Console.WriteLine(<span class="string">$"{hit.Score:F2}"</span>);</code></pre>
      <p>Full-text search arrived in 5.3.0; analysis and ranking are described on the <router-link to="/docs/full-text-search">full-text search</router-link> page.</p>
    </section>

    <section>
      <h2>Vector source configuration</h2>
      <p>
        A <code>VectorSourceConfig</code> stored in the collection metadata records which fields make up the text you send to an
        embedding model, so every indexer and retriever builds the same input string.
      </p>
      <pre><code><span class="keyword">using</span> BLite.Core.Storage;
<span class="keyword">using</span> BLite.Core.Text;

<span class="comment">// 1. Choose the fields, with an optional prefix or suffix each</span>
<span class="keyword">var</span> config = <span class="keyword">new</span> <span class="type">VectorSourceConfig</span>();
config.Fields.Add(<span class="keyword">new</span> <span class="type">VectorSourceField</span> { Path = <span class="string">"title"</span> });
config.Fields.Add(<span class="keyword">new</span> <span class="type">VectorSourceField</span> { Path = <span class="string">"content"</span> });
config.Fields.Add(<span class="keyword">new</span> <span class="type">VectorSourceField</span> { Path = <span class="string">"tags"</span>, Prefix = <span class="string">"tags: "</span> });

<span class="comment">// 2. Store it in the collection metadata</span>
engine.SetVectorSource(<span class="string">"documents"</span>, config);

<span class="comment">// 3. Read it back later</span>
<span class="keyword">var</span> saved = engine.GetVectorSource(<span class="string">"documents"</span>);

<span class="comment">// 4. Build the embedding text for a document</span>
<span class="keyword">string</span> text = <span class="type">TextNormalizer</span>.BuildEmbeddingText(doc, saved!);   <span class="comment">// normalized "path:value" pairs</span>
<span class="keyword">string</span> raw  = saved!.BuildText(doc);                             <span class="comment">// values joined with Separator (default " ")</span></code></pre>
    </section>

    <section>
      <h2>Update and delete</h2>
      <pre><code><span class="keyword">bool</span> updated = <span class="keyword">await</span> orders.UpdateAsync(id, newDoc, ct);
<span class="keyword">bool</span> deleted = <span class="keyword">await</span> orders.DeleteAsync(id, ct);

<span class="comment">// Bulk (one transaction)</span>
<span class="keyword">int</span> updatedCount = <span class="keyword">await</span> orders.UpdateBulkAsync([(id1, doc1), (id2, doc2)], ct);
<span class="keyword">int</span> deletedCount = <span class="keyword">await</span> orders.DeleteBulkAsync([id1, id2, id3], ct);

<span class="comment">// Remove every document, keep the collection and its indexes</span>
<span class="keyword">int</span> removed = <span class="keyword">await</span> orders.TruncateAsync(ct);</code></pre>
    </section>

    <section>
      <h2>Upsert</h2>
      <p>
        <code>UpsertAsync</code> inserts a document if its <code>_id</code> is unset or not present in the collection, and otherwise
        replaces the stored document with that id. Each document is resolved with a single primary-index lookup inside one
        transaction, not with a <code>FindByIdAsync</code> followed by a separate insert or update.
      </p>
      <pre><code><span class="comment">// New document (no _id, or an _id not yet stored): inserted</span>
<span class="type">UpsertResult</span>&lt;<span class="type">BsonId</span>&gt; inserted = <span class="keyword">await</span> orders.UpsertAsync(newDoc, ct);
Console.WriteLine(inserted.Inserted); <span class="comment">// true</span>

<span class="comment">// Existing document: replaced in place, no duplicate-key error</span>
<span class="type">UpsertResult</span>&lt;<span class="type">BsonId</span>&gt; replaced = <span class="keyword">await</span> orders.UpsertAsync(existingDoc, ct);
Console.WriteLine(replaced.Inserted); <span class="comment">// false</span>

<span class="comment">// Bulk (one transaction), each document resolved in order</span>
<span class="type">List</span>&lt;<span class="type">UpsertResult</span>&lt;<span class="type">BsonId</span>&gt;&gt; results = <span class="keyword">await</span> orders.UpsertBulkAsync([doc1, doc2, doc3], ct);</code></pre>
    </section>

    <section>
      <h2>Index management</h2>
      <pre><code><span class="comment">// B-tree secondary index; the default name is "idx_" + the lower-cased path</span>
<span class="keyword">await</span> orders.CreateIndexAsync(<span class="string">"status"</span>);                       <span class="comment">// idx_status</span>
<span class="keyword">await</span> orders.CreateIndexAsync(<span class="string">"order_number"</span>, unique: <span class="keyword">true</span>);

<span class="comment">// Nested path (dot notation)</span>
<span class="keyword">await</span> orders.CreateIndexAsync(<span class="string">"shipping.city"</span>);                <span class="comment">// doc["shipping"]["city"]</span>
<span class="keyword">await</span> orders.CreateIndexAsync(<span class="string">"customer.address.zip"</span>);         <span class="comment">// any depth</span>

<span class="comment">// Vector (HNSW), spatial (R-tree) and full-text indexes, nested paths included</span>
<span class="keyword">await</span> orders.CreateVectorIndexAsync(<span class="string">"embedding"</span>, dimensions: <span class="number">1536</span>, metric: <span class="type">VectorMetric</span>.Cosine);
<span class="keyword">await</span> orders.CreateSpatialIndexAsync(<span class="string">"store.location"</span>);
<span class="keyword">await</span> notes.CreateFullTextIndexAsync(<span class="string">"body"</span>);

<span class="comment">// Introspect and drop</span>
<span class="type">IReadOnlyList</span>&lt;<span class="keyword">string</span>&gt; indexes = orders.ListIndexes();
<span class="keyword">bool</span> dropped = orders.DropIndex(<span class="string">"idx_status"</span>);</code></pre>

      <p>
        A unique index rejects a second document with the same value (<code>InvalidOperationException</code>).
        A schema-less index also indexes an explicit BSON <code>null</code>, so a unique index accepts only one.
      </p>

      <h3>Index keys since 5.4.0</h3>
      <ul>
        <li>All numbers share one key order: <code>5</code>, <code>5L</code>, <code>5.0</code> and <code>5.00m</code> are the same key, and a range over numbers covers every numeric type.</li>
        <li>Decimal128 and Boolean values are indexed.</li>
        <li>Indexes written by an earlier version are rebuilt once, on the first read-write open (a full pass over the collection). A read-only open does not rebuild; it scans instead.</li>
        <li>A unique index that already holds numerically equal values (5 and 5.0, or -0.0 and 0.0) cannot be rebuilt, and the collection does not open until the duplicates are removed with 5.3.</li>
        <li>Going back to 5.3 after the first 5.4 open is not supported: 5.3 opens the file but answers wrongly from the rebuilt indexes.</li>
      </ul>

      <div class="info-box">
        <div class="info-header">Nested path indexes</div>
        <p>
          For a dot-separated path such as <code>"shipping.city"</code>, BLite registers each path component as a field name and
          follows the path in each document. A document whose intermediate value is missing or <code>null</code> is skipped without an error.
        </p>
        <pre><code><span class="keyword">var</span> doc = orders.CreateDocument(
    [<span class="string">"status"</span>, <span class="string">"total"</span>, <span class="string">"shipping"</span>, <span class="string">"city"</span>, <span class="string">"country"</span>],
    b =&gt; b
        .AddString(<span class="string">"status"</span>, <span class="string">"pending"</span>)
        .AddDouble(<span class="string">"total"</span>,  <span class="number">99.0</span>)
        .AddDocument(<span class="string">"shipping"</span>, inner =&gt; inner
            .AddString(<span class="string">"city"</span>,    <span class="string">"Milan"</span>)
            .AddString(<span class="string">"country"</span>, <span class="string">"IT"</span>)));

<span class="keyword">await</span> orders.InsertAsync(doc);

<span class="keyword">await foreach</span> (<span class="keyword">var</span> d <span class="keyword">in</span> orders.QueryIndexAsync(<span class="string">"idx_shipping.city"</span>, <span class="string">"Milan"</span>, <span class="string">"Milan"</span>)) { ... }</code></pre>
      </div>
    </section>

    <section>
      <h2>Collections of a DocumentDbContext</h2>
      <p>
        <code>BLiteEngine</code> can open a file written by a <code>DocumentDbContext</code> and change its documents. Since 5.5.0 such
        a write updates the typed indexes with the keys the application would write. Before, it left them wrong, and typed queries
        missed documents or returned stale ones.
      </p>
      <ul>
        <li>
          If the key cannot be derived, the write throws <code>BLiteValidationException</code> and changes nothing. This happens for a
          field that belongs to a compound index, or whose property is renamed or has a value converter. Updates that leave those
          fields alone go through.
        </li>
        <li>Queries here do not use typed indexes: they scan the documents, which is slower on large collections.</li>
        <li>
          Indexes damaged by earlier versions are repaired the first time a <code>DocumentDbContext</code> of 5.5 opens the collection.
          A read-only database is not repaired.
        </li>
      </ul>
    </section>

    <section>
      <h2>Sessions</h2>
      <p>
        <code>engine.OpenSession()</code> returns a <code>BLiteSession</code> with its own transaction context, for a server that shares
        one engine between clients. Since 5.4.0 a session uses the engine's own <code>DynamicCollection</code> instances: an index created
        through the engine or through a session applies to every write, and disposing a session leaves the engine's collections alone.
        See <router-link to="/docs/transactions">Transactions</router-link> for conflicts between sessions.
      </p>
    </section>

    <section>
      <h2>JSON interop</h2>
      <p>
        <code>BsonJsonConverter</code> (in <code>BLite.Bson</code>) converts between JSON and BSON with <code>System.Text.Json</code>.
        To parse JSON into a document you can insert, the converter needs the engine's field-name dictionary.
      </p>

      <h3>Ingest a JSON payload</h3>
      <pre><code><span class="keyword">using</span> System.Collections.Concurrent;
<span class="keyword">using</span> BLite.Bson;

<span class="comment">// BLiteEngine exposes the dictionaries as read-only interfaces; the converter takes the</span>
<span class="comment">// underlying ConcurrentDictionary instances (the pattern BLite.Server uses)</span>
<span class="keyword">var</span> keyMap     = (<span class="type">ConcurrentDictionary</span>&lt;<span class="keyword">string</span>, <span class="keyword">ushort</span>&gt;)engine.GetKeyMap();
<span class="keyword">var</span> reverseMap = (<span class="type">ConcurrentDictionary</span>&lt;<span class="keyword">ushort</span>, <span class="keyword">string</span>&gt;)engine.GetKeyReverseMap();

<span class="keyword">string</span> json = <span class="string">"""{ "status": "pending", "total": 199.99 }"""</span>;
<span class="type">BsonDocument</span> doc = <span class="type">BsonJsonConverter</span>.FromJson(json, keyMap, reverseMap);
<span class="type">BsonId</span> id = <span class="keyword">await</span> orders.InsertAsync(doc);</code></pre>

      <h3>Export a document as JSON</h3>
      <pre><code><span class="type">BsonDocument</span>? doc = <span class="keyword">await</span> orders.FindByIdAsync(id);

<span class="keyword">if</span> (doc <span class="keyword">is not null</span>)
{
    <span class="keyword">string</span> json    = <span class="type">BsonJsonConverter</span>.ToJson(doc);                    <span class="comment">// indented</span>
    <span class="keyword">string</span> compact = <span class="type">BsonJsonConverter</span>.ToJson(doc, indented: <span class="keyword">false</span>);
}</code></pre>

      <p>The full JSON and BSON type mapping is on the <router-link to="/docs/converters">Converters</router-link> page.</p>
    </section>

    <section>
      <h2>API reference</h2>
      <h3>BLiteEngine</h3>
      <div class="table-wrap">
        <table>
          <thead>
            <tr><th>Method</th><th>Description</th></tr>
          </thead>
          <tbody>
            <tr><td><code>GetOrCreateCollection(name, idType)</code></td><td>Opens or creates a <code>DynamicCollection</code></td></tr>
            <tr><td><code>GetCollection(name)</code></td><td>An existing collection, or <code>null</code></td></tr>
            <tr><td><code>ListCollections()</code></td><td>All collection names</td></tr>
            <tr><td><code>DropCollection(name)</code></td><td>Deletes a collection and its data; returns <code>bool</code></td></tr>
            <tr><td><code>TruncateCollectionAsync(name, ct)</code></td><td>Removes every document; returns the count</td></tr>
            <tr><td><code>CreateDocument(fields, builder)</code></td><td>Builds a <code>BsonDocument</code> with the engine's field dictionary</td></tr>
            <tr><td><code>RegisterKeys(fieldNames)</code></td><td>Adds field names to the shared dictionary</td></tr>
            <tr><td><code>GetKeyMap()</code> / <code>GetKeyReverseMap()</code></td><td>The field-name dictionary, name to ID and ID to name</td></tr>
            <tr><td><code>InsertAsync(collection, doc, ct)</code></td><td>Insert; returns <code>BsonId</code></td></tr>
            <tr><td><code>InsertBulkAsync(collection, docs, ct)</code></td><td>Bulk insert in one transaction; returns <code>List&lt;BsonId&gt;</code></td></tr>
            <tr><td><code>FindByIdAsync(collection, id, ct)</code></td><td>Primary-key lookup</td></tr>
            <tr><td><code>FindAllAsync(collection, ct)</code></td><td>Full scan as <code>IAsyncEnumerable&lt;BsonDocument&gt;</code></td></tr>
            <tr><td><code>FindAsync(collection, predicate, ct)</code></td><td>Predicate filter as <code>IAsyncEnumerable&lt;BsonDocument&gt;</code></td></tr>
            <tr><td><code>UpdateAsync(collection, id, doc, ct)</code></td><td>Replaces a document; returns <code>bool</code></td></tr>
            <tr><td><code>UpdateBulkAsync(collection, updates, ct)</code></td><td>Bulk update in one transaction; returns <code>int</code></td></tr>
            <tr><td><code>DeleteAsync(collection, id, ct)</code></td><td>Deletes a document; returns <code>bool</code></td></tr>
            <tr><td><code>DeleteBulkAsync(collection, ids, ct)</code></td><td>Bulk delete in one transaction; returns <code>int</code></td></tr>
            <tr><td><code>OpenSession()</code></td><td>A <code>BLiteSession</code> with its own transaction context</td></tr>
          </tbody>
        </table>
      </div>

      <h3>DynamicCollection</h3>
      <div class="table-wrap">
        <table>
          <thead>
            <tr><th>Method</th><th>Returns</th></tr>
          </thead>
          <tbody>
            <tr><td><code>CreateDocument(fields, builder)</code></td><td><code>BsonDocument</code>; the builder supports <code>AddDocument(name, inner =&gt; ...)</code> for embedded documents</td></tr>
            <tr><td><code>InsertAsync(doc, ct)</code></td><td><code>ValueTask&lt;BsonId&gt;</code></td></tr>
            <tr><td><code>InsertBulkAsync(docs, ct)</code></td><td><code>ValueTask&lt;List&lt;BsonId&gt;&gt;</code></td></tr>
            <tr><td><code>FindByIdAsync(id, ct)</code></td><td><code>ValueTask&lt;BsonDocument?&gt;</code></td></tr>
            <tr><td><code>FindAllAsync(ct)</code></td><td><code>IAsyncEnumerable&lt;BsonDocument&gt;</code></td></tr>
            <tr><td><code>FindAsync(predicate, ct)</code></td><td><code>IAsyncEnumerable&lt;BsonDocument&gt;</code></td></tr>
            <tr><td><code>ScanAsync(predicate)</code></td><td><code>IAsyncEnumerable&lt;BsonDocument&gt;</code>, filtered on raw bytes</td></tr>
            <tr><td><code>QueryIndexAsync(name, min, max, ascending)</code></td><td><code>IAsyncEnumerable&lt;BsonDocument&gt;</code></td></tr>
            <tr><td><code>VectorSearchAsync(name, vector, k, efSearch)</code></td><td><code>IAsyncEnumerable&lt;BsonDocument&gt;</code></td></tr>
            <tr><td><code>NearAsync(name, center, radiusKm)</code></td><td><code>IAsyncEnumerable&lt;BsonDocument&gt;</code></td></tr>
            <tr><td><code>WithinAsync(name, min, max)</code></td><td><code>IAsyncEnumerable&lt;BsonDocument&gt;</code></td></tr>
            <tr><td><code>FullTextSearchAsync(name, query, k, matchAllTerms, ct)</code></td><td><code>IAsyncEnumerable&lt;FullTextSearchResult&lt;BsonDocument&gt;&gt;</code></td></tr>
            <tr><td><code>CountAsync(ct)</code></td><td><code>Task&lt;int&gt;</code></td></tr>
            <tr><td><code>UpdateAsync(id, doc, ct)</code></td><td><code>ValueTask&lt;bool&gt;</code></td></tr>
            <tr><td><code>UpdateBulkAsync(updates, ct)</code></td><td><code>ValueTask&lt;int&gt;</code></td></tr>
            <tr><td><code>UpsertAsync(doc, ct)</code></td><td><code>ValueTask&lt;UpsertResult&lt;BsonId&gt;&gt;</code>: one primary-index lookup, insert or replace</td></tr>
            <tr><td><code>UpsertBulkAsync(docs, ct)</code></td><td><code>ValueTask&lt;List&lt;UpsertResult&lt;BsonId&gt;&gt;&gt;</code></td></tr>
            <tr><td><code>DeleteAsync(id, ct)</code></td><td><code>ValueTask&lt;bool&gt;</code></td></tr>
            <tr><td><code>DeleteBulkAsync(ids, ct)</code></td><td><code>ValueTask&lt;int&gt;</code></td></tr>
            <tr><td><code>TruncateAsync(ct)</code></td><td><code>Task&lt;int&gt;</code></td></tr>
            <tr><td><code>CreateIndexAsync</code> / <code>CreateVectorIndexAsync</code> / <code>CreateSpatialIndexAsync</code> / <code>CreateFullTextIndexAsync</code></td><td><code>Task</code>; take top-level fields or dot-notation paths (e.g. <code>"shipping.city"</code>)</td></tr>
            <tr><td><code>DropIndex(name)</code></td><td><code>bool</code></td></tr>
            <tr><td><code>ListIndexes()</code></td><td><code>IReadOnlyList&lt;string&gt;</code></td></tr>
            <tr><td><code>Watch(capturePayload)</code> / <code>Watch(WatchOptions)</code></td><td><code>IObservable&lt;BsonChangeEvent&gt;</code>: live changes. The default is metadata only (ID and operation); <code>capturePayload: true</code> adds the document</td></tr>
          </tbody>
        </table>
      </div>
    </section>
  </div>
</template>
