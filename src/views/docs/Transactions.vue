<template>
  <div class="doc-page">
    <h1>Transactions</h1>
    <p class="lead">Every write in BLite runs in a transaction and goes through the write-ahead log (WAL) before it is acknowledged. Single writes commit on their own; an explicit transaction makes several writes atomic. All write methods are async since 4.0.0.</p>

    <section>
      <h2>Auto-commit (default)</h2>
      <p>A write method called without a transaction (<code>InsertAsync</code>, <code>UpdateAsync</code>, <code>DeleteAsync</code>, their bulk and upsert variants) opens its own transaction and commits it before returning.</p>

      <pre><code><span class="keyword">using var</span> db = <span class="keyword">new</span> <span class="type">AppDbContext</span>(<span class="string">"mydb.blite"</span>);

<span class="comment">// Each call commits on its own</span>
<span class="keyword">await</span> db.Users.InsertAsync(<span class="keyword">new</span> <span class="type">User</span> { Name = <span class="string">"Alice"</span>, Age = <span class="number">30</span> });
<span class="keyword">await</span> db.Users.InsertAsync(<span class="keyword">new</span> <span class="type">User</span> { Name = <span class="string">"Bob"</span>, Age = <span class="number">25</span> });</code></pre>

      <h3>Bulk insert</h3>
      <pre><code><span class="keyword">var</span> newUsers = <span class="keyword">new</span> <span class="type">List</span>&lt;<span class="type">User</span>&gt;
{
    <span class="keyword">new</span> <span class="type">User</span> { Name = <span class="string">"User1"</span>, Age = <span class="number">20</span> },
    <span class="keyword">new</span> <span class="type">User</span> { Name = <span class="string">"User2"</span>, Age = <span class="number">21</span> },
    <span class="keyword">new</span> <span class="type">User</span> { Name = <span class="string">"User3"</span>, Age = <span class="number">22</span> }
};

<span class="comment">// All documents in one transaction, one commit</span>
<span class="keyword">await</span> db.Users.InsertBulkAsync(newUsers);</code></pre>

      <p>When an explicit transaction commits a change to one of its pages first, an auto-commit write runs again by itself in a new transaction, up to 10 attempts, and throws <code>BLiteTransactionConflictException</code> only if all of them were rejected. See <a href="#conflicts">write-write conflicts</a>.</p>

      <div class="info-box">
        <div class="info-header">About SaveChangesAsync()</div>
        <p><code>SaveChangesAsync()</code> without a transaction argument does nothing: it exists for API compatibility, since auto-commit writes are already committed. <code>SaveChangesAsync(txn)</code> commits the transaction you pass, like <code>txn.CommitAsync()</code>.</p>
      </div>
    </section>

    <section>
      <h2>Explicit transactions</h2>
      <p>Pass an <code>ITransaction</code> to every write that belongs to the unit. Other readers do not see the writes until the commit. Disposing a transaction that was not committed rolls it back.</p>

      <h3>Basic explicit transaction</h3>
      <pre><code><span class="keyword">using var</span> db = <span class="keyword">new</span> <span class="type">AppDbContext</span>(<span class="string">"mydb.blite"</span>);

<span class="comment">// ITransaction implements IDisposable</span>
<span class="keyword">using var</span> txn = db.BeginTransaction();

<span class="comment">// Pass txn to every write that must be atomic</span>
<span class="keyword">await</span> db.Users.InsertAsync(<span class="keyword">new</span> <span class="type">User</span> { Name = <span class="string">"Alice"</span>, Age = <span class="number">30</span> }, txn);
<span class="keyword">await</span> db.Users.InsertAsync(<span class="keyword">new</span> <span class="type">User</span> { Name = <span class="string">"Bob"</span>, Age = <span class="number">25</span> }, txn);

<span class="keyword">await</span> txn.CommitAsync();   <span class="comment">// or: await db.SaveChangesAsync(txn)</span>
<span class="comment">// If an exception skips the commit, Dispose rolls the transaction back</span></code></pre>

      <h3>BeginTransactionAsync</h3>
      <pre><code><span class="keyword">using var</span> txn = <span class="keyword">await</span> db.BeginTransactionAsync(ct);

