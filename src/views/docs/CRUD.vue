<template>
  <div class="doc-page">
    <h1>CRUD operations</h1>
    <p class="lead">Create, read, update and delete documents in a typed <code>DocumentCollection&lt;TId, T&gt;</code>. The examples use <code>users</code> for <code>db.Users</code> from <router-link to="/docs/getting-started">Getting started</router-link>.</p>

    <div class="warning-box">
      <div class="warning-header">Async only since 4.0.0</div>
      <p>The synchronous CRUD methods (<code>Insert</code>, <code>Update</code>, <code>Delete</code>, <code>FindById</code>, <code>FindAll</code>, <code>Find</code>, <code>InsertBulk</code>, <code>UpdateBulk</code>, <code>DeleteBulk</code>, <code>Count</code>) were removed from <code>DocumentCollection&lt;TId, T&gt;</code> and <code>DynamicCollection</code>. Use <code>await InsertAsync(…)</code>, <code>await FindByIdAsync(…)</code> and the other async methods.</p>
    </div>

    <section>
      <h2>Insert</h2>

      <h3>Insert one</h3>
      <pre><code><span class="keyword">var</span> user = <span class="keyword">new</span> <span class="type">User</span>
{
    Name = <span class="string">"Alice"</span>,
    Age = <span class="number">30</span>,
    Email = <span class="string">"alice@example.com"</span>
};

<span class="type">ObjectId</span> id = <span class="keyword">await</span> users.InsertAsync(user);
<span class="comment">// A default key is generated and written back to user.Id</span>
Console.WriteLine(user.Id);</code></pre>

      <h3>Bulk insert</h3>
      <pre><code><span class="keyword">var</span> batch = <span class="keyword">new</span> <span class="type">List</span>&lt;<span class="type">User</span>&gt;
{
    <span class="keyword">new</span> <span class="type">User</span> { Name = <span class="string">"Bob"</span>, Age = <span class="number">25</span> },
    <span class="keyword">new</span> <span class="type">User</span> { Name = <span class="string">"Charlie"</span>, Age = <span class="number">35</span> },
    <span class="keyword">new</span> <span class="type">User</span> { Name = <span class="string">"Diana"</span>, Age = <span class="number">28</span> }
};

<span class="type">List</span>&lt;<span class="type">ObjectId</span>&gt; ids = <span class="keyword">await</span> users.InsertBulkAsync(batch);</code></pre>
      <p>Without a transaction argument the whole batch is written and committed in one transaction.</p>
    </section>

    <section>
      <h2>Read</h2>

      <h3>Find by key</h3>
      <pre><code><span class="type">User</span>? user = <span class="keyword">await</span> users.FindByIdAsync(userId, ct);</code></pre>

      <h3>Stream every document</h3>
      <pre><code><span class="keyword">await foreach</span> (<span class="keyword">var</span> user <span class="keyword">in</span> users.FindAllAsync(ct))
{
    Process(user);
}</code></pre>

      <h3>Stream with a predicate</h3>
      <p><code>FindAsync</code> takes an expression, so a predicate on an indexed property is served by the index instead of a full scan:</p>
      <pre><code><span class="keyword">await foreach</span> (<span class="keyword">var</span> user <span class="keyword">in</span> users.FindAsync(u => u.Age >= <span class="number">18</span>, ct))
{
    Console.WriteLine(user.Name);
}

<span class="comment">// First match only; stops reading after one document</span>
<span class="type">User</span>? first = <span class="keyword">await</span> users.FindOneAsync(u => u.Email == <span class="string">"alice@example.com"</span>, ct);</code></pre>

      <h3>Query with LINQ, synchronously</h3>
      <pre><code><span class="keyword">var</span> adults = users.AsQueryable()
    .Where(u => u.Age >= <span class="number">18</span>)
    .AsEnumerable();</code></pre>

      <h3>Query with LINQ, asynchronously</h3>
      <pre><code><span class="keyword">using</span> BLite.Core.Query;

<span class="comment">// Materialize to a list</span>
<span class="type">List</span>&lt;<span class="type">User</span>&gt; adults = <span class="keyword">await</span> users.AsQueryable()
    .Where(u => u.Age >= <span class="number">18</span>)
    .ToListAsync(ct);

<span class="comment">// First match</span>
<span class="type">User</span>? alice = <span class="keyword">await</span> users.AsQueryable()
    .FirstOrDefaultAsync(u => u.Name == <span class="string">"Alice"</span>, ct);

<span class="comment">// Aggregates</span>
<span class="keyword">int</span>  count = <span class="keyword">await</span> users.AsQueryable().CountAsync(ct);
<span class="keyword">bool</span> any   = <span class="keyword">await</span> users.AsQueryable().AnyAsync(u => u.Age > <span class="number">60</span>, ct);
<span class="keyword">bool</span> all   = <span class="keyword">await</span> users.AsQueryable().AllAsync(u => u.Age >= <span class="number">0</span>, ct);

<span class="comment">// Materialize to an array</span>
<span class="type">User</span>[] arr = <span class="keyword">await</span> users.AsQueryable().ToArrayAsync(ct);</code></pre>
    </section>

    <section>
      <h2>Update</h2>

      <h3>Update one</h3>
      <pre><code><span class="keyword">var</span> user = <span class="keyword">await</span> users.FindByIdAsync(userId, ct);
