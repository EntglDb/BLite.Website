<template>
  <div class="doc-page">
    <h1>Source generators</h1>
    <p class="lead">At build time BLite generates a BSON mapper for every entity your context uses: Span-based reads and writes, no reflection per document, nested objects and collections included. The same code runs under Native AOT.</p>

    <section>
      <h2>How it works</h2>
      <p>The <code>BLite</code> package includes a Roslyn source generator. It finds every class that derives from <code>DocumentDbContext</code>, whatever its name (since 5.3.0), reads the entities from its collection properties and <code>OnModelCreating</code>, and writes:</p>
      <ul>
        <li>a mapper class per entity and per nested type, which serializes with <code>BsonSpanWriter</code> and deserializes with <code>BsonSpanReader</code>;</li>
        <li>the collection setup of the context, so <code>Users</code>, <code>Orders</code> and the other collection properties are ready after the constructor.</li>
      </ul>
      <pre><code><span class="keyword">public partial class</span> <span class="type">AppDbContext</span> : <span class="type">DocumentDbContext</span>
{
    <span class="keyword">public</span> <span class="type">DocumentCollection</span>&lt;<span class="type">ObjectId</span>, <span class="type">User</span>&gt; Users { <span class="keyword">get</span>; <span class="keyword">set</span>; } = <span class="keyword">null</span>!;

    <span class="keyword">public</span> <span class="type">AppDbContext</span>(<span class="keyword">string</span> path) : <span class="keyword">base</span>(path) { }
}</code></pre>

      <div class="info-box">
        <div class="info-header">Nothing to configure</div>
        <p>The generator runs as soon as the <code>BLite</code> package is referenced. The context must be <code>partial</code>, so the generator can add the collection setup to it. Contexts and entities declared in the global namespace, for example in a top-level <code>Program.cs</code>, are supported since 5.3.0.</p>
      </div>
    </section>

    <section>
      <h2>Supported attributes</h2>
      <p>Attributes are matched by name, so the usual ones from <code>System.ComponentModel.DataAnnotations</code> and <code>System.Text.Json.Serialization</code> work, as do BLite's own <code>[BsonId]</code>, <code>[BsonProperty]</code> and <code>[BsonIgnore]</code>.</p>

      <h3>Mapping attributes</h3>
      <pre><code><span class="keyword">using</span> System.ComponentModel.DataAnnotations;
<span class="keyword">using</span> System.ComponentModel.DataAnnotations.Schema;
<span class="keyword">using</span> System.Text.Json.Serialization;

