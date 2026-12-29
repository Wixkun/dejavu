package io.dejavu.library;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.web.server.ResponseStatusException;
import static org.assertj.core.api.Assertions.*;
import static io.dejavu.library.LibraryModels.*;

class TrackingRulesTest {
    private static final LocalDate NOW = LocalDate.of(2026, 9, 1);

    @Test void ratingsAndDatesAreExactAndOptional() {
        TrackingRules.validate(null, null, null, NOW);
        for (String valid : List.of("1", "6.5", "8", "9.50", "10")) {
            TrackingRules.validate(new BigDecimal(valid), NOW.minusDays(1), NOW, NOW);
        }
        for (String invalid : List.of("0", "7.3", "10.5", "1.01")) {
            assertThatThrownBy(() -> TrackingRules.validate(new BigDecimal(invalid), null, null, NOW))
                    .isInstanceOf(ResponseStatusException.class);
        }
        assertThatThrownBy(() -> TrackingRules.validate(null, NOW, NOW.minusDays(1), NOW)).isInstanceOf(ResponseStatusException.class);
        assertThatThrownBy(() -> TrackingRules.validate(null, null, NOW.plusDays(1), NOW)).isInstanceOf(ResponseStatusException.class);
    }

    @Test void startedCompletedDroppedAndCorrectedCounters() {
        var ended = new SeasonState(1, NOW.minusDays(60), 10, 10, true, Status.PLAN_TO_WATCH, 0, 0);
        assertThat(TrackingRules.progress(ended, Status.PLAN_TO_WATCH, 1, false, NOW)).isEqualTo(new Progress(Status.WATCHING, 1));
        assertThat(TrackingRules.progress(ended, Status.PLAN_TO_WATCH, 10, false, NOW)).isEqualTo(new Progress(Status.COMPLETED, 10));
        assertThat(TrackingRules.progress(ended, Status.COMPLETED, 0, true, NOW)).isEqualTo(new Progress(Status.COMPLETED, 10));
        assertThat(TrackingRules.progress(ended, Status.DROPPED, 10, false, NOW)).isEqualTo(new Progress(Status.DROPPED, 10));
        var watched = new SeasonState(1, NOW.minusDays(60), 10, 10, true, Status.COMPLETED, 10, 1);
        assertThat(TrackingRules.progress(watched, Status.COMPLETED, 9, false, NOW)).isEqualTo(new Progress(Status.WATCHING, 9));
        assertThat(TrackingRules.progress(watched, Status.COMPLETED, 0, false, NOW)).isEqualTo(new Progress(Status.PLAN_TO_WATCH, 0));
        var corrected = new SeasonState(1, NOW.minusDays(60), 8, 8, true, Status.WATCHING, 10, 2);
        assertThat(TrackingRules.progress(corrected, Status.WATCHING, 10, false, NOW).watched()).isEqualTo(10);
        assertThatThrownBy(() -> TrackingRules.progress(corrected, Status.WATCHING, 11, false, NOW)).isInstanceOf(ResponseStatusException.class);
        assertThatThrownBy(() -> TrackingRules.progress(corrected, Status.WATCHING, -1, false, NOW)).isInstanceOf(ResponseStatusException.class);
    }

    @Test void watchingAnOngoingSeasonDoesNotCompleteIt() {
        var airing = new SeasonState(1, NOW.minusDays(10), 12, 5, false, Status.WATCHING, 4, 1);
        assertThat(TrackingRules.progress(airing, Status.WATCHING, 5, false, NOW)).isEqualTo(new Progress(Status.WATCHING, 5));
        assertThatThrownBy(() -> TrackingRules.progress(airing, Status.COMPLETED, 5, true, NOW)).isInstanceOf(ResponseStatusException.class);
        assertThat(TrackingRules.summarize(List.of(season(1, NOW, 5, Status.WATCHING, 5)), NOW).upToDate()).isTrue();
    }

    @Test void globalPrioritiesDistinguishMissingFutureAndSpecials() {
        var ended = season(1, NOW, 10, Status.COMPLETED, 10);
        var future = season(2, NOW.plusDays(1), 0, Status.PLAN_TO_WATCH, 0);
        var missing = season(3, NOW, 8, null, 0);
        var dropped = season(4, NOW, 10, Status.DROPPED, 1);
        var active = season(5, NOW, 3, Status.WATCHING, 1);
        var planned = season(6, NOW, 8, Status.PLAN_TO_WATCH, 0);
        var special = season(0, NOW, 2, Status.WATCHING, 1);
        assertThat(TrackingRules.summarize(List.of(special), NOW).status()).isNull();
        assertThat(TrackingRules.summarize(List.of(ended, future, special), NOW).status()).isEqualTo(Status.COMPLETED);
        assertThat(TrackingRules.summarize(List.of(ended, missing), NOW).newSeasons()).isEqualTo(1);
        assertThat(TrackingRules.summarize(List.of(ended, missing, dropped), NOW).status()).isEqualTo(Status.WATCHING);
        assertThat(TrackingRules.summarize(List.of(ended, dropped), NOW).status()).isEqualTo(Status.DROPPED);
        assertThat(TrackingRules.summarize(List.of(ended, dropped, active), NOW).status()).isEqualTo(Status.WATCHING);
        assertThat(TrackingRules.summarize(List.of(dropped), NOW).status()).isEqualTo(Status.DROPPED);
        assertThat(TrackingRules.summarize(List.of(dropped, planned), NOW).status()).isEqualTo(Status.PLAN_TO_WATCH);
    }

    private SeasonItem season(int number, LocalDate date, int aired, Status status, int watched) {
        return new SeasonItem(number + 1, number, "Season", null, date, 10, aired, false, null,
                status, watched, null, null, null, null, null, false, false, false, Score.EMPTY, null, null);
    }
}
