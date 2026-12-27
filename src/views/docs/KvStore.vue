<template>
    <div class="doc-page">
        <h1>Embedded key-value store</h1>
        <p class="lead">
            A persistent key-value store kept in the same database file as
            your collections: no extra process and no extra file. Reach it
            through <code>IBLiteKvStore</code> on any <code>BLiteEngine</code>
            or <code>DocumentDbContext</code>.
        </p>

        <div class="info-box">
            <div class="info-header">How it works</div>
            <p>
                Entries live in a chain of <code>PageType.KeyValue</code>
                (13) pages next to your collections. An in-memory hash index,
                rebuilt when the database opens, maps each key to its page
                and slot, so a lookup reads one page. Writes take a write lock
                of their own, separate from the document collections.
            </p>
            <p>
                KV writes go straight to the page file: they do not pass
                through the WAL and do not take part in document
                transactions.
            </p>
        </div>

        <section>
            <h2>Installation</h2>
            <p>
                The KV store is part of <code>BLite.Core</code>; no extra
                package is needed.
            </p>
            <pre><code>dotnet add package BLite</code></pre>
        </section>

        <section>
            <h2>Basic usage</h2>
            <pre><code><span class="keyword">using</span> System.Text;
<span class="keyword">using</span> BLite.Core;
<span class="keyword">using</span> BLite.Core.KeyValue;

<span class="keyword">using var</span> engine = <span class="keyword">new</span> <span class="type">BLiteEngine</span>(<span class="string">"data.db"</span>);
<span class="type">IBLiteKvStore</span> kv = engine.KvStore;

<span class="comment">// Write, with an optional TTL per entry</span>
kv.Set(<span class="string">"session:abc"</span>, <span class="type">Encoding</span>.UTF8.GetBytes(<span class="string">"payload"</span>), <span class="type">TimeSpan</span>.FromHours(<span class="number">1</span>));

<span class="comment">// Read: null when absent or expired</span>
<span class="keyword">byte</span>[]? value = kv.Get(<span class="string">"session:abc"</span>);

<span class="comment">// Check and delete</span>
<span class="keyword">bool</span> exists  = kv.Exists(<span class="string">"session:abc"</span>);
<span class="keyword">bool</span> removed = kv.Delete(<span class="string">"session:abc"</span>);

<span class="comment">// Extend the expiry without rewriting the value (false if absent or expired)</span>
<span class="keyword">bool</span> refreshed = kv.Refresh(<span class="string">"session:abc"</span>, <span class="type">TimeSpan</span>.FromHours(<span class="number">2</span>));</code></pre>
            <p>
                Keys are strings of at most 255 UTF-8 bytes. A value must fit
                in one page together with its key; a larger one throws
                <code>InvalidOperationException</code> and, since 5.5.0, leaves
                the old value in place.
            </p>
        </section>

        <section>
            <h2>Size and concurrent use</h2>
            <p>
                Since 5.5.0 the store grows with the file and is safe to use
                from several threads. Up to 5.4 its page directory was full at
                about 12 MB with the default settings, and keys added after
                that were lost when the database was opened again.
            </p>
            <ul>
                <li>
                    The first open with 5.5 finds the lost keys. If the
                    directory is full it reads the header of every page, once.
                </li>
                <li>
                    A key that was lost, set again and then deleted can come
                    back with its old value.
                </li>
                <li>
                    Earlier versions still read only the first part of a larger
                    store, and lose the keys they add to it.
                </li>
            </ul>
        </section>

        <section>
            <h2>Prefix scan</h2>
            <pre><code><span class="comment">// Keys starting with "session:" (ordinal, case-sensitive)</span>
<span class="type">IEnumerable</span>&lt;<span class="keyword">string</span>&gt; sessionKeys = kv.ScanKeys(<span class="string">"session:"</span>);

