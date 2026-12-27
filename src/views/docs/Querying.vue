<template>
  <div class="doc-page">
    <h1>Querying</h1>
    <p class="lead">Query typed collections with LINQ. The provider serves equality, ranges, <code>StartsWith</code> and <code>Contains</code> lists from B-tree indexes when one covers the property, and evaluates the rest per document.</p>

    <section>
      <h2>Basic queries</h2>
      <pre><code><span class="keyword">var</span> results = users.AsQueryable()
    .Where(u => u.Age > <span class="number">25</span>)
    .AsEnumerable();

<span class="keyword">foreach</span> (<span class="keyword">var</span> user <span class="keyword">in</span> results)
{
    Console.WriteLine(user.Name);
}</code></pre>
    </section>

    <section>
      <h2>Filtering</h2>

      <h3>Comparison operators</h3>
      <pre><code><span class="comment">// Equality</span>
.Where(u => u.Name == <span class="string">"Alice"</span>)

<span class="comment">// Greater than, less than</span>
.Where(u => u.Age > <span class="number">30</span>)
.Where(u => u.Age &lt;= <span class="number">50</span>)

<span class="comment">// Range</span>
.Where(u => u.Age >= <span class="number">18</span> &amp;&amp; u.Age &lt;= <span class="number">65</span>)

<span class="comment">// Membership: served from the index as a set of key lookups</span>
<span class="keyword">var</span> ages = <span class="keyword">new</span>[] { <span class="number">20</span>, <span class="number">30</span>, <span class="number">40</span> };
.Where(u => ages.Contains(u.Age))</code></pre>

      <h3>String operations</h3>
      <pre><code><span class="comment">// StartsWith: a range on a B-tree index</span>
.Where(u => u.Name.StartsWith(<span class="string">"A"</span>))

<span class="comment">// Substring: evaluated per document</span>
.Where(u => u.Email.Contains(<span class="string">"@example.com"</span>))

<span class="comment">// Case-insensitive comparison: evaluated per document</span>
.Where(u => u.Name.ToLower() == <span class="string">"alice"</span>)</code></pre>
      <p>To search words inside text, use a full-text index and <code>FullTextMatch</code> instead of <code>Contains</code>: see <router-link to="/docs/full-text-search">Full-text search</router-link>.</p>

      <h3>Logical operators</h3>
      <pre><code><span class="comment">// AND</span>
.Where(u => u.Age > <span class="number">25</span> &amp;&amp; u.Name.StartsWith(<span class="string">"A"</span>))

<span class="comment">// OR</span>
.Where(u => u.Age &lt; <span class="number">18</span> || u.Age > <span class="number">65</span>)

<span class="comment">// NOT</span>
.Where(u => !(u.Age >= <span class="number">18</span> &amp;&amp; u.Age &lt;= <span class="number">65</span>))</code></pre>
    </section>

    <section>
      <h2>Sorting</h2>
      <pre><code><span class="comment">// Ascending</span>
.OrderBy(u => u.Age)

<span class="comment">// Descending</span>
.OrderByDescending(u => u.Name)

<span class="comment">// Several keys</span>
.OrderBy(u => u.Age)
.ThenBy(u => u.Name)</code></pre>
      <p>Documents with equal sort keys come back in no defined order, and that order can differ between a query served by an index and one sorted in memory. Add a tie-breaker such as <code>.ThenBy(u => u.Id)</code> when the order of ties matters.</p>
    </section>

    <section>
      <h2>Pagination</h2>
      <pre><code><span class="keyword">int</span> page = <span class="number">2</span>;
<span class="keyword">int</span> pageSize = <span class="number">10</span>;

<span class="keyword">var</span> results = users.AsQueryable()
    .OrderBy(u => u.Id)
    .Skip((page - <span class="number">1</span>) * pageSize)
    .Take(pageSize)
    .AsEnumerable();</code></pre>
      <p><code>Skip</code>, <code>Take</code> and <code>OrderBy</code> apply in the order you write them, as in LINQ to Objects: <code>.Take(10).OrderBy(…)</code> sorts the first ten documents, it does not take the ten smallest.</p>
    </section>

    <section>
      <h2>Projection</h2>

      <h3>Select fields</h3>
      <pre><code><span class="keyword">var</span> names = users.AsQueryable()
    .Select(u => u.Name)
    .AsEnumerable();

<span class="comment">// Anonymous types</span>
<span class="keyword">var</span> summary = users.AsQueryable()
    .Select(u => <span class="keyword">new</span> { u.Name, u.Age })
    .AsEnumerable();</code></pre>

      <h3>Push-down projection</h3>
      <p>When a <code>Select</code> reads only top-level properties of the entity, BLite compiles it, together with a <code>Where</code> if there is one, into a single pass over the raw BSON. The entity type <code>T</code> is never instantiated: only the projected fields are read from each document.</p>
      <pre><code><span class="comment">// Reads Name and Age from the BSON; no User object is created</span>
