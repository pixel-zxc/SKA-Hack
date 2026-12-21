FROM maven:3.9-eclipse-temurin-21-alpine AS build
WORKDIR /app
COPY pom.xml .
COPY backend/pom.xml backend/pom.xml
COPY backend/src backend/src
RUN mvn -B -ntp -DskipTests -pl backend -am package

FROM eclipse-temurin:21-jre-alpine
WORKDIR /app
COPY --chown=10001:10001 --from=build /app/backend/target/cyberlearn-*.jar /app/backend/target/cyberlearn-1.0.0.jar
COPY --chown=10001:10001 --from=build /app/backend/target/cyberlearn-*.jar /app/app.jar
USER 10001
ENTRYPOINT ["java","-XX:MaxRAMPercentage=65","-jar","/app/app.jar"]
