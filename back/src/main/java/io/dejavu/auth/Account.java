package io.dejavu.auth;

import jakarta.persistence.*;
import java.time.Instant;

@Entity
@Table(name = "app_user")
class Account {
    enum Role { USER, ADMIN }

    @Id @GeneratedValue(strategy = GenerationType.IDENTITY)
    Long id;
    String username;
    String displayName;
    String passwordHash;
    @Enumerated(EnumType.STRING)
    Role role;
    boolean enabled = true;
    Instant createdAt = Instant.now();
    Instant updatedAt = createdAt;

    protected Account() {}

    Account(String username, String displayName, String passwordHash, Role role) {
        this.username = username;
        this.displayName = displayName;
        this.passwordHash = passwordHash;
        this.role = role;
    }
}
