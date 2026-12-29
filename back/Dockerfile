FROM maven:3.9-eclipse-temurin-21 AS build
WORKDIR /app
COPY pom.xml .
RUN mvn -B -ntp dependency:go-offline
COPY src src
RUN mvn -B -ntp -DskipTests package

FROM eclipse-temurin:21-jre
WORKDIR /app
RUN groupadd --system dejavu && useradd --system --gid dejavu dejavu
COPY --from=build /app/target/dejavu-api-0.1.0.jar /app/dejavu.jar
USER dejavu
EXPOSE 8080
ENTRYPOINT ["java","-XX:MaxRAMPercentage=70","-jar","/app/dejavu.jar"]