<span class="keyword">try</span>
{
    <span class="keyword">await</span> db.Users.InsertAsync(<span class="keyword">new</span> <span class="type">User</span> { Name = <span class="string">"Charlie"</span> }, txn, ct);
    <span class="keyword">await</span> db.Users.UpdateAsync(existingUser, txn, ct);

    <span class="keyword">await</span> txn.CommitAsync(ct);
}
<span class="keyword">catch</span>
{
    <span class="keyword">await</span> txn.RollbackAsync();
    <span class="keyword">throw</span>;
}</code></pre>

      <h3>When to use explicit transactions</h3>
      <ul>
        <li>Two or more writes that must succeed or fail together</li>
        <li>Multi-step operations with conditional logic</li>
        <li>Writes across several collections that depend on each other</li>
        <li>Rolling back on a business rule</li>
      </ul>
    </section>

    <section>
      <h2>Auto-commit and explicit compared</h2>

      <h3>Auto-commit (default)</h3>
      <div class="comparison-box">
        <p><strong>Use for</strong></p>
        <ul>
          <li>Independent inserts, updates and deletes</li>
          <li>Batches of one kind with <code>InsertBulkAsync</code>, <code>UpdateBulkAsync</code>, <code>DeleteBulkAsync</code></li>
          <li>Writes that should retry a conflict without your code</li>
        </ul>
        <pre><code><span class="comment">// Each write commits on its own</span>
<span class="keyword">await</span> db.Users.InsertAsync(user1);
<span class="keyword">await</span> db.Users.InsertAsync(user2);</code></pre>
      </div>

      <h3>Explicit transactions (BeginTransaction)</h3>
      <div class="comparison-box">
        <p><strong>Use for</strong></p>
        <ul>
          <li>Atomic batches of mixed writes</li>
          <li>Business logic with conditions</li>
          <li>Atomic writes across collections</li>
          <li>Rollback under your control; conflicts are yours to retry</li>
        </ul>
        <pre><code><span class="keyword">using var</span> txn = db.BeginTransaction();
<span class="keyword">await</span> db.Users.InsertAsync(user, txn);
<span class="keyword">if</span> (condition) <span class="keyword">await</span> txn.CommitAsync();
<span class="keyword">else</span> <span class="keyword">await</span> txn.RollbackAsync();</code></pre>
      </div>
    </section>

    <section>
      <h2>Batch operations in one transaction</h2>
      <p>A delete and an insert committed together:</p>
      <pre><code><span class="keyword">using var</span> txn = <span class="keyword">await</span> db.BeginTransactionAsync();

<span class="comment">// Collect the keys to delete (this read runs outside the transaction)</span>
<span class="type">List</span>&lt;<span class="type">ObjectId</span>&gt; toDelete = <span class="keyword">await</span> db.Users.AsQueryable()
    .Where(u => u.Age > <span class="number">60</span>)
    .Select(u => u.Id)
    .ToListAsync();

<span class="keyword">await</span> db.Users.DeleteBulkAsync(toDelete, txn);

<span class="comment">// Insert the new batch atomically with the deletes</span>
<span class="keyword">await</span> db.Users.InsertBulkAsync(newBatch, txn);

