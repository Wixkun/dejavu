package io.dejavu.auth;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.github.benmanes.caffeine.cache.Cache;
import com.github.benmanes.caffeine.cache.Caffeine;
import io.dejavu.common.ApiErrors;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.*;
import java.io.IOException;
import java.time.Duration;
import java.util.concurrent.atomic.AtomicInteger;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationRunner;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.core.session.SessionRegistry;
import org.springframework.security.core.session.SessionRegistryImpl;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;
import org.springframework.security.web.session.HttpSessionEventPublisher;
import org.springframework.web.filter.OncePerRequestFilter;

@Configuration
class SecurityConfig {
    @Bean PasswordEncoder passwordEncoder() {
        return new BCryptPasswordEncoder(12);
    }

    @Bean SessionRegistry sessionRegistry() {
        return new SessionRegistryImpl();
    }

    @Bean HttpSessionEventPublisher sessionEvents() {
        return new HttpSessionEventPublisher();
    }

    @Bean
    SecurityFilterChain security(HttpSecurity http, ObjectMapper json, SessionRegistry sessions) throws Exception {
        var throttle = new LoginThrottle(json);
        http
            .authorizeHttpRequests(rules -> rules
                .requestMatchers("/actuator/health", "/error").permitAll()
                .requestMatchers(HttpMethod.GET, "/api/v1/auth/csrf", "/api/v1/catalog/**", "/api/v1/community/top-rated").permitAll()
                .requestMatchers(HttpMethod.POST, "/api/v1/auth/login", "/api/v1/community/ratings/batch").permitAll()
                .requestMatchers("/api/v1/admin/**").hasRole("ADMIN")
                .anyRequest().authenticated())
            .requestCache(cache -> cache.disable())
            .formLogin(form -> form.loginProcessingUrl("/api/v1/auth/login")
                .successHandler((req, res, auth) -> {
                    throttle.clearAccount(req);
                    res.setStatus(204);
                })
                .failureHandler((req, res, failure) -> error(json, res, 401, "invalid_credentials")))
            .logout(logout -> logout.logoutUrl("/api/v1/auth/logout").deleteCookies("DEJAVU_SESSION")
                .logoutSuccessHandler((req, res, auth) -> res.setStatus(204)))
            .sessionManagement(session -> session.sessionFixation(fixation -> fixation.changeSessionId())
                .maximumSessions(5).sessionRegistry(sessions)
                .expiredSessionStrategy(event -> error(json, event.getResponse(), 401, "session_expired")))
            .exceptionHandling(errors -> errors
                .authenticationEntryPoint((req, res, cause) -> error(json, res, 401, "authentication_required"))
                .accessDeniedHandler((req, res, cause) -> error(json, res, 403, "access_denied")))
            .addFilterBefore(throttle, UsernamePasswordAuthenticationFilter.class);
        return http.build();
    }

    static void error(ObjectMapper json, HttpServletResponse response, int status, String code) throws IOException {
        response.setStatus(status);
        response.setHeader("Cache-Control", "no-store");
        response.setContentType("application/problem+json");
        json.writeValue(response.getOutputStream(), ApiErrors.problem(status, code));
    }

    @Bean
    ApplicationRunner bootstrapAdmin(AccountRepository repository, AccountService accounts,
            @Value("${dejavu.admin.username}") String username,
            @Value("${dejavu.admin.password}") String password,
            @Value("${dejavu.admin.display-name}") String name) {
        return args -> {
            if (repository.count() != 0 || (username.isBlank() && password.isBlank())) return;
            if (username.isBlank() || password.isBlank()) {
                throw new IllegalStateException("Set both ADMIN_USERNAME and ADMIN_PASSWORD for initial setup");
            }
            accounts.create(username, name.isBlank() ? username : name, password, Account.Role.ADMIN);
        };
    }

    private static class LoginThrottle extends OncePerRequestFilter {
        private final ObjectMapper json;
        private final Cache<String, AtomicInteger> attempts = Caffeine.newBuilder()
                .maximumSize(20_000).expireAfterWrite(Duration.ofMinutes(10)).build();

        LoginThrottle(ObjectMapper json) {
            this.json = json;
        }

        private String accountKey(HttpServletRequest request) {
            String name = request.getParameter("username");
            return "account:" + (name == null || name.length() > 80 ? "" : AccountService.normalize(name));
        }

        void clearAccount(HttpServletRequest request) {
            attempts.invalidate(accountKey(request));
        }

        @Override
        protected boolean shouldNotFilter(HttpServletRequest request) {
            return !("POST".equals(request.getMethod()) && "/api/v1/auth/login".equals(request.getServletPath()));
        }

        @Override
        protected void doFilterInternal(HttpServletRequest req, HttpServletResponse res, FilterChain chain)
                throws ServletException, IOException {
            var password = req.getParameter("password");
            if (password == null || password.getBytes(java.nio.charset.StandardCharsets.UTF_8).length > 72) {
                error(json, res, 401, "invalid_credentials");
                return;
            }
            var accountCount = attempts.get(accountKey(req), key -> new AtomicInteger()).incrementAndGet();
            // The reverse proxy is the remote peer in production. Never trust a client-supplied forwarding header.
            var peerCount = attempts.get("peer:" + req.getRemoteAddr(), key -> new AtomicInteger()).incrementAndGet();
            if (accountCount > 8 || peerCount > 80) {
                res.setHeader("Retry-After", "600");
                error(json, res, 429, "login_throttled");
                return;
            }
            chain.doFilter(req, res);
        }
    }
}
