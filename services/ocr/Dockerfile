FROM python:3.13-slim-bookworm
RUN pip install --no-cache-dir rapidocr==3.10.1 onnxruntime==1.32.0 opencv-python-headless==5.1.0.95
COPY app.py /app.py
# Modelnya sudah ada di paket rapidocr. Dicoba sekali di sini supaya gagal saat build, bukan saat membaca nota.
RUN python -c "import sys; sys.path.insert(0, '/'); import app"
USER nobody
CMD ["python", "-u", "/app.py"]