<span class="keyword">await</span> txn.CommitAsync();</code></pre>
    </section>

    <section id="conflicts">
      <h2>Write-write conflicts <span class="offset">5.4.0</span></h2>
      <p>Two transactions that change the same page can no longer both commit. The first to commit wins. The second one's <code>CommitAsync</code> throws <code>BLiteTransactionConflictException</code> and rolls it back: nothing of it is written, and its <code>State</code> becomes <code>Aborted</code>. Run the whole transaction again in a new transaction, so that it reads the winner's changes first.</p>
      <pre><code><span class="keyword">for</span> (<span class="keyword">int</span> attempt = <span class="number">1</span>; ; attempt++)
{
    <span class="keyword">using var</span> txn = <span class="keyword">await</span> db.BeginTransactionAsync(ct);
    <span class="keyword">try</span>
    {
        <span class="comment">// Read inside the transaction, so a retry sees the winner's changes</span>
        <span class="keyword">var</span> from = <span class="keyword">await</span> db.Accounts.FindByIdAsync(fromId, txn, ct);
        <span class="keyword">var</span> to   = <span class="keyword">await</span> db.Accounts.FindByIdAsync(toId, txn, ct);
        from!.Balance -= amount;
        to!.Balance   += amount;
        <span class="keyword">await</span> db.Accounts.UpdateAsync(from, txn, ct);
        <span class="keyword">await</span> db.Accounts.UpdateAsync(to, txn, ct);

        <span class="keyword">await</span> txn.CommitAsync(ct);
        <span class="keyword">break</span>;
    }
    <span class="keyword">catch</span> (<span class="type">BLiteTransactionConflictException</span>) <span class="keyword">when</span> (attempt &lt; <span class="number">5</span>)
    {
        <span class="comment">// Rolled back, nothing written: loop and run it again</span>
    }
}</code></pre>
      <ul>
        <li><strong>Per page, not per document.</strong> Two transactions that change different documents on the same data page, or whose index entries share a B-tree leaf, conflict too. Two explicit transactions inserting into the same collection at the same time conflict even when the documents differ: retry them.</li>
        <li><strong>Auto-commit writes retry for you.</strong> A write without a transaction runs again in a new transaction, up to 10 attempts, and throws the exception only after all of them were rejected.</li>
        <li><strong>Some operations do not retry.</strong> Index creation, <code>VacuumAsync</code> and time-series pruning commit a transaction of their own and can throw the exception; run them again.</li>
        <li><strong>Existing handlers still match.</strong> <code>BLiteTransactionConflictException</code> derives from <code>InvalidOperationException</code>. It carries <code>TransactionId</code> and the first conflicting <code>PageId</code>.</li>
      </ul>
      <p>In multi-process mode a commit is also rejected with this exception when the commits other processes wrote to the shared WAL could not be read, since it cannot be checked against them.</p>
    </section>

    <section>
      <h2>Error handling</h2>
      <p>What a failed write leaves of an explicit transaction depends on the exception:</p>
      <ul>
        <li><strong><code>BLiteValidationException</code></strong> (duplicate primary or unique key, vector dimension mismatch, document or index key too large): the input was rejected before anything was written. The transaction stays active; its earlier writes are intact and can be committed. For a bulk method this holds only when the first document was rejected.</li>
        <li><strong>Any other exception</strong> thrown while writing, including a Data Annotations <code>ValidationException</code> from the mapper: the write may have reached the data page and some indexes but not others, so the transaction is rolled back. Later writes with it, and <code>CommitAsync</code>, throw <code>InvalidOperationException</code>.</li>
      </ul>
      <p>There are no savepoints: a write that succeeded cannot be undone on its own.</p>
      <pre><code><span class="keyword">using var</span> txn = db.BeginTransaction();

<span class="keyword">try</span>
{
    <span class="keyword">await</span> db.Users.InsertAsync(<span class="keyword">new</span> <span class="type">User</span> { Name = <span class="string">"Alice"</span> }, txn);
    <span class="keyword">await</span> db.Users.InsertAsync(<span class="keyword">new</span> <span class="type">User</span> { Name = <span class="string">"Bob"</span> }, txn);

    <span class="keyword">await</span> txn.CommitAsync();
}
<span class="keyword">catch</span> (<span class="type">BLiteValidationException</span> ex)
{
    <span class="comment">// Rejected input; txn is still active (unless a bulk call had already written)</span>
    Console.WriteLine($<span class="string">"Rejected: {ex.Message}"</span>);
}
<span class="keyword">catch</span> (<span class="type">ValidationException</span> ex)
{
    <span class="comment">// Data Annotations rule failed; txn has been rolled back</span>
    Console.WriteLine($<span class="string">"Invalid entity: {ex.Message}"</span>);
}
<span class="keyword">catch</span> (<span class="type">TimeoutException</span> ex)
{
    <span class="comment">// A lock was not acquired within PageFileConfig.LockTimeout</span>
    Console.WriteLine($<span class="string">"Busy: {ex.Message}"</span>);
}</code></pre>
    </section>

    <section>
      <h2>Explicit rollback</h2>
      <p>Call <code>RollbackAsync()</code> to discard every change in a transaction:</p>
      <pre><code><span class="keyword">using var</span> txn = db.BeginTransaction();

<span class="keyword">await</span> db.Users.InsertAsync(<span class="keyword">new</span> <span class="type">User</span> { Name = <span class="string">"Test"</span> }, txn);

