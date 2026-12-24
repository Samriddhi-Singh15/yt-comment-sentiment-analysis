# Start from a small Linux computer that already has Python
FROM python:3.13-slim

# LightGBM needs this small Linux library
RUN apt-get update \
    && apt-get install -y --no-install-recommends libgomp1 \
    && rm -rf /var/lib/apt/lists/*

# Print logs at once, and use less memory (free hosting gives only 512 MB)
ENV PYTHONUNBUFFERED=1 \
    OMP_NUM_THREADS=1 \
    MALLOC_ARENA_MAX=2

# Run the app as a normal user, not as the admin (root)
RUN useradd --create-home appuser
WORKDIR /home/appuser/app

# Install libraries before copying the code.
# Docker remembers this step, so changing app.py later builds fast.
COPY flask_app/requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

USER appuser

# Download the word lists now, and stop the build if they don't download
RUN python -c "import nltk; assert nltk.download('stopwords') and nltk.download('wordnet')"

COPY flask_app/app.py .

# Gunicorn is the production server. "app:app" means: in app.py, use the variable app.
# The host tells us which port to use in PORT. On the Mac we use 5001.
# One worker, because each worker loads its own copy of the model.
CMD ["sh", "-c", "exec gunicorn --bind 0.0.0.0:${PORT:-5001} --workers 1 --threads 2 --timeout 300 app:app"]