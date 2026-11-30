FROM mcr.microsoft.com/playwright/python:v1.51.0-noble
RUN pip install --no-cache-dir playwright==1.51.0 Pillow==11.1.0
COPY capture_previews.py /opt/testbench/capture_previews.py
ENTRYPOINT ["python", "/opt/testbench/capture_previews.py"]
