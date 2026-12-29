package io.dejavu;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.scheduling.annotation.EnableScheduling;

@SpringBootApplication
@EnableScheduling
public class DejavuApplication {
    public static void main(String[] args) {
        SpringApplication.run(DejavuApplication.class, args);
    }
}
