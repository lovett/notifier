FROM gcr.io/distroless/base-debian12

COPY ./notifier /notifier

# RUN bun install --production --frozen-lockfile
# RUN ls -l server/public
#RUN bun build --production /usr/src/app/ui/index.html --outdir=/usr/src/app/server/public
# RUN bun compile \
#     --external=pg-native \
#     --external=supports-color \
#     --outfile=notifier \
#     --asset server/public \
#     server/server.ts


ENV NOTIFIER_HTTP_IP=0.0.0.0
ENV NOTIFIER_DB_DSN=postgres://notifier@host.containers.internal/notifier

# COPY --from=build /notifier /notifier

#USER bun

EXPOSE 8080/tcp

ENTRYPOINT [ "./notifier" ]
