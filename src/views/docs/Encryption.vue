<template>
  <div class="doc-page">
    <h1>Encryption at rest</h1>
    <p class="lead">Pass a <code>CryptoOptions</code> to the engine or context constructor and every page BLite writes to disk is encrypted with AES-256-GCM. Your application code does not change.</p>

    <section>
      <h2>Overview</h2>
      <p>BLite encrypts each database page on its own with <strong>AES-256-GCM</strong>, using .NET's <code>System.Security.Cryptography.AesGcm</code>. A page is encrypted before it is written and decrypted after it is read; documents, indexes and the WAL never reach the disk in plaintext.</p>
      <ul>
        <li>Every write gets a fresh random 12-byte nonce, so overwriting a page never reuses a nonce under the same key.</li>
        <li>The 16-byte GCM authentication tag is stored with the page; a page altered on disk fails to decrypt instead of returning wrong data.</li>
        <li>Each physical file (main file, WAL and, in the multi-file layout, index and collection files) is encrypted with its own key.</li>
      </ul>
      <p>On disk an encrypted page takes the logical page size plus 28 bytes:</p>
      <div class="table-wrap">
        <table>
          <thead><tr><th>Offset</th><th>Size</th><th>Field</th></tr></thead>
          <tbody>
            <tr><td><span class="offset">0</span></td><td>12 B</td><td>Nonce, random per write</td></tr>
            <tr><td><span class="offset">12</span></td><td>page size</td><td>Ciphertext</td></tr>
            <tr><td><span class="offset">12 + page size</span></td><td>16 B</td><td>GCM authentication tag</td></tr>
          </tbody>
        </table>
      </div>
      <p>Each encrypted file starts with a 64-byte header (magic <code>BLCE</code>, algorithm, KDF, file role, the 32-byte salt and the KDF iteration count), so a passphrase-encrypted database carries everything needed to derive its key except the passphrase.</p>
    </section>

    <section>
      <h2>Quick start</h2>
      <pre><code><span class="keyword">using</span> BLite.Core;
<span class="keyword">using</span> BLite.Core.Encryption;

<span class="comment">// Passphrase mode: PBKDF2-SHA256, salt generated and stored in the file header</span>
<span class="keyword">var</span> crypto = <span class="keyword">new</span> <span class="type">CryptoOptions</span>(<span class="string">"my-passphrase"</span>);

<span class="keyword">using var</span> engine = <span class="keyword">new</span> <span class="type">BLiteEngine</span>(<span class="string">"secure.blite"</span>, crypto);
<span class="keyword">var</span> users = engine.GetOrCreateCollection(<span class="string">"users"</span>);</code></pre>
      <p>A <code>DocumentDbContext</code> has the same constructor: <code>base(databasePath, crypto)</code>. Both also accept optional <code>BLiteKvOptions</code> and a base <code>PageFileConfig</code>.</p>
      <div class="warning-box">
        <div class="warning-header">Keep the passphrase</div>
        <p>BLite does not store the passphrase or the derived key. If the passphrase is lost, the database cannot be decrypted.</p>
      </div>
    </section>

    <section>
      <h2>Key derivation</h2>
      <p>Three entry points produce a <code>CryptoOptions</code>:</p>
      <div class="table-wrap">
        <table>
          <thead><tr><th>Entry point</th><th>Key derivation</th><th>Layout</th></tr></thead>
          <tbody>
            <tr><td><code>new CryptoOptions(string passphrase)</code></td><td>PBKDF2-HMAC-SHA256, 600 000 iterations by default</td><td>Single file</td></tr>
            <tr><td><code>new CryptoOptions(ReadOnlySpan&lt;byte&gt; passphraseBytes)</code></td><td>Same, from raw bytes; the internal copy is zeroed by <code>ClearSecret()</code></td><td>Single file</td></tr>
            <tr><td><code>CryptoOptions.FromMasterKey(ReadOnlySpan&lt;byte&gt; key)</code></td><td>32-byte master key, one HKDF-SHA256 subkey per physical file</td><td>Multi-file (server layout)</td></tr>
          </tbody>
        </table>
      </div>
      <p>The passphrase constructors take <code>iterations</code>; the value is written to the file header, so an existing database opens with the count it was created with.</p>

      <h3>Managing the salt yourself</h3>
      <p>When the key comes from your own derivation, for example to keep the salt next to other secrets, use <code>GenerateSalt</code> and <code>DeriveKey</code> and open the database in master-key mode:</p>
      <pre><code><span class="comment">// Once: generate a 32-byte salt and store it</span>
<span class="keyword">byte</span>[] salt = <span class="type">CryptoOptions</span>.GenerateSalt();
<span class="type">File</span>.WriteAllBytes(<span class="string">"secure.salt"</span>, salt);