[<span class="type">Table</span>(<span class="string">"users"</span>)]                      <span class="comment">// collection name (default: type name lower-cased + "s")</span>
<span class="keyword">public class</span> <span class="type">User</span>
{
    [<span class="type">Key</span>]                                <span class="comment">// primary key, stored as "_id" ([BsonId] also works)</span>
    <span class="keyword">public</span> <span class="type">ObjectId</span> Id { <span class="keyword">get</span>; <span class="keyword">set</span>; }

    [<span class="type">Column</span>(<span class="string">"full_name"</span>)]                  <span class="comment">// custom BSON field name</span>
    <span class="keyword">public string</span> Name { <span class="keyword">get</span>; <span class="keyword">set</span>; } = <span class="string">""</span>;

    [<span class="type">JsonPropertyName</span>(<span class="string">"email_address"</span>)]   <span class="comment">// also a field name; [BsonProperty] too</span>
    <span class="keyword">public string</span> Email { <span class="keyword">get</span>; <span class="keyword">set</span>; } = <span class="string">""</span>;

    [<span class="type">JsonIgnore</span>]                         <span class="comment">// not stored; [NotMapped] and [BsonIgnore] too</span>
    <span class="keyword">public string</span>? TemporaryData { <span class="keyword">get</span>; <span class="keyword">set</span>; }
}</code></pre>

      <h3>Validation attributes</h3>
      <p>The mapper checks <code>[Required]</code>, <code>[MinLength]</code>, <code>[MaxLength]</code>, <code>[StringLength]</code> and <code>[Range]</code> each time it serializes a document, so on every insert and update, and throws <code>ValidationException</code> when one fails. Other DataAnnotations (such as <code>[EmailAddress]</code> or <code>[Url]</code>) are not checked.</p>
      <pre><code><span class="keyword">public class</span> <span class="type">Product</span>
{
    [<span class="type">Required</span>]                            <span class="comment">// strings: not null or empty</span>
    [<span class="type">StringLength</span>(<span class="number">200</span>, MinimumLength = <span class="number">3</span>)]
    <span class="keyword">public string</span> Name { <span class="keyword">get</span>; <span class="keyword">set</span>; } = <span class="string">""</span>;

    [<span class="type">Range</span>(<span class="number">0.01</span>, <span class="number">999999.99</span>)]
    <span class="keyword">public decimal</span> Price { <span class="keyword">get</span>; <span class="keyword">set</span>; }

    [<span class="type">MaxLength</span>(<span class="number">2000</span>)]
    <span class="keyword">public string</span>? Description { <span class="keyword">get</span>; <span class="keyword">set</span>; }
}</code></pre>
    </section>

    <section>
      <h2>Generated code</h2>
      <p>For each root entity the generator writes a mapper that derives from the base class for its key type (<code>ObjectIdMapperBase</code>, <code>Int32MapperBase</code>, <code>Int64MapperBase</code>, <code>StringMapperBase</code>, <code>GuidMapperBase</code>, or <code>DocumentMapperBase</code> for a converted key). Abridged:</p>
      <pre><code><span class="comment">// &lt;auto-generated/&gt;, in a "…_Mappers" namespace next to your context</span>
<span class="keyword">public class</span> <span class="type">MyApp_UserMapper</span> : <span class="type">ObjectIdMapperBase</span>&lt;<span class="type">MyApp.User</span>&gt;
{
    <span class="keyword">public override string</span> CollectionName =&gt; <span class="string">"users"</span>;

    <span class="comment">// Every field name Serialize can write, nested types included.</span>
    <span class="comment">// Registered before the first write, without reflection (Native AOT, 5.3.0).</span>
    <span class="keyword">public override</span> <span class="type">IEnumerable</span>&lt;<span class="keyword">string</span>&gt; UsedKeys =&gt; __usedKeys;

    <span class="keyword">public override int</span> Serialize(<span class="type">User</span> entity, <span class="type">BsonSpanWriter</span> writer)
    {
        <span class="comment">// validation checks, then one Write… call per field</span>
    }

    <span class="keyword">public override</span> <span class="type">User</span> Deserialize(<span class="type">BsonSpanReader</span> reader)
    {
        <span class="comment">// switch on the field name, one Read… call per field</span>
    }
}</code></pre>
      <p>Root documents are written with an offset table in the header, so a query can jump to a field without reading the ones before it.</p>
    </section>

    <section>
      <h2>Supported types</h2>
      <ul>
        <li><strong>Primitives:</strong> <code>int</code>, <code>long</code>, <code>byte</code>, <code>sbyte</code>, <code>short</code>, <code>ushort</code>, <code>uint</code>, <code>ulong</code> (the last five since 5.5.0), <code>float</code>, <code>double</code>, <code>decimal</code> (stored as Decimal128), <code>bool</code>, <code>string</code>, <code>Guid</code>, <code>byte[]</code></li>
        <li><strong>Dates and times:</strong> <code>DateTime</code>, <code>DateTimeOffset</code>, <code>TimeSpan</code>, <code>DateOnly</code>, <code>TimeOnly</code></li>
        <li><strong>Collections:</strong> <code>List&lt;T&gt;</code>, <code>T[]</code>, <code>IEnumerable&lt;T&gt;</code>, <code>ICollection&lt;T&gt;</code>, <code>IList&lt;T&gt;</code>, <code>HashSet&lt;T&gt;</code>, of primitives or of nested objects</li>
        <li><strong>Dictionaries:</strong> <code>Dictionary&lt;TKey, TValue&gt;</code> with primitive keys and values, stored as an array of alternating keys and values</li>
        <li><strong>BLite types:</strong> <code>ObjectId</code>; <code>(double, double)</code> tuples as coordinates</li>
        <li><strong>Nested objects:</strong> mapped recursively, each with its own generated mapper</li>
        <li><strong>Enums:</strong> stored as their underlying integer type (<code>int</code>, <code>byte</code>, <code>long</code>, …), including nullable enums and collections of enums (<code>List&lt;TEnum&gt;</code>, <code>TEnum[]</code>)</li>
        <li><strong>Nullable value types</strong> of all of the above</li>
      </ul>
    </section>

    <section>
      <h2>Custom BSON field names</h2>
      <p>Field names are stored lower-case. A name set with <code>[BsonProperty]</code>, <code>[JsonPropertyName]</code> or <code>[Column]</code> (checked in that order) is lower-cased too:</p>
      <pre><code><span class="keyword">public class</span> <span class="type">Person</span>
{
    <span class="comment">// BSON field: "firstname"</span>
    <span class="keyword">public string</span> FirstName { <span class="keyword">get</span>; <span class="keyword">set</span>; } = <span class="string">""</span>;

    <span class="comment">// BSON field: "family_name"</span>
    [<span class="type">Column</span>(<span class="string">"family_name"</span>)]
    <span class="keyword">public string</span> LastName { <span class="keyword">get</span>; <span class="keyword">set</span>; } = <span class="string">""</span>;
}</code></pre>
      <p>Two members that end up with the same field name (<code>Name</code> next to <code>[JsonPropertyName("name")] DisplayName</code>) are a build error, <code>BLITE001</code>, that names both. Renamed properties are registered, queried and projected under their stored name (5.3.0).</p>
    </section>

    <section>
      <h2>Base entity with a nullable id</h2>
      <p>An id declared on a generic base class, nullable or not, picks the right mapper base class:</p>
      <pre><code><span class="comment">// Generic base entity</span>
