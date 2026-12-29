FROM python:3.13-slim-bookworm
COPY requirements.txt /requirements.txt
RUN pip install --no-cache-dir -r /requirements.txt
COPY app.py /app.py
# Modelnya sudah ada di paket rapidocr. Dicoba sekali di sini supaya gagal saat build, bukan saat membaca nota.
RUN python -c "import sys; sys.path.insert(0, '/'); import app"
USER nobody
CMD ["python", "-u", "/app.py"]