<span class="comment">// On every open: derive the key, then pass it as the master key</span>
<span class="keyword">byte</span>[] salt = <span class="type">File</span>.ReadAllBytes(<span class="string">"secure.salt"</span>);
<span class="keyword">byte</span>[] key  = <span class="type">CryptoOptions</span>.DeriveKey(<span class="string">"my-passphrase"</span>, salt);   <span class="comment">// PBKDF2-SHA256, 600 000 iterations</span>
<span class="keyword">using var</span> engine = <span class="keyword">new</span> <span class="type">BLiteEngine</span>(<span class="string">"secure.blite"</span>, <span class="type">CryptoOptions</span>.FromMasterKey(key));</code></pre>
      <div class="note-box">
        <p><code>FromMasterKey</code> opens the database in the multi-file server layout, not the single-file one. In this mode the iteration count you pass to <code>DeriveKey</code> is not stored anywhere: use the same value on every open. <code>DeriveKey</code> requires a salt of at least 16 bytes.</p>
      </div>
      <p>Call <code>ClearSecret()</code> on a <code>CryptoOptions</code> to zero its copy of the passphrase or key once the engine is open; the engine also zeroes the master key it holds when it is disposed.</p>
    </section>

    <section>
      <h2>Custom crypto provider</h2>
      <p>The page encryption layer is the public <code>ICryptoProvider</code> interface. To plug in your own (for example an HSM-backed key), set it on <code>PageFileConfig.CryptoProvider</code> and open the engine with that config:</p>
      <pre><code><span class="keyword">public sealed class</span> <span class="type">HsmCryptoProvider</span> : <span class="type">ICryptoProvider</span>
{
    <span class="keyword">public int</span> PageOverhead   { <span class="keyword">get</span>; }   <span class="comment">// bytes added to each page on disk</span>
    <span class="keyword">public int</span> FileHeaderSize { <span class="keyword">get</span>; }   <span class="comment">// bytes of per-file header</span>

    <span class="keyword">public void</span> Encrypt(<span class="keyword">uint</span> pageId, <span class="type">ReadOnlySpan</span>&lt;<span class="keyword">byte</span>&gt; plaintext, <span class="type">Span</span>&lt;<span class="keyword">byte</span>&gt; ciphertext) { <span class="comment">/* ... */</span> }
    <span class="keyword">public void</span> Decrypt(<span class="keyword">uint</span> pageId, <span class="type">ReadOnlySpan</span>&lt;<span class="keyword">byte</span>&gt; ciphertext, <span class="type">Span</span>&lt;<span class="keyword">byte</span>&gt; plaintext) { <span class="comment">/* ... */</span> }
    <span class="keyword">public void</span> GetFileHeader(<span class="type">Span</span>&lt;<span class="keyword">byte</span>&gt; header) { <span class="comment">/* new file */</span> }
    <span class="keyword">public void</span> LoadFromFileHeader(<span class="type">ReadOnlySpan</span>&lt;<span class="keyword">byte</span>&gt; header) { <span class="comment">/* existing file */</span> }
    <span class="keyword">public</span> <span class="type">ICryptoProvider</span> CreateSiblingProvider(<span class="keyword">byte</span> fileRole, <span class="keyword">ushort</span> fileIndex) { <span class="comment">/* WAL, index, collection files */</span> }
}

<span class="keyword">var</span> config = <span class="type">PageFileConfig</span>.Default <span class="keyword">with</span> { CryptoProvider = <span class="keyword">new</span> <span class="type">HsmCryptoProvider</span>() };
<span class="keyword">using var</span> engine = <span class="keyword">new</span> <span class="type">BLiteEngine</span>(<span class="string">"secure.blite"</span>, config);</code></pre>
      <p>The engine takes ownership of the provider and of the siblings it derives, and disposes them with itself. <code>pageId</code> is passed for context only: an implementation must not derive the nonce from it. In the multi-file layout, <code>CreateSiblingProvider</code> must derive a distinct key per file; otherwise files with overlapping page IDs would share a key and a nonce space.</p>
    </section>

    <section>
      <h2>Without encryption</h2>
      <p>Omit the <code>CryptoOptions</code> argument and BLite writes pages in plaintext through <code>NullCryptoProvider</code>, which adds no bytes and no work:</p>
      <pre><code><span class="keyword">using var</span> engine = <span class="keyword">new</span> <span class="type">BLiteEngine</span>(<span class="string">"test.blite"</span>);</code></pre>
    </section>

    <section>
      <h2>GDPR inspection</h2>
      <p>The GDPR <router-link to="/docs/gdpr">inspection report</router-link> reports <code>IsEncrypted</code> for the Art. 30 record, and <code>GdprMode.Strict</code> refuses to open a database without encryption.</p>
    </section>

    <section>
      <h2>Performance notes</h2>
      <ul>
        <li>Each page is encrypted on its own, so reading a page is still one read, of the page size plus 28 bytes.</li>
        <li>Encryption runs on every page write and decryption on every page read that misses the cache; the cost depends on the CPU and on the .NET <code>AesGcm</code> implementation of the platform. Measure it on your hardware with your workload.</li>
        <li>Key derivation runs when each file is opened or created. In passphrase mode that is PBKDF2 with the configured iteration count, so a higher count makes opening slower.</li>
      </ul>
    </section>
  </div>
</template>
