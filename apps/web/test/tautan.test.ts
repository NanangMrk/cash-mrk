import assert from 'node:assert/strict';
import { test } from 'node:test';
import { adalahLocalhost, rapikanLink } from '../src/tautan.ts';

test('link dirapikan', () => {
  const kasus: [string, string][] = [
    [' http://192.168.1.10:8080/ ', 'http://192.168.1.10:8080'],
    ['192.168.1.10:8080', 'http://192.168.1.10:8080'],
    ['uang.contoh.com', 'https://uang.contoh.com'],
    ['uang.contoh.com:8443/', 'https://uang.contoh.com:8443'],
    ['HTTPS://Uang.Contoh.com//', 'https://uang.contoh.com'],
    ['server.local:8080', 'http://server.local:8080'],
    ['172.31.0.2', 'http://172.31.0.2'],
  ];
  for (const [isi, url] of kasus) assert.deepEqual(rapikanLink(isi), { url }, isi);
});

test('http ke alamat publik, skema aneh, dan isian rusak ditolak', () => {
  for (const isi of ['http://uang.contoh.com', 'http://8.8.8.8', 'http://172.32.0.1', 'ftp://192.168.1.10', 'dua kata', 'http://'])
    assert.ok('salah' in rapikanLink(isi), isi);
});

test('localhost dikenali, domain mirip tidak', () => {
  for (const isi of ['localhost', 'http://localhost:8080', '127.0.0.1:8080']) assert.ok(adalahLocalhost(isi), isi);
  for (const isi of ['localhost.contoh.com', 'http://192.168.1.10']) assert.ok(!adalahLocalhost(isi), isi);
});