<span class="keyword">var</span> dtos = users.AsQueryable()
    .Select(u => <span class="keyword">new</span> <span class="type">UserDto</span>(u.Name, u.Age))
    .ToList();

<span class="comment">// WHERE and SELECT evaluated in the same pass</span>
<span class="keyword">var</span> adults = users.AsQueryable()
    .Where(u => u.Age >= <span class="number">18</span>)
    .Select(u => <span class="keyword">new</span> { u.Name, u.Age })
    .ToList();</code></pre>
      <div class="info-box">
        <div class="info-header">When push-down applies</div>
        <p>Constructor, anonymous-type and single-field projections of top-level properties. A projection with a nested path (<code>u.Address.City</code>) or a method call on a property takes the standard path, which materializes <code>T</code> and then projects.</p>
      </div>
    </section>

    <section>
      <h2>Async LINQ</h2>
      <p><code>AsQueryable()</code> returns <code>IBLiteQueryable&lt;T&gt;</code>, and the extensions in <code>BLite.Core.Query</code> add async terminals: <code>ToListAsync</code>, <code>ToArrayAsync</code>, <code>FirstAsync</code>, <code>FirstOrDefaultAsync</code>, <code>SingleAsync</code>, <code>SingleOrDefaultAsync</code>, <code>LastAsync</code>, <code>ElementAtAsync</code>, <code>CountAsync</code>, <code>LongCountAsync</code>, <code>AnyAsync</code>, <code>AllAsync</code>, <code>SumAsync</code>, <code>AverageAsync</code>, <code>MinAsync</code>, <code>MaxAsync</code>, <code>ForEachAsync</code> and <code>AsAsyncEnumerable</code>.</p>
      <pre><code><span class="keyword">using</span> BLite.Core.Query;

<span class="keyword">var</span> list  = <span class="keyword">await</span> users.AsQueryable().Where(u => u.Age > <span class="number">25</span>).ToListAsync();
<span class="keyword">var</span> count = <span class="keyword">await</span> users.AsQueryable().CountAsync();
<span class="keyword">var</span> any   = <span class="keyword">await</span> users.AsQueryable().AnyAsync(u => u.Age > <span class="number">60</span>);

<span class="comment">// Streaming as IAsyncEnumerable&lt;T&gt;</span>
<span class="keyword">await foreach</span> (<span class="keyword">var</span> user <span class="keyword">in</span> users.AsQueryable().Where(u => u.Age > <span class="number">25</span>).AsAsyncEnumerable())
{
    Console.WriteLine(user.Name);
}</code></pre>
    </section>

    <section>
      <h2>Aggregations</h2>
      <pre><code><span class="comment">// Count</span>
<span class="keyword">var</span> total = users.AsQueryable().Count();
<span class="keyword">var</span> adults = users.AsQueryable().Count(u => u.Age >= <span class="number">18</span>);

<span class="comment">// Sum, Min, Max, Average</span>
<span class="keyword">var</span> totalAge = users.AsQueryable().Sum(u => u.Age);
<span class="keyword">var</span> youngest = users.AsQueryable().Min(u => u.Age);
<span class="keyword">var</span> oldest = users.AsQueryable().Max(u => u.Age);
<span class="keyword">var</span> avgAge = users.AsQueryable().Average(u => u.Age);</code></pre>
    </section>

    <section>
      <h2>GroupBy</h2>
      <pre><code><span class="keyword">var</span> byAge = users.AsQueryable()
    .GroupBy(u => u.Age)
    .Select(g => <span class="keyword">new</span>
    {
        Age = g.Key,
        Count = g.Count(),
        Names = g.Select(u => u.Name).ToList()
    })
    .AsEnumerable();</code></pre>
    </section>

    <section>
      <h2>Indexes</h2>
      <p>Declare indexes in <code>OnModelCreating</code>, or create them at runtime. Either way the index is filled from the documents already in the collection.</p>
      <pre><code><span class="comment">// In the context</span>
<span class="keyword">protected override void</span> OnModelCreating(<span class="type">ModelBuilder</span> modelBuilder)
{
    modelBuilder.Entity&lt;<span class="type">User</span>&gt;().HasIndex(u => u.Age);
    modelBuilder.Entity&lt;<span class="type">User</span>&gt;().HasIndex(u => u.Email, unique: <span class="keyword">true</span>);
}

<span class="comment">// At runtime; returns the existing index if there is one</span>
<span class="keyword">await</span> users.EnsureIndexAsync(u => u.Age);

<span class="comment">// This query now reads a range of the index</span>
<span class="keyword">var</span> results = users.AsQueryable()
    .Where(u => u.Age > <span class="number">30</span>)
    .AsEnumerable();

