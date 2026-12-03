<template>
  <div class="doc-page">
    <h1>Blazor WebAssembly</h1>
    <p class="lead">The <code>BLite.Wasm</code> package runs the BLite engine in the browser, with pages stored in OPFS or IndexedDB. Read the known limitations below before relying on it for data you cannot lose.</p>

    <div class="warning-box">
      <div class="warning-header">Known limitations in 5.4.0</div>
      <p>A browser test harness found the defects below. They are open and planned for v6, not for a 5.x release:</p>
      <ul>
        <li>A committed write can be lost on a page reload unless a checkpoint ran first, and past 16 MB of WAL <code>CheckpointAsync</code> does not reliably prevent it (<a href="https://github.com/EntglDb/BLite/issues/289">#289</a>).</li>
        <li>Synchronous waits fail on the single-threaded browser runtime: a typed context whose model declares an index cannot open, synchronous LINQ terminals and BLQL <code>ToList()</code> throw, and <code>Dispose</code> blocks the tab for about 5 seconds (<a href="https://github.com/EntglDb/BLite/issues/290">#290</a>).</li>
        <li>Two tabs on one database: on IndexedDB a committed write is lost, on OPFS the second tab cannot open it (<a href="https://github.com/EntglDb/BLite/issues/291">#291</a>).</li>
        <li>A 50 MB database cannot be reopened: reading the WAL runs out of memory (<a href="https://github.com/EntglDb/BLite/issues/292">#292</a>).</li>
        <li>The NuGet package does not contain its JavaScript modules, and there is no factory for a typed context (<a href="https://github.com/EntglDb/BLite/issues/293">#293</a>).</li>
      </ul>
    </div>

    <section>
      <h2>Installation</h2>
      <pre><code>dotnet add package BLite.Wasm</code></pre>
      <p>
        <code>BLite.Wasm</code> targets <code>net10.0</code> and depends on <code>BLite.Core</code>.
        It adds browser storage backends, a factory and a DI extension for Blazor WebAssembly projects.
      </p>
      <p>
        The interop loads four JavaScript modules from the site root, and the package does not ship them yet:
        copy <code>blite-indexeddb.mjs</code>, <code>blite-opfs.mjs</code>, <code>blite-opfs-bridge.mjs</code> and
        <code>blite-opfs-worker.mjs</code> from <code>src/BLite.Wasm/wwwroot</code> in the repository into your app's <code>wwwroot</code>.
      </p>
    </section>

    <section>
      <h2>Quick start: Blazor WASM</h2>
      <p>Register BLite in <code>Program.cs</code> and inject the engine into a component:</p>

      <h3>Program.cs</h3>
      <pre><code><span class="keyword">using</span> BLite.Wasm;

<span class="keyword">var</span> builder = <span class="type">WebAssemblyHostBuilder</span>.CreateDefault(args);

<span class="comment">// Singleton BLiteEngine, created on first use; backend chosen automatically</span>
builder.Services.AddBLiteWasm(<span class="string">"mydb"</span>);</code></pre>

      <h3>Events.razor</h3>
      <pre><code>@inject <span class="type">BLiteEngine</span> Db

@code {
    <span class="keyword">private async</span> <span class="type">Task</span> SaveAsync()
    {
        <span class="keyword">var</span> events = Db.GetOrCreateCollection(<span class="string">"events"</span>);
        <span class="keyword">var</span> doc = Db.CreateDocument([<span class="string">"ts"</span>], b =&gt; b.AddDateTime(<span class="string">"ts"</span>, <span class="type">DateTime</span>.UtcNow));
        <span class="keyword">await</span> events.InsertAsync(doc);
        <span class="keyword">await</span> Db.CheckpointAsync();   <span class="comment">// see #289: until v6, checkpoint what must survive a reload</span>
    }
}</code></pre>
      <p><code>AddBLiteWasm</code> also takes <code>backend</code>, <code>pageSize</code> (default 16 KB) and <code>kvOptions</code>.</p>
    </section>

    <section>
      <h2>Storage backends</h2>
      <p>
        With <code>WasmStorageBackend.Auto</code> (the default), <code>BLiteWasm.CreateAsync()</code> uses OPFS when it is available,
        then IndexedDB, and finally an in-memory store:
      </p>
      <div class="table-wrap">
        <table>
          <thead>
            <tr><th>Backend</th><th>Pages</th><th>WAL</th><th>Persists</th></tr>
          </thead>
          <tbody>
            <tr>
              <td><code>Opfs</code></td>
              <td>One OPFS file, written through <code>FileSystemSyncAccessHandle</code> in a dedicated Web Worker</td>
              <td>IndexedDB database <code>&lt;name&gt;-wal</code></td>
              <td>Yes</td>
            </tr>
            <tr>
              <td><code>IndexedDb</code></td>
              <td>One IndexedDB entry per page</td>
              <td>IndexedDB</td>
              <td>Yes</td>
            </tr>
            <tr>
              <td><code>InMemory</code></td>
              <td>Process memory</td>
              <td>Process memory</td>
              <td>No, lost when the tab closes</td>
            </tr>
          </tbody>
        </table>
      </div>
      <pre><code><span class="comment">// Automatic selection</span>
<span class="keyword">var</span> engine = <span class="keyword">await</span> <span class="type">BLiteWasm</span>.CreateAsync(<span class="string">"mydb"</span>);

<span class="comment">// A specific backend</span>
<span class="keyword">var</span> engine = <span class="keyword">await</span> <span class="type">BLiteWasm</span>.CreateAsync(<span class="string">"mydb"</span>, <span class="type">WasmStorageBackend</span>.IndexedDb);
<span class="keyword">var</span> engine = <span class="keyword">await</span> <span class="type">BLiteWasm</span>.CreateAsync(<span class="string">"mydb"</span>, <span class="type">WasmStorageBackend</span>.Opfs);

<span class="comment">// Which backend Auto would pick here</span>
<span class="type">WasmStorageBackend</span> best = <span class="keyword">await</span> <span class="type">BLiteWasm</span>.DetectBestBackendAsync();</code></pre>
      <div class="note-box">
        <p>When neither OPFS nor IndexedDB is usable, <code>Auto</code> falls back to <code>InMemory</code> without an error. Check <code>DetectBestBackendAsync()</code> if your app must not run without persistence. Forcing <code>Opfs</code> where it is not available throws <code>PlatformNotSupportedException</code>.</p>
      </div>
    </section>

    <section>
      <h2>IPageStorage abstraction</h2>
      <p>
        Since BLite 4.3 the storage engine reaches the disk only through the
        <code>IPageStorage</code> and <code>IWriteAheadLog</code> interfaces. <code>PageFile</code> and
        <code>WriteAheadLog</code> implement them on desktop; the browser backends are other implementations.
      </p>
      <pre><code><span class="keyword">public interface</span> <span class="type">IPageStorage</span>
{
    <span class="keyword">int</span>  PageSize   { <span class="keyword">get</span>; }
    <span class="keyword">uint</span> NextPageId { <span class="keyword">get</span>; }
    <span class="keyword">void</span> Open();
    <span class="keyword">void</span> ReadPage(<span class="keyword">uint</span> pageId, <span class="type">Span</span>&lt;<span class="keyword">byte</span>&gt; destination);
    <span class="keyword">void</span> ReadPageHeader(<span class="keyword">uint</span> pageId, <span class="type">Span</span>&lt;<span class="keyword">byte</span>&gt; destination);
    <span class="type">ValueTask</span> ReadPageAsync(<span class="keyword">uint</span> pageId, <span class="type">Memory</span>&lt;<span class="keyword">byte</span>&gt; destination, <span class="type">CancellationToken</span> ct = <span class="keyword">default</span>);
    <span class="keyword">void</span> WritePage(<span class="keyword">uint</span> pageId, <span class="type">ReadOnlySpan</span>&lt;<span class="keyword">byte</span>&gt; source);
    <span class="keyword">uint</span> AllocatePage();
    <span class="keyword">void</span> FreePage(<span class="keyword">uint</span> pageId);
    <span class="keyword">void</span> Flush();
    <span class="type">Task</span> FlushAsync(<span class="type">CancellationToken</span> ct = <span class="keyword">default</span>);
    <span class="type">Task</span> BackupAsync(<span class="keyword">string</span> destinationPath, <span class="type">CancellationToken</span> ct = <span class="keyword">default</span>);
    <span class="type">Task</span> TruncateToMinimumAsync(<span class="type">CancellationToken</span> ct = <span class="keyword">default</span>);
}</code></pre>

      <h3>In-memory storage</h3>
      <p>
        <code>MemoryPageStorage</code> and <code>MemoryWriteAheadLog</code> ship in <code>BLite.Core</code>. They need no file system,
        which suits unit tests and short-lived caches.
      </p>
      <pre><code><span class="comment">// A fully in-memory engine</span>
<span class="keyword">var</span> engine = <span class="type">BLiteEngine</span>.CreateInMemory();

<span class="comment">// With a custom page size</span>
<span class="keyword">var</span> engine = <span class="type">BLiteEngine</span>.CreateInMemory(pageSize: <span class="number">8192</span>);

<span class="comment">// From any IPageStorage and IWriteAheadLog</span>
<span class="keyword">var</span> pages = <span class="keyword">new</span> <span class="type">MemoryPageStorage</span>(<span class="number">4096</span>);
pages.Open();
<span class="keyword">var</span> storage = <span class="keyword">new</span> <span class="type">StorageEngine</span>(pages, <span class="keyword">new</span> <span class="type">MemoryWriteAheadLog</span>());
<span class="keyword">var</span> engine = <span class="type">BLiteEngine</span>.CreateFromStorage(storage);</code></pre>
    </section>

    <section>
      <h2>WASM storage classes</h2>

      <h3>OpfsPageStorage</h3>
      <p>
        A dedicated Web Worker does the synchronous OPFS I/O through <code>FileSystemSyncAccessHandle</code>, with pages stored
        as consecutive regions of one OPFS file. The main thread keeps a page cache in memory, so reads and writes do not wait
        on the worker; dirty pages reach OPFS when <code>FlushAsync</code> runs.
      </p>

      <h3>IndexedDbPageStorage</h3>
      <p>
        Stores each page as a keyed entry in an IndexedDB object store, through <code>[JSImport]</code> interop.
        Page data crosses the interop boundary as base64 strings.
      </p>

      <h3>IndexedDbWriteAheadLog</h3>
      <p>
        Stores WAL records as serialized byte arrays in an IndexedDB object store; <code>TruncateAsync()</code> clears them in one
        IndexedDB transaction. <code>CreateAsync</code> uses it for both persistent backends, and runs WAL recovery when it opens one.
      </p>

      <h3>OpfsWriteAheadLog</h3>
      <p>
        Appends WAL records to an OPFS <code>.wal</code> file in the binary format of the desktop <code>WriteAheadLog</code>.
        The class is public, but <code>BLiteWasm.CreateAsync</code> does not use it.
      </p>
    </section>

    <section>
      <h2>DocumentDbContext in WASM</h2>
      <p>
        <code>BLiteWasm.CreateAsync</code> returns a schema-less <code>BLiteEngine</code> only. A typed context uses the
        <code>DocumentDbContext(StorageEngine, BLiteKvOptions?)</code> constructor with a storage engine assembled from the public types.
        This works on IndexedDB; on OPFS it fails (<a href="https://github.com/EntglDb/BLite/issues/293">#293</a>), and a model that declares an index cannot open in the browser (<a href="https://github.com/EntglDb/BLite/issues/290">#290</a>).
      </p>
      <pre><code><span class="keyword">public partial class</span> <span class="type">AppDb</span> : <span class="type">DocumentDbContext</span>
{
    <span class="keyword">public</span> <span class="type">AppDb</span>(<span class="type">StorageEngine</span> storage) : <span class="keyword">base</span>(storage) =&gt; InitializeCollections();

    <span class="keyword">public</span> <span class="type">DocumentCollection</span>&lt;<span class="type">ObjectId</span>, <span class="type">Todo</span>&gt; Todos { <span class="keyword">get</span>; <span class="keyword">set</span>; } = <span class="keyword">null</span>!;
}

<span class="comment">// IndexedDB backend, assembled by hand</span>
<span class="keyword">var</span> pages = <span class="keyword">new</span> <span class="type">IndexedDbPageStorage</span>(<span class="string">"appdb"</span>, <span class="number">16384</span>);
<span class="keyword">await</span> pages.OpenAsync();
<span class="keyword">var</span> wal = <span class="keyword">new</span> <span class="type">IndexedDbWriteAheadLog</span>(<span class="string">"appdb"</span>);
<span class="keyword">await</span> wal.OpenAsync();
<span class="keyword">var</span> storage = <span class="keyword">new</span> <span class="type">StorageEngine</span>(pages, wal);
<span class="keyword">await</span> storage.RecoverAsync();   <span class="comment">// replay committed WAL records</span>
<span class="keyword">var</span> db = <span class="keyword">new</span> <span class="type">AppDb</span>(storage);</code></pre>
    </section>

    <section>
      <h2>Blazor WASM counter sample</h2>
      <p>
        The repository has a sample in <code>samples/BLite.BlazorWasm</code>: a counter stored with BLite, using the automatic
        backend selection, that shows which backend is active. Because of <a href="https://github.com/EntglDb/BLite/issues/289">#289</a>,
        a value is kept across reloads only once a checkpoint has run.
      </p>
      <pre><code>git clone https://github.com/EntglDb/BLite
cd BLite
dotnet run --project samples/BLite.BlazorWasm/BLite.BlazorWasm.csproj</code></pre>
      <p>Then open <code>/counter</code> on the address the dev server prints.</p>
    </section>

    <section>
      <h2>Browser compatibility</h2>
      <div class="table-wrap">
        <table>
          <thead>
            <tr><th>Backend</th><th>Chrome</th><th>Firefox</th><th>Safari</th></tr>
          </thead>
          <tbody>
            <tr>
              <td>OPFS (<code>FileSystemSyncAccessHandle</code>)</td>
              <td>102+</td>
              <td>111+</td>
              <td>15.2+</td>
            </tr>
            <tr>
              <td>IndexedDB</td>
              <td>Yes</td>
              <td>Yes</td>
              <td>Yes</td>
            </tr>
            <tr>
              <td>In-memory</td>
              <td>Yes</td>
              <td>Yes</td>
              <td>Yes</td>
            </tr>
          </tbody>
        </table>
      </div>
      <p>The OPFS versions are the ones stated in the <code>BLite.Wasm</code> source; the backend checks OPFS availability at runtime rather than the browser version.</p>
    </section>
  </div>
</template>