<span class="keyword">if</span> (someCondition)
{
    <span class="keyword">await</span> txn.RollbackAsync();   <span class="comment">// discard the changes</span>
    <span class="keyword">return</span>;
}

<span class="keyword">await</span> txn.CommitAsync();</code></pre>
    </section>

    <section>
      <h2>Cancellation</h2>
      <p><code>BeginTransactionAsync</code>, <code>CommitAsync</code> and the collection methods take an optional <code>CancellationToken</code>; <code>ITransaction.RollbackAsync()</code> does not.</p>
      <pre><code><span class="keyword">using var</span> cts = <span class="keyword">new</span> <span class="type">CancellationTokenSource</span>(<span class="type">TimeSpan</span>.FromSeconds(<span class="number">5</span>));

<span class="keyword">try</span>
{
    <span class="keyword">using var</span> txn = <span class="keyword">await</span> db.BeginTransactionAsync(cts.Token);

    <span class="keyword">await</span> db.Users.InsertBulkAsync(largeDataset, txn, cts.Token);
    <span class="keyword">await</span> txn.CommitAsync(cts.Token);
}
<span class="keyword">catch</span> (<span class="type">OperationCanceledException</span>)
{
    <span class="comment">// The transaction was not committed; Dispose rolled it back</span>
    Console.WriteLine(<span class="string">"Operation cancelled"</span>);
}</code></pre>
    </section>

    <section>
      <h2>Isolation</h2>
      <p>BLite uses <strong>read committed</strong> isolation: a transaction sees its own writes and what other transactions have committed. Writes inside a transaction are not visible to other readers until it commits.</p>
      <pre><code><span class="comment">// A read without a transaction sees the last committed value</span>
<span class="keyword">var</span> user = <span class="keyword">await</span> db.Users.FindByIdAsync(userId);   <span class="comment">// Age = 30</span>

<span class="keyword">using var</span> txn = db.BeginTransaction();
user!.Age = <span class="number">31</span>;
<span class="keyword">await</span> db.Users.UpdateAsync(user, txn);

<span class="comment">// Inside the transaction: Age = 31</span>
<span class="keyword">var</span> mine = <span class="keyword">await</span> db.Users.FindByIdAsync(userId, txn);

<span class="comment">// Other readers still see Age = 30 until the commit</span>
<span class="keyword">await</span> txn.CommitAsync();</code></pre>
    </section>

    <section>
      <h2>Read-only operations</h2>
      <p>Reads need no transaction and see committed data:</p>
      <pre><code><span class="keyword">using var</span> db = <span class="keyword">new</span> <span class="type">AppDbContext</span>(<span class="string">"mydb.blite"</span>);

<span class="comment">// Async LINQ</span>
<span class="type">List</span>&lt;<span class="type">User</span>&gt; users = <span class="keyword">await</span> db.Users.AsQueryable()
    .Where(u => u.Age > <span class="number">25</span>)
    .OrderBy(u => u.Name)
    .ToListAsync();

<span class="comment">// Streaming</span>
<span class="keyword">await foreach</span> (<span class="keyword">var</span> u <span class="keyword">in</span> db.Users.FindAllAsync())
    Process(u);</code></pre>
    </section>

    <section>
      <h2>Durability: WAL sync mode <span class="offset">5.4.0</span></h2>
      <p><code>PageFileConfig.WalSync</code> chooses when the WAL is synced to disk, and so what an acknowledged commit survives:</p>
      <div class="table-wrap">
        <table>
          <thead>
            <tr><th>Mode</th><th>Commit acknowledged when</th><th>Process crash</th><th>Power loss or OS crash</th></tr>
          </thead>
          <tbody>
            <tr>
              <td><code>WalSyncMode.Normal</code> (default)</td>
              <td>Its WAL records are handed to the OS</td>
              <td>Every acknowledged commit survives</td>
              <td>The latest acknowledged commits can be lost; the database comes back in the state of an earlier commit</td>
            </tr>
            <tr>
              <td><code>WalSyncMode.EveryCommit</code></td>
              <td>Its WAL records are synced to disk, once per group-commit batch</td>
              <td>Every acknowledged commit survives</td>
              <td>Every acknowledged commit survives</td>
            </tr>
          </tbody>
        </table>
      </div>
      <pre><code><span class="keyword">using</span> BLite.Core.Storage;