<span class="comment">// Enum properties can be indexed too</span>
modelBuilder.Entity&lt;<span class="type">Order</span>&gt;().HasIndex(o => o.Status);
<span class="keyword">var</span> shipped = orders.AsQueryable()
    .Where(o => o.Status == <span class="type">OrderStatus</span>.Shipped)
    .AsEnumerable();</code></pre>
      <p>Enum keys are stored as their underlying integer value, so ordering and range queries on them work. A unique index rejects a second document with the same key with <code>BLiteValidationException</code>.</p>

      <h3>Indexes on nested properties</h3>
      <p>Index a property of an embedded object with a lambda path. BLite derives the key path from it, and a document whose intermediate property is <code>null</code> is left out of the index without an error.</p>
      <pre><code><span class="comment">// In OnModelCreating</span>
modelBuilder.Entity&lt;<span class="type">Customer</span>&gt;()
    .HasIndex(x => x.Address.City);                   <span class="comment">// key path "address.city"</span>

modelBuilder.Entity&lt;<span class="type">Order</span>&gt;()
    .HasIndex(x => x.Shipping.Address.PostalCode);    <span class="comment">// deeper nesting works too</span>

<span class="comment">// The provider picks the index up</span>
<span class="keyword">var</span> customers = db.Customers.AsQueryable()
    .Where(c => c.Address.City == <span class="string">"Milan"</span>)
    .ToList();</code></pre>

      <h3>Indexes on several properties</h3>
      <p>Select the properties with an anonymous type. A unique compound index refuses a second document with the same combination of values, nulls included:</p>
      <pre><code><span class="keyword">await</span> db.Bookings.CreateIndexAsync(b => <span class="keyword">new</span> { b.Room, b.Day }, <span class="string">"room_day"</span>, unique: <span class="keyword">true</span>);

<span class="comment">// Read a range: each bound has a value for every property</span>
<span class="keyword">await foreach</span> (<span class="keyword">var</span> b <span class="keyword">in</span> db.Bookings.QueryIndexAsync(<span class="string">"room_day"</span>,
    <span class="keyword">new</span> { Room = <span class="number">7</span>, Day = <span class="number">1</span> },
    <span class="keyword">new</span> { Room = <span class="number">7</span>, Day = <span class="number">31</span> })) { ... }</code></pre>
      <ul>
        <li>LINQ queries do not use compound indexes yet. Add an index on a single property for those.</li>
        <li>The selector can contain only properties; anything else, such as <code>b.Guest.ToUpper()</code>, throws <code>ArgumentException</code>.</li>
        <li>Up to 5.4 these indexes did not work: queries on their first property returned nothing, and unique ones refused valid documents and accepted duplicates. 5.5.0 rebuilds them on the first open. Do not go back to 5.4 on a database that has them.</li>
      </ul>

      <h3>Types an index does not speed up</h3>
      <p>Filters and sorts on <code>byte</code>, <code>sbyte</code>, <code>short</code>, <code>ushort</code>, <code>uint</code> and <code>ulong</code> properties read the documents even when the property is indexed. Results are the same; use <code>int</code> or <code>long</code> for a property you search often.</p>
    </section>

    <section>
      <h2>Null values and indexes</h2>
      <p>Typed indexes do not store null keys. Since 5.4.0 the planner accounts for that, so these queries return the documents whose value is null:</p>
      <ul>
        <li><code>x.Prop == null</code>, alone or inside <code>&amp;&amp;</code> and <code>||</code>, is evaluated per document, where a null field and an absent field both match.</li>
        <li><code>list.Contains(x.Prop)</code> with a <code>null</code> in the list is evaluated per document; a list without <code>null</code> is still served by the index.</li>
        <li><code>OrderBy(x => x.Prop).Skip(n).Take(m)</code> is read from the index only when the property cannot hold null. A <code>Nullable&lt;T&gt;</code>, a <code>string?</code>, or a reference type declared outside a nullable context takes the general path, which sorts nulls first ascending and last descending, as LINQ does.</li>
        <li><code>x.Prop != value</code> matches documents whose property is null or absent (since 5.3.0).</li>
      </ul>
      <p>Queries on these shapes return the same documents with or without an index; a null lookup with no other indexed condition reads every document.</p>
    </section>

    <section>
      <h2>Advanced example</h2>
      <pre><code><span class="keyword">var</span> results = users.AsQueryable()
    .Where(u =>
        u.Age >= <span class="number">25</span> &amp;&amp;
        u.Age &lt;= <span class="number">50</span> &amp;&amp;
        u.Name.StartsWith(<span class="string">"A"</span>) &amp;&amp;
        u.Email.Contains(<span class="string">"@company.com"</span>)
    )
    .OrderBy(u => u.Age)
    .ThenBy(u => u.Name)
    .Take(<span class="number">100</span>)
    .AsEnumerable();</code></pre>
    </section>
  </div>
</template>