<span class="keyword">public abstract class</span> <span class="type">BaseEntity</span>&lt;<span class="type">TId</span>, <span class="type">TEntity</span>&gt;
{
    [<span class="type">Key</span>]
    <span class="keyword">public virtual</span> <span class="type">TId</span>? Id { <span class="keyword">get</span>; <span class="keyword">set</span>; }
}

<span class="comment">// Specialized base for string ids</span>
<span class="keyword">public abstract class</span> <span class="type">UuidEntity</span>&lt;<span class="type">TEntity</span>&gt; : <span class="type">BaseEntity</span>&lt;<span class="keyword">string</span>, <span class="type">TEntity</span>&gt;
{
}

<span class="comment">// Concrete entity with a nullable string id</span>
<span class="keyword">public class</span> <span class="type">Counter</span> : <span class="type">UuidEntity</span>&lt;<span class="type">Counter</span>&gt;
{
    <span class="keyword">public string</span> Name { <span class="keyword">get</span>; <span class="keyword">set</span>; } = <span class="string">""</span>;
    <span class="keyword">public int</span> Value { <span class="keyword">get</span>; <span class="keyword">set</span>; }
}</code></pre>
      <div class="info-box">
        <p>Here the generator picks <code>StringMapperBase</code> although the id is <code>string?</code>. A <code>string</code> key left <code>null</code> on insert gets a ULID, a <code>Guid</code> key left empty gets <code>Guid.NewGuid()</code>.</p>
      </div>
    </section>

    <section>
      <h2>What the generator gives you</h2>
      <ul>
        <li><strong>No reflection per document</strong>: field reads and writes are generated code.</li>
        <li><strong>Span-based BSON</strong>: serialization writes straight into a <code>Span&lt;byte&gt;</code> buffer; the serializer alone allocates nothing (see <router-link to="/docs/benchmarks">Benchmarks</router-link>), deserialization allocates the objects it builds.</li>
        <li><strong>Native AOT</strong>: private setters, private fields and non-public constructors are reached with <code>[UnsafeAccessor]</code> on .NET 8 and later targets; the field-name list is generated. On <code>netstandard2.1</code> the generated code falls back to reflection for non-public members.</li>
        <li><strong>Compile-time errors</strong>: field-name clashes and duplicate collection names fail the build instead of a write at runtime.</li>
        <li><strong>Validation</strong>: <code>[Required]</code>, length and range attributes are checked on every write.</li>
      </ul>
    </section>

    <section>
      <h2>Nested objects and collections</h2>
      <p>Nested objects, collections of nested objects and collections of primitives are mapped at any position in the graph. The generator analyses nested types up to 20 levels deep.</p>
      <pre><code><span class="keyword">public class</span> <span class="type">Address</span>
{
    <span class="keyword">public string</span> Street { <span class="keyword">get</span>; <span class="keyword">set</span>; } = <span class="string">""</span>;
    <span class="keyword">public string</span> City { <span class="keyword">get</span>; <span class="keyword">set</span>; } = <span class="string">""</span>;
    <span class="keyword">public</span> (<span class="keyword">double</span> Lat, <span class="keyword">double</span> Lng) Coordinates { <span class="keyword">get</span>; <span class="keyword">set</span>; }
}

