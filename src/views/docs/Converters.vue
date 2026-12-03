<template>
  <div class="doc-page">
    <h1>Converters</h1>
    <p class="lead">Two conversion tools: <code>ValueConverter</code> stores a value object (such as a typed id) as a primitive BSON value, and <code>BsonJsonConverter</code> translates between JSON and BLite's BSON documents using System.Text.Json.</p>

    <section>
      <h2>Overview</h2>
      <p>With a value converter an entity can use a strongly typed identifier (a value object) while the document stores a plain <code>string</code>, <code>int</code>, <code>long</code>, <code>Guid</code> or <code>ObjectId</code>.</p>
      <div class="info-box">
        <p>The source generator reads the <code>HasConversion</code> call and writes the conversion into the generated mapper: the converter is a field of the mapper and is called directly, without reflection.</p>
      </div>
    </section>

    <section>
      <h2>1. Define the value object</h2>
      <p>A <code>record</code> fits well: it has value equality and a short syntax.</p>
      <pre><code><span class="keyword">public record</span> <span class="type">OrderId</span>(<span class="keyword">string</span> Value);</code></pre>
    </section>

    <section>
      <h2>2. Implement the converter</h2>
      <p>Derive from <code>ValueConverter&lt;TModel, TProvider&gt;</code> (namespace <code>BLite.Core.Metadata</code>). The converter needs a public parameterless constructor.</p>
      <pre><code><span class="keyword">public class</span> <span class="type">OrderIdConverter</span> : <span class="type">ValueConverter</span>&lt;<span class="type">OrderId</span>, <span class="keyword">string</span>&gt;
{
    <span class="keyword">public override string</span> ConvertToProvider(<span class="type">OrderId</span> model) =&gt; model.Value;
    <span class="keyword">public override</span> <span class="type">OrderId</span> ConvertFromProvider(<span class="keyword">string</span> provider) =&gt; <span class="keyword">new</span> <span class="type">OrderId</span>(provider);
}</code></pre>
    </section>

    <section>
      <h2>3. Register the converter</h2>
      <p>Attach it to the property in <code>OnModelCreating</code>:</p>
      <pre><code><span class="keyword">protected override void</span> OnModelCreating(<span class="type">ModelBuilder</span> modelBuilder)
{
    modelBuilder.Entity&lt;<span class="type">Order</span>&gt;()
        .Property(x =&gt; x.Id)
        .HasConversion&lt;<span class="type">OrderIdConverter</span>&gt;();
}</code></pre>
    </section>

    <section>
      <h2>How it works</h2>
      <p>For a property with <code>HasConversion</code>, the generated mapper:</p>
      <ul>
        <li>Holds one instance of <code>OrderIdConverter</code>, created with the mapper.</li>
        <li>Converts <code>OrderId</code> to <code>string</code> when it writes the document.</li>
        <li>Converts the <code>string</code> back to <code>OrderId</code> when it reads it.</li>
        <li>Builds index keys from the converted value, so <code>FindByIdAsync</code> takes the value object directly.</li>
      </ul>
      <p>Converters work on the primary key and on other properties. A converter whose provider type the mapper cannot write produces a build warning and the property is skipped.</p>
    </section>

    <section>
      <h2>Usage example</h2>
      <pre><code><span class="keyword">var</span> orderId = <span class="keyword">new</span> <span class="type">OrderId</span>(<span class="string">"ORD-2024-001"</span>);

<span class="comment">// db.Orders is a DocumentCollection&lt;OrderId, Order&gt;</span>
<span class="keyword">await</span> db.Orders.InsertAsync(<span class="keyword">new</span> <span class="type">Order</span> { Id = orderId, Customer = <span class="string">"Alice"</span> });

<span class="comment">// FindByIdAsync takes the value object</span>
<span class="keyword">var</span> order = <span class="keyword">await</span> db.Orders.FindByIdAsync(orderId);</code></pre>
    </section>

    <section>
      <h2>BsonJsonConverter <span class="offset">since 1.7.0</span></h2>
      <p><code>BsonJsonConverter</code> is a static class in <code>BLite.Bson</code> that converts between UTF-8 JSON and BLite's BSON documents. It uses <strong>System.Text.Json</strong>, which is part of the .NET runtime, so it adds no package dependency.</p>
      <p>It is meant for the schema-less API (<code>BLiteEngine</code> and <code>DynamicCollection</code>), to ingest JSON payloads or to export documents as JSON.</p>

      <h3>JSON to BsonDocument</h3>
      <p><code>FromJson</code> takes the field-name dictionaries the document is encoded with, as <code>ConcurrentDictionary</code>. It does not add new names to them: register every field name of the JSON (nested ones included) first. <code>BLiteEngine</code> returns its dictionaries as read-only interfaces, so they are cast back:</p>
      <pre><code><span class="keyword">using</span> System.Collections.Concurrent;
<span class="keyword">using</span> BLite.Bson;
<span class="keyword">using</span> BLite.Core;

<span class="keyword">using var</span> engine = <span class="keyword">new</span> <span class="type">BLiteEngine</span>(<span class="string">"data.db"</span>);
<span class="keyword">var</span> events = engine.GetOrCreateCollection(<span class="string">"events"</span>);