<span class="comment">// The context forwards the config: AppDbContext(string path, PageFileConfig config) : base(path, config)</span>
<span class="keyword">var</span> config = <span class="type">PageFileConfig</span>.Default <span class="keyword">with</span> { WalSync = <span class="type">WalSyncMode</span>.EveryCommit };
<span class="keyword">using var</span> db = <span class="keyword">new</span> <span class="type">AppDbContext</span>(<span class="string">"orders.db"</span>, config);</code></pre>
      <p><code>EveryCommit</code> makes each commit wait for the disk: from a fraction of a millisecond to tens of milliseconds, depending on the storage (on macOS the sync is <code>F_FULLFSYNC</code>). Concurrent commits share one sync per group-commit batch.</p>
      <p>In both modes the WAL is synced before a page that a commit freed is written to the database file, before a checkpoint copies pages to the database file, when the WAL is truncated, and when the database closes cleanly. A power loss in <code>Normal</code> mode can therefore drop recent commits, but never keep the free of a page while losing the commit that freed it: documents do not come back pointing at freed or reused pages. That cost lands on checkpoints, which run each time the WAL passes 16 MB.</p>
    </section>

    <section>
      <h2>Lock timeouts</h2>
      <p>A lock that cannot be acquired within <code>PageFileConfig.LockTimeout</code> throws <code>TimeoutException</code>. The default, <code>LockTimeout.Default</code>, waits up to 500 ms for read and write locks and admits up to 96 concurrent commits.</p>
      <ul>
        <li>Since 5.4.0 a <code>PageFileConfig</code> built with an object initializer that does not set <code>LockTimeout</code>, such as <code>new PageFileConfig { AllowMultiProcessAccess = true }</code>, gets the default instead of failing every contended lock at once. <code>LockTimeout = default</code> also means the default.</li>
        <li><code>LockTimeout.Immediate</code> stays fail-fast, for callers with their own retry and back-off.</li>
        <li><code>LockTimeout.From(readMs, writeMs)</code> sets custom values; <code>-1</code> waits indefinitely.</li>
      </ul>
      <pre><code><span class="keyword">var</span> config = <span class="type">PageFileConfig</span>.Default <span class="keyword">with</span>
{
    LockTimeout = <span class="type">LockTimeout</span>.From(readTimeoutMs: <span class="number">2000</span>, writeTimeoutMs: <span class="number">2000</span>)
};</code></pre>
    </section>

    <section>
      <h2>BLiteSession: a transaction per connection <span class="offset">3.8.0</span></h2>
      <p>When one <code>BLiteEngine</code> is shared by several concurrent callers, for example one per client connection in a server, <code>BLiteSession</code> gives each caller its own transaction state. Sessions are not serialized against each other: when two sessions' open transactions change the same page, the first to commit wins and the other's <code>CommitAsync</code> throws <code>BLiteTransactionConflictException</code>.</p>
      <p>Open a session with <code>engine.OpenSession()</code>. Disposing it rolls back an uncommitted transaction and, since 5.4.0, waits for that rollback to finish.</p>
      <pre><code><span class="keyword">using var</span> engine = <span class="keyword">new</span> <span class="type">BLiteEngine</span>(<span class="string">"data.db"</span>);

<span class="comment">// One session per connected client or request</span>
<span class="keyword">using var</span> session = engine.OpenSession();

<span class="comment">// The session's transaction; its convenience methods write into it</span>
session.BeginTransaction();

<span class="keyword">try</span>
{
    <span class="keyword">await</span> session.InsertAsync(<span class="string">"orders"</span>, orderDoc, ct);
    <span class="keyword">await</span> session.InsertAsync(<span class="string">"invoices"</span>, invoiceDoc, ct);
    <span class="keyword">await</span> session.CommitAsync(ct);
}
<span class="keyword">catch</span>
{
    <span class="keyword">await</span> session.RollbackAsync(ct);   <span class="comment">// or let Dispose roll back</span>
    <span class="keyword">throw</span>;
}

<span class="comment">// Without an active transaction each call commits on its own</span>
<span class="type">BsonId</span> id = <span class="keyword">await</span> session.InsertAsync(<span class="string">"users"</span>, userDoc, ct);
<span class="type">BsonDocument</span>? doc = <span class="keyword">await</span> session.FindByIdAsync(<span class="string">"users"</span>, id, ct);

