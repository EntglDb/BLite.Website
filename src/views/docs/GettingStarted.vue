<template>
  <div class="doc-page">
    <h1>Getting started</h1>
    <p class="lead">Install the package, declare an entity and a context, and run your first inserts and queries. Every collection call is async.</p>

    <section>
      <h2>Install</h2>
      <pre><code>dotnet add package BLite</code></pre>
      <p>The package brings three components:</p>
      <ul>
        <li><strong>BLite.Core</strong>: the database engine</li>
        <li><strong>BLite.Bson</strong>: the BSON serializer and <code>ObjectId</code></li>
        <li><strong>BLite.SourceGenerators</strong>: compile-time mappers for your entities</li>
      </ul>
      <p>Target frameworks and other install options are on the <router-link to="/docs/installation">Installation</router-link> page.</p>
    </section>

    <section>
      <h2>Project layout</h2>
      <p>A context and its entities can live in any file. A common layout keeps them apart from the entry point:</p>
      <pre><code>MyApp/
├── Program.cs          <span class="comment">// entry point</span>
├── AppDbContext.cs     <span class="comment">// the DocumentDbContext</span>
└── Models/
    └── User.cs         <span class="comment">// an entity</span></code></pre>
      <div class="note-box">
        <p>Since 5.3.0 the generator also handles a context or entities declared in the global namespace, for example in a top-level <code>Program.cs</code>, and finds a context whatever its class name.</p>
      </div>
    </section>

    <section>
      <h2>Define an entity</h2>
      <pre><code><span class="comment">// Models/User.cs</span>
<span class="keyword">using</span> System.ComponentModel.DataAnnotations;
<span class="keyword">using</span> System.ComponentModel.DataAnnotations.Schema;
<span class="keyword">using</span> BLite.Bson;

<span class="keyword">namespace</span> MyApp.Models;

[<span class="type">Table</span>(<span class="string">"users"</span>)]
<span class="keyword">public class</span> <span class="type">User</span>
{
    [<span class="type">Key</span>]
    <span class="keyword">public</span> <span class="type">ObjectId</span> Id { <span class="keyword">get</span>; <span class="keyword">set</span>; }

    [<span class="type">Required</span>]
    [<span class="type">StringLength</span>(<span class="number">100</span>)]
    <span class="keyword">public string</span> Name { <span class="keyword">get</span>; <span class="keyword">set</span>; } = <span class="string">""</span>;

    <span class="keyword">public int</span> Age { <span class="keyword">get</span>; <span class="keyword">set</span>; }

    <span class="keyword">public string</span> Email { <span class="keyword">get</span>; <span class="keyword">set</span>; } = <span class="string">""</span>;
}</code></pre>
      <p>A property named <code>Id</code> is the key by convention; <code>[Key]</code> marks another one.</p>

      <h3>Key types</h3>
      <p>When the key still holds its default value at insert, BLite assigns one:</p>
      <div class="table-wrap">
        <table>
          <thead><tr><th>Key type</th><th>Assigned on insert</th></tr></thead>
          <tbody>
            <tr><td><code>ObjectId</code></td><td>A new <code>ObjectId</code></td></tr>
            <tr><td><code>Guid</code></td><td><code>Guid.NewGuid()</code></td></tr>
            <tr><td><code>string</code></td><td>A new ULID string</td></tr>
            <tr><td><code>int</code></td><td>The next value of the collection's sequence</td></tr>
            <tr><td><code>long</code></td><td>The next value of the collection's sequence</td></tr>
          </tbody>
        </table>
      </div>
      <p>Other key types, such as unsigned integers, are not supported. To use a value object as the key, register a converter (see <router-link to="/docs/converters">Converters</router-link>).</p>
    </section>

    <section>
      <h2>Define the context</h2>
      <p>A context is a <code>partial</code> class that inherits <code>DocumentDbContext</code> and exposes one <code>DocumentCollection&lt;TId, T&gt;</code> property per entity. The generator writes the code that creates those collections, and the base constructor runs it.</p>
      <pre><code><span class="comment">// AppDbContext.cs</span>
