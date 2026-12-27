<template>
  <div class="doc-page">
    <h1>Multi-process access</h1>
    <p class="lead">Open the same database from several processes on one machine. One process writes at a time, the others read, and every process sees the commits of the others through the shared WAL. One setting turns it on.</p>

    <section>
      <h2>Overview</h2>
      <p>By default BLite opens its files with <code>FileShare.None</code>, so a second process that opens the same database gets an <code>IOException</code> at once. The single-process path then needs no shared memory and no OS-level locks.</p>
      <p>Setting <code>AllowMultiProcessAccess = true</code> on <code>PageFileConfig</code> switches the engine to multi-process mode:</p>
      <ul>
        <li>The data file and the WAL are opened with <code>FileShare.ReadWrite</code>.</li>
        <li>A <code>.wal-shm</code> sidecar is created next to the WAL (<code>&lt;wal path&gt;-shm</code>). It holds an atomic transaction-id counter, the published end offset of the WAL, the PID of the process that owns the writer lock, and a fixed-size table of reader slots.</li>
        <li>Writers are serialised across processes with a named <code>Mutex</code> on Windows (<code>Local\BLite_walshm_w_&lt;sha&gt;</code>), <code>fcntl(F_OFD_SETLK)</code> on Linux and Android, and <code>fcntl(F_SETLK)</code> on macOS and iOS. The kernel releases both when the owning process dies.</li>
        <li>Transaction ids come from the shared counter, so they are unique across processes.</li>
        <li>When it starts a transaction, reads a page, or commits, a process first replays the commits that other processes appended to the WAL since it last looked.</li>
        <li>On open, a stale-PID check clears a writer-owner stamp left by a process that crashed.</li>
      </ul>
    </section>

    <section>
      <h2>Quick start with DocumentDbContext</h2>
      <p>Pass a <code>PageFileConfig</code> with <code>AllowMultiProcessAccess = true</code> to the base constructor:</p>
      <pre><code><span class="keyword">using</span> BLite.Core;
<span class="keyword">using</span> BLite.Core.Collections;
<span class="keyword">using</span> BLite.Core.Storage;

<span class="keyword">public partial class</span> <span class="type">AppDb</span> : <span class="type">DocumentDbContext</span>
{
    <span class="keyword">private static readonly</span> <span class="type">PageFileConfig</span> Config =
        <span class="type">PageFileConfig</span>.Default <span class="keyword">with</span> { AllowMultiProcessAccess = <span class="keyword">true</span> };

    <span class="keyword">public</span> <span class="type">DocumentCollection</span>&lt;<span class="keyword">int</span>, <span class="type">Order</span>&gt; Orders { <span class="keyword">get</span>; <span class="keyword">set</span>; } = <span class="keyword">null</span>!;

    <span class="keyword">public</span> <span class="type">AppDb</span>() : <span class="keyword">base</span>(<span class="string">"app.blite"</span>, Config) { }
}</code></pre>
      <p>Every process that opens <code>AppDb</code> with this config works on the same files. All processes must use the setting: a process that opens the database without it asks for exclusive access to the files.</p>
    </section>

    <section>
      <h2>Quick start with BLiteEngine</h2>
      <pre><code><span class="keyword">using</span> BLite.Core;
<span class="keyword">using</span> BLite.Core.Storage;

<span class="keyword">var</span> config = <span class="type">PageFileConfig</span>.Default <span class="keyword">with</span> { AllowMultiProcessAccess = <span class="keyword">true</span> };
<span class="keyword">using var</span> engine = <span class="keyword">new</span> <span class="type">BLiteEngine</span>(<span class="string">"app.blite"</span>, config);

<span class="keyword">var</span> orders = engine.GetOrCreateCollection(<span class="string">"orders"</span>);</code></pre>
    </section>

    <section>
      <h2>Write conflicts across processes</h2>
      <p>Since 5.4.0 two transactions that change the same page cannot both commit, and this holds across processes too. When a process replays another process's commits, the pages those commits wrote get a new version; a local transaction that read one of those pages before then fails at commit with <code>BLiteTransactionConflictException</code> and is rolled back. Run it again in a new transaction.</p>
      <p>If a process cannot read a record that another process appended to the WAL (a torn or corrupt record), it cannot check its own commit against it, so it rejects the commit with the same exception and writes nothing.</p>
      <pre><code><span class="keyword">while</span> (<span class="keyword">true</span>)
{
    <span class="keyword">using var</span> tx = db.BeginTransaction();
    <span class="keyword">try</span>
    {
        <span class="keyword">var</span> order = <span class="keyword">await</span> db.Orders.FindByIdAsync(<span class="number">42</span>, tx);
        order!.Status = <span class="string">"shipped"</span>;
        <span class="keyword">await</span> db.Orders.UpdateAsync(order, tx);
        <span class="keyword">await</span> tx.CommitAsync();
        <span class="keyword">break</span>;
    }
    <span class="keyword">catch</span> (<span class="type">BLiteTransactionConflictException</span>)
    {
        <span class="comment">// another transaction, in this process or another one, committed one of our pages first</span>
    }
}</code></pre>
      <p>Writes made without an explicit transaction retry on their own, up to 10 times, before they throw.</p>
    </section>

    <section>
      <h2>PageFileConfig.Server() preset</h2>
      <p><code>PageFileConfig.Server(path)</code> puts the WAL, the indexes and each collection in separate files. Combine it with multi-process access with <code>with</code>:</p>
      <pre><code><span class="keyword">var</span> config = <span class="type">PageFileConfig</span>.Server(<span class="string">"data/app.blite"</span>) <span class="keyword">with</span>
{
    AllowMultiProcessAccess = <span class="keyword">true</span>
};

