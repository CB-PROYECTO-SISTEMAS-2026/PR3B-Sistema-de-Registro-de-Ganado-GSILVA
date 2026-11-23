FROM journeyapps/powersync-service:latest

WORKDIR /config
COPY service.yaml sync-config.yaml ./
ENV POWERSYNC_CONFIG_PATH=/config/service.yaml PS_PORT=8080
EXPOSE 8080

CMD ["start", "-r", "unified"]