<span class="keyword">using</span> BLite.Bson;
<span class="keyword">using</span> BLite.Core;
<span class="keyword">using</span> BLite.Core.Collections;
<span class="keyword">using</span> BLite.Core.Metadata;
<span class="keyword">using</span> MyApp.Models;

<span class="keyword">namespace</span> MyApp;

<span class="keyword">public partial class</span> <span class="type">AppDbContext</span> : <span class="type">DocumentDbContext</span>
{
    <span class="keyword">public</span> <span class="type">DocumentCollection</span>&lt;<span class="type">ObjectId</span>, <span class="type">User</span>&gt; Users { <span class="keyword">get</span>; <span class="keyword">set</span>; } = <span class="keyword">null</span>!;

    <span class="keyword">public</span> AppDbContext(<span class="keyword">string</span> path) : <span class="keyword">base</span>(path) { }

    <span class="keyword">protected override void</span> OnModelCreating(<span class="type">ModelBuilder</span> modelBuilder)
    {
        <span class="comment">// Optional: indexes, collection names, retention, ...</span>
        modelBuilder.Entity&lt;<span class="type">User</span>&gt;().HasIndex(u => u.Age);
    }
}</code></pre>

      <div class="info-box">
        <div class="info-header">Generator requirements</div>
        <ul>
          <li><strong>Partial</strong>: the generator adds the collection setup as the other half of the class.</li>
          <li><strong>Inherits <code>DocumentDbContext</code></strong>: directly, or through another context that does.</li>
          <li><strong>Top-level class</strong>: a context nested inside another class gets no generated setup.</li>
        </ul>
      </div>

      <pre><code><span class="comment">// Program.cs</span>
<span class="keyword">using</span> MyApp;
<span class="keyword">using</span> MyApp.Models;
<span class="keyword">using</span> BLite.Core.Query;   <span class="comment">// ToListAsync, CountAsync, ...</span>

<span class="keyword">using var</span> db = <span class="keyword">new</span> <span class="type">AppDbContext</span>(<span class="string">"myapp.blite"</span>);
<span class="keyword">var</span> users = db.Users;</code></pre>

      <div class="warning-box">
        <div class="warning-header">One process per file by default</div>
        <p>BLite opens the database file exclusively (<code>FileShare.None</code>): a second process that opens the same file gets an <code>IOException</code>.</p>
        <p>To let several processes on the same machine read and write one database, pass a <code>PageFileConfig</code> with multi-process access. The context needs a constructor that forwards it:</p>
        <pre><code><span class="comment">// PageFileConfig is in BLite.Core.Storage</span>
<span class="keyword">public</span> AppDbContext(<span class="keyword">string</span> path, <span class="type">PageFileConfig</span> config) : <span class="keyword">base</span>(path, config) { }

<span class="keyword">using var</span> db = <span class="keyword">new</span> <span class="type">AppDbContext</span>(
    <span class="string">"myapp.blite"</span>,
    <span class="keyword">new</span> <span class="type">PageFileConfig</span> { AllowMultiProcessAccess = <span class="keyword">true</span> });</code></pre>
        <p>This adds a <code>.wal-shm</code> sidecar file for coordination. It is not supported in the browser (WASM) or on network file systems (NFS, SMB). See <router-link to="/docs/multi-process">Multi-process</router-link>.</p>
      </div>
    </section>

    <section>
      <h2>Basic CRUD</h2>

      <h3>Insert</h3>
      <pre><code><span class="keyword">var</span> alice = <span class="keyword">new</span> <span class="type">User</span>
{
    Name = <span class="string">"Alice"</span>,
    Age = <span class="number">30</span>,
    Email = <span class="string">"alice@example.com"</span>
};

<span class="type">ObjectId</span> id = <span class="keyword">await</span> users.InsertAsync(alice);
Console.WriteLine($<span class="string">"Inserted with id {alice.Id}"</span>);   <span class="comment">// the key is also set on the entity</span></code></pre>

      <h3>Query</h3>
      <pre><code><span class="comment">// By key</span>
<span class="type">User</span>? user = <span class="keyword">await</span> users.FindByIdAsync(id);

