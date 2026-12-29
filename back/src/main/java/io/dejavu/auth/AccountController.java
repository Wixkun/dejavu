package io.dejavu.auth;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.security.Principal;
import java.util.List;
import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.session.SessionInformation;
import org.springframework.security.core.session.SessionRegistry;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.security.web.csrf.CsrfToken;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1")
class AccountController {
    record PasswordChange(@NotBlank @Size(max = 72) String currentPassword,
                          @NotBlank @Size(min = 12, max = 72) String newPassword) {}
    record NewAccount(@NotBlank @Size(max = 40) String username,
                      @NotBlank @Size(max = 80) String displayName,
                      @NotBlank @Size(min = 12, max = 72) String password) {}
    record Csrf(String headerName, String token) {}

    private final AccountService accounts;
    private final SessionRegistry sessions;

    AccountController(AccountService accounts, SessionRegistry sessions) {
        this.accounts = accounts;
        this.sessions = sessions;
    }

    @GetMapping("/auth/csrf")
    ResponseEntity<Csrf> csrf(CsrfToken token) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore())
                .body(new Csrf(token.getHeaderName(), token.getToken()));
    }

    @GetMapping("/auth/me")
    AccountService.Profile me(Principal principal) {
        return accounts.profile(principal.getName());
    }

    @PutMapping("/account/password")
    ResponseEntity<Void> change(Principal principal, @Valid @RequestBody PasswordChange body, HttpServletRequest request) {
        accounts.changePassword(principal.getName(), body.currentPassword(), body.newPassword());
        for (var entry : sessions.getAllPrincipals()) {
            if (entry instanceof UserDetails details && principal.getName().equals(details.getUsername())) {
                sessions.getAllSessions(entry, false).forEach(SessionInformation::expireNow);
            }
        }
        var session = request.getSession(false);
        if (session != null) session.invalidate();
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/admin/users")
    List<AccountService.Profile> list() {
        return accounts.list();
    }

    @PostMapping("/admin/users")
    AccountService.Profile add(@Valid @RequestBody NewAccount body) {
        return accounts.create(body.username(), body.displayName(), body.password(), Account.Role.USER);
    }
}