<span class="keyword">public class</span> <span class="type">Order</span>
{
    <span class="keyword">public</span> <span class="type">ObjectId</span> Id { <span class="keyword">get</span>; <span class="keyword">set</span>; }
    <span class="keyword">public</span> <span class="type">List</span>&lt;<span class="keyword">string</span>&gt; Tags { <span class="keyword">get</span>; <span class="keyword">set</span>; } = [];
}

<span class="keyword">public class</span> <span class="type">Customer</span>
{
    [<span class="type">Key</span>]
    <span class="keyword">public</span> <span class="type">ObjectId</span> Id { <span class="keyword">get</span>; <span class="keyword">set</span>; }

    <span class="keyword">public string</span> Name { <span class="keyword">get</span>; <span class="keyword">set</span>; } = <span class="string">""</span>;

    <span class="comment">// Nested object</span>
    <span class="keyword">public</span> <span class="type">Address</span> ShippingAddress { <span class="keyword">get</span>; <span class="keyword">set</span>; } = <span class="keyword">new</span>();

    <span class="comment">// Collection of nested objects</span>
    <span class="keyword">public</span> <span class="type">List</span>&lt;<span class="type">Order</span>&gt; Orders { <span class="keyword">get</span>; <span class="keyword">set</span>; } = [];

    <span class="comment">// Dictionary of primitives</span>
    <span class="keyword">public</span> <span class="type">Dictionary</span>&lt;<span class="keyword">string</span>, <span class="keyword">int</span>&gt; Metadata { <span class="keyword">get</span>; <span class="keyword">set</span>; } = [];
}</code></pre>

      <div class="note-box">
        <div class="info-header">Generator changes by version</div>
        <ul>
          <li><strong>5.3.0</strong>: a <code>DocumentDbContext</code> is found whatever its class name (#300); mappers list their BSON field names, so typed writes work under Native AOT (#278); contexts and entities in the global namespace are supported (#152); clashing field names fail the build with <code>BLITE001</code> (#184).</li>
          <li><strong>3.3.0</strong>: entities with a private constructor, private setters, and nested value objects with private setters round-trip.</li>
          <li><strong>3.1.1</strong>: private backing-field collections, such as <code>_items</code> behind an <code>IReadOnlyList&lt;T&gt;</code> property, for DDD aggregates.</li>
          <li><strong>3.0.0</strong>: schema generation stops at recursive type cycles instead of overflowing the stack.</li>
          <li><strong>1.7.0</strong>: nested objects with a <code>[Key]</code> id are stored as embedded types (<code>"id"</code>, not <code>"_id"</code>); enum properties can be indexed.</li>
          <li><strong>1.6.1</strong>: enums, nullable enums and collections of enums.</li>
          <li><strong>1.3.0</strong>: <code>DateTimeOffset</code>, <code>TimeSpan</code>, <code>DateOnly</code>, <code>TimeOnly</code>; nullable string ids inherited from base classes.</li>
        </ul>
      </div>
    </section>

    <section>
      <h2>Supported scenarios</h2>
      <p>The generator handles these C# patterns:</p>

      <div class="table-wrap">
        <table>
          <thead>
            <tr><th>Feature</th><th>Support</th><th>Description</th></tr>
          </thead>
          <tbody>
            <tr>
              <td>Property inheritance</td>
              <td><span class="badge-good">Yes</span></td>
              <td>Properties declared on base classes are serialized</td>
            </tr>
            <tr>
              <td>Private setters</td>
              <td><span class="badge-good">Yes</span></td>
              <td>Set through <code>[UnsafeAccessor]</code> (.NET 8+) or reflection (<code>netstandard2.1</code>)</td>
            </tr>
            <tr>
              <td>Init-only setters</td>
              <td><span class="badge-good">Yes</span></td>
              <td>Same mechanism as private setters</td>
            </tr>
            <tr>
              <td>Non-public constructors</td>
              <td><span class="badge-good">Yes</span></td>
              <td>The generator uses a parameterless constructor, or one whose parameters all match property names, of any visibility</td>
            </tr>
            <tr>
              <td>Collection interfaces</td>
              <td><span class="badge-good">Yes</span></td>
              <td><code>IEnumerable&lt;T&gt;</code>, <code>ICollection&lt;T&gt;</code>, <code>IList&lt;T&gt;</code>, <code>HashSet&lt;T&gt;</code> and more</td>
            </tr>
            <tr>
              <td>Nullable value types</td>
              <td><span class="badge-good">Yes</span></td>
              <td><code>ObjectId?</code>, <code>int?</code>, <code>DateTime?</code> are written and read with their nulls</td>
            </tr>
            <tr>
              <td>Nullable collections</td>
              <td><span class="badge-good">Yes</span></td>
              <td><code>List&lt;T&gt;?</code>, <code>string?</code> with null handling</td>
            </tr>
            <tr>
              <td>Deep nesting</td>
              <td><span class="badge-good">Yes</span></td>
              <td>Nested types up to 20 levels deep</td>
            </tr>
            <tr>
              <td>Self-referencing types</td>
              <td><span class="badge-good">Yes</span></td>
              <td>An entity can reference its own type (a <code>Manager</code> in an <code>Employee</code>); schema generation stops at the cycle (3.0.0)</td>
            </tr>
            <tr>
              <td>N-N relationships</td>
              <td><span class="badge-good">Yes</span></td>
              <td>Collections of <code>ObjectId</code> referencing other documents</td>
            </tr>
            <tr>
              <td>Nested object with <code>[Key] Id</code></td>
              <td><span class="badge-good">Yes</span></td>
              <td>An embedded object that declares a <code>[Key]</code> id is a plain nested type: its <code>Id</code> is stored as <code>"id"</code>, not <code>"_id"</code> (1.7.0)</td>
            </tr>
          </tbody>
        </table>
      </div>

      <h4>Example: property patterns</h4>
      <pre><code><span class="keyword">public class</span> <span class="type">Person</span>
{
    <span class="keyword">public</span> <span class="type">ObjectId</span> Id { <span class="keyword">get</span>; <span class="keyword">set</span>; }

    <span class="comment">// Private setter</span>
    <span class="keyword">public string</span> Name { <span class="keyword">get</span>; <span class="keyword">private set</span>; } = <span class="string">""</span>;

    <span class="comment">// Init-only setter</span>
    <span class="keyword">public string</span> Email { <span class="keyword">get</span>; <span class="keyword">init</span>; } = <span class="string">""</span>;

    <span class="comment">// Nullable value type</span>
    <span class="keyword">public</span> <span class="type">DateTime</span>? BirthDate { <span class="keyword">get</span>; <span class="keyword">set</span>; }

    <span class="comment">// Collection interface</span>
    <span class="keyword">public</span> <span class="type">ICollection</span>&lt;<span class="keyword">string</span>&gt; Tags { <span class="keyword">get</span>; <span class="keyword">set</span>; } = [];

    <span class="comment">// Reference to another document of the same type</span>
    <span class="keyword">public</span> <span class="type">ObjectId</span>? ManagerId { <span class="keyword">get</span>; <span class="keyword">set</span>; }
}</code></pre>
    </section>

    <section>
      <h2>Limitations and design choices</h2>
      <p>Some members and patterns are handled differently or left out on purpose:</p>

      <div class="table-wrap">
        <table>
          <thead>
            <tr><th>Scenario</th><th>Status</th><th>Reason</th></tr>
          </thead>
          <tbody>
            <tr>
              <td>Computed properties</td>
              <td><span class="badge-slow">Skipped</span></td>
              <td>Getter-only properties without a backing field (<code>FullName =&gt; $"{First} {Last}"</code>) are not stored. A getter backed by a private <code>_fullName</code> field is stored through that field.</td>
            </tr>
            <tr>
              <td>No usable constructor</td>
              <td><span class="badge-slow">Fallback</span></td>
              <td>When no constructor is parameterless or matches the properties by name, the object is created with <code>RuntimeHelpers.GetUninitializedObject</code>: no constructor and no field initializers run.</td>
            </tr>
            <tr>
              <td>Constructor validation</td>
              <td><span class="badge-slow">Partial</span></td>
              <td>A selected constructor runs with the stored values, so its checks run; in the fallback above they do not. Use the validation attributes for rules that must hold on every write.</td>
            </tr>
            <tr>
              <td>Dictionaries of objects</td>
              <td><span class="badge-bad">No</span></td>
              <td>Dictionary keys and values must be primitive types; other entries are skipped</td>
            </tr>
          </tbody>
        </table>
      </div>

      <div class="tip-box">
        <div class="tip-header">Reference rather than embed</div>
        <p>For relationships between entities, store the other document's <code>ObjectId</code> rather than a full copy of it, to avoid duplicated data that drifts out of sync.</p>
      </div>

      <h4>Example: referencing vs embedding</h4>
      <pre><code><span class="comment">// Reference pattern (recommended)</span>
<span class="keyword">public class</span> <span class="type">Category</span>
{
    <span class="keyword">public</span> <span class="type">ObjectId</span> Id { <span class="keyword">get</span>; <span class="keyword">set</span>; }
    <span class="keyword">public string</span> Name { <span class="keyword">get</span>; <span class="keyword">set</span>; } = <span class="string">""</span>;
    <span class="keyword">public</span> <span class="type">List</span>&lt;<span class="type">ObjectId</span>&gt; ProductIds { <span class="keyword">get</span>; <span class="keyword">set</span>; } = [];   <span class="comment">// N-N through ids</span>
}

<span class="keyword">public class</span> <span class="type">Product</span>
{
    <span class="keyword">public</span> <span class="type">ObjectId</span> Id { <span class="keyword">get</span>; <span class="keyword">set</span>; }
    <span class="keyword">public string</span> Name { <span class="keyword">get</span>; <span class="keyword">set</span>; } = <span class="string">""</span>;
    <span class="keyword">public</span> <span class="type">List</span>&lt;<span class="type">ObjectId</span>&gt; CategoryIds { <span class="keyword">get</span>; <span class="keyword">set</span>; } = [];  <span class="comment">// N-N through ids</span>
}

<span class="comment">// Avoid: embedding full objects duplicates the product data</span>
<span class="keyword">public class</span> <span class="type">EmbeddingCategory</span>
{
    <span class="keyword">public</span> <span class="type">ObjectId</span> Id { <span class="keyword">get</span>; <span class="keyword">set</span>; }
    <span class="keyword">public</span> <span class="type">List</span>&lt;<span class="type">Product</span>&gt; Products { <span class="keyword">get</span>; <span class="keyword">set</span>; } = [];
}</code></pre>
    </section>
  </div>
</template>