<span class="comment">// With LINQ, materialized asynchronously</span>
<span class="type">List</span>&lt;<span class="type">User</span>&gt; results = <span class="keyword">await</span> users.AsQueryable()
    .Where(u => u.Age > <span class="number">25</span>)
    .OrderBy(u => u.Name)
    .ToListAsync();</code></pre>

      <h3>Update</h3>
      <pre><code>user!.Age = <span class="number">31</span>;
<span class="keyword">bool</span> updated = <span class="keyword">await</span> users.UpdateAsync(user);</code></pre>

      <h3>Delete</h3>
      <pre><code><span class="keyword">bool</span> deleted = <span class="keyword">await</span> users.DeleteAsync(user.Id);</code></pre>
      <p>Each of these calls commits on its own. To group several writes into one atomic unit, pass a transaction (see <router-link to="/docs/transactions">Transactions</router-link>).</p>
    </section>

    <section>
      <h2>BLite.Caching: IDistributedCache</h2>
      <p>For an <code>IDistributedCache</code> in ASP.NET Core or any hosted .NET service, add the companion package. It stores entries in BLite's key-value store.</p>
      <pre><code>dotnet add package BLite.Caching</code></pre>

      <h3>Register in ASP.NET Core</h3>
      <pre><code><span class="comment">// Program.cs</span>
builder.Services.AddBLiteDistributedCache(<span class="string">"cache.db"</span>);

<span class="comment">// With a default TTL and a purge of expired entries on open</span>
builder.Services.AddBLiteDistributedCache(<span class="string">"cache.db"</span>, <span class="keyword">new</span> <span class="type">BLiteKvOptions</span>
{
    DefaultTtl         = <span class="type">TimeSpan</span>.FromMinutes(<span class="number">30</span>),
    PurgeExpiredOnOpen = <span class="keyword">true</span>
});</code></pre>

      <h3>Typed helpers (IBLiteCache)</h3>
      <p>Inject <code>IBLiteCache</code> for typed get and set, serialized with <code>System.Text.Json</code>, and for <code>GetOrSetAsync</code>:</p>
      <pre><code><span class="comment">// Typed set</span>
<span class="keyword">await</span> cache.SetAsync(<span class="string">"user:42"</span>, myUser,
    <span class="keyword">new</span> <span class="type">DistributedCacheEntryOptions</span> { SlidingExpiration = <span class="type">TimeSpan</span>.FromMinutes(<span class="number">20</span>) });

<span class="comment">// Typed get</span>
<span class="type">User</span>? cached = <span class="keyword">await</span> cache.GetAsync&lt;<span class="type">User</span>&gt;(<span class="string">"user:42"</span>);

<span class="comment">// Get or set: concurrent callers for the same key wait for one factory call</span>
<span class="type">User</span> loaded = <span class="keyword">await</span> cache.GetOrSetAsync(<span class="string">"user:42"</span>,
    factory: () => LoadUserAsync(<span class="number">42</span>),
    options: <span class="keyword">new</span> <span class="type">DistributedCacheEntryOptions</span>
    {
        AbsoluteExpirationRelativeToNow = <span class="type">TimeSpan</span>.FromHours(<span class="number">1</span>)
    });</code></pre>

      <div class="note-box">
        <p><code>IBLiteCache</code> extends <code>IDistributedCache</code>, and one <code>AddBLiteDistributedCache()</code> registration provides both: inject whichever fits. The single-flight in <code>GetOrSetAsync</code> holds within one cache instance, not across processes. See <router-link to="/docs/kv-store">Key-value store</router-link> for the raw key-value API.</p>
      </div>
    </section>

    <section>
      <h2>Next steps</h2>
      <div class="next-links">
        <router-link to="/docs/crud" class="next-card">
          <h4>CRUD operations</h4>
          <p>Bulk writes, upserts, streaming reads and validation</p>
        </router-link>
        <router-link to="/docs/querying" class="next-card">
          <h4>Querying</h4>
          <p>LINQ over B-tree indexes, projections and async terminals</p>
        </router-link>
        <router-link to="/docs/generators" class="next-card">
          <h4>Source generators</h4>
          <p>Supported types, attributes and mapper patterns</p>
        </router-link>
      </div>
    </section>
  </div>
</template>