engine.RegisterKeys([<span class="string">"_id"</span>, <span class="string">"type"</span>, <span class="string">"total"</span>, <span class="string">"placedAt"</span>]);
<span class="keyword">var</span> keyMap = (<span class="type">ConcurrentDictionary</span>&lt;<span class="keyword">string</span>, <span class="keyword">ushort</span>&gt;)engine.GetKeyMap();
<span class="keyword">var</span> reverseKeyMap = (<span class="type">ConcurrentDictionary</span>&lt;<span class="keyword">ushort</span>, <span class="keyword">string</span>&gt;)engine.GetKeyReverseMap();

<span class="keyword">string</span> json = <span class="string">"""
    {
        "_id": "507f1f77bcf86cd799439011",
        "type": "order_placed",
        "total": 199.99,
        "placedAt": "2026-02-23T10:00:00Z"
    }
    """</span>;

<span class="type">BsonDocument</span> doc = <span class="type">BsonJsonConverter</span>.FromJson(json, keyMap, reverseKeyMap);
<span class="type">BsonId</span> id = <span class="keyword">await</span> events.InsertAsync(doc);</code></pre>

      <h3>BsonDocument to JSON</h3>
      <pre><code><span class="type">BsonDocument</span>? doc = <span class="keyword">await</span> events.FindByIdAsync(id);

<span class="keyword">if</span> (doc <span class="keyword">is not null</span>)
{
    <span class="comment">// Indented output (default)</span>
    <span class="keyword">string</span> json = <span class="type">BsonJsonConverter</span>.ToJson(doc);

    <span class="comment">// Compact, no indentation</span>
    <span class="keyword">string</span> compact = <span class="type">BsonJsonConverter</span>.ToJson(doc, indented: <span class="keyword">false</span>);

    Console.WriteLine(json);
    <span class="comment">// {</span>
    <span class="comment">//   "_id": "507f1f77bcf86cd799439011",</span>
    <span class="comment">//   "type": "order_placed",</span>
    <span class="comment">//   "total": 199.99,</span>
    <span class="comment">//   "placedAt": "2026-02-23T10:00:00Z"</span>
    <span class="comment">// }</span>
}</code></pre>

      <h3>Type mapping, JSON to BSON</h3>
      <div class="table-wrap">
        <table>
          <thead>
            <tr><th>JSON</th><th>BSON</th><th>Notes</th></tr>
          </thead>
          <tbody>
            <tr><td><code>null</code></td><td><code>BsonValue.Null</code></td><td></td></tr>
            <tr><td><code>true</code> / <code>false</code></td><td><code>BsonValue.Boolean</code></td><td></td></tr>
            <tr><td>integer that fits int32</td><td><code>BsonValue.Int32</code></td><td></td></tr>
            <tr><td>integer that fits int64</td><td><code>BsonValue.Int64</code></td><td></td></tr>
            <tr><td>number with <code>.</code> or exponent</td><td><code>BsonValue.Double</code></td><td></td></tr>
            <tr><td>string (ISO-8601 with <code>Z</code> or offset)</td><td><code>BsonValue.DateTime</code></td><td>Detected automatically, stored as UTC</td></tr>
            <tr><td>string (UUID)</td><td><code>BsonValue.Guid</code></td><td>Standard <code>D</code> format</td></tr>
            <tr><td>other string</td><td><code>BsonValue.String</code></td><td></td></tr>
            <tr><td>object <code>{…}</code></td><td>nested <code>BsonDocument</code></td><td>Same key dictionaries</td></tr>
            <tr><td>array <code>[…]</code></td><td><code>BsonValue.Array</code></td><td></td></tr>
            <tr><td><code>"_id"</code> field</td><td><code>BsonId</code></td><td>24 hex chars: ObjectId; then int, long, Guid, else string</td></tr>
          </tbody>
        </table>
      </div>

      <h3>Type mapping, BSON to JSON</h3>
      <div class="table-wrap">
        <table>
          <thead>
            <tr><th>BSON</th><th>JSON</th></tr>
          </thead>
          <tbody>
            <tr><td><code>Null</code></td><td><code>null</code></td></tr>
            <tr><td><code>Boolean</code></td><td><code>true</code> / <code>false</code></td></tr>
            <tr><td><code>Int32</code> / <code>Int64</code> / <code>Double</code> / <code>Decimal</code></td><td>number (a whole double is written as <code>600.0</code>, so it reads back as a double)</td></tr>
            <tr><td><code>String</code></td><td>string</td></tr>
            <tr><td><code>DateTime</code></td><td>ISO-8601 string (<code>"2026-02-23T10:00:00Z"</code>)</td></tr>
            <tr><td><code>Guid</code></td><td>UUID string</td></tr>
            <tr><td><code>ObjectId</code></td><td>24-character lowercase hex string</td></tr>
            <tr><td><code>Timestamp</code></td><td>number (Unix seconds)</td></tr>
            <tr><td><code>Binary</code></td><td>base64 string (reads back as a string)</td></tr>
            <tr><td><code>Coordinates</code></td><td><code>[lon, lat]</code> (GeoJSON order)</td></tr>
            <tr><td><code>Array</code></td><td>JSON array</td></tr>
            <tr><td><code>Document</code></td><td>JSON object</td></tr>
          </tbody>
        </table>
      </div>

      <div class="tip-box">
        <div class="tip-header">String or UTF-8 bytes</div>
        <p><code>FromJson</code> has two overloads: one takes a <code>string</code>, the other a <code>ReadOnlyMemory&lt;byte&gt;</code> of UTF-8 JSON. The byte overload skips the string allocation when the JSON comes straight from a network stream.</p>
      </div>
    </section>
  </div>
</template>

<style scoped>
h2 .offset {
  margin-left: 8px;
  font-weight: 400;
}
</style>
