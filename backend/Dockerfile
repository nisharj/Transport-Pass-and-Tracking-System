FROM maven:3.9-eclipse-temurin-21 AS build
WORKDIR /source
COPY pom.xml .
COPY src ./src
RUN mvn -B -DskipTests package

FROM eclipse-temurin:21-jre
WORKDIR /app
RUN groupadd --system transport && useradd --system --gid transport transport
COPY --from=build /source/target/transport-api-0.1.0-SNAPSHOT.jar app.jar
USER transport
EXPOSE 8080
ENTRYPOINT ["java", "-jar", "app.jar"]
