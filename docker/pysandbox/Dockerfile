# Hộp cát Python cấp container cho tool python.run_analysis (xem core/py_container.py)
# Build:  docker build -t zeroxai-pysandbox docker/pysandbox
FROM python:3.12-slim
RUN pip install --no-cache-dir numpy scipy openpyxl sympy pandas matplotlib && useradd -m -u 10001 sbx
USER 10001
WORKDIR /work
