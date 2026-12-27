<template>
  <div class="doc-page">
    <h1>Installation</h1>
    <p class="lead">BLite ships on NuGet as one package that brings the engine, the BSON serializer and the source generator. Version 5.5.0 targets .NET 10, .NET 11 and .NET Standard 2.1.</p>

    <section>
      <h2>NuGet package</h2>
      <p>With the .NET CLI:</p>
      <pre><code>dotnet add package BLite</code></pre>

      <p>With the Package Manager Console in Visual Studio:</p>
      <pre><code>Install-Package BLite</code></pre>

      <p>Or as a reference in your <code>.csproj</code>:</p>
      <pre><code>&lt;<span class="keyword">ItemGroup</span>&gt;
  &lt;<span class="keyword">PackageReference</span> <span class="type">Include</span>=<span class="string">"BLite"</span> <span class="type">Version</span>=<span class="string">"5.5.0"</span> /&gt;
&lt;/<span class="keyword">ItemGroup</span>&gt;</code></pre>
    </section>

    <section>
      <h2>What's included</h2>
      <p>The <code>BLite</code> package depends on three others, which NuGet installs with it:</p>
      <ul>
        <li><strong>BLite.Core</strong>: storage engine, WAL and transactions, indexes, LINQ provider, BLQL</li>
        <li><strong>BLite.Bson</strong>: the BSON reader and writer and <code>ObjectId</code></li>
        <li><strong>BLite.SourceGenerators</strong>: compile-time mappers for your entity classes and the collection setup of your <code>DocumentDbContext</code></li>
      </ul>
      <p>The generator runs as part of the build as soon as the package is referenced; there is nothing to configure.</p>

      <h3>Packages and target frameworks</h3>
      <div class="table-wrap">
        <table>
          <thead>
            <tr><th>Package</th><th>Target frameworks</th><th>Use</th></tr>
          </thead>
          <tbody>
            <tr><td><code>BLite</code></td><td><code>net10.0</code>, <code>net11.0</code>, <code>netstandard2.1</code></td><td>The package to install</td></tr>
            <tr><td><code>BLite.Core</code></td><td><code>net10.0</code>, <code>net11.0</code>, <code>netstandard2.1</code></td><td>Engine only, without the generator</td></tr>
            <tr><td><code>BLite.Bson</code></td><td><code>net10.0</code>, <code>net11.0</code>, <code>netstandard2.1</code></td><td>BSON types on their own</td></tr>
            <tr><td><code>BLite.SourceGenerators</code></td><td><code>netstandard2.0</code> (analyzer)</td><td>Pulled in by <code>BLite</code></td></tr>
            <tr><td><code>BLite.Caching</code></td><td><code>net10.0</code>, <code>net11.0</code>, <code>netstandard2.1</code></td><td><code>IDistributedCache</code> on the key-value store</td></tr>
          </tbody>
        </table>
      </div>
      <p>BLite.Caching moved from <code>net8.0</code> to these three targets in 5.4.0.</p>
    </section>

    <section>
      <h2>Upgrading to 5.5.0</h2>
      <ul>
        <li><strong>Typed collections are checked once.</strong> The first time 5.5 opens a typed collection written by 5.4 or earlier, it compares the indexes with the documents and rebuilds them if they do not match. This takes one pass over the collection.</li>
        <li><strong>Compound indexes are rebuilt.</strong> Do not go back to 5.4 on a database that has them. See <router-link to="/docs/querying">Querying</router-link>.</li>
        <li><strong>Some schema-less writes are refused.</strong> A change to a typed collection that would leave an index wrong now throws. See <router-link to="/docs/dynamic-api">Schema-less API</router-link>.</li>
        <li><strong>Small and unsigned integers are saved.</strong> <code>sbyte</code>, <code>short</code>, <code>ushort</code>, <code>uint</code> and <code>ulong</code> properties were skipped before; documents written earlier read back 0 until they are saved again.</li>
        <li><strong>Lost key-value entries come back.</strong> See <router-link to="/docs/kv-store">Key-value store</router-link>.</li>
      </ul>
      <p>The full list is in the <a href="https://github.com/EntglDb/BLite/blob/main/CHANGELOG.md" target="_blank" rel="noopener">changelog</a>.</p>
    </section>

    <section>
      <h2>Build from source</h2>
      <p>Clone the repository and build it:</p>
      <pre><code>git clone https://github.com/EntglDb/BLite.git
cd BLite
dotnet build -c Release</code></pre>

      <p>Then reference the projects from your own project. The generator is referenced as an analyzer, not as a library:</p>
      <pre><code>&lt;<span class="keyword">ItemGroup</span>&gt;
  &lt;<span class="keyword">ProjectReference</span> <span class="type">Include</span>=<span class="string">"..\BLite\src\BLite.Core\BLite.Core.csproj"</span> /&gt;
  &lt;<span class="keyword">ProjectReference</span> <span class="type">Include</span>=<span class="string">"..\BLite\src\BLite.Bson\BLite.Bson.csproj"</span> /&gt;
  &lt;<span class="keyword">ProjectReference</span> <span class="type">Include</span>=<span class="string">"..\BLite\src\BLite.SourceGenerators\BLite.SourceGenerators.csproj"</span>
                    <span class="type">OutputItemType</span>=<span class="string">"Analyzer"</span>
                    <span class="type">ReferenceOutputAssembly</span>=<span class="string">"false"</span> /&gt;
&lt;/<span class="keyword">ItemGroup</span>&gt;</code></pre>
    </section>

    <section>
      <h2>Requirements</h2>
      <ul>
        <li><strong>Runtime</strong>: .NET 10, .NET 11, or any runtime that implements .NET Standard 2.1 (for example .NET 5 to 9, Mono, Unity, Xamarin)</li>
        <li><strong>SDK</strong>: the .NET 10 SDK or later to build, since the source generator is compiled against Roslyn 5.0</li>
        <li><strong>OS</strong>: Windows, Linux or macOS</li>
      </ul>
      <div class="info-box">
        <div class="info-header">One package, three targets</div>
        <p>The <code>net10.0</code>, <code>net11.0</code> and <code>netstandard2.1</code> builds ship in the same NuGet package; NuGet picks the closest one for your project. The <code>net10.0</code> and <code>net11.0</code> builds are marked AOT-compatible.</p>
      </div>
    </section>

    <section>
      <h2>Next steps</h2>
      <router-link to="/docs/getting-started" class="btn btn-primary">Get started</router-link>
    </section>
  </div>
</template>