<span class="comment">// Every key in the store</span>
<span class="type">IEnumerable</span>&lt;<span class="keyword">string</span>&gt; allKeys = kv.ScanKeys();</code></pre>
        </section>

        <section>
            <h2>Batches</h2>
            <p>
                <code>Batch()</code> collects set and delete operations and
                runs them under one acquisition of the KV write lock, so no
                other KV write lands between them.
            </p>
            <pre><code><span class="keyword">int</span> applied = kv.Batch()
    .Set(<span class="string">"k1"</span>, data1)
    .Set(<span class="string">"k2"</span>, data2, <span class="type">TimeSpan</span>.FromMinutes(<span class="number">30</span>))
    .Delete(<span class="string">"k3"</span>)
    .Execute();   <span class="comment">// operations with a visible effect; deleting a missing key counts 0</span></code></pre>
            <div class="note-box">
                <p>
                    A batch is not a transaction. If an operation throws, for
                    example a value too large for a page, the operations
                    before it stay applied.
                </p>
            </div>
        </section>

        <section>
            <h2>Options</h2>
            <p>
                Pass <code>BLiteKvOptions</code> to the engine or context
                constructor:
            </p>
            <pre><code><span class="keyword">var</span> kvOptions = <span class="keyword">new</span> <span class="type">BLiteKvOptions</span>
{
    DefaultTtl         = <span class="type">TimeSpan</span>.FromDays(<span class="number">1</span>),  <span class="comment">// used when Set gets no TTL; default null = never expires</span>
    PurgeExpiredOnOpen = <span class="keyword">true</span>                <span class="comment">// run PurgeExpired() on open; default false</span>
};

<span class="comment">// With BLiteEngine</span>
<span class="keyword">using var</span> engine = <span class="keyword">new</span> <span class="type">BLiteEngine</span>(<span class="string">"data.db"</span>, kvOptions);

<span class="comment">// With DocumentDbContext</span>
<span class="keyword">using var</span> db = <span class="keyword">new</span> <span class="type">MyDbContext</span>(<span class="string">"app.db"</span>, kvOptions);</code></pre>
            <p>
                The same options object also carries
                <code>DefaultGdprMode</code>; see
                <router-link to="/docs/gdpr">GDPR</router-link>.
            </p>
        </section>

        <section>
            <h2>Using with DocumentDbContext</h2>
            <pre><code><span class="keyword">public partial class</span> <span class="type">MyDbContext</span> : <span class="type">DocumentDbContext</span>
{
    <span class="keyword">public</span> <span class="type">DocumentCollection</span>&lt;<span class="type">ObjectId</span>, <span class="type">User</span>&gt; Users { <span class="keyword">get</span>; <span class="keyword">set</span>; } = <span class="keyword">null</span>!;

    <span class="keyword">public</span> MyDbContext(<span class="keyword">string</span> path) : <span class="keyword">base</span>(path) =&gt; InitializeCollections();
    <span class="keyword">public</span> MyDbContext(<span class="keyword">string</span> path, <span class="type">BLiteKvOptions</span> kv) : <span class="keyword">base</span>(path, kv) =&gt; InitializeCollections();
}

<span class="keyword">using var</span> db = <span class="keyword">new</span> <span class="type">MyDbContext</span>(<span class="string">"app.db"</span>);
db.KvStore.Set(<span class="string">"last-sync"</span>, <span class="type">BitConverter</span>.GetBytes(<span class="type">DateTime</span>.UtcNow.Ticks));</code></pre>
        </section>

        <section>
            <h2>Purge expired entries</h2>
            <p>
                Expiry is lazy: an expired entry is dropped the first time it
                is read, so reads never return it. Deleted and expired entries
                still take space on their pages until
                <code>PurgeExpired()</code> sweeps them and rebuilds the
                index.
            </p>
            <pre><code><span class="keyword">int</span> removed = kv.PurgeExpired();</code></pre>
        </section>

        <section>
            <h2>BLite.Caching: IDistributedCache</h2>
            <p>
                <code>BLite.Caching</code> implements
                <code>IDistributedCache</code> on top of the KV store, for
                code that would otherwise use Redis or the SQL Server cache.
                It targets <code>net10.0</code>, <code>net11.0</code> and
                <code>netstandard2.1</code> (since 5.4.0; earlier versions
                targeted <code>net8.0</code>).
            </p>
            <pre><code>dotnet add package BLite.Caching</code></pre>

            <h3>Register in ASP.NET Core</h3>
            <pre><code><span class="comment">// Program.cs</span>
builder.Services.AddBLiteDistributedCache(<span class="string">"cache.db"</span>);

<span class="comment">// With KV options</span>
builder.Services.AddBLiteDistributedCache(<span class="string">"cache.db"</span>, <span class="keyword">new</span> <span class="type">BLiteKvOptions</span>
{
    DefaultTtl         = <span class="type">TimeSpan</span>.FromMinutes(<span class="number">30</span>),
    PurgeExpiredOnOpen = <span class="keyword">true</span>
});