<span class="keyword">if</span> (user != <span class="keyword">null</span>)
{
    user.Age = <span class="number">31</span>;
    user.Email = <span class="string">"newemail@example.com"</span>;

    <span class="keyword">bool</span> updated = <span class="keyword">await</span> users.UpdateAsync(user);   <span class="comment">// false if no document has that key</span>
}</code></pre>
      <p>An update replaces the whole stored document with the entity you pass. To change one field, load the entity, change it and update it, as above.</p>

      <h3>Bulk update</h3>
      <pre><code><span class="keyword">int</span> updatedCount = <span class="keyword">await</span> users.UpdateBulkAsync(changedUsers);</code></pre>

      <h3>Upsert (insert or replace)</h3>
      <p><code>UpsertAsync</code> inserts the document if its key is unset or not in the collection, and otherwise replaces the stored document. It resolves this with one primary-index lookup in one transaction, not a <code>FindByIdAsync</code> followed by a separate <code>InsertAsync</code> or <code>UpdateAsync</code>, so another writer cannot slip in between the check and the write.</p>
      <pre><code><span class="type">UpsertResult</span>&lt;<span class="type">ObjectId</span>&gt; result = <span class="keyword">await</span> users.UpsertAsync(user);

<span class="keyword">if</span> (result.Inserted)
    Console.WriteLine($<span class="string">"created user {result.Id}"</span>);
<span class="keyword">else</span>
    Console.WriteLine($<span class="string">"replaced user {result.Id}"</span>);</code></pre>

      <h3>Bulk upsert</h3>
      <pre><code><span class="type">List</span>&lt;<span class="type">UpsertResult</span>&lt;<span class="type">ObjectId</span>&gt;&gt; results = <span class="keyword">await</span> users.UpsertBulkAsync(batch);
<span class="comment">// one result per entity, in input order</span></code></pre>
    </section>

    <section>
      <h2>Delete</h2>

      <h3>Delete by key</h3>
      <pre><code><span class="keyword">bool</span> deleted = <span class="keyword">await</span> users.DeleteAsync(userId);   <span class="comment">// false if not found</span></code></pre>

      <h3>Delete many</h3>
      <pre><code><span class="type">List</span>&lt;<span class="type">ObjectId</span>&gt; toDelete = <span class="keyword">await</span> users.AsQueryable()
    .Where(u => u.Age &lt; <span class="number">18</span>)
    .Select(u => u.Id)
    .ToListAsync(ct);

<span class="keyword">int</span> deletedCount = <span class="keyword">await</span> users.DeleteBulkAsync(toDelete);</code></pre>

      <h3>Delete everything</h3>
      <pre><code><span class="keyword">int</span> removed = <span class="keyword">await</span> users.TruncateAsync();</code></pre>
    </section>

    <section>
      <h2>Validation</h2>
      <p>The generated mapper checks these Data Annotations when it serializes an entity: <code>[Required]</code>, <code>[StringLength]</code> (with <code>MinimumLength</code>), <code>[MaxLength]</code>, <code>[MinLength]</code> and <code>[Range]</code>. A violation throws <code>System.ComponentModel.DataAnnotations.ValidationException</code>.</p>
      <pre><code><span class="keyword">public class</span> <span class="type">User</span>
{
    <span class="keyword">public</span> <span class="type">ObjectId</span> Id { <span class="keyword">get</span>; <span class="keyword">set</span>; }

    [<span class="type">Required</span>]
    [<span class="type">StringLength</span>(<span class="number">100</span>, MinimumLength = <span class="number">2</span>)]
    <span class="keyword">public string</span> Name { <span class="keyword">get</span>; <span class="keyword">set</span>; } = <span class="string">""</span>;

    [<span class="type">Range</span>(<span class="number">0</span>, <span class="number">150</span>)]
    <span class="keyword">public int</span> Age { <span class="keyword">get</span>; <span class="keyword">set</span>; }
}

<span class="keyword">try</span>
{
    <span class="keyword">await</span> users.InsertAsync(<span class="keyword">new</span> <span class="type">User</span> { Name = <span class="string">""</span>, Age = <span class="number">200</span> });
}
<span class="keyword">catch</span> (<span class="type">ValidationException</span> ex)
{
    Console.WriteLine(ex.Message);
}</code></pre>
      <p>Errors the engine detects, such as a duplicate primary or unique key or a document that is too large, throw <code>BLiteValidationException</code> instead. How each kind of failure affects an explicit transaction is described in <router-link to="/docs/transactions">Transactions</router-link>.</p>
    </section>

    <section>
      <h2>Best practices</h2>
      <ul>
        <li>Stream large results with <code>FindAllAsync</code>, <code>FindAsync</code> or <code>AsAsyncEnumerable</code> instead of materializing them.</li>
        <li>Use the bulk methods for many documents: one call takes the collection lock and commits once.</li>
        <li>Put writes that must succeed or fail together in one explicit transaction.</li>
        <li>Use validation attributes for rules that must hold for every stored document.</li>
        <li>For documents without a compile-time type, see <router-link to="/docs/dynamic-api">Schema-less API (BLiteEngine)</router-link>.</li>
      </ul>
    </section>
  </div>
</template>
