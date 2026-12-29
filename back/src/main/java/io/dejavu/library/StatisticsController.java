package io.dejavu.library;

import io.dejavu.auth.AccountService;
import java.security.Principal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
class StatisticsController {
    private final AccountService accounts;
    private final StatisticsService stats;

    StatisticsController(AccountService accounts, StatisticsService stats) {
        this.accounts = accounts;
        this.stats = stats;
    }

    @GetMapping({"/api/v1/statistics/me", "/api/v1/library/summary"})
    StatisticsService.Summary stats(Principal principal) {
        return stats.calculate(accounts.id(principal.getName()));
    }
}
