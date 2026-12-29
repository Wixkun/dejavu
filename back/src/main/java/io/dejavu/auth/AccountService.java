package io.dejavu.auth;

import io.dejavu.common.ApiErrors;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.util.List;
import java.util.Locale;
import org.springframework.data.domain.Sort;
import org.springframework.security.core.userdetails.User;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class AccountService implements UserDetailsService {
    public record Profile(long id, String username, String displayName, String role, boolean enabled) {}
    private final AccountRepository accounts;
    private final PasswordEncoder passwords;

    AccountService(AccountRepository accounts, PasswordEncoder passwords) {
        this.accounts = accounts;
        this.passwords = passwords;
    }

    static String normalize(String username) {
        return username.strip().toLowerCase(Locale.ROOT);
    }

    private Account get(String username) {
        return accounts.findByUsername(normalize(username)).orElseThrow(ApiErrors::missing);
    }

    @Override
    public User loadUserByUsername(String username) {
        var account = accounts.findByUsername(normalize(username))
                .orElseThrow(() -> new UsernameNotFoundException("Invalid credentials"));
        return (User) User.withUsername(account.username).password(account.passwordHash)
                .roles(account.role.name()).disabled(!account.enabled).build();
    }

    public Profile profile(String username) {
        return profile(get(username));
    }

    public long id(String username) {
        return get(username).id;
    }

    public List<Profile> list() {
        return accounts.findAll(Sort.by("username")).stream().map(AccountService::profile).toList();
    }

    @Transactional
    public Profile create(String username, String displayName, String password, Account.Role role) {
        var normalized = normalize(username);
        var display = displayName.strip();
        if (!normalized.matches("[a-z0-9][a-z0-9_.-]{2,39}") || display.isBlank() || display.length() > 80) {
            throw ApiErrors.bad("invalid_account");
        }
        validatePassword(password);
        if (accounts.findByUsername(normalized).isPresent()) throw ApiErrors.conflict();
        return profile(accounts.save(new Account(normalized, display, passwords.encode(password), role)));
    }

    @Transactional
    public void changePassword(String username, String current, String replacement) {
        var account = get(username);
        if (!passwords.matches(current, account.passwordHash)) throw ApiErrors.bad("invalid_credentials");
        validatePassword(replacement);
        account.passwordHash = passwords.encode(replacement);
        account.updatedAt = Instant.now();
    }

    private static void validatePassword(String password) {
        if (password.length() < 12 || password.getBytes(StandardCharsets.UTF_8).length > 72) {
            throw ApiErrors.bad("invalid_password_length");
        }
    }

    private static Profile profile(Account account) {
        return new Profile(account.id, account.username, account.displayName, account.role.name(), account.enabled);
    }
}
