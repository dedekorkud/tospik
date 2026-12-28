FROM python:3.12-slim
WORKDIR /uygulama
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY *.py ./
COPY web ./web
COPY LICENSE THIRD_PARTY.md ./
ENV TOSPIK_VERI=/veri PYTHONUNBUFFERED=1
RUN useradd --system tospik && mkdir /veri && chown tospik /veri
USER tospik
VOLUME /veri
EXPOSE 8090
CMD ["python", "sunucu.py", "--host", "0.0.0.0"]