<span class="comment">// Or configure BLiteDistributedCacheOptions</span>
builder.Services.AddBLiteDistributedCache(o =&gt;
{
    o.DatabasePath = <span class="string">"cache.db"</span>;   <span class="comment">// default "blite-cache.db"</span>
    o.KvOptions    = <span class="keyword">new</span> <span class="type">BLiteKvOptions</span> { PurgeExpiredOnOpen = <span class="keyword">true</span> };
});</code></pre>
            <p>
                The registration creates a dedicated singleton
                <code>BLiteEngine</code> for the cache file, disposed with the
                container, and registers <code>IBLiteKvStore</code>,
                <code>IBLiteCache</code> and <code>IDistributedCache</code>.
            </p>

            <h3>Standard IDistributedCache</h3>
            <pre><code><span class="comment">// Inject IDistributedCache: existing caching code works unchanged</span>
<span class="keyword">await</span> cache.SetStringAsync(<span class="string">"key"</span>, <span class="string">"value"</span>, <span class="keyword">new</span> <span class="type">DistributedCacheEntryOptions</span>
{
    SlidingExpiration = <span class="type">TimeSpan</span>.FromMinutes(<span class="number">20</span>)
});

<span class="keyword">string</span>? value = <span class="keyword">await</span> cache.GetStringAsync(<span class="string">"key"</span>);</code></pre>

            <h3>Typed helpers (IBLiteCache)</h3>
            <p>
                <code>IBLiteCache</code> extends <code>IDistributedCache</code>
                with typed get and set, serialized with
                <code>System.Text.Json</code>, and a <code>GetOrSetAsync</code>
                that takes a per-key <code>SemaphoreSlim</code>, so concurrent
                misses on one key run the factory once.
            </p>
            <pre><code><span class="comment">// Typed set</span>
<span class="keyword">await</span> cache.SetAsync(<span class="string">"user:42"</span>, myUser, <span class="keyword">new</span> <span class="type">DistributedCacheEntryOptions</span>
{
    AbsoluteExpirationRelativeToNow = <span class="type">TimeSpan</span>.FromHours(<span class="number">1</span>)
});

<span class="comment">// Typed get</span>
<span class="type">User</span>? user = <span class="keyword">await</span> cache.GetAsync&lt;<span class="type">User</span>&gt;(<span class="string">"user:42"</span>);

<span class="comment">// Get, or create and store on a miss</span>
<span class="type">User</span> loaded = <span class="keyword">await</span> cache.GetOrSetAsync(<span class="string">"user:42"</span>,
    factory: () =&gt; db.LoadUserAsync(<span class="number">42</span>),
    options: <span class="keyword">new</span> <span class="type">DistributedCacheEntryOptions</span>
    {
        SlidingExpiration = <span class="type">TimeSpan</span>.FromMinutes(<span class="number">20</span>)
    });</code></pre>
            <p>
                The typed helpers require a reference type
                (<code>where T : class</code>).
            </p>
        </section>

        <section>
            <h2>BLite Studio</h2>
            <p>
                The <strong>Key-Value Store</strong> panel in BLite Studio
                lists, shows, creates and deletes entries, and has a
                <em>Purge Expired</em> button that runs
                <code>PurgeExpired()</code>.
            </p>
        </section>

        <section>
            <h2>API reference</h2>
            <div class="table-wrap">
                <table>
                    <thead>
                        <tr><th>Method</th><th>Description</th></tr>
                    </thead>
                    <tbody>
                        <tr><td><code>Get(key)</code></td><td>The value bytes, or <code>null</code> if the key is absent or expired</td></tr>
                        <tr><td><code>Set(key, value, ttl?)</code></td><td>Writes or overwrites a value. A TTL of <code>null</code> uses <code>BLiteKvOptions.DefaultTtl</code></td></tr>
                        <tr><td><code>Delete(key)</code></td><td>Removes the entry; <code>true</code> if it existed</td></tr>
                        <tr><td><code>Exists(key)</code></td><td><code>true</code> if the key exists and has not expired</td></tr>
                        <tr><td><code>Refresh(key, ttl)</code></td><td>Sets a new expiry without rewriting the value; <code>false</code> if absent or expired</td></tr>
                        <tr><td><code>ScanKeys(prefix = "")</code></td><td>Live keys starting with <code>prefix</code></td></tr>
                        <tr><td><code>PurgeExpired()</code></td><td>Removes deleted and expired entries from the pages; returns the number purged</td></tr>
                        <tr><td><code>Batch()</code></td><td>A <code>KvBatch</code> builder: <code>Set</code>, <code>Delete</code>, <code>Execute</code>, <code>Count</code>, <code>Clear</code></td></tr>
                    </tbody>
                </table>
            </div>
        </section>
    </div>
</template>
