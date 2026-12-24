FROM debian:bookworm-slim
RUN apt-get update && apt-get install -y --no-install-recommends \
    xvfb xauth xdotool imagemagick squashfs-tools fonts-dejavu-core \
    libgtk-3-0 libnss3 libxss1 libasound2 libgbm1 libdrm2 libx11-xcb1 \
    libxshmfence1 libxtst6 libnotify4 libsecret-1-0 libxkbcommon0 \
    && rm -rf /var/lib/apt/lists/* && useradd -m deck
USER deck
WORKDIR /home/deck
ENV DISPLAY=:99
COPY check.sh /opt/check.sh
ENTRYPOINT ["timeout", "--kill-after=3", "50", "sh", "/opt/check.sh"]