<span class="comment">// The engine's collection; pass the session's transaction to include a write in it</span>
<span class="keyword">var</span> events = session.GetOrCreateCollection(<span class="string">"events"</span>);
<span class="keyword">await</span> events.InsertAsync(eventDoc, session.CurrentTransaction, ct);</code></pre>
      <p>Since 5.4.0, <code>RollbackAsync(CancellationToken)</code> returns once the rollback is complete, and <code>Rollback()</code> blocks until then. A token that is already cancelled throws before the rollback starts and leaves the transaction active; a rollback that has started is not cancelled.</p>
      <div class="info-box">
        <div class="info-header">When to use BLiteSession</div>
        <ul>
          <li><strong>Server code</strong>: one session per client connection keeps their transactions apart.</li>
          <li><strong>A shared engine</strong>: several concurrent callers on one <code>BLiteEngine</code>.</li>
          <li><strong>Embedded single-caller apps</strong>: not needed; use <code>DocumentDbContext</code> or <code>BLiteEngine</code> directly.</li>
        </ul>
      </div>
    </section>

    <section>
      <h2>Hot backup <span class="offset">1.8.0</span></h2>
      <p><code>BLiteEngine.BackupAsync</code> writes a consistent copy of a live database without stopping it. Reads continue during the copy; commits wait until the files are copied.</p>
      <pre><code><span class="keyword">using var</span> engine = <span class="keyword">new</span> <span class="type">BLiteEngine</span>(<span class="string">"mydb.blite"</span>);
<span class="keyword">await</span> engine.BackupAsync(<span class="string">"backups/mydb-2026-12-03.blite"</span>, ct);

<span class="comment">// With options and a result</span>
<span class="type">BackupResult</span> result = <span class="keyword">await</span> engine.BackupAsync(<span class="keyword">new</span> <span class="type">BackupOptions</span>
{
    DestinationPathPattern = <span class="string">"backups/{databaseName}-{timestampUtc}.blite"</span>
}, ct);
Console.WriteLine($<span class="string">"{result.FileCount} files, {result.TotalBytes} bytes, manifest {result.ManifestPath}"</span>);</code></pre>
      <p>The backup can be opened directly with a new engine. <code>DocumentDbContext</code> does not expose <code>BackupAsync</code> in 5.4.0.</p>
      <div class="info-box">
        <div class="info-header">How it works</div>
        <ul>
          <li>Takes the commit lock, so no transaction commits during the copy.</li>
          <li>Checkpoints the WAL into the data files.</li>
          <li>Copies the main file, the WAL, and any per-collection and index files of a multi-file layout.</li>
          <li>Releases the lock; commits resume.</li>
          <li>Writes <code>backup.manifest.json</code> next to the backup, with the size and SHA-256 hash of each copied file.</li>
        </ul>
      </div>
    </section>

    <section>
      <h2>Best practices</h2>
      <ul>
        <li><strong>Use auto-commit</strong> for independent single writes: it retries conflicts for you.</li>
        <li><strong>Use explicit transactions</strong> when two or more writes must be atomic, and retry them on <code>BLiteTransactionConflictException</code>.</li>
        <li><strong>Pass <code>txn</code> to every write</strong> that belongs to the transaction; a call without it commits on its own.</li>
        <li><strong>Declare transactions with <code>using</code></strong> so an exception rolls them back.</li>
        <li><strong>Keep transactions short</strong>: the longer one stays open, the more likely another commit changes one of its pages first.</li>
        <li><strong>Choose <code>WalSyncMode.EveryCommit</code></strong> when an acknowledged commit must survive a power loss.</li>
        <li><strong>Use <code>BLiteSession</code></strong> when several callers share one engine.</li>
        <li><strong>No nesting</strong>: transactions do not nest and have no savepoints.</li>
      </ul>
    </section>
  </div>
</template>

<style scoped>
.comparison-box {
  background: var(--bg-card);
  border: 1px solid var(--hairline);
  border-radius: 12px;
  padding: 16px 20px;
  margin: 12px 0 24px;
}

.comparison-box p {
  margin-bottom: 4px;
}

.comparison-box ul {
  margin: 4px 0 12px;
}

.comparison-box pre {
  margin: 12px 0 0;
  border-radius: 8px;
}
</style>
