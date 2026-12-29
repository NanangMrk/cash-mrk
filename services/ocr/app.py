"""Membaca tulisan di foto nota. POST isi JPEG, jawabannya daftar tulisan dengan letaknya."""
import json
import threading
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

import cv2
import numpy as np
from rapidocr import RapidOCR

MAKS = 5_000_000
mesin = RapidOCR(params={'Global.log_level': 'error'})
giliran = threading.Lock()  # satu foto dalam satu waktu, supaya memorinya terbatas


def baca(gambar):
    h = mesin(gambar)
    return [] if h.boxes is None else [
        {'teks': t, 'skor': float(s), 'kotak': k.tolist()} for k, t, s in zip(h.boxes, h.txts, h.scores)]


def baca_teliti(gambar):
    """Kalau ada yang meragukan, dibaca sekali lagi agak miring, lalu dipakai bacaan yang lebih banyak jelasnya."""
    pertama = baca(gambar)
    if all(t['skor'] >= 0.8 for t in pertama):
        return pertama
    t, l = gambar.shape[:2]
    putar = cv2.getRotationMatrix2D((l / 2, t / 2), 1, 1)
    kedua = baca(cv2.warpAffine(gambar, putar, (l, t), borderMode=cv2.BORDER_REPLICATE))
    return max(pertama, kedua, key=lambda b: sum(x['skor'] >= 0.8 for x in b) - sum(x['skor'] < 0.8 for x in b))


class Layanan(BaseHTTPRequestHandler):
    def jawab(self, status, isi):
        data = json.dumps(isi).encode()
        self.send_response(status)
        self.send_header('Content-Type', 'application/json')
        self.send_header('Content-Length', str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def do_GET(self):
        self.jawab(200, {'siap': True})

    def do_POST(self):
        panjang = int(self.headers.get('Content-Length') or 0)
        if not 0 < panjang <= MAKS:
            return self.jawab(413, {'galat': 'ukuran'})
        gambar = cv2.imdecode(np.frombuffer(self.rfile.read(panjang), np.uint8), cv2.IMREAD_COLOR)
        if gambar is None:
            return self.jawab(400, {'galat': 'gambar'})
        with giliran:
            tulisan = baca_teliti(gambar)
        self.jawab(200, {'tulisan': tulisan})

    def log_message(self, *_):
        pass  # isi nota tidak masuk log


if __name__ == '__main__':
    print('OCR menyala di port 3001')
    ThreadingHTTPServer(('', 3001), Layanan).serve_forever()
