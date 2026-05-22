FROM postgres:17-alpine

ENV LANG=ja_JP.UTF-8 \
    TZ=Asia/Tokyo

RUN apk add --no-cache tzdata \
    && cp /usr/share/zoneinfo/Asia/Tokyo /etc/localtime \
    && echo "Asia/Tokyo" > /etc/timezone

COPY init/ /docker-entrypoint-initdb.d/

EXPOSE 5432
