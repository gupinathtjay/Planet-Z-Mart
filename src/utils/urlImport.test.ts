import assert from 'node:assert/strict';
import test from 'node:test';
import {
  extractHtmlPageSignals,
  isPrivateOrReservedIp,
  validatePublicProductUrl,
} from './urlImport';

test('isPrivateOrReservedIp identifies loopback, private LAN, metadata, and public IPs', () => {
  assert.equal(isPrivateOrReservedIp('127.0.0.1'), true);
  assert.equal(isPrivateOrReservedIp('10.0.0.8'), true);
  assert.equal(isPrivateOrReservedIp('172.16.4.1'), true);
  assert.equal(isPrivateOrReservedIp('192.168.1.50'), true);
  assert.equal(isPrivateOrReservedIp('169.254.169.254'), true);
  assert.equal(isPrivateOrReservedIp('::1'), true);
  assert.equal(isPrivateOrReservedIp('::ffff:127.0.0.1'), true);
  assert.equal(isPrivateOrReservedIp('93.184.216.34'), false);
  assert.equal(isPrivateOrReservedIp('8.8.8.8'), false);
});

test('validatePublicProductUrl allows public links, adds https when omitted, and blocks unsafe targets', () => {
  const ok = validatePublicProductUrl('example.com/watches/classic-watch');
  assert.equal(ok.valid, true);
  if (ok.valid) {
    assert.equal(ok.url.toString(), 'https://example.com/watches/classic-watch');
  }

  assert.equal(validatePublicProductUrl('http://localhost:3000/test').valid, false);
  assert.equal(validatePublicProductUrl('http://127.0.0.1/admin').valid, false);
  assert.equal(validatePublicProductUrl('http://192.168.0.1/router').valid, false);
  assert.equal(validatePublicProductUrl('javascript:alert(1)').valid, false);
  assert.equal(validatePublicProductUrl('ftp://example.com/file').valid, false);
});

test('extractHtmlPageSignals parses JSON-LD product, OG tags, relative images, and spec tables', () => {
  const sampleHtml = `
    <html>
      <head>
        <title>Vanguard Steel Watch — Official Store</title>
        <meta property="og:title" content="Vanguard Steel Watch" />
        <meta property="og:description" content="Sapphire crystal dress timepiece." />
        <meta property="og:image" content="/images/hero-watch.jpg" />
        <meta property="product:price:amount" content="4200" />
        <meta property="product:price:currency" content="BDT" />
        <script type="application/ld+json">
          {
            "@context": "https://schema.org",
            "@type": "Product",
            "name": "Vanguard Steel Chronograph",
            "sku": "VSC-40",
            "brand": { "@type": "Brand", "name": "Vanguard" },
            "image": ["https://cdn.example.com/vanguard-1.webp"],
            "offers": { "@type": "Offer", "price": "4200", "priceCurrency": "BDT" }
          }
        </script>
      </head>
      <body>
        <script>window.secretTracker = true;</script>
        <h1>Vanguard Steel Chronograph</h1>
        <img data-src="/images/wrist-shot.png" alt="On wrist" />
        <img src="/icons/logo.png" alt="Brand logo" />
        <table>
          <tr><th>Case Diameter</th><td>40mm</td></tr>
          <tr><th>Waterproof Performance</th><td>5 ATM</td></tr>
        </table>
      </body>
    </html>
  `;

  const signals = extractHtmlPageSignals(
    sampleHtml,
    'https://shop.example.com/products/vanguard'
  );

  assert.equal(signals.ogTitle, 'Vanguard Steel Watch');
  assert.equal(signals.metaPrice, 4200);
  assert.equal(signals.metaCurrency, 'BDT');
  assert.equal(signals.jsonLdProducts.length, 1);
  assert.equal(signals.jsonLdProducts[0].brand, 'Vanguard');
  assert.equal(signals.jsonLdProducts[0].sku, 'VSC-40');
  assert.ok(signals.imageCandidates.includes('https://cdn.example.com/vanguard-1.webp'));
  assert.ok(signals.imageCandidates.includes('https://shop.example.com/images/hero-watch.jpg'));
  assert.ok(signals.imageCandidates.includes('https://shop.example.com/images/wrist-shot.png'));
  assert.equal(
    signals.imageCandidates.some((u) => u.includes('/icons/logo.png')),
    false
  );
  assert.deepEqual(signals.specPairs, [
    { label: 'Case Diameter', value: '40mm' },
    { label: 'Waterproof Performance', value: '5 ATM' },
  ]);
  assert.equal(signals.visibleText.includes('secretTracker'), false);
  assert.equal(signals.visibleText.includes('Vanguard Steel Chronograph'), true);
});