<span class="keyword">using var</span> engine = <span class="keyword">new</span> <span class="type">BLiteEngine</span>(<span class="string">"data/app.blite"</span>, config);</code></pre>
      <p>The layout on disk:</p>
      <pre><code>data/
  app.blite          <span class="comment">main database file</span>
  app.idx            <span class="comment">index file</span>
  wal/
    app.wal          <span class="comment">write-ahead log</span>
    app.wal-shm      <span class="comment">shared-memory sidecar, created in multi-process mode</span>
  collections/
    app/
      orders.db      <span class="comment">one file per collection</span></code></pre>
    </section>

    <section>
      <h2>Lock timeouts</h2>
      <p><code>LockTimeout</code> sets how long the engine waits for a contended lock, including the cross-process writer lock, before it throws <code>TimeoutException</code>. The default, <code>LockTimeout.Default</code>, is 500 ms for reads and 500 ms for writes, with at most 96 threads in the commit path at once. Since 5.4.0 a config that does not set <code>LockTimeout</code> gets the default too.</p>
      <pre><code><span class="keyword">var</span> config = <span class="type">PageFileConfig</span>.Default <span class="keyword">with</span>
{
    AllowMultiProcessAccess = <span class="keyword">true</span>,
    LockTimeout = <span class="type">LockTimeout</span>.From(readTimeoutMs: <span class="number">1_000</span>, writeTimeoutMs: <span class="number">3_000</span>)
};</code></pre>
      <p><code>LockTimeout.Immediate</code> fails at once when a lock is taken, for callers that run their own retry and back-off:</p>
      <pre><code><span class="keyword">var</span> config = <span class="type">PageFileConfig</span>.Default <span class="keyword">with</span>
{
    AllowMultiProcessAccess = <span class="keyword">true</span>,
    LockTimeout = <span class="type">LockTimeout</span>.Immediate
};</code></pre>
    </section>

    <section>
      <h2>With encryption</h2>
      <p>Multi-process mode and AES-256-GCM encryption work together. Pass the multi-process config as <code>baseConfig</code> to the encryption constructor:</p>
      <pre><code><span class="keyword">var</span> multiProcessBase = <span class="type">PageFileConfig</span>.Default <span class="keyword">with</span> { AllowMultiProcessAccess = <span class="keyword">true</span> };
<span class="keyword">var</span> crypto = <span class="type">CryptoOptions</span>.FromMasterKey(masterKey);   <span class="comment">// or new CryptoOptions("passphrase")</span>

<span class="keyword">using var</span> engine = <span class="keyword">new</span> <span class="type">BLiteEngine</span>(<span class="string">"secure.blite"</span>, crypto, baseConfig: multiProcessBase);</code></pre>
      <p>Since 5.5.0 a <code>DocumentDbContext</code> with a passphrase honours <code>AllowMultiProcessAccess</code> too, and both it and <code>BLiteEngine</code> honour the <code>LockTimeout</code> of <code>baseConfig</code>. Before, they were ignored.</p>
    </section>

    <section>
      <h2>Limitations</h2>
      <div class="table-wrap">
        <table>
          <thead>
            <tr><th>Scenario</th><th>Supported</th><th>Notes</th></tr>
          </thead>
          <tbody>
            <tr><td>Several processes on one machine</td><td><span class="badge-good">Yes</span></td><td>One writer at a time; readers catch up through the shared WAL</td></tr>
            <tr><td>Several threads in one process</td><td><span class="badge-good">Yes</span></td><td>Always supported, with or without this setting</td></tr>
            <tr><td>Blazor WebAssembly / browser</td><td><span class="badge-bad">No</span></td><td>No file locking and no shared memory; use the OPFS or IndexedDB backends of BLite.Wasm</td></tr>
            <tr><td>Network file systems (NFS, SMB)</td><td><span class="badge-bad">No</span></td><td>File-locking semantics are unreliable; keep the database on a local disk</td></tr>
          </tbody>
        </table>
      </div>
    </section>

    <section>
      <h2>Crash safety</h2>
      <p>If a writer process dies, the kernel releases its <code>Mutex</code> or <code>fcntl</code> lock. The next process that opens the database finds the dead PID in the <code>.wal-shm</code> sidecar and clears the writer-owner stamp. A transaction the dead process had not committed has no commit record in the WAL, so replay ignores it. No manual recovery is needed.</p>
    </section>
  </div>
</template>
